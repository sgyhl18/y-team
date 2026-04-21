package com.hgi.healtharchive.domain.plan.service;

import com.hgi.healtharchive.domain.audit.HealthEventLogService;
import com.hgi.healtharchive.domain.bundle.service.BundleLifecycleService;
import com.hgi.healtharchive.domain.plan.PersonalActionPlan;
import com.hgi.healtharchive.domain.plan.PersonalActionPlanRepository;
import com.hgi.healtharchive.domain.plan.PlanChangeLog;
import com.hgi.healtharchive.domain.plan.PlanChangeLogRepository;
import com.hgi.healtharchive.domain.plan.event.PlanActivated;
import com.hgi.healtharchive.domain.plan.event.PlanClosed;
import com.hgi.healtharchive.domain.plan.event.PlanCreated;
import com.hgi.healtharchive.domain.ruleexec.BusinessIdempotencyDecision;
import com.hgi.healtharchive.domain.ruleexec.BusinessIdempotencyService;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Service
public class PlanLifecycleService {

    private static final List<String> ACTIVE_STATUSES = List.of("DRAFT", "ACTIVE");
    private static final List<String> VALID_CLOSE_CODES = List.of("COMPLETED", "CANCELLED", "TERMINATED");

    private final PersonalActionPlanRepository planRepo;
    private final BusinessIdempotencyService idempotencyService;
    private final ApplicationEventPublisher publisher;
    private final HealthEventLogService eventLog;
    private final PlanChangeLogRepository changeLogRepo;
    private final BundleLifecycleService bundleLifecycle;

    public PlanLifecycleService(PersonalActionPlanRepository planRepo,
                                BusinessIdempotencyService idempotencyService,
                                ApplicationEventPublisher publisher,
                                HealthEventLogService eventLog,
                                PlanChangeLogRepository changeLogRepo,
                                BundleLifecycleService bundleLifecycle) {
        this.planRepo = planRepo;
        this.idempotencyService = idempotencyService;
        this.publisher = publisher;
        this.eventLog = eventLog;
        this.changeLogRepo = changeLogRepo;
        this.bundleLifecycle = bundleLifecycle;
    }

    @Transactional
    public PersonalActionPlan createOrGetDraft(String personaKey, String planCode,
                                               String phase, Integer priorityScore) {
        // D2 A 方案: 先查，存在则返回
        Optional<PersonalActionPlan> existing = planRepo
                .findFirstByPersonaKeyAndPlanCodeAndStatusIn(personaKey, planCode, ACTIVE_STATUSES);
        if (existing.isPresent()) return existing.get();

        // Reserve 幂等(race 时会拿到 duplicate decision)
        BusinessIdempotencyDecision decision = idempotencyService.tryReservePlan(personaKey, planCode);
        if (decision.duplicate()) {
            return planRepo
                    .findFirstByPersonaKeyAndPlanCodeAndStatusIn(personaKey, planCode, ACTIVE_STATUSES)
                    .orElseThrow(() -> new IllegalStateException(
                            "Plan reserve duplicate but no existing row for " + personaKey + "/" + planCode));
        }

        PersonalActionPlan plan;
        try {
            plan = planRepo.save(PersonalActionPlan.builder()
                    .personaKey(personaKey)
                    .planCode(planCode)
                    .status("DRAFT")
                    .currentPhase(phase != null ? phase : "ASSESSMENT")
                    .priorityScore(priorityScore)
                    .approvalStatus("NOT_REQUIRED")
                    .build());
        } catch (DataIntegrityViolationException race) {
            return planRepo
                    .findFirstByPersonaKeyAndPlanCodeAndStatusIn(personaKey, planCode, ACTIVE_STATUSES)
                    .orElseThrow(() -> race);
        }

        idempotencyService.markCreated(decision.record(), "PERSONAL_ACTION_PLAN", plan.getPlanId());

        publisher.publishEvent(new PlanCreated(
                plan.getPlanId(), personaKey, planCode, plan.getCurrentPhase(), Instant.now()));

        return plan;
    }

    @Transactional
    public PersonalActionPlan activate(Long planId) {
        PersonalActionPlan plan = planRepo.findById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));

        if ("ACTIVE".equals(plan.getStatus())) return plan;
        if (!"DRAFT".equals(plan.getStatus())) {
            throw new IllegalStateException(
                    "Cannot activate plan in status " + plan.getStatus() + " (only DRAFT allowed)");
        }

        plan.setStatus("ACTIVE");
        plan.setEffectiveAt(LocalDateTime.now());
        plan = planRepo.save(plan);

        publisher.publishEvent(new PlanActivated(
                plan.getPlanId(), plan.getPersonaKey(), plan.getPlanCode(), Instant.now()));

        eventLog.logEvent(
                plan.getPersonaKey(), "PLAN_ACTIVATED", "plan",
                String.valueOf(plan.getPlanId()),
                "Plan activated: " + plan.getPlanCode(),
                String.format("{\"planId\":%d,\"planCode\":\"%s\",\"phase\":\"%s\"}",
                        plan.getPlanId(), plan.getPlanCode(), plan.getCurrentPhase()));

        return plan;
    }

    /** Backward-compat: 系统自动触发路径使用,operator 记为 "SYSTEM"。 */
    @Transactional
    public PersonalActionPlan close(Long planId, String closeCode, String reasonText) {
        return close(planId, closeCode, reasonText, "SYSTEM", "SYSTEM");
    }

    /**
     * 主方法 · S4 admin/doctor 手动关闭走这个签名。
     * 除了原有 Entity 更新 + PlanClosed 事件 + health_event_log,
     * 额外写入 plan_change_log 审计(change_type=PLAN_CLOSE)。
     */
    @Transactional
    public PersonalActionPlan close(Long planId, String closeCode, String reasonText,
                                    String operatorId, String operatorRole) {
        if (!VALID_CLOSE_CODES.contains(closeCode)) {
            throw new IllegalArgumentException("Invalid closeCode: " + closeCode
                    + " (must be COMPLETED/CANCELLED/TERMINATED)");
        }
        PersonalActionPlan plan = planRepo.findById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));

        // 幂等: 已终态直接返
        if (VALID_CLOSE_CODES.contains(plan.getStatus())) return plan;

        String beforeState = String.format(
                "{\"status\":\"%s\",\"currentPhase\":\"%s\"}",
                plan.getStatus(), safeJson(plan.getCurrentPhase()));

        LocalDateTime now = LocalDateTime.now();
        plan.setStatus(closeCode);
        plan.setClosedAt(now);
        if ("COMPLETED".equals(closeCode)) plan.setCompletedAt(now);
        plan.setCloseReasonCode(closeCode);
        plan.setCloseReasonText(reasonText);
        plan = planRepo.save(plan);

        String afterState = String.format(
                "{\"status\":\"%s\",\"closedAt\":\"%s\"}",
                closeCode, now);

        changeLogRepo.save(PlanChangeLog.builder()
                .planId(plan.getPlanId())
                .changeType("PLAN_CLOSE")
                .beforeStateJson(beforeState)
                .afterStateJson(afterState)
                .operatorId(operatorId)
                .operatorRole(operatorRole)
                .reasonCode(closeCode)
                .reasonText(reasonText)
                .build());

        publisher.publishEvent(new PlanClosed(
                plan.getPlanId(), plan.getPersonaKey(), plan.getPlanCode(),
                closeCode, reasonText, Instant.now()));

        eventLog.logEvent(
                plan.getPersonaKey(), "PLAN_CLOSED", "plan",
                String.valueOf(plan.getPlanId()),
                "Plan closed(" + closeCode + "): " + plan.getPlanCode(),
                String.format("{\"planId\":%d,\"closeCode\":\"%s\",\"reason\":\"%s\"}",
                        plan.getPlanId(), closeCode, safeJson(reasonText)));

        // 方案 B · 级联关闭本 Plan 下所有 ACTIVE/PROPOSED Bundle + 它们的
        // TODO/IN_PROGRESS Step;释放 bundle idempotency 锁;每个 cascade 进
        // override_log 审计。芹芹 2026-04-19 BUG fix 拍板:维护数据一致性。
        bundleLifecycle.cascadeCloseByPlan(plan.getPlanId(), operatorId, operatorRole);

        // A1 · 释放 plan idempotency 锁,允许同 personaKey+planCode 下一周期重建。
        idempotencyService.releasePlan(plan.getPersonaKey(), plan.getPlanCode());

        return plan;
    }

    private static String safeJson(String s) {
        return s == null ? "" : s.replace("\"", "\\\"");
    }
}
