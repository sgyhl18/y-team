package com.hgi.healtharchive.domain.bundle.event.audit;

import java.time.Instant;

/**
 * Plan B S3 · 人工 override 审计事件。
 * 对应 override_log 表持久化后的广播信号;
 * 真实审计记录已落 override_log 表(V167 schema),event 不落 health_event_log。
 */
public record OverrideLogged(
        Long overrideLogId,
        String personaKey,
        String targetType,
        Long targetId,
        String actionType,
        String operatorKey,
        Instant occurredAt
) {
}
