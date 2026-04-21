package com.hgi.healtharchive.domain.workflow.controller;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.common.PageUtil;
import com.hgi.healtharchive.domain.bundle.ActionBundleInstance;
import com.hgi.healtharchive.domain.bundle.ActionBundleInstanceRepository;
import com.hgi.healtharchive.domain.bundle.ActionBundleStepInstance;
import com.hgi.healtharchive.domain.bundle.ActionBundleStepInstanceRepository;
import com.hgi.healtharchive.domain.bundle.service.BundleLifecycleService;
import com.hgi.healtharchive.domain.bundle.service.BundleStepService;
import com.hgi.healtharchive.domain.plan.PersonalActionPlan;
import com.hgi.healtharchive.domain.plan.PersonalActionPlanRepository;
import com.hgi.healtharchive.domain.plan.service.PlanProgressService;
import com.hgi.healtharchive.domain.workflow.api.BundleDetailDto;
import com.hgi.healtharchive.domain.workflow.api.BundleOverrideCloseRequest;
import com.hgi.healtharchive.domain.workflow.api.PhaseChangeRequest;
import com.hgi.healtharchive.domain.workflow.api.PlanChangeLogDto;
import com.hgi.healtharchive.domain.workflow.api.PlanDetailDto;
import com.hgi.healtharchive.domain.workflow.api.PlanEventDto;
import com.hgi.healtharchive.domain.workflow.api.PlanSummaryDto;
import com.hgi.healtharchive.domain.workflow.api.StepDto;
import com.hgi.healtharchive.domain.workflow.api.StepSkipRequest;
import com.hgi.healtharchive.domain.workflow.service.DoctorScopeResolver;
import com.hgi.healtharchive.domain.workflow.service.WorkflowQueryService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

/**
 * S4 医生端 workflow 端点 · 路径 {@code /doctor/workflow/*}。
 *
 * 权限:
 *   · 查询按 {@link DoctorScopeResolver#personaKeysOf} 签约范围过滤
 *     (不在范围内的 Plan/Bundle 返 404,不泄露资源存在性)
 *   · 写操作(step complete/skip / bundle override-close / plan phase-change):
 *     先查 entity 拿 personaKey → 范围校验 → 调 Service →
 *     operatorId = JWT userKey · operatorRole = DOCTOR · 自动进 override_log / plan_change_log
 *   · bundle reactivate / plan close 不在本 Controller(admin only)
 */
@RestController
@RequestMapping("/doctor/workflow")
@RequiredArgsConstructor
public class DoctorWorkflowController {

    private static final String ROLE = "DOCTOR";

    private final WorkflowQueryService queryService;
    private final DoctorScopeResolver scopeResolver;
    private final PlanProgressService planProgress;
    private final BundleLifecycleService bundleLifecycle;
    private final BundleStepService bundleStep;

    // 直连 repo 用于写操作前的 scope 预校验(只读查 personaKey)
    private final PersonalActionPlanRepository planRepo;
    private final ActionBundleInstanceRepository bundleRepo;
    private final ActionBundleStepInstanceRepository stepRepo;

    // ── 查询(Phase 2) ────────────────────────────────────────────────

    @GetMapping("/plans")
    public ApiResponse<Page<PlanSummaryDto>> listMyPlans(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size,
            Authentication auth) {
        List<String> scope = scopeResolver.personaKeysOf(scopeResolver.doctorKey(auth));
        return ApiResponse.ok(queryService.listPlans(
                scope, PageUtil.of(page, size, "updatedAt", Sort.Direction.DESC)));
    }

    @GetMapping("/plans/{planId}")
    public ApiResponse<PlanDetailDto> getPlanDetail(@PathVariable Long planId, Authentication auth) {
        List<String> scope = scopeResolver.personaKeysOf(scopeResolver.doctorKey(auth));
        return ApiResponse.ok(queryService.getPlanDetail(planId, scope));
    }

    @GetMapping("/bundles/{bundleId}")
    public ApiResponse<BundleDetailDto> getBundleDetail(@PathVariable Long bundleId, Authentication auth) {
        List<String> scope = scopeResolver.personaKeysOf(scopeResolver.doctorKey(auth));
        return ApiResponse.ok(queryService.getBundleDetail(bundleId, scope));
    }

    @GetMapping("/plans/{planId}/change-log")
    public ApiResponse<List<PlanChangeLogDto>> getChangeLog(@PathVariable Long planId, Authentication auth) {
        List<String> scope = scopeResolver.personaKeysOf(scopeResolver.doctorKey(auth));
        return ApiResponse.ok(queryService.getPlanChangeLog(planId, scope));
    }

    @GetMapping("/plans/{planId}/events")
    public ApiResponse<List<PlanEventDto>> getEvents(@PathVariable Long planId, Authentication auth) {
        List<String> scope = scopeResolver.personaKeysOf(scopeResolver.doctorKey(auth));
        return ApiResponse.ok(queryService.getPlanEvents(planId, scope));
    }

    // ── 写操作(Phase 3) ──────────────────────────────────────────────

    @PostMapping("/steps/{stepId}/complete")
    public ApiResponse<StepDto> completeStep(@PathVariable Long stepId, Authentication auth) {
        String doctorKey = scopeResolver.doctorKey(auth);
        requireStepInScope(stepId, doctorKey);
        ActionBundleStepInstance updated = bundleStep.complete(stepId);
        return ApiResponse.ok(StepDto.from(updated));
    }

    @PostMapping("/steps/{stepId}/skip")
    public ApiResponse<StepDto> skipStep(@PathVariable Long stepId,
                                         @RequestBody StepSkipRequest body,
                                         Authentication auth) {
        String doctorKey = scopeResolver.doctorKey(auth);
        requireStepInScope(stepId, doctorKey);
        ActionBundleStepInstance updated = bundleStep.skip(stepId, body.reason());
        return ApiResponse.ok(StepDto.from(updated));
    }

    @PostMapping("/bundles/{bundleId}/override-close")
    public ApiResponse<BundleDetailDto> overrideCloseBundle(
            @PathVariable Long bundleId,
            @RequestBody BundleOverrideCloseRequest body,
            Authentication auth) {
        String doctorKey = scopeResolver.doctorKey(auth);
        requireBundleInScope(bundleId, doctorKey);
        ActionBundleInstance updated = bundleLifecycle.overrideClose(
                bundleId, doctorKey, ROLE, body.reason());
        List<String> scope = scopeResolver.personaKeysOf(doctorKey);
        return ApiResponse.ok(queryService.getBundleDetail(updated.getBundleInstanceId(), scope));
    }

    @PostMapping("/plans/{planId}/phase")
    public ApiResponse<PlanDetailDto> changePhase(
            @PathVariable Long planId,
            @RequestBody PhaseChangeRequest body,
            Authentication auth) {
        String doctorKey = scopeResolver.doctorKey(auth);
        requirePlanInScope(planId, doctorKey);
        PersonalActionPlan updated = planProgress.changePhase(
                planId, body.newPhase(), doctorKey, ROLE, body.reasonText());
        List<String> scope = scopeResolver.personaKeysOf(doctorKey);
        return ApiResponse.ok(queryService.getPlanDetail(updated.getPlanId(), scope));
    }

    // ── 内部 scope 预校验:先查 entity 拿 personaKey,不在签约范围 → 404 ───────────

    private void requirePlanInScope(Long planId, String doctorKey) {
        PersonalActionPlan plan = planRepo.findById(planId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Plan not found: " + planId));
        if (!scopeResolver.personaKeysOf(doctorKey).contains(plan.getPersonaKey())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Plan not found: " + planId);
        }
    }

    private void requireBundleInScope(Long bundleId, String doctorKey) {
        ActionBundleInstance bundle = bundleRepo.findById(bundleId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Bundle not found: " + bundleId));
        if (!scopeResolver.personaKeysOf(doctorKey).contains(bundle.getPersonaKey())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Bundle not found: " + bundleId);
        }
    }

    private void requireStepInScope(Long stepId, String doctorKey) {
        ActionBundleStepInstance step = stepRepo.findById(stepId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Step not found: " + stepId));
        ActionBundleInstance bundle = bundleRepo.findById(step.getBundleInstanceId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Step's bundle not found: " + stepId));
        if (!scopeResolver.personaKeysOf(doctorKey).contains(bundle.getPersonaKey())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Step not found: " + stepId);
        }
    }
}
