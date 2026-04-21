package com.hgi.healtharchive.domain.workflow.service;

import com.hgi.healtharchive.domain.audit.HealthEventLog;
import com.hgi.healtharchive.domain.audit.HealthEventLogRepository;
import com.hgi.healtharchive.domain.bundle.ActionBundleInstance;
import com.hgi.healtharchive.domain.bundle.ActionBundleInstanceRepository;
import com.hgi.healtharchive.domain.bundle.ActionBundleStepInstance;
import com.hgi.healtharchive.domain.bundle.ActionBundleStepInstanceRepository;
import com.hgi.healtharchive.domain.plan.PersonalActionPlan;
import com.hgi.healtharchive.domain.plan.PersonalActionPlanRepository;
import com.hgi.healtharchive.domain.plan.PlanChangeLogRepository;
import com.hgi.healtharchive.domain.workflow.api.BundleDetailDto;
import com.hgi.healtharchive.domain.workflow.api.BundleSummaryDto;
import com.hgi.healtharchive.domain.workflow.api.PlanChangeLogDto;
import com.hgi.healtharchive.domain.workflow.api.PlanDetailDto;
import com.hgi.healtharchive.domain.workflow.api.PlanEventDto;
import com.hgi.healtharchive.domain.workflow.api.PlanSummaryDto;
import com.hgi.healtharchive.domain.workflow.api.StepDto;
import com.hgi.healtharchive.domain.workflow.api.StepSummaryCountsDto;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Collection;
import java.util.List;

/**
 * S4 workflow 查询 Service · 三端 Controller 共用。
 *
 * 权限范围由 Controller 层决定(通过 {@code allowedPersonaKeys} 参数传入):
 *   · resident  → 单元素 List.of(selfPersonaKey) — path 变量
 *   · doctor    → {@link DoctorScopeResolver#personaKeysOf} 签约范围
 *   · admin     → {@code null} 表示不过滤(全局)
 *
 * 对 detail / change-log / events 端点,Service 负责二次校验:
 * 如果目标 Plan/Bundle 的 personaKey 不在 allowedPersonaKeys,404(而非 403,
 * 避免泄露"该资源确实存在但你没权"的信息)。
 */
@Service
@RequiredArgsConstructor
public class WorkflowQueryService {

    private static final List<String> PLAN_EVENT_TYPES = List.of("PLAN_ACTIVATED", "PLAN_CLOSED");

    private final PersonalActionPlanRepository planRepo;
    private final ActionBundleInstanceRepository bundleRepo;
    private final ActionBundleStepInstanceRepository stepRepo;
    private final PlanChangeLogRepository changeLogRepo;
    private final HealthEventLogRepository eventLogRepo;

    // ── list ───────────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public Page<PlanSummaryDto> listPlans(Collection<String> allowedPersonaKeys, Pageable pageable) {
        Page<PersonalActionPlan> page;
        if (allowedPersonaKeys == null) {
            page = planRepo.findAll(pageable);
        } else if (allowedPersonaKeys.isEmpty()) {
            return Page.empty(pageable);
        } else if (allowedPersonaKeys.size() == 1) {
            page = planRepo.findByPersonaKey(allowedPersonaKeys.iterator().next(), pageable);
        } else {
            page = planRepo.findByPersonaKeyIn(allowedPersonaKeys, pageable);
        }
        return page.map(PlanSummaryDto::from);
    }

    // ── plan detail ────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public PlanDetailDto getPlanDetail(Long planId, Collection<String> allowedPersonaKeys) {
        PersonalActionPlan plan = loadPlanInScope(planId, allowedPersonaKeys);

        List<ActionBundleInstance> bundles = bundleRepo.findByParentPlanId(plan.getPlanId());
        List<BundleSummaryDto> bundleSummaries = bundles.stream()
                .map(b -> BundleSummaryDto.from(b, computeStepSummary(b.getBundleInstanceId())))
                .toList();
        return PlanDetailDto.of(plan, bundleSummaries);
    }

    // ── bundle detail ──────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public BundleDetailDto getBundleDetail(Long bundleId, Collection<String> allowedPersonaKeys) {
        ActionBundleInstance bundle = loadBundleInScope(bundleId, allowedPersonaKeys);
        List<StepDto> steps = stepRepo.findByBundleInstanceIdOrderByStepCodeAsc(bundle.getBundleInstanceId())
                .stream().map(StepDto::from).toList();
        return BundleDetailDto.of(bundle, steps);
    }

    // ── change log ─────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<PlanChangeLogDto> getPlanChangeLog(Long planId, Collection<String> allowedPersonaKeys) {
        loadPlanInScope(planId, allowedPersonaKeys);
        return changeLogRepo.findByPlanIdOrderByCreatedAtDesc(planId).stream()
                .map(PlanChangeLogDto::from)
                .toList();
    }

    // ── plan events(PLAN_ACTIVATED / PLAN_CLOSED)─────────────────────

    @Transactional(readOnly = true)
    public List<PlanEventDto> getPlanEvents(Long planId, Collection<String> allowedPersonaKeys) {
        loadPlanInScope(planId, allowedPersonaKeys);
        List<HealthEventLog> events = eventLogRepo
                .findBySourceDomainAndSourceIdOrderByOccurredAtDesc("plan", String.valueOf(planId));
        return events.stream()
                .filter(e -> PLAN_EVENT_TYPES.contains(e.getEventType()))
                .map(PlanEventDto::from)
                .toList();
    }

    // ── 内部:范围校验 + step summary 聚合 ──────────────────────────────

    private PersonalActionPlan loadPlanInScope(Long planId, Collection<String> allowedPersonaKeys) {
        PersonalActionPlan plan = planRepo.findById(planId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Plan not found: " + planId));
        if (allowedPersonaKeys != null && !allowedPersonaKeys.contains(plan.getPersonaKey())) {
            // 404 not 403:不泄露资源存在性
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Plan not found: " + planId);
        }
        return plan;
    }

    private ActionBundleInstance loadBundleInScope(Long bundleId, Collection<String> allowedPersonaKeys) {
        ActionBundleInstance bundle = bundleRepo.findById(bundleId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Bundle not found: " + bundleId));
        if (allowedPersonaKeys != null && !allowedPersonaKeys.contains(bundle.getPersonaKey())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Bundle not found: " + bundleId);
        }
        return bundle;
    }

    private StepSummaryCountsDto computeStepSummary(Long bundleInstanceId) {
        List<ActionBundleStepInstance> steps = stepRepo
                .findByBundleInstanceIdOrderByStepCodeAsc(bundleInstanceId);
        int total = steps.size();
        int done = 0, todo = 0, skipped = 0;
        for (ActionBundleStepInstance s : steps) {
            switch (s.getStatus() == null ? "" : s.getStatus()) {
                case "DONE" -> done++;
                case "SKIPPED" -> skipped++;
                case "TODO", "IN_PROGRESS" -> todo++;
                default -> { /* 其他状态不算入任何桶 */ }
            }
        }
        return new StepSummaryCountsDto(total, done, todo, skipped);
    }
}
