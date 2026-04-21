package com.hgi.healtharchive.domain.agent;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.claims.Claim;
import com.hgi.healtharchive.domain.claims.ClaimRepository;
import com.hgi.healtharchive.domain.followup.FollowupTask;
import com.hgi.healtharchive.domain.followup.FollowupTaskRepository;
import com.hgi.healtharchive.domain.health.ChronicDisease;
import com.hgi.healtharchive.domain.health.ChronicDiseaseRepository;
import com.hgi.healtharchive.domain.hgi.HgiScore;
import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import com.hgi.healtharchive.domain.hgi.MedicationRecord;
import com.hgi.healtharchive.domain.hgi.MedicationRecordRepository;
import com.hgi.healtharchive.domain.med.CareGapInstance;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Component
@RequiredArgsConstructor
@Slf4j
public class FeatureSnapshotScheduler {

    private final HealthProfileRepository healthProfileRepository;
    private final ChronicDiseaseRepository chronicDiseaseRepository;
    private final HgiScoreRepository hgiScoreRepository;
    private final ClaimRepository claimRepository;
    private final FollowupTaskRepository followupTaskRepository;
    private final CareGapInstanceRepository careGapInstanceRepository;
    private final MedicationRecordRepository medicationRecordRepository;
    private final FeatureSnapshotRepository featureSnapshotRepository;
    private final ObjectMapper objectMapper;

    @Scheduled(cron = "0 0 4 1 * *")
    @Transactional
    public void monthlyFeatureExtraction() {
        runForMonth(YearMonth.now().minusMonths(1).toString());
    }

    @Transactional
    public Map<String, Object> runNow() {
        return runForMonth(YearMonth.now().minusMonths(1).toString());
    }

    @Transactional
    public Map<String, Object> runForMonth(String snapshotMonth) {
        log.info("[FeatureSnapshotScheduler] cost domain features based on seed claims only, structure validation only");
        List<String> personaKeys = healthProfileRepository.findAllPersonaKeys(); // TODO: 数据量增长后改为分页遍历（pageSize=500）
        int created = 0;
        for (String personaKey : personaKeys) {
            created += extractDomain(personaKey, snapshotMonth, "clinical", buildClinicalFeatures(personaKey));
            created += extractDomain(personaKey, snapshotMonth, "cost", buildCostFeatures(personaKey));
            created += extractDomain(personaKey, snapshotMonth, "behavior", buildBehaviorFeatures(personaKey));
            created += extractDomain(personaKey, snapshotMonth, "medication", buildMedicationFeatures(personaKey));
        }
        log.info("[FeatureSnapshotScheduler] Snapshot {}: created={} domain-records", snapshotMonth, created);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("snapshotMonth", snapshotMonth);
        result.put("created", created);
        result.put("personaCount", personaKeys.size());
        return result;
    }

    private int extractDomain(String personaKey, String snapshotMonth, String featureDomain, Map<String, Object> features) {
        if (featureSnapshotRepository.existsByPersonaKeyAndSnapshotMonthAndFeatureDomain(personaKey, snapshotMonth, featureDomain)) {
            return 0;
        }
        FeatureSnapshot snapshot = new FeatureSnapshot();
        snapshot.setPersonaKey(personaKey);
        snapshot.setSnapshotMonth(snapshotMonth);
        snapshot.setSnapshotAt(LocalDateTime.now());
        snapshot.setFeatureDomain(featureDomain);
        snapshot.setFeaturesJson(toJson(features));
        snapshot.setCreatedAt(LocalDateTime.now());
        featureSnapshotRepository.save(snapshot);
        return 1;
    }

    private Map<String, Object> buildClinicalFeatures(String personaKey) {
        Map<String, Object> features = new LinkedHashMap<>();
        List<ChronicDisease> diseases = chronicDiseaseRepository.findByPersonaKey(personaKey);
        HgiScore latest = hgiScoreRepository.findTopByPersonaKeyOrderByCalculatedAtDesc(personaKey).orElse(null);
        features.put("chronicDiseaseCount", diseases.size());
        features.put("hScore", latest != null ? latest.getHScore() : null);
        features.put("pScore", latest != null ? latest.getPScore() : null);
        features.put("rTier", latest != null ? latest.getRiskLevel() : null);
        features.put("layerCode", latest != null ? latest.getLayerCode() : null);
        features.put("m1Score", latest != null ? latest.getDimDiseaseBurden() : null);
        features.put("m2Score", latest != null ? latest.getDimRecentStability() : null);
        features.put("m3PdcScore", latest != null ? latest.getDimMedicationAdherence() : null);
        features.put("m3CheckScore", latest != null ? latest.getDimFollowupCompletion() : null);
        features.put("m4Score", latest != null ? latest.getDimActiveManagement() : null);
        features.put("cfeFeatureCount", null);
        return features;
    }

    // 当前 claims 仍以种子数据为主，仅用于结构验证，不用于运营分析口径。
    private Map<String, Object> buildCostFeatures(String personaKey) {
        Map<String, Object> features = new LinkedHashMap<>();
        LocalDate today = LocalDate.now();
        List<Claim> claims3m = claimRepository.findByPersonaKeyAndClaimDateGreaterThanEqual(personaKey, today.minusMonths(3));
        List<Claim> claims6m = claimRepository.findByPersonaKeyAndClaimDateGreaterThanEqual(personaKey, today.minusMonths(6));
        List<Claim> claims12m = claimRepository.findByPersonaKeyAndClaimDateGreaterThanEqual(personaKey, today.minusMonths(12));
        BigDecimal total3m = sumAmounts(claims3m);
        BigDecimal total6m = sumAmounts(claims6m);
        BigDecimal total12m = sumAmounts(claims12m);
        BigDecimal previous6m = sumAmounts(claimRepository.findByPersonaKeyAndClaimDateGreaterThanEqual(personaKey, today.minusMonths(12)).stream()
                .filter(claim -> claim.getClaimDate() != null && claim.getClaimDate().isBefore(today.minusMonths(6)))
                .toList());
        features.put("claimCount3m", claims3m.size());
        features.put("claimCount6m", claims6m.size());
        features.put("claimCount12m", claims12m.size());
        features.put("totalAmount3m", total3m);
        features.put("totalAmount6m", total6m);
        features.put("totalAmount12m", total12m);
        features.put("avgAmountPerVisit", claims12m.isEmpty() ? null : safeDivide(total12m, BigDecimal.valueOf(claims12m.size())));
        features.put("drugAmountRatio", safeDivide(sumDrugAmounts(claims12m), total12m));
        features.put("growthRate6mVs6m", previous6m.compareTo(BigDecimal.ZERO) == 0 ? null : safeDivide(total6m.subtract(previous6m), previous6m));
        return features;
    }

    private Map<String, Object> buildBehaviorFeatures(String personaKey) {
        Map<String, Object> features = new LinkedHashMap<>();
        LocalDate threshold = LocalDate.now().minusMonths(6);
        List<Claim> recentClaims = claimRepository.findByPersonaKeyAndClaimDateGreaterThanEqual(personaKey, threshold);
        List<FollowupTask> tasks = followupTaskRepository.findByPatientKeyAndStatusOrderByDueDateAsc(personaKey, "completed");
        List<FollowupTask> pendingTasks = followupTaskRepository.findByPatientKeyAndStatusOrderByDueDateAsc(personaKey, "pending");
        List<CareGapInstance> gaps = careGapInstanceRepository.findByPersonaKey(personaKey);
        long closedGapCount = gaps.stream().filter(gap -> "CLOSED".equalsIgnoreCase(gap.getStatus())).count();
        long openGapCount = gaps.stream().filter(gap -> !"CLOSED".equalsIgnoreCase(gap.getStatus())).count();
        int totalTasks = tasks.size() + pendingTasks.size();
        features.put("visitCount6m", recentClaims.size());
        features.put("followupTaskTotal", totalTasks);
        features.put("followupCompletionRate", totalTasks == 0 ? null : safeDivide(BigDecimal.valueOf(tasks.size()), BigDecimal.valueOf(totalTasks)));
        features.put("careGapOpenCount", openGapCount);
        features.put("careGapCloseRate", gaps.isEmpty() ? null : safeDivide(BigDecimal.valueOf(closedGapCount), BigDecimal.valueOf(gaps.size())));
        return features;
    }

    private Map<String, Object> buildMedicationFeatures(String personaKey) {
        Map<String, Object> features = new LinkedHashMap<>();
        List<MedicationRecord> meds = medicationRecordRepository.findByPersonaKey(personaKey);
        double avgPdc = meds.stream().mapToDouble(record -> record.getPdcRatio() != null ? record.getPdcRatio() : 0.0).average().orElse(0.0);
        long belowThreshold = meds.stream().filter(record -> record.getPdcRatio() != null && record.getPdcRatio() < 0.8).count();
        features.put("medicationCount", meds.size());
        features.put("pdcAvg", meds.isEmpty() ? null : BigDecimal.valueOf(avgPdc).setScale(4, RoundingMode.HALF_UP));
        features.put("pdcBelowThresholdCount", belowThreshold);
        return features;
    }

    private BigDecimal sumAmounts(List<Claim> claims) {
        return claims.stream()
                .map(Claim::getTotalAmount)
                .filter(amount -> amount != null)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private BigDecimal sumDrugAmounts(List<Claim> claims) {
        return claims.stream()
                .map(Claim::getDrugAmount)
                .filter(amount -> amount != null)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private BigDecimal safeDivide(BigDecimal numerator, BigDecimal denominator) {
        if (numerator == null || denominator == null || denominator.compareTo(BigDecimal.ZERO) == 0) {
            return null;
        }
        return numerator.divide(denominator, 4, RoundingMode.HALF_UP);
    }

    private String toJson(Map<String, Object> features) {
        try {
            return objectMapper.writeValueAsString(features);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Unable to serialize feature snapshot", e);
        }
    }
}
