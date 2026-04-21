package com.hgi.healtharchive.domain.plan.service;

import com.hgi.healtharchive.domain.plan.PersonalActionPlan;
import com.hgi.healtharchive.domain.plan.PersonalActionPlanRepository;
import com.hgi.healtharchive.domain.plan.PlanChangeLog;
import com.hgi.healtharchive.domain.plan.PlanChangeLogRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PlanProgressService {

    private final PersonalActionPlanRepository repo;
    private final PlanChangeLogRepository changeLogRepo;

    public PlanProgressService(PersonalActionPlanRepository repo,
                               PlanChangeLogRepository changeLogRepo) {
        this.repo = repo;
        this.changeLogRepo = changeLogRepo;
    }

    /** Backward-compat: 系统自动触发路径,operator 记为 SYSTEM。 */
    @Transactional
    public PersonalActionPlan changePhase(Long planId, String newPhase) {
        return changePhase(planId, newPhase, "SYSTEM", "SYSTEM", null);
    }

    /**
     * D1 拍板: 不发 PlanPhaseChanged event (已从 9 个 Event 中删除)。
     * 但 S4 加 plan_change_log 审计(change_type=PHASE_CHANGE)。
     */
    @Transactional
    public PersonalActionPlan changePhase(Long planId, String newPhase,
                                          String operatorId, String operatorRole,
                                          String reasonText) {
        PersonalActionPlan plan = repo.findById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        if (!"ACTIVE".equals(plan.getStatus())) {
            throw new IllegalStateException(
                    "Cannot change phase of non-ACTIVE plan: " + plan.getStatus());
        }
        String beforePhase = plan.getCurrentPhase();
        plan.setCurrentPhase(newPhase);
        PersonalActionPlan saved = repo.save(plan);

        changeLogRepo.save(PlanChangeLog.builder()
                .planId(saved.getPlanId())
                .changeType("PHASE_CHANGE")
                .beforeStateJson(String.format("{\"currentPhase\":\"%s\"}", safeJson(beforePhase)))
                .afterStateJson(String.format("{\"currentPhase\":\"%s\"}", safeJson(newPhase)))
                .operatorId(operatorId)
                .operatorRole(operatorRole)
                .reasonCode("PHASE_CHANGE")
                .reasonText(reasonText)
                .build());

        return saved;
    }

    private static String safeJson(String s) {
        return s == null ? "" : s.replace("\"", "\\\"");
    }
}
