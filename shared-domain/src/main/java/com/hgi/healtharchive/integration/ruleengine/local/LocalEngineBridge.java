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

public interface LocalEngineBridge {

    Map<String, Object> runFull(String personaKey);

    Map<String, Boolean> evaluateIdentity(String personaKey);

    Map<String, Boolean> evaluateClinical(String personaKey);

    Set<String> getPresentDiseases(String personaKey);

    RuleEngineStratificationResult stratify(String personaKey);

    Map<String, Object> evaluateCareGap(String personaKey);

    PathwayAssignmentResult assignPathways(String personaKey);

    TaskGenerationResult generateTasks(String personaKey);

    RuleEngineCfeSnapshot buildCfeSnapshot(String personaKey);

    List<PathwayEnrollment> getActiveEnrollments(String personaKey);

    List<PathwayEnrollmentHistory> getPathwayHistory(String personaKey, String pathwayCode);

    StageTransitionResult evaluateStageTransitions(String personaKey);

    CareGapInstanceDto closeCareGapInstance(Long id, Map<String, String> body);

    CareGapInstanceDto exemptCareGapInstance(Long id, Map<String, String> body);

    CareGapInstanceDto waiveCareGapInstance(Long id, Map<String, String> body);

    CareGapInstanceDto addCareGapEvidence(Long id, Map<String, String> body);

    int checkAndTransitionOverdue();

    int evaluateAllCareGaps();

    int autoCloseEligibleCareGaps();

    int autoCloseForPersona(String personaKey);

    int reEvaluatePendingTriggers();

    TaskGapReEvalResult reEvaluateGapAfterTaskCompletion(Long careGapInstanceId, String semanticType);

    Map<String, Object> getOverview(String personaKey);

    Map<String, Object> getGuarantee(String personaKey);

    Map<String, Object> getRadar(String personaKey);

    HgiScore recalculateHgi(String personaKey);

    HgiBatchRecalcLog runHgiBatchRecalc(String triggeredBy);

    List<HgiBatchRecalcLog> getRecentHgiBatchLogs();

    List<ServiceRecommendationRule> getRecommendations(String personaKey);

    record TaskGapReEvalResult(boolean closed, String reason) {}
}
