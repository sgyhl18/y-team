package com.hgi.healtharchive.domain.bundle.event;

import java.time.Instant;

/**
 * Plan B S3 · Bundle 被 higher priority / B 合并压制为 SUPPRESSED 时发出。
 * 独立于 BundleCompleted(COMPLETED/CANCELLED/EXPIRED)。
 */
public record BundleSuppressed(
        Long bundleInstanceId,
        String personaKey,
        String bundleCode,
        Long suppressedByBundleId,
        String suppressedReason,
        Instant occurredAt
) {
}
