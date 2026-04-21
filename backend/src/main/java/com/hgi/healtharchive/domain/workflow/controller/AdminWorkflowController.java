package com.hgi.healtharchive.domain.workflow.controller;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.common.PageUtil;
import com.hgi.engine.api.workflow.CandidateSignalDto;
import com.hgi.healtharchive.domain.bundle.ActionBundleInstance;
import com.hgi.healtharchive.domain.bundle.ActionBundleStepInstance;
import com.hgi.healtharchive.domain.bundle.service.BundleLifecycleService;
import com.hgi.healtharchive.domain.bundle.service.BundleOrchestratorService;
import com.hgi.healtharchive.domain.bundle.service.BundleStepService;
import com.hgi.healtharchive.domain.plan.PersonalActionPlan;
import com.hgi.healtharchive.domain.plan.service.PlanLifecycleService;
import com.hgi.healtharchive.domain.plan.service.PlanProgressService;
import com.hgi.healtharchive.domain.workflow.api.BundleOverrideCloseRequest;
import com.hgi.healtharchive.domain.workflow.api.BundleReactivateRequest;
import com.hgi.healtharchive.domain.workflow.api.BundleDetailDto;
import com.hgi.healtharchive.domain.workflow.api.DryRunPreviewDto;
import com.hgi.healtharchive.domain.workflow.api.OrchestrateRequest;
import com.hgi.healtharchive.domain.workflow.api.OrchestrateResultDto;
import com.hgi.healtharchive.domain.workflow.api.PhaseChangeRequest;
import com.hgi.healtharchive.domain.workflow.api.PlanChangeLogDto;
import com.hgi.healtharchive.domain.workflow.api.PlanCloseRequest;
import com.hgi.healtharchive.domain.workflow.api.PlanDetailDto;
import com.hgi.healtharchive.domain.workflow.api.PlanEventDto;
import com.hgi.healtharchive.domain.workflow.api.PlanSummaryDto;
import com.hgi.healtharchive.domain.workflow.api.StepDto;
import com.hgi.healtharchive.domain.workflow.api.StepSkipRequest;
import com.hgi.healtharchive.domain.workflow.service.DoctorScopeResolver;
import com.hgi.healtharchive.domain.workflow.service.WorkflowQueryService;
import com.hgi.healtharchive.domain.workflow.service.WorkflowSignalLoader;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

/**
 * S4 管理端 workflow 端点 · 路径 {@code /admin/workflow/*}。
 *
 * 权限:全局不过滤 personaKey。写操作(close / reactivate / 等)落 plan_change_log /
 * override_log,operatorId 取当前 JWT userKey,operatorRole 固定 "ADMIN"。
 * Phase 4 加入 orchestrate / orchestrate/dry-run(仅 admin)。
 */
@RestController
@RequestMapping("/admin/workflow")
@RequiredArgsConstructor
public class AdminWorkflowController {

    private static final String ROLE = "ADMIN";

    private final WorkflowQueryService queryService;
    private final PlanLifecycleService planLifecycle;
    private final PlanProgressService planProgress;
    private final BundleLifecycleService bundleLifecycle;
    private final BundleStepService bundleStep;
    private final BundleOrchestratorService orchestratorService;
    private final WorkflowSignalLoader signalLoader;
    private final DoctorScopeResolver scopeResolver;

    // ── 查询(Phase 2) ────────────────────────────────────────────────

    @GetMapping("/plans")
    public ApiResponse<Page<PlanSummaryDto>> listAllPlans(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(queryService.listPlans(
                null, PageUtil.of(page, size, "updatedAt", Sort.Direction.DESC)));
    }

    @GetMapping("/plans/{planId}")
    public ApiResponse<PlanDetailDto> getPlanDetail(@PathVariable Long planId) {
        return ApiResponse.ok(queryService.getPlanDetail(planId, null));
    }

    @GetMapping("/bundles/{bundleId}")
    public ApiResponse<BundleDetailDto> getBundleDetail(@PathVariable Long bundleId) {
        return ApiResponse.ok(queryService.getBundleDetail(bundleId, null));
    }

    @GetMapping("/plans/{planId}/change-log")
    public ApiResponse<List<PlanChangeLogDto>> getChangeLog(@PathVariable Long planId) {
        return ApiResponse.ok(queryService.getPlanChangeLog(planId, null));
    }

    @GetMapping("/plans/{planId}/events")
    public ApiResponse<List<PlanEventDto>> getEvents(@PathVariable Long planId) {
        return ApiResponse.ok(queryService.getPlanEvents(planId, null));
    }

    // ── 写操作(Phase 3) ──────────────────────────────────────────────

    @PostMapping("/steps/{stepId}/complete")
    public ApiResponse<StepDto> completeStep(@PathVariable Long stepId) {
        ActionBundleStepInstance updated = bundleStep.complete(stepId);
        return ApiResponse.ok(StepDto.from(updated));
    }

    @PostMapping("/steps/{stepId}/skip")
    public ApiResponse<StepDto> skipStep(@PathVariable Long stepId,
                                         @RequestBody StepSkipRequest body) {
        ActionBundleStepInstance updated = bundleStep.skip(stepId, body.reason());
        return ApiResponse.ok(StepDto.from(updated));
    }

    @PostMapping("/bundles/{bundleId}/override-close")
    public ApiResponse<BundleDetailDto> overrideCloseBundle(
            @PathVariable Long bundleId,
            @RequestBody BundleOverrideCloseRequest body,
            Authentication auth) {
        ActionBundleInstance updated = bundleLifecycle.overrideClose(
                bundleId, scopeResolver.userKey(auth), ROLE, body.reason());
        return ApiResponse.ok(queryService.getBundleDetail(updated.getBundleInstanceId(), null));
    }

    @PostMapping("/bundles/{bundleId}/reactivate")
    public ApiResponse<BundleDetailDto> reactivateBundle(
            @PathVariable Long bundleId,
            @RequestBody BundleReactivateRequest body,
            Authentication auth) {
        ActionBundleInstance updated = bundleLifecycle.reactivate(
                bundleId, scopeResolver.userKey(auth), ROLE, body.reason());
        return ApiResponse.ok(queryService.getBundleDetail(updated.getBundleInstanceId(), null));
    }

    @PostMapping("/plans/{planId}/close")
    public ApiResponse<PlanDetailDto> closePlan(
            @PathVariable Long planId,
            @RequestBody PlanCloseRequest body,
            Authentication auth) {
        PersonalActionPlan updated = planLifecycle.close(
                planId, body.closeCode(), body.reasonText(),
                scopeResolver.userKey(auth), ROLE);
        return ApiResponse.ok(queryService.getPlanDetail(updated.getPlanId(), null));
    }

    @PostMapping("/plans/{planId}/phase")
    public ApiResponse<PlanDetailDto> changePhase(
            @PathVariable Long planId,
            @RequestBody PhaseChangeRequest body,
            Authentication auth) {
        PersonalActionPlan updated = planProgress.changePhase(
                planId, body.newPhase(),
                scopeResolver.userKey(auth), ROLE, body.reasonText());
        return ApiResponse.ok(queryService.getPlanDetail(updated.getPlanId(), null));
    }

    // ── Phase 4 · orchestrate + dry-run(admin only) ──────────────────

    /**
     * 手动触发 orchestrate(持久化 + 激活)。signals 后端自动捞,前端不传。
     * realtime=true 现场重算 CFE feature(慢,排查用);默认读 cfe_feature_result 缓存。
     */
    @PostMapping("/orchestrate")
    public ApiResponse<OrchestrateResultDto> orchestrate(@RequestBody OrchestrateRequest body) {
        requirePersonaKey(body);
        String executionId = generateExecutionId();
        List<CandidateSignalDto> signals = signalLoader.loadSignals(
                body.personaKey(), body.realtimeOrDefault(), executionId);
        BundleOrchestratorService.OrchestrationResult result =
                orchestratorService.orchestrate(body.personaKey(), signals, executionId);
        return ApiResponse.ok(OrchestrateResultDto.of(
                body.personaKey(), result,
                signals.stream().map(CandidateSignalDto::signalCode).toList()));
    }

    /**
     * Dry-run 预览 · 不持久化,不发事件,不碰 event_log / override_log。
     * 返回简化预览(不返完整内部 DTO,按芹芹 S4 拍板)。
     */
    @PostMapping("/orchestrate/dry-run")
    public ApiResponse<DryRunPreviewDto> orchestrateDryRun(@RequestBody OrchestrateRequest body) {
        requirePersonaKey(body);
        String executionId = generateExecutionId();
        List<CandidateSignalDto> signals = signalLoader.loadSignals(
                body.personaKey(), body.realtimeOrDefault(), executionId);
        BundleOrchestratorService.DryRunResult result =
                orchestratorService.dryRun(body.personaKey(), signals, executionId);
        return ApiResponse.ok(DryRunPreviewDto.of(
                body.personaKey(), result,
                signals.stream().map(CandidateSignalDto::signalCode).toList()));
    }

    private static void requirePersonaKey(OrchestrateRequest body) {
        if (body == null || body.personaKey() == null || body.personaKey().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "personaKey is required");
        }
    }

    private static String generateExecutionId() {
        return "admin-" + UUID.randomUUID();
    }
}
