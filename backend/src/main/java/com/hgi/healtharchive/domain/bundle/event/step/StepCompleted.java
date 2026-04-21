package com.hgi.healtharchive.domain.bundle.event.step;

import java.time.Instant;

/**
 * Plan B S3 · Step TODO/IN_PROGRESS → DONE 时发出。
 */
public record StepCompleted(
        Long stepInstanceId,
        Long bundleInstanceId,
        String stepCode,
        String personaKey,
        Instant occurredAt
) {
}
