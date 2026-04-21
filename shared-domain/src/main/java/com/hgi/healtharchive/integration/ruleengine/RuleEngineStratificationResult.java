package com.hgi.healtharchive.integration.ruleengine;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.ArrayList;
import java.util.List;

public record RuleEngineStratificationResult(
        String personaKey,
        String mainLayer,
        List<TagMatch> mainLayerDetail,
        List<TagMatch> audienceTags,
        List<TagMatch> diseaseProgramTags,
        List<TagMatch> episodeFlags,
        List<TagMatch> specialAccessFlags,
        String confidence,
        List<String> supportingFlags
) {

    public record TagMatch(
            String value,
            String label,
            String layerCode
    ) {}

    public List<TagMatch> allMatchedTags() {
        List<TagMatch> all = new ArrayList<>();
        all.addAll(mainLayerDetail);
        all.addAll(audienceTags);
        all.addAll(diseaseProgramTags);
        all.addAll(episodeFlags);
        all.addAll(specialAccessFlags);
        return all;
    }

    @JsonProperty("finalLayer")
    public String finalLayer() {
        return mainLayer;
    }

    @JsonProperty("matchedTags")
    public List<TagMatch> matchedTags() {
        return allMatchedTags();
    }
}
