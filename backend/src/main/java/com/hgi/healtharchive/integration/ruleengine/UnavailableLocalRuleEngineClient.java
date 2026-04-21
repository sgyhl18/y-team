package com.hgi.healtharchive.integration.ruleengine;

import java.util.Map;
import java.util.Set;

public class UnavailableLocalRuleEngineClient implements RuleEngineClient {

    private IllegalStateException unavailable() {
        return new IllegalStateException(
                "Local rule-engine client is not on the classpath. " +
                        "Use hgi.rule-engine.mode=remote or add the backend-local-bridge module.");
    }

    @Override public Map<String, Object> runFull(String personaKey, RuleEngineRequestContext context) { throw unavailable(); }
    @Override public Map<String, Boolean> evaluateIdentity(String personaKey, RuleEngineRequestContext context) { throw unavailable(); }
    @Override public Map<String, Boolean> evaluateClinical(String personaKey, RuleEngineRequestContext context) { throw unavailable(); }
    @Override public Set<String> getPresentDiseases(String personaKey, RuleEngineRequestContext context) { throw unavailable(); }
    @Override public RuleEngineStratificationResult stratify(String personaKey, RuleEngineRequestContext context) { throw unavailable(); }
    @Override public Map<String, Object> evaluateCareGap(String personaKey, RuleEngineRequestContext context) { throw unavailable(); }
    @Override public Map<String, Object> autoCloseForPersona(String personaKey, RuleEngineRequestContext context) { throw unavailable(); }
    @Override public com.hgi.healtharchive.domain.pathway.PathwayAssignmentResult assignPathway(String personaKey, RuleEngineRequestContext context) { throw unavailable(); }
    @Override public com.hgi.healtharchive.domain.pathway.TaskGenerationResult generateTasks(String personaKey, RuleEngineRequestContext context) { throw unavailable(); }
    @Override public Map<String, Object> recalculateHgi(String personaKey, RuleEngineRequestContext context) { throw unavailable(); }
}
