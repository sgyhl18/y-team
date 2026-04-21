package com.hgi.healtharchive.domain.plan.event;

import java.time.Instant;

/**
 * Plan B S3 · Plan 进入终态时发出。
 * closeCode 覆盖 personal_action_plan.status 的三种终态:
 *   · COMPLETED(目标达成)
 *   · CANCELLED(主动取消)
 *   · TERMINATED(强制结束)
 * D3 拍板 · 补落 health_event_log(event_type=PLAN_CLOSED)。
 */
public record PlanClosed(
        Long planId,
        String personaKey,
        String planCode,
        String closeCode,
        String closeReasonText,
        Instant occurredAt
) {
}
