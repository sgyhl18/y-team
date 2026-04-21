package com.hgi.healtharchive.domain.orchestration.cfe;

import com.hgi.healtharchive.domain.cfe.CfeFeatureDef;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResult;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResultHistory;
import com.hgi.healtharchive.domain.port.CfePort;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class CfeEvaluationEngine {

    private final CfePort cfePort;
    private final CfeDataAdapter dataAdapter;
    private final CfeRuleEvaluator ruleEvaluator;
    private final CfeDagExecutor dagExecutor;

    @Transactional
    public List<CfeFeatureResult> evaluate(String personaKey, String runId) {
        log.info("[CFE] Starting evaluation for {} (runId={})", personaKey, runId);
        long start = System.currentTimeMillis();

        CfeDataAdapter.ResidentClinicalData data = dataAdapter.load(personaKey);
        if (data.isEmpty()) {
            log.warn("[CFE] No profile found for {}, skipping", personaKey);
            return List.of();
        }

        List<CfeFeatureDef> allDefs = cfePort.findAllEnabledDefs();
        List<List<CfeFeatureDef>> batches = dagExecutor.buildExecutionBatches(allDefs);

        Map<String, CfeFeatureResult> currentResults = new LinkedHashMap<>();
        List<CfeFeatureResult> existingResults = cfePort.findResultsByPersona(personaKey);
        Map<String, CfeFeatureResult> existingByCode = new HashMap<>();
        for (CfeFeatureResult r : existingResults) {
            existingByCode.put(r.getFeatureCode(), r);
        }

        int evaluated = 0;
        int changed = 0;

        for (int batchIdx = 0; batchIdx < batches.size(); batchIdx++) {
            List<CfeFeatureDef> batch = batches.get(batchIdx);
            log.debug("[CFE] Batch {}: {} rules", batchIdx + 1, batch.size());

            for (CfeFeatureDef def : batch) {
                CfeRuleEvaluator.EvaluationOutcome outcome =
                        ruleEvaluator.evaluate(def, data, currentResults);

                CfeFeatureResult result = applyOutcome(personaKey, def, outcome, existingByCode);
                currentResults.put(def.getFeatureCode(), result);
                evaluated++;

                CfeFeatureResult existing = existingByCode.get(def.getFeatureCode());
                if (existing == null || hasChanged(existing, result)) {
                    if (existing != null) {
                        archiveToHistory(existing, "RECALCULATED");
                    }
                    cfePort.saveResult(result);
                    changed++;
                }
            }
        }

        long elapsed = System.currentTimeMillis() - start;
        log.info("[CFE] Completed for {}: {}/{} evaluated, {} changed, {}ms",
                personaKey, evaluated, allDefs.size(), changed, elapsed);

        return new ArrayList<>(currentResults.values());
    }

    public Map<String, Boolean> evaluateIdentity(String personaKey) {
        List<CfeFeatureResult> results = cfePort.findResultsByPersona(personaKey);
        Map<String, Boolean> identity = new LinkedHashMap<>();
        for (CfeFeatureResult r : results) {
            if (isIdentityFeature(r.getFeatureCode())) {
                identity.put(r.getFeatureCode(), "TRUE".equals(r.getTruthState()));
            }
        }
        return identity;
    }

    public Map<String, Boolean> evaluateClinical(String personaKey) {
        List<CfeFeatureResult> results = cfePort.findResultsByPersona(personaKey);
        Map<String, Boolean> clinical = new LinkedHashMap<>();
        for (CfeFeatureResult r : results) {
            if (isClinicalFeature(r.getFeatureCode())) {
                clinical.put(r.getFeatureCode(), "TRUE".equals(r.getTruthState()));
            }
        }
        return clinical;
    }

    public Set<String> getPresentDiseases(String personaKey) {
        List<CfeFeatureResult> results = cfePort.findResultsByPersonaAndTruthState(personaKey, "TRUE");
        Set<String> diseases = new LinkedHashSet<>();
        for (CfeFeatureResult r : results) {
            if (r.getFeatureCode().endsWith("_PRESENT") || r.getFeatureCode().contains("_CONFIRMED_")) {
                diseases.add(r.getFeatureCode());
            }
        }
        return diseases;
    }

    private CfeFeatureResult applyOutcome(String personaKey, CfeFeatureDef def,
                                           CfeRuleEvaluator.EvaluationOutcome outcome,
                                           Map<String, CfeFeatureResult> existing) {
        CfeFeatureResult result = existing.getOrDefault(def.getFeatureCode(), new CfeFeatureResult());
        result.setPersonaKey(personaKey);
        result.setFeatureCode(def.getFeatureCode());
        result.setTruthState(outcome.truthState());
        result.setConfidence(outcome.confidence());
        result.setDataCompleteness(outcome.dataCompleteness());
        result.setEvaluatedAt(LocalDateTime.now());

        if (outcome.reasonCode() != null) {
            result.setEvidenceSummary(outcome.reasonCode());
        }

        Integer reviewDays = def.getReviewDays();
        if (reviewDays != null && reviewDays > 0) {
            result.setReviewAt(LocalDateTime.now().plusDays(reviewDays));
        }

        return result;
    }

    private boolean hasChanged(CfeFeatureResult existing, CfeFeatureResult updated) {
        return !Objects.equals(existing.getTruthState(), updated.getTruthState())
                || !Objects.equals(existing.getConfidence(), updated.getConfidence())
                || !Objects.equals(existing.getDataCompleteness(), updated.getDataCompleteness());
    }

    private void archiveToHistory(CfeFeatureResult existing, String changeReason) {
        CfeFeatureResultHistory history = new CfeFeatureResultHistory();
        history.setPersonaKey(existing.getPersonaKey());
        history.setFeatureCode(existing.getFeatureCode());
        history.setTruthState(existing.getTruthState());
        history.setConfidence(existing.getConfidence());
        history.setDataCompleteness(existing.getDataCompleteness());
        history.setEvidenceSummary(existing.getEvidenceSummary());
        history.setEvaluatedAt(existing.getEvaluatedAt());
        history.setChangeReason(changeReason);
        cfePort.saveHistory(history);
    }

    private boolean isIdentityFeature(String code) {
        return code.endsWith("_PRESENT") || code.contains("_CONFIRMED_")
                || code.equals("AUTH_GRANTED") || code.equals("BASIC_MEDICAL_INSURED")
                || code.startsWith("DATA_SUFFICIENCY_") || code.equals("SPECIAL_DISEASE_REGISTRY_ACTIVE");
    }

    private boolean isClinicalFeature(String code) {
        return code.contains("_CONTROLLED") || code.contains("_UNCONTROLLED")
                || code.contains("_STABLE") || code.contains("_UNSTABLE")
                || code.contains("_RISK") || code.contains("_ADHERENCE")
                || code.contains("_MONITORING") || code.contains("_SEQUELAE");
    }
}
