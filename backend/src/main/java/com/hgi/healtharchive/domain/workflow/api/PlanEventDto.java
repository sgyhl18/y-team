package com.hgi.healtharchive.domain.workflow.api;

import com.hgi.healtharchive.domain.audit.HealthEventLog;

import java.time.LocalDateTime;

/**
 * Plan 级事件流条目(源自 health_event_log 的 PLAN_* eventType)。
 *
 * <p>S3 PlanLifecycleService.activate/close 是仅有 2 个落 event_log 的源
 * (D3 拍板)。查询时按 sourceDomain='plan' + sourceId=planId 过滤,
 * eventType 限 PLAN_*(PLAN_ACTIVATED / PLAN_CLOSED)。
 */
public record PlanEventDto(
        Long id,
        String eventType,
        String personaKey,
        String eventSummary,
        String eventData,
        LocalDateTime occurredAt
) {
    public static PlanEventDto from(HealthEventLog l) {
        return new PlanEventDto(
                l.getId(),
                l.getEventType(),
                l.getPersonaKey(),
                l.getEventSummary(),
                l.getEventData(),
                l.getOccurredAt()
        );
    }
}
