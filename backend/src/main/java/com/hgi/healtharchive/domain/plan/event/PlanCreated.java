package com.hgi.healtharchive.domain.plan.event;

import java.time.Instant;

/**
 * Plan B S3 · Plan DRAFT 创建后发出。
 * 不落 health_event_log(D3 拍板 · 只 PlanActivated / PlanClosed 落审计)。
 */
public record PlanCreated(
        Long planId,
        String personaKey,
        String planCode,
        String phase,
        Instant occurredAt
) {
}
