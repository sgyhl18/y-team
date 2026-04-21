package com.hgi.healtharchive.domain.workflow.api;

import com.hgi.healtharchive.domain.bundle.ActionBundleInstance;

import java.time.LocalDateTime;

/**
 * Plan detail 里的 Bundle 概要 + step 进度计数。
 * 不展开 Step 列表(单独查 {@code GET /bundles/{id}} 拿明细)。
 */
public record BundleSummaryDto(
        Long bundleInstanceId,
        String bundleCode,
        String status,
        Integer priorityScore,
        LocalDateTime completeDueAt,
        Integer completionProgressPct,
        StepSummaryCountsDto stepSummary
) {
    public static BundleSummaryDto from(ActionBundleInstance b, StepSummaryCountsDto steps) {
        return new BundleSummaryDto(
                b.getBundleInstanceId(),
                b.getBundleCode(),
                b.getStatus(),
                b.getPriorityScore(),
                b.getCompleteDueAt(),
                b.getCompletionProgressPct(),
                steps != null ? steps : StepSummaryCountsDto.empty()
        );
    }
}
