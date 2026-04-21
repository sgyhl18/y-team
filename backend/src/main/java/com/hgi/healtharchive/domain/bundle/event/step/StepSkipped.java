package com.hgi.healtharchive.domain.bundle.event.step;

import java.time.Instant;

/**
 * Plan B S3 · Step TODO/IN_PROGRESS → SKIPPED 时发出。
 */
public record StepSkipped(
        Long stepInstanceId,
        Long bundleInstanceId,
        String stepCode,
        String personaKey,
        String skippedReason,
        Instant occurredAt
) {
}
