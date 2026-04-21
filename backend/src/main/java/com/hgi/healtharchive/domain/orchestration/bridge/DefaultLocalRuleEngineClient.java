package com.hgi.healtharchive.domain.orchestration.bridge;

import com.hgi.healtharchive.domain.pathway.PathwayAssignmentResult;
import com.hgi.healtharchive.domain.pathway.TaskGenerationResult;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineClient;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineRequestContext;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineStratificationResult;
import com.hgi.healtharchive.integration.ruleengine.local.LocalEngineBridge;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.Set;

@Component
@Qualifier("localRuleEngineClient")
@RequiredArgsConstructor
public class DefaultLocalRuleEngineClient implements RuleEngineClient {

    private final LocalEngineBridge bridge;

    @Override
    public Map<String, Object> runFull(String personaKey, RuleEngineRequestContext context) {
        return bridge.runFull(personaKey);
    }

    @Override
    public Map<String, Boolean> evaluateIdentity(String personaKey, RuleEngineRequestContext context) {
        return bridge.evaluateIdentity(personaKey);
    }

    @Override
    public Map<String, Boolean> evaluateClinical(String personaKey, RuleEngineRequestContext context) {
        return bridge.evaluateClinical(personaKey);
    }

    @Override
    public Set<String> getPresentDiseases(String personaKey, RuleEngineRequestContext context) {
        return bridge.getPresentDiseases(personaKey);
    }

    @Override
    public RuleEngineStratificationResult stratify(String personaKey, RuleEngineRequestContext context) {
        return bridge.stratify(personaKey);
    }

    @Override
    public Map<String, Object> evaluateCareGap(String personaKey, RuleEngineRequestContext context) {
        return bridge.evaluateCareGap(personaKey);
    }

    @Override
    public Map<String, Object> autoCloseForPersona(String personaKey, RuleEngineRequestContext context) {
        int closed = bridge.autoCloseForPersona(personaKey);
        return Map.of("closed", closed);
    }

    @Override
    public PathwayAssignmentResult assignPathway(String personaKey, RuleEngineRequestContext context) {
        return bridge.assignPathways(personaKey);
    }

    @Override
    public TaskGenerationResult generateTasks(String personaKey, RuleEngineRequestContext context) {
        return bridge.generateTasks(personaKey);
    }

    @Override
    public Map<String, Object> recalculateHgi(String personaKey, RuleEngineRequestContext context) {
        bridge.recalculateHgi(personaKey);
        return Map.of("personaKey", personaKey, "status", "NOT_FULLY_IMPLEMENTED");
    }
}
