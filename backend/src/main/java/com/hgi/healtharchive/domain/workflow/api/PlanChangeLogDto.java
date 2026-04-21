package com.hgi.healtharchive.domain.workflow.api;

import com.hgi.healtharchive.domain.plan.PlanChangeLog;

import java.time.LocalDateTime;

/**
 * Plan 级审计日志条目(phase-change / plan close 等 change_type)。
 * beforeStateJson / afterStateJson 原样返给前端,由前端展开对比。
 */
public record PlanChangeLogDto(
        Long planChangeId,
        Long planId,
        String changeType,
        String beforeStateJson,
        String afterStateJson,
        String operatorId,
        String operatorRole,
        String reasonCode,
        String reasonText,
        String traceId,
        LocalDateTime createdAt
) {
    public static PlanChangeLogDto from(PlanChangeLog l) {
        return new PlanChangeLogDto(
                l.getPlanChangeId(),
                l.getPlanId(),
                l.getChangeType(),
                l.getBeforeStateJson(),
                l.getAfterStateJson(),
                l.getOperatorId(),
                l.getOperatorRole(),
                l.getReasonCode(),
                l.getReasonText(),
                l.getTraceId(),
                l.getCreatedAt()
        );
    }
}
