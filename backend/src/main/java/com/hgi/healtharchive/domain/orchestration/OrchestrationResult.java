package com.hgi.healtharchive.domain.orchestration;

import java.util.LinkedHashMap;
import java.util.Map;

public record OrchestrationResult(
        String personId,
        String runId,
        String cfeStatus,
        String stratStatus,
        String gapStatus,
        String pathwayStatus,
        String taskStatus,
        String errorMessage,
        Map<String, Object> cfe,
        Map<String, Object> stratification,
        Map<String, Object> careGap,
        Map<String, Object> pathway,
        Map<String, Object> taskGeneration
) {
    public static OrchestrationResult from(OrchestrationContext ctx) {
        Map<String, Object> cfeMap = new LinkedHashMap<>();
        ctx.features().forEach(f -> cfeMap.put(f.getFeatureCode(), Map.of(
                "truthState", f.getTruthState(),
                "confidence", f.getConfidence() != null ? f.getConfidence() : "UNKNOWN",
                "dataCompleteness", f.getDataCompleteness() != null ? f.getDataCompleteness() : "INSUFFICIENT"
        )));

        Map<String, Object> stratMap = new LinkedHashMap<>();
        if (ctx.layerResult() != null) {
            stratMap.put("mainLayer", ctx.layerResult().mainLayer());
            stratMap.put("confidence", ctx.layerResult().confidence());
            stratMap.put("matchedTags", ctx.layerResult().allMatchedTags());
        }

        return new OrchestrationResult(
                ctx.personId(), ctx.runId(),
                ctx.cfeStatus(), ctx.stratStatus(), ctx.gapStatus(),
                ctx.pathwayStatus(), ctx.taskStatus(), ctx.errorMessage(),
                cfeMap, stratMap,
                ctx.gapResult() != null ? ctx.gapResult() : Map.of(),
                ctx.pathwayResult() != null ? ctx.pathwayResult() : Map.of(),
                ctx.taskResult() != null ? ctx.taskResult() : Map.of()
        );
    }

    public Map<String, Object> toMap() {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("personId", personId);
        map.put("runId", runId);
        map.put("cfe", cfe);
        map.put("stratification", stratification);
        map.put("careGap", careGap);
        map.put("pathway", pathway);
        map.put("taskGeneration", taskGeneration);
        return map;
    }
}
