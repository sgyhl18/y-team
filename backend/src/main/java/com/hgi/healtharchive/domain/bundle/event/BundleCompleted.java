package com.hgi.healtharchive.domain.bundle.event;

import java.time.Instant;

/**
 * Plan B S3 · Bundle 进入非 SUPPRESSED 终态时发出。
 * closeCode 覆盖 action_bundle_instance.status 的三种终态:
 *   · COMPLETED(全部 step 完成)
 *   · CANCELLED(手动取消)
 *   · EXPIRED(SLA 超期)
 * SUPPRESSED 走独立 BundleSuppressed 事件。
 */
public record BundleCompleted(
        Long bundleInstanceId,
        Long planId,
        String personaKey,
        String bundleCode,
        String closeCode,
        Instant occurredAt
) {
}
