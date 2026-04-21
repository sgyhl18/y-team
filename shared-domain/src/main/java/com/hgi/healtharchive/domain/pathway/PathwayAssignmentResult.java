package com.hgi.healtharchive.domain.pathway;

import java.util.List;

public record PathwayAssignmentResult(
    String personaKey,
    String mainLayer,
    String primaryPathwayCode,
    List<String> secondaryPathwayCodes,
    List<EnrollmentInfo> enrollments,
    int totalActive,
    int newlyEnrolled,
    int exited,
    List<StageTransitionResult.TransitionDetail> stageTransitions
) {
    public record EnrollmentInfo(
        String pathwayCode,
        String pathwayName,
        String diseaseDomain,
        String currentStageCode,
        String currentStageName,
        String transitionMode,
        int pathwayPriority,
        String status,
        String entryReason
    ) {}
}
