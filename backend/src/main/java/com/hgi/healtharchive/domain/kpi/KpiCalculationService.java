package com.hgi.healtharchive.domain.kpi;

import com.hgi.healtharchive.domain.caregap.CareGapDef;
import com.hgi.healtharchive.domain.caregap.CareGapDefRepository;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResult;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResultRepository;
import com.hgi.healtharchive.domain.followup.DoctorSettlementRepository;
import com.hgi.healtharchive.domain.followup.FollowupTask;
import com.hgi.healtharchive.domain.followup.FollowupTaskRepository;
import com.hgi.healtharchive.domain.med.CareGapInstance;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.record.MedicalVisitRecord;
import com.hgi.healtharchive.domain.record.MedicalVisitRecordRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class KpiCalculationService {

    private static final int B3_ACTIVE_WEIGHT = 12;
    private static final int B3_SUSPENDED_WEIGHT = 8;

    private final KpiMetricRepository metricRepo;
    private final KpiScoreRepository scoreRepo;
    private final KpiScoreItemRepository scoreItemRepo;
    private final FollowupTaskRepository followupTaskRepo;
    private final CareGapInstanceRepository gapRepo;
    private final CareGapDefRepository gapDefRepo;
    private final HealthProfileRepository healthProfileRepo;
    private final DoctorSettlementRepository doctorSettlementRepo;
    private final CfeFeatureResultRepository cfeRepo;
    private final MedicalVisitRecordRepository medicalVisitRecordRepo;

    @Transactional
    public KpiScore calculate(String doctorKey, String periodMonth) {
        List<KpiMetric> metrics = metricRepo.findByEnabledTrueOrderByIdAsc();

        scoreRepo.findByDoctorKeyAndPeriodMonth(doctorKey, periodMonth).ifPresent(existing -> {
            scoreItemRepo.deleteByKpiScoreId(existing.getId());
            scoreItemRepo.flush();
            scoreRepo.delete(existing);
            scoreRepo.flush();
        });

        KpiScore score = new KpiScore();
        score.setDoctorKey(doctorKey);
        score.setPeriodMonth(periodMonth);
        score.setSettlementMode("SHADOW");
        score.setCalculatedAt(java.time.LocalDateTime.now());
        score.setCalculatedBy("system");
        score = scoreRepo.save(score);

        BigDecimal rawTotal = BigDecimal.ZERO;
        int activeWeight = 0;

        for (KpiMetric metric : metrics) {
            KpiScoreItem item = calculateMetric(doctorKey, periodMonth, metric);
            item.setKpiScoreId(score.getId());
            scoreItemRepo.save(item);
            rawTotal = rawTotal.add(zero(item.getWeightedScore()));
            activeWeight += activeWeight(metric, item);
        }

        BigDecimal displayScore = activeWeight > 0
                ? rawTotal.multiply(BigDecimal.valueOf(100))
                .divide(BigDecimal.valueOf(activeWeight), 1, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP);

        score.setRawScore(rawTotal.setScale(1, RoundingMode.HALF_UP));
        score.setActiveWeight(activeWeight);
        score.setTotalScore(displayScore);
        score.setScoreTier(determineTier(displayScore.doubleValue()));
        score = scoreRepo.save(score);

        log.info("KPI calculated for doctor={} period={}: raw={} activeWeight={} display={}",
                doctorKey, periodMonth, rawTotal, activeWeight, displayScore);
        return score;
    }

    private KpiScoreItem calculateMetric(String doctorKey, String periodMonth, KpiMetric metric) {
        KpiScoreItem item = new KpiScoreItem();
        item.setMetricCode(metric.getMetricCode());
        switch (metric.getMetricCode()) {
            case "b1" -> calculateB1(item, doctorKey, periodMonth, metric.getWeight());
            case "b2" -> calculateB2(item, doctorKey, periodMonth, metric.getWeight());
            case "b3" -> calculateB3(item, doctorKey, periodMonth, metric.getWeight());
            case "b4" -> calculateB4(item, doctorKey, periodMonth, metric.getWeight());
            case "b5" -> calculateB5(item, doctorKey, periodMonth, metric.getWeight());
            default -> {
                item.setRawRate(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
                item.setWeightedScore(BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP));
                item.setDetailJson("{}");
            }
        }
        return item;
    }

    private void calculateB1(KpiScoreItem item, String doctorKey, String period, int weight) {
        YearMonth ym = YearMonth.parse(period);
        List<FollowupTask> monthTasks = followupTaskRepo.findByDoctorKeyOrderByDueDateAsc(doctorKey).stream()
                .filter(t -> t.getDueDate() != null && YearMonth.from(t.getDueDate()).equals(ym))
                .toList();

        int total = monthTasks.size();
        int completed = (int) monthTasks.stream().filter(t -> "completed".equals(t.getStatus())).count();
        double rate = total > 0 ? (double) completed / total : 1.0;

        item.setNumerator(completed);
        item.setDenominator(total);
        item.setRawRate(rate(rate));
        item.setWeightedScore(score(rate * weight));
        item.setDetailJson("{\"metric\":\"service_execution\"}");
    }

    private void calculateB2(KpiScoreItem item, String doctorKey, String period, int weight) {
        List<String> personaKeys = getPersonaKeysForDoctor(doctorKey);
        YearMonth ym = YearMonth.parse(period);
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();

        Set<String> denominatorCodes = gapDefRepo.findByIncludeInDenominatorTrue().stream()
                .map(CareGapDef::getGapCode)
                .collect(Collectors.toSet());

        int denominator = 0;
        int numerator = 0;

        for (String personaKey : personaKeys) {
            for (CareGapInstance inst : gapRepo.findByPersonaKey(personaKey)) {
                if (!denominatorCodes.contains(inst.getGapCode())) {
                    continue;
                }
                if ("EXEMPT".equals(inst.getStatus()) || "WAIVED".equals(inst.getStatus())) {
                    continue;
                }
                boolean dueThisPeriod = inst.getDueDate() != null
                        && !inst.getDueDate().isBefore(start)
                        && !inst.getDueDate().isAfter(end);
                boolean overdue = "OVERDUE".equals(inst.getStatus());
                boolean closedThisPeriod = "CLOSED".equals(inst.getStatus())
                        && inst.getUpdatedAt() != null
                        && !inst.getUpdatedAt().toLocalDate().isBefore(start)
                        && !inst.getUpdatedAt().toLocalDate().isAfter(end);
                if (!dueThisPeriod && !overdue && !closedThisPeriod) {
                    continue;
                }
                denominator++;
                if ("CLOSED".equals(inst.getStatus())) {
                    numerator++;
                }
            }
        }

        double rate = denominator > 0 ? (double) numerator / denominator : 1.0;
        item.setNumerator(numerator);
        item.setDenominator(denominator);
        item.setRawRate(rate(rate));
        item.setWeightedScore(score(rate * weight));
        item.setDetailJson("{\"denominatorGapCodes\":" + denominatorCodes.size()
                + ",\"filteredByPeriod\":true,\"filteredByDef\":true}");
    }

    private void calculateB3(KpiScoreItem item, String doctorKey, String period, int weight) {
        long totalSettlements = doctorSettlementRepo.countByDoctorKeyAndPeriodMonth(doctorKey, period);
        long evidenceComplete = doctorSettlementRepo.countEvidenceCompleteByDoctorKeyAndPeriodMonth(doctorKey, period);
        double evidenceRate = totalSettlements > 0 ? (double) evidenceComplete / totalSettlements : 0.0;
        double evidenceScore = evidenceRate * B3_ACTIVE_WEIGHT;

        item.setNumerator((int) evidenceComplete);
        item.setDenominator((int) totalSettlements);
        item.setRawRate(rate(evidenceRate));
        item.setWeightedScore(score(evidenceScore));
        item.setDetailJson("{\"evidenceRate\":" + round2(evidenceRate)
                + ",\"evidenceScore\":" + round2(evidenceScore)
                + ",\"satisfactionRate\":null"
                + ",\"satisfactionScore\":0"
                + ",\"satisfactionStatus\":\"SUSPENDED\""
                + ",\"suspendedWeight\":" + B3_SUSPENDED_WEIGHT
                + ",\"activeWeight\":" + B3_ACTIVE_WEIGHT + "}");
    }

    private void calculateB4(KpiScoreItem item, String doctorKey, String period, int weight) {
        YearMonth ym = YearMonth.parse(period);
        List<FollowupTask> monthCompleted = followupTaskRepo.findByDoctorKeyOrderByDueDateAsc(doctorKey).stream()
                .filter(t -> "completed".equals(t.getStatus()))
                .filter(t -> t.getDueDate() != null && YearMonth.from(t.getDueDate()).equals(ym))
                .toList();
        int totalCompleted = monthCompleted.size();
        int timelyCompleted = (int) monthCompleted.stream()
                .filter(t -> t.getLastVisitDate() != null && t.getDueDate() != null && !t.getLastVisitDate().isAfter(t.getDueDate()))
                .count();
        double rate = totalCompleted > 0 ? (double) timelyCompleted / totalCompleted : 1.0;

        item.setNumerator(timelyCompleted);
        item.setDenominator(totalCompleted);
        item.setRawRate(rate(rate));
        item.setWeightedScore(score(rate * weight));
        item.setDetailJson("{\"metric\":\"timeliness\"}");
    }

    private void calculateB5(KpiScoreItem item, String doctorKey, String period, int weight) {
        List<String> personaKeys = getPersonaKeysForDoctor(doctorKey);
        int htnTotal = 0, htnControlled = 0;
        int dmTotal = 0, dmControlled = 0;
        int readmitTotal = 0;
        int readmissionCount = 0;

        for (String personaKey : personaKeys) {
            List<CfeFeatureResult> features = cfeRepo.findByPersonaKey(personaKey);
            for (CfeFeatureResult feature : features) {
                if ("HTN_CONTROLLED".equals(feature.getFeatureCode())) {
                    htnTotal++;
                    if ("TRUE".equalsIgnoreCase(feature.getTruthState())) {
                        htnControlled++;
                    }
                }
                if ("FPG_CONTROLLED".equals(feature.getFeatureCode())) {
                    dmTotal++;
                    if ("TRUE".equalsIgnoreCase(feature.getTruthState())) {
                    dmControlled++;
                    }
                }
            }
            List<MedicalVisitRecord> inpatientVisits = medicalVisitRecordRepo.findByPersonaKeyOrderByVisitDateDesc(personaKey).stream()
                    .filter(record -> "inpatient".equalsIgnoreCase(record.getVisitType()))
                    .sorted(java.util.Comparator.comparing(this::resolveAdmitDate))
                    .toList();
            if (!inpatientVisits.isEmpty()) {
                readmitTotal += inpatientVisits.size();
                MedicalVisitRecord previous = null;
                for (MedicalVisitRecord current : inpatientVisits) {
                    if (previous != null) {
                        LocalDate previousDischarge = resolveDischargeDate(previous);
                        LocalDate currentAdmit = resolveAdmitDate(current);
                        if (previousDischarge != null
                                && currentAdmit != null
                                && !currentAdmit.isBefore(previousDischarge)
                                && !currentAdmit.isAfter(previousDischarge.plusDays(30))) {
                            readmissionCount++;
                        }
                    }
                    previous = current;
                }
            }
        }

        double score = 0;
        int enabledWeight = 0;
        int suspendedWeight = 0;

        Double bpRate = null;
        if (htnTotal > 0) {
            bpRate = (double) htnControlled / htnTotal;
            score += bpRate * 4;
            enabledWeight += 4;
        } else {
            suspendedWeight += 4;
        }

        Double hba1cRate = null;
        if (dmTotal > 0) {
            hba1cRate = (double) dmControlled / dmTotal;
            score += hba1cRate * 3;
            enabledWeight += 3;
        } else {
            suspendedWeight += 3;
        }

        Double readmitRate = null;
        if (readmitTotal > 0) {
            readmitRate = (double) readmissionCount / readmitTotal;
            score += (1 - readmitRate) * 3;
            enabledWeight += 3;
        } else {
            suspendedWeight += 3;
        }

        item.setNumerator(enabledWeight);
        item.setDenominator(weight);
        item.setRawRate(enabledWeight > 0 ? rate(score / enabledWeight) : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
        item.setWeightedScore(score(score));
        item.setDetailJson("{\"bpControlRate\":" + valueOrNull(bpRate)
                + ",\"hba1cControlRate\":" + valueOrNull(hba1cRate)
                + ",\"readmitRate\":" + valueOrNull(readmitRate)
                + ",\"enabledWeight\":" + enabledWeight
                + ",\"suspendedWeight\":" + suspendedWeight
                + ",\"status\":\"" + (enabledWeight > 0 ? "PARTIAL" : "SUSPENDED") + "\"}");
    }

    private List<String> getPersonaKeysForDoctor(String doctorKey) {
        return healthProfileRepo.findByDoctorKey(doctorKey).stream()
                .map(profile -> profile.getPersonaKey())
                .toList();
    }

    private int activeWeight(KpiMetric metric, KpiScoreItem item) {
        return switch (metric.getMetricCode()) {
            case "b3" -> B3_ACTIVE_WEIGHT;
            case "b5" -> item.getNumerator() != null ? item.getNumerator() : 0;
            default -> metric.getWeight();
        };
    }

    private String determineTier(double totalScore) {
        if (totalScore >= 85) return "A";
        if (totalScore >= 70) return "B";
        if (totalScore >= 55) return "C";
        return "D";
    }

    private BigDecimal zero(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    private BigDecimal rate(double rate) {
        return BigDecimal.valueOf(rate).setScale(2, RoundingMode.HALF_UP);
    }

    private BigDecimal score(double value) {
        return BigDecimal.valueOf(value).setScale(1, RoundingMode.HALF_UP);
    }

    private double round2(double value) {
        return BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP).doubleValue();
    }

    private String valueOrNull(Double value) {
        return value == null ? "null" : Double.toString(round2(value));
    }

    private LocalDate resolveAdmitDate(MedicalVisitRecord record) {
        return record.getAdmitDate() != null ? record.getAdmitDate() : record.getVisitDate();
    }

    private LocalDate resolveDischargeDate(MedicalVisitRecord record) {
        return record.getDischargeDate() != null ? record.getDischargeDate() : record.getVisitDate();
    }
}
