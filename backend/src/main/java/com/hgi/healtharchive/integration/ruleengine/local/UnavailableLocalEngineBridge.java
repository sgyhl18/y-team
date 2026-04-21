package com.hgi.healtharchive.integration.ruleengine.local;

import com.hgi.healtharchive.domain.caregap.CareGapInstanceDto;
import com.hgi.healtharchive.domain.hgi.HgiBatchRecalcLog;
import com.hgi.healtharchive.domain.hgi.HgiScore;
import com.hgi.healtharchive.domain.pathway.PathwayAssignmentResult;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollment;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollmentHistory;
import com.hgi.healtharchive.domain.pathway.StageTransitionResult;
import com.hgi.healtharchive.domain.pathway.TaskGenerationResult;
import com.hgi.healtharchive.domain.recommendation.ServiceRecommendationRule;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineCfeSnapshot;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineStratificationResult;

import java.util.List;
import java.util.Map;
import java.util.Set;

public class UnavailableLocalEngineBridge implements LocalEngineBridge {

    private IllegalStateException unavailable() {
        return new IllegalStateException(
                "Local rule-engine bridge is not on the classpath. " +
                        "Use hgi.rule-engine.mode=remote or add the backend-local-bridge module.");
    }

    @Override public Map<String, Object> runFull(String personaKey) { throw unavailable(); }
    @Override public Map<String, Boolean> evaluateIdentity(String personaKey) { throw unavailable(); }
    @Override public Map<String, Boolean> evaluateClinical(String personaKey) { throw unavailable(); }
    @Override public Set<String> getPresentDiseases(String personaKey) { throw unavailable(); }
    @Override public RuleEngineStratificationResult stratify(String personaKey) { throw unavailable(); }
    @Override public Map<String, Object> evaluateCareGap(String personaKey) { throw unavailable(); }
    @Override public PathwayAssignmentResult assignPathways(String personaKey) { throw unavailable(); }
    @Override public TaskGenerationResult generateTasks(String personaKey) { throw unavailable(); }
    @Override public RuleEngineCfeSnapshot buildCfeSnapshot(String personaKey) { throw unavailable(); }
    @Override public List<PathwayEnrollment> getActiveEnrollments(String personaKey) { throw unavailable(); }
    @Override public List<PathwayEnrollmentHistory> getPathwayHistory(String personaKey, String pathwayCode) { throw unavailable(); }
    @Override public StageTransitionResult evaluateStageTransitions(String personaKey) { throw unavailable(); }
    @Override public CareGapInstanceDto closeCareGapInstance(Long id, Map<String, String> body) { throw unavailable(); }
    @Override public CareGapInstanceDto exemptCareGapInstance(Long id, Map<String, String> body) { throw unavailable(); }
    @Override public CareGapInstanceDto waiveCareGapInstance(Long id, Map<String, String> body) { throw unavailable(); }
    @Override public CareGapInstanceDto addCareGapEvidence(Long id, Map<String, String> body) { throw unavailable(); }
    @Override public int checkAndTransitionOverdue() { throw unavailable(); }
    @Override public int evaluateAllCareGaps() { throw unavailable(); }
    @Override public int autoCloseEligibleCareGaps() { throw unavailable(); }
    @Override public int autoCloseForPersona(String personaKey) { throw unavailable(); }
    @Override public int reEvaluatePendingTriggers() { throw unavailable(); }
    @Override public TaskGapReEvalResult reEvaluateGapAfterTaskCompletion(Long careGapInstanceId, String semanticType) { throw unavailable(); }
    @Override public Map<String, Object> getOverview(String personaKey) { throw unavailable(); }
    @Override public Map<String, Object> getGuarantee(String personaKey) { throw unavailable(); }
    @Override public Map<String, Object> getRadar(String personaKey) { throw unavailable(); }
    @Override public HgiScore recalculateHgi(String personaKey) { throw unavailable(); }
    @Override public HgiBatchRecalcLog runHgiBatchRecalc(String triggeredBy) { throw unavailable(); }
    @Override public List<HgiBatchRecalcLog> getRecentHgiBatchLogs() { throw unavailable(); }
    @Override public List<ServiceRecommendationRule> getRecommendations(String personaKey) { throw unavailable(); }
}
