package com.hgi.healtharchive.domain.workflow.api;

/**
 * Plan detail 里每个 Bundle 展示的 Step 进度计数。
 * 前端画 Bundle 进度条直接用,不用再 fetch Step 列表。
 */
public record StepSummaryCountsDto(
        int total,
        int done,
        int todo,
        int skipped
) {
    public static StepSummaryCountsDto empty() {
        return new StepSummaryCountsDto(0, 0, 0, 0);
    }
}
