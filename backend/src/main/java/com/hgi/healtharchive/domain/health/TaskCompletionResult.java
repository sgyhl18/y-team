package com.hgi.healtharchive.domain.health;

import lombok.Data;

@Data
public class TaskCompletionResult {
    private Long taskId;
    private String taskName;
    private int pointsEarned;
    private String message;

    // BF-05 V51 fields
    private Boolean gapClosed;
    private String gapReEvalReason;
    private Double newHScore;
}
