package com.hgi.healtharchive.integration.ruleengine;

import com.hgi.healtharchive.domain.pathway.PathwayAssignmentResult;
import com.hgi.healtharchive.domain.pathway.TaskGenerationResult;

import java.util.Map;
import java.util.Set;

public interface RuleEngineClient {

    Map<String, Object> runFull(String personaKey, RuleEngineRequestContext context);

    Map<String, Boolean> evaluateIdentity(String personaKey, RuleEngineRequestContext context);

    Map<String, Boolean> evaluateClinical(String personaKey, RuleEngineRequestContext context);

    Set<String> getPresentDiseases(String personaKey, RuleEngineRequestContext context);

    RuleEngineStratificationResult stratify(String personaKey, RuleEngineRequestContext context);

    Map<String, Object> evaluateCareGap(String personaKey, RuleEngineRequestContext context);

    Map<String, Object> autoCloseForPersona(String personaKey, RuleEngineRequestContext context);

    PathwayAssignmentResult assignPathway(String personaKey, RuleEngineRequestContext context);

    TaskGenerationResult generateTasks(String personaKey, RuleEngineRequestContext context);

    Map<String, Object> recalculateHgi(String personaKey, RuleEngineRequestContext context);
}
