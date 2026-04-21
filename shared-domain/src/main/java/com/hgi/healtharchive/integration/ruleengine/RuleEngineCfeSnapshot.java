package com.hgi.healtharchive.integration.ruleengine;

import java.util.Map;

public record RuleEngineCfeSnapshot(
        String personaKey,
        Map<String, CfeFeatureValue> diseaseIdentity,
        Map<String, CfeFeatureValue> clinicalState,
        Map<String, CfeFeatureValue> episode,
        Map<String, CfeFeatureValue> careNeed,
        Map<String, CfeFeatureValue> access
) {
    public record CfeFeatureValue(
            String truthState,
            String confidence,
            String dataCompleteness,
            Number valueNum,
            String valueText
    ) {}
}
