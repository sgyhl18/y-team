package com.hgi.healtharchive.domain.plan.event;

import java.time.Instant;

/**
 * Plan B S3 · Plan DRAFT → ACTIVE 后发出。
 * D3 拍板 · 补落 health_event_log(event_type=PLAN_ACTIVATED)。
 */
public record PlanActivated(
        Long planId,
        String personaKey,
        String planCode,
        Instant occurredAt
) {
}
