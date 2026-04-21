package com.hgi.healtharchive.domain.pathway;

import java.time.LocalDate;
import java.util.List;

public record TaskGenerationResult(
    String personaKey,
    int generated,
    int skippedDedup,
    int skippedStageFilter,
    int visibleCount,
    int mergedCount,
    int suppressedCount,
    List<GeneratedTask> tasks
) {
    // Backward-compatible constructor (pre-V54 callers)
    public TaskGenerationResult(String personaKey, int generated, int skippedDedup,
                                 int skippedStageFilter, List<GeneratedTask> tasks) {
        this(personaKey, generated, skippedDedup, skippedStageFilter,
             (int) tasks.stream().filter(t -> "VISIBLE".equals(t.displayStatus())).count(),
             (int) tasks.stream().filter(t -> "MERGED_CHILD".equals(t.displayStatus())).count(),
             (int) tasks.stream().filter(t -> "SUPPRESSED".equals(t.displayStatus())).count(),
             tasks);
    }

    public record GeneratedTask(
        Long taskId,
        String title,
        String taskType,
        LocalDate dueDate,
        String stageCode,
        String generationSource,
        String sourceRuleCode,
        String pathwayCode,
        String clinicalContextKey,
        String triggersRecalc,
        String displayStatus,
        String displayBundleCode,
        Long parentTaskId,
        Long careGapInstanceId
    ) {
        // Backward-compatible constructor (pre-V54 callers)
        public GeneratedTask(Long taskId, String title, String taskType,
                             String stageCode, String generationSource,
                             String pathwayCode, String triggersRecalc) {
            this(taskId, title, taskType, null, stageCode, generationSource,
                 null, pathwayCode, null, triggersRecalc, "VISIBLE", null, null, null);
        }

        // Backward-compatible constructor (V54 callers before careGapInstanceId)
        public GeneratedTask(Long taskId, String title, String taskType,
                             String stageCode, String generationSource,
                             String pathwayCode, String triggersRecalc,
                             String displayStatus, String displayBundleCode, Long parentTaskId) {
            this(taskId, title, taskType, null, stageCode, generationSource,
                 null, pathwayCode, null, triggersRecalc, displayStatus, displayBundleCode, parentTaskId, null);
        }
    }
}
