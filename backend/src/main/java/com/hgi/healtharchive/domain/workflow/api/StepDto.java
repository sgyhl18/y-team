package com.hgi.healtharchive.domain.workflow.api;

import com.hgi.healtharchive.domain.bundle.ActionBundleStepInstance;

import java.time.LocalDateTime;

/**
 * Bundle 详情里展开的单个 Step。
 */
public record StepDto(
        Long stepInstanceId,
        Long bundleInstanceId,
        Long planId,
        String stepCode,
        String status,
        LocalDateTime dueAt,
        LocalDateTime startedAt,
        LocalDateTime finishedAt,
        LocalDateTime skippedAt,
        String skippedReason,
        String escalatedToRole,
        LocalDateTime escalatedAt
) {
    public static StepDto from(ActionBundleStepInstance s) {
        return new StepDto(
                s.getStepInstanceId(),
                s.getBundleInstanceId(),
                s.getPlanId(),
                s.getStepCode(),
                s.getStatus(),
                s.getDueAt(),
                s.getStartedAt(),
                s.getFinishedAt(),
                s.getSkippedAt(),
                s.getSkippedReason(),
                s.getEscalatedToRole(),
                s.getEscalatedAt()
        );
    }
}
