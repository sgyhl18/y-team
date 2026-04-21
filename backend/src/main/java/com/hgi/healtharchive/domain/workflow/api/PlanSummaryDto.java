package com.hgi.healtharchive.domain.workflow.api;

import com.hgi.healtharchive.domain.plan.PersonalActionPlan;

import java.time.LocalDateTime;

/**
 * Plan 列表项 DTO — 列表页/管理页用。
 * 不带 Bundle 明细,Plan detail 接口返回 {@link PlanDetailDto}。
 */
public record PlanSummaryDto(
        Long planId,
        String personaKey,
        String planCode,
        String planName,
        String status,
        String currentPhase,
        Integer priorityScore,
        LocalDateTime effectiveAt,
        LocalDateTime closedAt,
        String closeReasonCode,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public static PlanSummaryDto from(PersonalActionPlan p) {
        return new PlanSummaryDto(
                p.getPlanId(),
                p.getPersonaKey(),
                p.getPlanCode(),
                p.getPlanName(),
                p.getStatus(),
                p.getCurrentPhase(),
                p.getPriorityScore(),
                p.getEffectiveAt(),
                p.getClosedAt(),
                p.getCloseReasonCode(),
                p.getCreatedAt(),
                p.getUpdatedAt()
        );
    }
}
