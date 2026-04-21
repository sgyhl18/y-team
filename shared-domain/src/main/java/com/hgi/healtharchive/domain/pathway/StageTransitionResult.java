package com.hgi.healtharchive.domain.pathway;

import java.util.List;

public record StageTransitionResult(
        String personaKey,
        List<TransitionDetail> transitions,
        int totalEvaluated,
        int transitioned
) {
    public record TransitionDetail(
            String pathwayCode,
            String fromStageCode,
            String toStageCode,
            String fromStageName,
            String toStageName,
            String reason // STAGE_ADVANCE or STAGE_REGRESS
    ) {}
}
