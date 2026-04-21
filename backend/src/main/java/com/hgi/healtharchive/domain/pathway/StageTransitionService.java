package com.hgi.healtharchive.domain.pathway;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResult;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResultRepository;
import com.hgi.healtharchive.domain.hgi.HgiScore;
import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import com.hgi.healtharchive.infrastructure.event.PathwayStageChangedEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class StageTransitionService {

    private static final Set<String> TRUE_STATES = Set.of("TRUE", "YES", "POSITIVE", "PRESENT");
    private static final Set<String> SUPPORTED_STRAT_TAGS = Set.of("N04_ltc_threshold", "V05_stroke_rehab");

    private final PathwayEnrollmentRepository enrollmentRepository;
    private final PathwayEnrollmentHistoryRepository historyRepository;
    private final PathwayStageDefRepository stageRepository;
    private final PathwayDefRepository pathwayDefRepository;
    private final CfeFeatureResultRepository cfeFeatureResultRepository;
    private final HgiScoreRepository hgiScoreRepository;
    private final ObjectMapper objectMapper;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    public StageTransitionResult evaluateTransitions(String personaKey) {
        return evaluateTransitions(personaKey, "AUTO", null);
    }

    @Transactional
    public StageTransitionResult evaluateTransitions(String personaKey, String triggerSource, String chainId) {
        List<PathwayEnrollment> enrollments = enrollmentRepository.findByPersonaKeyAndStatus(personaKey, "ACTIVE");
        List<StageTransitionResult.TransitionDetail> transitions = new ArrayList<>();
        PersonaSignals signals = loadSignals(personaKey);

        for (PathwayEnrollment enrollment : enrollments) {
            Optional<StageTransitionResult.TransitionDetail> detail = evaluateEnrollment(enrollment, signals, triggerSource, chainId);
            detail.ifPresent(transitions::add);
        }

        return new StageTransitionResult(personaKey, transitions, enrollments.size(), transitions.size());
    }

    private Optional<StageTransitionResult.TransitionDetail> evaluateEnrollment(PathwayEnrollment enrollment,
                                                                                PersonaSignals signals,
                                                                                String triggerSource,
                                                                                String chainId) {
        List<PathwayStageDef> activeStages = stageRepository.findByPathwayCodeOrderByStageOrderAsc(enrollment.getPathwayCode()).stream()
                .filter(stage -> "ACTIVE".equalsIgnoreCase(stage.getTransitionMode()))
                .toList();
        if (activeStages.isEmpty()) {
            return Optional.empty();
        }

        PathwayStageDef currentStage = stageRepository.findByStageCode(enrollment.getCurrentStageCode()).orElse(null);
        PathwayStageDef matchedStage = activeStages.stream()
                .filter(stage -> matchesCriteria(stage, enrollment, currentStage, signals))
                .max(Comparator.comparing(PathwayStageDef::getStageOrder))
                .orElse(currentStage != null ? currentStage : activeStages.get(0));

        enrollment.setLastEvaluatedAt(LocalDateTime.now());

        if (currentStage == null || matchedStage == null || matchedStage.getStageCode().equals(enrollment.getCurrentStageCode())) {
            enrollmentRepository.save(enrollment);
            return Optional.empty();
        }

        String reason = matchedStage.getStageOrder() >= currentStage.getStageOrder()
                ? "STAGE_ADVANCE"
                : "STAGE_REGRESS";

        String fromStageCode = enrollment.getCurrentStageCode();
        enrollment.setCurrentStageCode(matchedStage.getStageCode());
        enrollment.setStageChangeCount((enrollment.getStageChangeCount() != null ? enrollment.getStageChangeCount() : 0) + 1);
        enrollment.setLastStageChangeAt(LocalDateTime.now());
        enrollmentRepository.save(enrollment);

        PathwayEnrollmentHistory history = PathwayEnrollmentHistory.builder()
                .personaKey(enrollment.getPersonaKey())
                .pathwayCode(enrollment.getPathwayCode())
                .fromStageCode(fromStageCode)
                .toStageCode(matchedStage.getStageCode())
                .fromStatus("ACTIVE")
                .toStatus("ACTIVE")
                .changeReason(reason)
                .changeDetailJson(buildChangeDetailJson(signals))
                .build();
        historyRepository.save(history);

        String pathwayName = pathwayDefRepository.findByPathwayCode(enrollment.getPathwayCode())
                .map(PathwayDef::getPathwayName)
                .orElse(enrollment.getPathwayCode());
        eventPublisher.publishEvent(new PathwayStageChangedEvent(
                enrollment.getPersonaKey(),
                triggerSource,
                chainId,
                enrollment.getId(),
                enrollment.getPathwayCode(),
                pathwayName,
                fromStageCode,
                matchedStage.getStageCode(),
                matchedStage.getStageName(),
                reason
        ));

        return Optional.of(new StageTransitionResult.TransitionDetail(
                enrollment.getPathwayCode(),
                fromStageCode,
                matchedStage.getStageCode(),
                currentStage.getStageName(),
                matchedStage.getStageName(),
                reason
        ));
    }

    private boolean matchesCriteria(PathwayStageDef stage,
                                    PathwayEnrollment enrollment,
                                    PathwayStageDef currentStage,
                                    PersonaSignals signals) {
        JsonNode criteria = readJson(stage.getEntryCriteriaJson());
        if (criteria == null || criteria.isNull() || criteria.isEmpty()) {
            return false;
        }
        if (criteria.path("default").asBoolean(false)) {
            return true;
        }
        if (criteria.has("requires_cfe") && !allRequiredFeaturesMatch(criteria.get("requires_cfe"), enrollment, currentStage, signals)) {
            return false;
        }
        if (criteria.has("requires_strat_tag") && !anyRequiredStratTagMatch(criteria.get("requires_strat_tag"), signals)) {
            return false;
        }
        if (criteria.has("requires_layer") && !requiredLayerMatches(criteria.get("requires_layer"), signals.layerCode())) {
            return false;
        }
        return true;
    }

    private boolean allRequiredFeaturesMatch(JsonNode featuresNode,
                                             PathwayEnrollment enrollment,
                                             PathwayStageDef currentStage,
                                             PersonaSignals signals) {
        if (featuresNode == null || !featuresNode.isArray()) {
            return false;
        }
        for (JsonNode featureNode : featuresNode) {
            String featureCode = featureNode.asText(null);
            if (featureCode == null || featureCode.isBlank()) {
                return false;
            }
            if (!featureMatches(featureCode, enrollment, currentStage, signals)) {
                return false;
            }
        }
        return true;
    }

    private boolean featureMatches(String featureCode,
                                   PathwayEnrollment enrollment,
                                   PathwayStageDef currentStage,
                                   PersonaSignals signals) {
        Boolean cfeTruth = signals.cfeTruthMap().get(featureCode);
        if (cfeTruth != null) {
            return cfeTruth;
        }
        if (signals.entryFeatures().contains(featureCode)) {
            return true;
        }
        if ("CBVD_PRESENT".equals(featureCode) && "PW_STROKE".equals(enrollment.getPathwayCode())) {
            return true;
        }
        if (currentStage == null) {
            return false;
        }

        String stageCode = currentStage.getStageCode();
        if (featureCode.endsWith("_UNCONTROLLED") && stageCode.endsWith("INTENSIFIED")) {
            return stageMatchesFeatureDomain(stageCode, featureCode);
        }
        if (featureCode.endsWith("_CONTROLLED")
                && (stageCode.endsWith("STABLE") || stageCode.endsWith("MAINTENANCE") || stageCode.endsWith("GRADUATED"))) {
            return stageMatchesFeatureDomain(stageCode, featureCode);
        }
        return false;
    }

    private boolean stageMatchesFeatureDomain(String stageCode, String featureCode) {
        if (stageCode == null || featureCode == null) {
            return false;
        }
        if (stageCode.contains("PW_HTN_")) {
            return featureCode.startsWith("HTN_");
        }
        if (stageCode.contains("PW_DM_")) {
            return featureCode.startsWith("DM_");
        }
        if (stageCode.contains("PW_STROKE_")) {
            return featureCode.startsWith("CBVD_");
        }
        return false;
    }

    private boolean anyRequiredStratTagMatch(JsonNode tagsNode, PersonaSignals signals) {
        if (tagsNode == null || !tagsNode.isArray()) {
            return false;
        }
        for (JsonNode tagNode : tagsNode) {
            String tag = tagNode.asText(null);
            if (tag == null || tag.isBlank()) {
                continue;
            }
            if (signals.stratTags().contains(tag)) {
                return true;
            }
            // TRANSITIONAL: repo currently lacks persona->strat tag instance table; use latest L5 layer as minimal local proxy.
            if (SUPPORTED_STRAT_TAGS.contains(tag) && "L5".equals(signals.layerCode())) {
                return true;
            }
        }
        return false;
    }

    private boolean requiredLayerMatches(JsonNode layersNode, String layerCode) {
        if (layersNode == null || !layersNode.isArray() || layerCode == null || layerCode.isBlank()) {
            return false;
        }
        for (JsonNode node : layersNode) {
            if (layerCode.equals(node.asText())) {
                return true;
            }
        }
        return false;
    }

    private PersonaSignals loadSignals(String personaKey) {
        Map<String, Boolean> cfeTruthMap = new HashMap<>();
        for (CfeFeatureResult result : cfeFeatureResultRepository.findByPersonaKey(personaKey)) {
            cfeTruthMap.put(result.getFeatureCode(), TRUE_STATES.contains(normalize(result.getTruthState())));
        }

        Set<String> entryFeatures = new HashSet<>();
        String fallbackLayer = null;
        List<PathwayEnrollment> enrollments = enrollmentRepository.findByPersonaKey(personaKey);
        for (PathwayEnrollment enrollment : enrollments) {
            JsonNode entryReason = readJson(enrollment.getEntryReasonJson());
            if (entryReason == null) {
                continue;
            }
            if (entryReason.has("features") && entryReason.get("features").isArray()) {
                entryReason.get("features").forEach(node -> entryFeatures.add(node.asText()));
            }
            if (fallbackLayer == null && entryReason.has("layer")) {
                fallbackLayer = entryReason.get("layer").asText(null);
            }
        }

        HgiScore latestScore = hgiScoreRepository.findTopByPersonaKeyOrderByCalculatedAtDesc(personaKey).orElse(null);
        String layerCode = latestScore != null && latestScore.getLayerCode() != null && !latestScore.getLayerCode().isBlank()
                ? latestScore.getLayerCode()
                : fallbackLayer;

        return new PersonaSignals(cfeTruthMap, entryFeatures, Set.of(), layerCode);
    }

    private String buildChangeDetailJson(PersonaSignals signals) {
        try {
            Map<String, Object> detail = new LinkedHashMap<>();
            detail.put("cfeFeatures", signals.cfeTruthMap().entrySet().stream()
                    .filter(Map.Entry::getValue)
                    .map(Map.Entry::getKey)
                    .sorted()
                    .toList());
            detail.put("layerCode", signals.layerCode());
            return objectMapper.writeValueAsString(detail);
        } catch (Exception e) {
            return "{\"source\":\"S19_LOCAL_EVALUATOR\"}";
        }
    }

    private JsonNode readJson(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            return objectMapper.readTree(raw);
        } catch (Exception e) {
            log.warn("Failed to parse pathway criteria json: {}", raw, e);
            return null;
        }
    }

    private String normalize(String value) {
        return value == null ? "" : value.trim().toUpperCase();
    }

    private record PersonaSignals(
            Map<String, Boolean> cfeTruthMap,
            Set<String> entryFeatures,
            Set<String> stratTags,
            String layerCode
    ) {}
}
