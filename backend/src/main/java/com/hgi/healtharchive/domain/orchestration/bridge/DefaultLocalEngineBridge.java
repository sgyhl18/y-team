package com.hgi.healtharchive.domain.orchestration.bridge;

import com.hgi.healtharchive.domain.caregap.CareGapInstanceDto;
import com.hgi.healtharchive.domain.cfe.CfeFeatureDef;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResult;
import com.hgi.healtharchive.domain.hgi.HgiBatchRecalcLog;
import com.hgi.healtharchive.domain.hgi.HgiScore;
import com.hgi.healtharchive.domain.orchestration.*;
import com.hgi.healtharchive.domain.orchestration.caregap.CareGapEvaluationEngine;
import com.hgi.healtharchive.domain.orchestration.cfe.CfeEvaluationEngine;
import com.hgi.healtharchive.domain.orchestration.pathway.PathwayAssignmentEngine;
import com.hgi.healtharchive.domain.orchestration.stratification.StratificationEngine;
import com.hgi.healtharchive.domain.pathway.*;
import com.hgi.healtharchive.domain.port.CfePort;
import com.hgi.healtharchive.domain.port.ClinicalDataPort;
import com.hgi.healtharchive.domain.port.PathwayPort;
import com.hgi.healtharchive.domain.recommendation.ServiceRecommendationRule;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineCfeSnapshot;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineStratificationResult;
import com.hgi.healtharchive.integration.ruleengine.local.LocalEngineBridge;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class DefaultLocalEngineBridge implements LocalEngineBridge {

    private final ResidentEngineOrchestrationService orchestrator;
    private final CfeEvaluationEngine cfeEngine;
    private final StratificationEngine stratEngine;
    private final CareGapEvaluationEngine gapEngine;
    private final PathwayAssignmentEngine pathwayEngine;
    private final CfePort cfePort;
    private final ClinicalDataPort clinicalDataPort;
    private final PathwayPort pathwayPort;

    @Override
    public Map<String, Object> runFull(String personaKey) {
        OrchestrationResult result = orchestrator.orchestrate(OrchestrationTrigger.of(personaKey, "PIPELINE_DEBUG"));
        return result.toMap();
    }

    @Override
    public Map<String, Boolean> evaluateIdentity(String personaKey) {
        return cfeEngine.evaluateIdentity(personaKey);
    }

    @Override
    public Map<String, Boolean> evaluateClinical(String personaKey) {
        return cfeEngine.evaluateClinical(personaKey);
    }

    @Override
    public Set<String> getPresentDiseases(String personaKey) {
        return cfeEngine.getPresentDiseases(personaKey);
    }

    @Override
    public RuleEngineStratificationResult stratify(String personaKey) {
        List<CfeFeatureResult> features = cfePort.findResultsByPersona(personaKey);
        if (features.isEmpty()) {
            features = cfeEngine.evaluate(personaKey, UUID.randomUUID().toString());
        }
        return stratEngine.stratify(personaKey, features);
    }

    @Override
    public Map<String, Object> evaluateCareGap(String personaKey) {
        OrchestrationContext ctx = buildContext(personaKey);
        return gapEngine.evaluate(personaKey, ctx);
    }

    @Override
    public PathwayAssignmentResult assignPathways(String personaKey) {
        OrchestrationContext ctx = buildContext(personaKey);
        return pathwayEngine.assignPathways(personaKey, ctx);
    }

    @Override
    public TaskGenerationResult generateTasks(String personaKey) {
        OrchestrationContext ctx = buildContext(personaKey);
        return pathwayEngine.generateTasks(personaKey, ctx);
    }

    @Override
    public RuleEngineCfeSnapshot buildCfeSnapshot(String personaKey) {
        List<CfeFeatureResult> results = cfePort.findResultsByPersona(personaKey);
        List<CfeFeatureDef> defs = cfePort.findAllEnabledDefs();
        Map<String, String> roleByCode = defs.stream()
                .collect(Collectors.toMap(CfeFeatureDef::getFeatureCode, d -> d.getSemanticRole() != null ? d.getSemanticRole() : "OTHER"));

        Map<String, RuleEngineCfeSnapshot.CfeFeatureValue> diseaseIdentity = new LinkedHashMap<>();
        Map<String, RuleEngineCfeSnapshot.CfeFeatureValue> clinicalState = new LinkedHashMap<>();
        Map<String, RuleEngineCfeSnapshot.CfeFeatureValue> episode = new LinkedHashMap<>();
        Map<String, RuleEngineCfeSnapshot.CfeFeatureValue> careNeed = new LinkedHashMap<>();
        Map<String, RuleEngineCfeSnapshot.CfeFeatureValue> access = new LinkedHashMap<>();

        for (CfeFeatureResult r : results) {
            var value = new RuleEngineCfeSnapshot.CfeFeatureValue(
                    r.getTruthState(), r.getConfidence(), r.getDataCompleteness(),
                    r.getValueNum(), r.getValueText());
            String role = roleByCode.getOrDefault(r.getFeatureCode(), "OTHER");
            switch (role) {
                case "DISEASE_IDENTITY" -> diseaseIdentity.put(r.getFeatureCode(), value);
                case "CLINICAL_STATE" -> clinicalState.put(r.getFeatureCode(), value);
                case "EPISODE" -> episode.put(r.getFeatureCode(), value);
                case "CARE_NEED" -> careNeed.put(r.getFeatureCode(), value);
                case "ACCESS" -> access.put(r.getFeatureCode(), value);
                default -> clinicalState.put(r.getFeatureCode(), value);
            }
        }

        return new RuleEngineCfeSnapshot(personaKey, diseaseIdentity, clinicalState, episode, careNeed, access);
    }

    @Override
    public List<PathwayEnrollment> getActiveEnrollments(String personaKey) {
        return pathwayPort.findActiveEnrollmentsByPersona(personaKey);
    }

    @Override
    public List<PathwayEnrollmentHistory> getPathwayHistory(String personaKey, String pathwayCode) {
        return pathwayPort.findHistoryByPersonaAndPathway(personaKey, pathwayCode);
    }

    @Override
    public StageTransitionResult evaluateStageTransitions(String personaKey) {
        return pathwayEngine.evaluateStageTransitions(personaKey);
    }

    @Override
    public CareGapInstanceDto closeCareGapInstance(Long id, Map<String, String> body) {
        return gapEngine.closeCareGapInstance(id, body);
    }

    @Override
    public CareGapInstanceDto exemptCareGapInstance(Long id, Map<String, String> body) {
        return gapEngine.exemptCareGapInstance(id, body);
    }

    @Override
    public CareGapInstanceDto waiveCareGapInstance(Long id, Map<String, String> body) {
        return gapEngine.waiveCareGapInstance(id, body);
    }

    @Override
    public CareGapInstanceDto addCareGapEvidence(Long id, Map<String, String> body) {
        return gapEngine.addCareGapEvidence(id, body);
    }

    @Override
    public int checkAndTransitionOverdue() {
        return gapEngine.checkAndTransitionOverdue();
    }

    @Override
    public int evaluateAllCareGaps() {
        return gapEngine.evaluateAllCareGaps();
    }

    @Override
    public int autoCloseEligibleCareGaps() {
        return gapEngine.autoCloseEligibleCareGaps();
    }

    @Override
    public int autoCloseForPersona(String personaKey) {
        return gapEngine.autoCloseForPersona(personaKey);
    }

    @Override
    public int reEvaluatePendingTriggers() {
        return gapEngine.reEvaluatePendingTriggers();
    }

    @Override
    public TaskGapReEvalResult reEvaluateGapAfterTaskCompletion(Long careGapInstanceId, String semanticType) {
        Map<String, String> body = Map.of("conditionKey", "TASK_COMPLETED:" + semanticType);
        gapEngine.closeCareGapInstance(careGapInstanceId, body);
        return new TaskGapReEvalResult(true, "CLOSED_BY_TASK:" + semanticType);
    }

    @Override
    public Map<String, Object> getOverview(String personaKey) {
        Map<String, Object> overview = new LinkedHashMap<>();
        List<CfeFeatureResult> features = cfePort.findResultsByPersona(personaKey);
        RuleEngineStratificationResult layer = stratEngine.stratify(personaKey, features);

        overview.put("personaKey", personaKey);
        overview.put("mainLayer", layer.mainLayer());
        overview.put("layerName", layerName(layer.mainLayer()));
        overview.put("diseaseTags", layer.diseaseProgramTags());
        overview.put("activeFeatureCount", features.stream().filter(f -> "TRUE".equals(f.getTruthState())).count());
        overview.put("computedAt", java.time.LocalDateTime.now().toString());
        return overview;
    }

    @Override
    public Map<String, Object> getGuarantee(String personaKey) {
        Map<String, Object> guarantee = new LinkedHashMap<>();
        guarantee.put("personaKey", personaKey);
        guarantee.put("computedAt", java.time.LocalDateTime.now().toString());
        return guarantee;
    }

    @Override
    public Map<String, Object> getRadar(String personaKey) {
        Map<String, Object> radar = new LinkedHashMap<>();
        radar.put("personaKey", personaKey);
        radar.put("computedAt", java.time.LocalDateTime.now().toString());
        return radar;
    }

    @Override
    public HgiScore recalculateHgi(String personaKey) {
        log.info("[HGI] recalculateHgi not yet fully implemented for {}", personaKey);
        return null;
    }

    @Override
    public HgiBatchRecalcLog runHgiBatchRecalc(String triggeredBy) {
        log.info("[HGI] runHgiBatchRecalc not yet fully implemented, triggered by {}", triggeredBy);
        return null;
    }

    @Override
    public List<HgiBatchRecalcLog> getRecentHgiBatchLogs() {
        return List.of();
    }

    @Override
    public List<ServiceRecommendationRule> getRecommendations(String personaKey) {
        return pathwayPort.findAllRulesOrdered();
    }

    private OrchestrationContext buildContext(String personaKey) {
        OrchestrationContext ctx = new OrchestrationContext(personaKey, UUID.randomUUID().toString());
        List<CfeFeatureResult> features = cfePort.findResultsByPersona(personaKey);
        if (features.isEmpty()) {
            features = cfeEngine.evaluate(personaKey, ctx.runId());
        }
        ctx.setFeatures(features);
        RuleEngineStratificationResult layer = stratEngine.stratify(personaKey, features);
        ctx.setLayerResult(layer);
        return ctx;
    }

    private String layerName(String layer) {
        return switch (layer) {
            case "L0" -> "健康人群";
            case "L1" -> "亚健康/高风险";
            case "L2" -> "慢病稳定";
            case "L3" -> "慢病强化管理";
            case "L4" -> "急性/重大治疗";
            case "L5" -> "功能照护";
            default -> layer;
        };
    }
}
