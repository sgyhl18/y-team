package com.hgi.healtharchive.domain.bundle.service;

import com.hgi.healtharchive.domain.bundle.ActionBundleInstance;
import com.hgi.healtharchive.domain.bundle.ActionBundleInstanceRepository;
import com.hgi.healtharchive.domain.bundle.ActionBundleStepInstance;
import com.hgi.healtharchive.domain.bundle.ActionBundleStepInstanceRepository;
import com.hgi.healtharchive.domain.bundle.event.BundleCompleted;
import com.hgi.healtharchive.domain.ruleexec.BusinessIdempotencyService;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;

/**
 * S4 Bundle 级人工干预 · override-close / reactivate / cascade-close-by-plan。
 *
 * 所有人工干预自动落 {@link OverrideLogService} + 带 operatorId/operatorRole。
 * 与 {@link BundleStepService} 的"正常执行"路径区分:complete/skip 走那里,不落 override_log。
 */
@Service
public class BundleLifecycleService {

    private static final List<String> CLOSE_CODES = List.of("COMPLETED", "CANCELLED", "EXPIRED");
    private static final List<String> REACTIVATABLE_STATUSES =
            List.of("CANCELLED", "COMPLETED", "EXPIRED", "SUPPRESSED");
    private static final List<String> CASCADE_SOURCE_STATUSES = List.of("ACTIVE", "PROPOSED");
    private static final List<String> EDITABLE_STEP_STATES = List.of("TODO", "IN_PROGRESS");

    private final ActionBundleInstanceRepository bundleRepo;
    private final ActionBundleStepInstanceRepository stepRepo;
    private final OverrideLogService overrideLogService;
    private final BusinessIdempotencyService idempotencyService;
    private final ApplicationEventPublisher publisher;

    public BundleLifecycleService(ActionBundleInstanceRepository bundleRepo,
                                  ActionBundleStepInstanceRepository stepRepo,
                                  OverrideLogService overrideLogService,
                                  BusinessIdempotencyService idempotencyService,
                                  ApplicationEventPublisher publisher) {
        this.bundleRepo = bundleRepo;
        this.stepRepo = stepRepo;
        this.overrideLogService = overrideLogService;
        this.idempotencyService = idempotencyService;
        this.publisher = publisher;
    }

    /**
     * 人工 override-close Bundle。
     *
     * <p>条件:仅允许 ACTIVE → CANCELLED(保守:不允许从 PROPOSED 直接 override,
     * 那是仲裁期瞬态;也不允许已终态的 bundle 再 override)。
     * <p>副作用:entity status 变更 + override_log 记一条 MANUAL_CLOSE
     * + 发 BundleCompleted(closeCode=CANCELLED)事件。
     */
    @Transactional
    public ActionBundleInstance overrideClose(Long bundleInstanceId,
                                              String operatorId, String operatorRole,
                                              String reason) {
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("override-close requires non-blank reason");
        }
        ActionBundleInstance bundle = bundleRepo.findById(bundleInstanceId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Bundle not found: " + bundleInstanceId));

        if (!"ACTIVE".equals(bundle.getStatus())) {
            throw new IllegalStateException(
                    "Can only override-close ACTIVE bundle, current=" + bundle.getStatus());
        }

        bundle.setStatus("CANCELLED");
        ActionBundleInstance saved = bundleRepo.save(bundle);

        overrideLogService.record(
                saved.getPersonaKey(), saved.getBundleInstanceId(), null,
                "MANUAL_CLOSE", operatorId, operatorRole,
                "MANUAL_CLOSE", reason, "CANCELLED");

        // 释放 bundle idempotency 锁,允许下次 orchestrate 新建
        if (saved.getSourceWorkflowProposalId() != null) {
            idempotencyService.releaseBundleInstance(
                    saved.getPersonaKey(), saved.getSourceWorkflowProposalId());
        }

        publisher.publishEvent(new BundleCompleted(
                saved.getBundleInstanceId(), saved.getParentPlanId(),
                saved.getPersonaKey(), saved.getBundleCode(),
                "CANCELLED", Instant.now()));

        return saved;
    }

    /**
     * 管理员 reactivate Bundle(admin only,异常恢复路径)。
     *
     * <p>条件:仅允许 CANCELLED / COMPLETED / EXPIRED / SUPPRESSED → ACTIVE,
     * 从 ACTIVE/PROPOSED 重激活是 no-op 错误。
     * <p>不发 BundleActivated 事件(语义:orchestrate 才发 Activated;reactivate 是
     * 强制操作,仅落 override_log 审计)。
     */
    @Transactional
    public ActionBundleInstance reactivate(Long bundleInstanceId,
                                           String operatorId, String operatorRole,
                                           String reason) {
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("reactivate requires non-blank reason");
        }
        ActionBundleInstance bundle = bundleRepo.findById(bundleInstanceId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Bundle not found: " + bundleInstanceId));

        if (!REACTIVATABLE_STATUSES.contains(bundle.getStatus())) {
            throw new IllegalStateException(
                    "Cannot reactivate bundle in status " + bundle.getStatus());
        }

        bundle.setStatus("ACTIVE");
        // 清理可能的 suppressed 元信息
        if ("SUPPRESSED".equals(bundle.getStatus())) {
            bundle.setSuppressedByBundleId(null);
            bundle.setSuppressedReason(null);
            bundle.setSuppressedAt((LocalDateTime) null);
        }
        ActionBundleInstance saved = bundleRepo.save(bundle);

        overrideLogService.record(
                saved.getPersonaKey(), saved.getBundleInstanceId(), null,
                "REACTIVATE", operatorId, operatorRole,
                "REACTIVATE", reason, "ACTIVE");

        return saved;
    }

    /**
     * Plan close 触发的级联关闭 · 关闭该 Plan 下所有 ACTIVE/PROPOSED Bundle +
     * 关闭每个 Bundle 下所有 TODO/IN_PROGRESS Step(改 SKIPPED) +
     * 释放 Bundle 幂等锁(允许下轮 orchestrate 重建新 bundle)+ 写 override_log 审计。
     *
     * <p>芹芹 S4 BUG fix 方案 B(2026-04-19):维护数据模型一致性(plan CANCELLED
     * → bundle 同 CANCELLED → step 同 SKIPPED)。已完成的 DONE step 保持不动
     * (历史不动)。
     *
     * @return 被级联关闭的 bundle 数量
     */
    @Transactional
    public int cascadeCloseByPlan(Long planId, String operatorId, String operatorRole) {
        List<ActionBundleInstance> activeBundles = bundleRepo
                .findByParentPlanIdAndStatusIn(planId, CASCADE_SOURCE_STATUSES);
        if (activeBundles.isEmpty()) return 0;

        LocalDateTime now = LocalDateTime.now();
        Instant nowInstant = Instant.now();
        String reasonText = "Parent plan " + planId + " closed";

        for (ActionBundleInstance bundle : activeBundles) {
            bundle.setStatus("CANCELLED");
            ActionBundleInstance saved = bundleRepo.save(bundle);

            // cascade TODO/IN_PROGRESS step → SKIPPED(DONE/SKIPPED 保持不动)
            List<ActionBundleStepInstance> steps = stepRepo
                    .findByBundleInstanceIdOrderByStepCodeAsc(saved.getBundleInstanceId());
            for (ActionBundleStepInstance step : steps) {
                if (EDITABLE_STEP_STATES.contains(step.getStatus())) {
                    step.setStatus("SKIPPED");
                    step.setSkippedAt(now);
                    step.setSkippedReason("BUNDLE_CASCADE_CLOSE");
                    stepRepo.save(step);
                }
            }

            // 释放 bundle idempotency 锁 → 下次 orchestrate 可新建同 proposal 的新 bundle
            if (saved.getSourceWorkflowProposalId() != null) {
                idempotencyService.releaseBundleInstance(
                        saved.getPersonaKey(), saved.getSourceWorkflowProposalId());
            }

            // 审计
            overrideLogService.record(
                    saved.getPersonaKey(), saved.getBundleInstanceId(), null,
                    "MANUAL_CLOSE", operatorId, operatorRole,
                    "PLAN_CASCADE_CLOSE", reasonText, "CANCELLED");

            publisher.publishEvent(new BundleCompleted(
                    saved.getBundleInstanceId(), saved.getParentPlanId(),
                    saved.getPersonaKey(), saved.getBundleCode(),
                    "CANCELLED", nowInstant));
        }
        return activeBundles.size();
    }
}
