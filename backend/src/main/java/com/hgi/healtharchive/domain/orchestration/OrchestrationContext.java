package com.hgi.healtharchive.domain.orchestration;

import com.hgi.healtharchive.domain.cfe.CfeFeatureResult;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineStratificationResult;

import java.util.*;
import java.util.stream.Collectors;

public class OrchestrationContext {

    private final String personId;
    private final String runId;

    private List<CfeFeatureResult> features = List.of();
    private Set<String> activeFeatureCodes = Set.of();
    private RuleEngineStratificationResult layerResult;
    private String primaryLayerCode;
    private Set<String> stratificationTags = Set.of();
    private Map<String, Object> gapResult;
    private Map<String, Object> pathwayResult;
    private Map<String, Object> taskResult;

    private String cfeStatus = "SKIPPED";
    private String stratStatus = "SKIPPED";
    private String gapStatus = "SKIPPED";
    private String pathwayStatus = "SKIPPED";
    private String taskStatus = "SKIPPED";
    private String errorMessage;

    public OrchestrationContext(String personId, String runId) {
        this.personId = personId;
        this.runId = runId;
    }

    public String personId() { return personId; }
    public String runId() { return runId; }

    public List<CfeFeatureResult> features() { return features; }
    public void setFeatures(List<CfeFeatureResult> features) {
        this.features = features;
        this.activeFeatureCodes = features.stream()
                .filter(f -> "TRUE".equals(f.getTruthState()))
                .map(CfeFeatureResult::getFeatureCode)
                .collect(Collectors.toSet());
    }

    public Set<String> activeFeatureCodes() { return activeFeatureCodes; }

    public boolean hasFeature(String featureCode) {
        return activeFeatureCodes.contains(featureCode);
    }

    public Optional<CfeFeatureResult> findFeature(String featureCode) {
        return features.stream()
                .filter(f -> featureCode.equals(f.getFeatureCode()))
                .findFirst();
    }

    public RuleEngineStratificationResult layerResult() { return layerResult; }
    public void setLayerResult(RuleEngineStratificationResult result) {
        this.layerResult = result;
        this.primaryLayerCode = result != null ? result.mainLayer() : null;
        this.stratificationTags = result != null
                ? result.allMatchedTags().stream()
                        .map(RuleEngineStratificationResult.TagMatch::value)
                        .filter(v -> v != null && !v.isBlank())
                        .collect(Collectors.toUnmodifiableSet())
                : Set.of();
    }

    public String primaryLayerCode() { return primaryLayerCode; }

    /**
     * 当前 persona 在本次 orchestration run 中被赋予的全部 stratification tags（去重）。
     * 由 PathwayAssignmentEngine 消费，用于 requires_strat_tag 判定。
     * v1.0 标签字典（frontend/rules/19-tag-dictionary-3h-v1.md）规定
     * seed 侧允许 legacy alias；JAR 侧做归一化匹配。
     */
    public Set<String> stratificationTags() { return stratificationTags; }

    public Map<String, Object> gapResult() { return gapResult; }
    public void setGapResult(Map<String, Object> result) { this.gapResult = result; }

    public Map<String, Object> pathwayResult() { return pathwayResult; }
    public void setPathwayResult(Map<String, Object> result) { this.pathwayResult = result; }

    public Map<String, Object> taskResult() { return taskResult; }
    public void setTaskResult(Map<String, Object> result) { this.taskResult = result; }

    public String cfeStatus() { return cfeStatus; }
    public void setCfeStatus(String s) { this.cfeStatus = s; }

    public String stratStatus() { return stratStatus; }
    public void setStratStatus(String s) { this.stratStatus = s; }

    public String gapStatus() { return gapStatus; }
    public void setGapStatus(String s) { this.gapStatus = s; }

    public String pathwayStatus() { return pathwayStatus; }
    public void setPathwayStatus(String s) { this.pathwayStatus = s; }

    public String taskStatus() { return taskStatus; }
    public void setTaskStatus(String s) { this.taskStatus = s; }

    public String errorMessage() { return errorMessage; }
    public void setErrorMessage(String msg) { this.errorMessage = msg; }
}
