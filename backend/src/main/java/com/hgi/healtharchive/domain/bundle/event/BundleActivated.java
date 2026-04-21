package com.hgi.healtharchive.domain.bundle.event;

import java.time.Instant;

/**
 * Plan B S3 · Bundle PROPOSED → ACTIVE(挂到 Plan)时发出。
 */
public record BundleActivated(
        Long bundleInstanceId,
        Long planId,
        String personaKey,
        String bundleCode,
        Instant occurredAt
) {
}
