package com.hgi.healtharchive.domain.workflow.api;

import com.hgi.engine.api.plan.PlanDecisionDto;

/**
 * PlanDecisionDto 的简化版(admin dry-run / 真实执行结果共用)。
 * 只暴露前端/运营需要看的字段,不暴露内部 JAR record 全貌。
 */
public record PlanDecisionSummaryDto(
        String decisionType,       // NEW_PLAN / ATTACH_TO_EXISTING / NO_OP / PHASE_CHANGE
        String planCode,            // NEW_PLAN 时 newPlanCode;ATTACH 时 lookup
        Long targetPlanId,          // ATTACH_TO_EXISTING 时非空
        String reasonCode
) {
    public static PlanDecisionSummaryDto from(PlanDecisionDto p) {
        return new PlanDecisionSummaryDto(
                p.decisionType(),
                p.newPlanCode(),
                p.targetPlanId(),
                p.reasonCode()
        );
    }
}
