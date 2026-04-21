package com.hgi.healtharchive.domain.orchestration.cfe;

import com.hgi.healtharchive.domain.health.ChronicDisease;
import com.hgi.healtharchive.domain.health.VitalMeasurement;
import com.hgi.healtharchive.domain.hgi.MedicationRecord;
import com.hgi.healtharchive.domain.lab.LabResult;
import com.hgi.healtharchive.domain.lab.LabResultRepository;
import com.hgi.healtharchive.domain.port.ClinicalDataPort;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.record.MedicalVisitRecord;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;
import java.util.*;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class CfeDataAdapter {

    private final ClinicalDataPort clinicalDataPort;
    private final LabResultRepository labResultRepository;

    public ResidentClinicalData load(String personaKey) {
        var profile = clinicalDataPort.findProfile(personaKey).orElse(null);
        if (profile == null) {
            return ResidentClinicalData.empty(personaKey);
        }

        var diseases = clinicalDataPort.findChronicDiseases(personaKey);
        var vitals = new java.util.ArrayList<>(clinicalDataPort.findVitalsByPersonaDesc(personaKey));
        // F1（2026-04-17）临时适配层：把 lab_results 的 systolic_bp / fpg 桥接成 VitalMeasurement，
        // 让 VITAL_RANGE/VITAL_THRESHOLD 规则（V127 FPG_CONTROLLED/HTN_CONTROLLED 等）
        // 能读 lab_results 的数据。仅对周期型 CareGap（CALENDAR/ROLLING）有效；
        // 实时事件类 gap 需接 HIS 事件流，不走此桥。HbA1c 不桥（% 单位与 mmol/L 阈值错配）。
        var labs = labResultRepository.findAll().stream()
                .filter(l -> personaKey.equals(l.getPersonKey()))
                .filter(l -> "ACTIVE".equals(l.getStatus()))
                .toList();
        for (LabResult lab : labs) {
            VitalMeasurement bridged = bridgeLabToVital(lab);
            if (bridged != null) vitals.add(bridged);
        }
        var meds = clinicalDataPort.findMedications(personaKey);
        var visits = clinicalDataPort.findVisitsByPersonaDesc(personaKey);

        return new ResidentClinicalData(
                personaKey,
                profile,
                diseases,
                vitals,
                meds,
                visits,
                labs
        );
    }

    /**
     * lab_results → VitalMeasurement 桥接映射（只桥单位兼容的 metric）。
     * systolic_bp (mmHg) → blood_pressure.value1
     * fpg (mmol/L)        → blood_glucose.value1
     * HbA1c (%)           → 不桥，阈值语义不兼容
     */
    private VitalMeasurement bridgeLabToVital(LabResult lab) {
        String mt;
        switch (lab.getMetricCode() == null ? "" : lab.getMetricCode()) {
            case "systolic_bp" -> mt = "blood_pressure";
            case "fpg" -> mt = "blood_glucose";
            default -> { return null; }
        }
        VitalMeasurement v = new VitalMeasurement();
        v.setPersonaKey(lab.getPersonKey());
        v.setMetricType(mt);
        v.setValue1(lab.getResultValue());
        v.setMeasuredAt(lab.getMeasuredAt());
        return v;
    }

    public record ResidentClinicalData(
            String personaKey,
            HealthProfile profile,
            List<ChronicDisease> diseases,
            List<VitalMeasurement> vitals,
            List<MedicationRecord> medications,
            List<MedicalVisitRecord> visits,
            List<LabResult> labResults
    ) {
        public static ResidentClinicalData empty(String personaKey) {
            return new ResidentClinicalData(personaKey, null, List.of(), List.of(), List.of(), List.of(), List.of());
        }

        public boolean isEmpty() { return profile == null; }

        public int age() {
            if (profile == null || profile.getBirthDate() == null) return -1;
            return Period.between(profile.getBirthDate(), LocalDate.now()).getYears();
        }

        public String gender() {
            return profile != null ? profile.getGender() : null;
        }

        public boolean hasIcdPrefix(String... prefixes) {
            return diseases.stream().anyMatch(d -> d.getIcdCode() != null &&
                    Arrays.stream(prefixes).anyMatch(p -> d.getIcdCode().startsWith(p)));
        }

        public boolean hasDisease(String icdCode) {
            return diseases.stream().anyMatch(d -> icdCode.equals(d.getIcdCode()));
        }

        public Set<String> presentIcdCodes() {
            return diseases.stream()
                    .map(ChronicDisease::getIcdCode)
                    .filter(Objects::nonNull)
                    .collect(Collectors.toSet());
        }

        public List<VitalMeasurement> vitalsOfType(String metricType, int windowDays) {
            LocalDateTime cutoff = LocalDateTime.now().minusDays(windowDays);
            return vitals.stream()
                    .filter(v -> metricType.equals(v.getMetricType()))
                    .filter(v -> v.getMeasuredAt() != null && v.getMeasuredAt().isAfter(cutoff))
                    .toList();
        }

        public Optional<VitalMeasurement> latestVital(String metricType) {
            return vitals.stream()
                    .filter(v -> metricType.equals(v.getMetricType()))
                    .filter(v -> v.getMeasuredAt() != null)
                    .max(Comparator.comparing(VitalMeasurement::getMeasuredAt));
        }

        public Optional<BigDecimal> latestSystolic(int windowDays) {
            return vitalsOfType("blood_pressure", windowDays).stream()
                    .findFirst()
                    .map(VitalMeasurement::getValue1);
        }

        public Optional<BigDecimal> latestDiastolic(int windowDays) {
            return vitalsOfType("blood_pressure", windowDays).stream()
                    .findFirst()
                    .map(VitalMeasurement::getValue2);
        }

        public Optional<BigDecimal> latestGlucose(int windowDays) {
            return vitalsOfType("blood_glucose", windowDays).stream()
                    .findFirst()
                    .map(VitalMeasurement::getValue1);
        }

        public double pdcForIcdPrefix(String... prefixes) {
            return medications.stream()
                    .filter(m -> m.getIcdCode() != null &&
                            Arrays.stream(prefixes).anyMatch(p -> m.getIcdCode().startsWith(p)))
                    .mapToDouble(m -> m.getPdcRatio() != null ? m.getPdcRatio() : 0.0)
                    .average()
                    .orElse(-1.0);
        }

        /**
         * CMS/PQA 分桶 PDC：按 ICD prefix 独立计算平均 PDC，返回 prefix→pdc 映射。
         * 芹芹 2026-04-17 拍板：依从性必须按疾病独立判断，不能多药合并取平均，
         * 否则 "HTN=0.9 + LIPID=0.5 → 平均 0.7 假正常" 会掩盖单病不控制。
         * 只返回至少有 1 条用药数据的桶；空桶不进结果（上层按"any below"/"all above"逻辑决定）。
         */
        public java.util.Map<String, Double> pdcPerIcd(String... prefixes) {
            java.util.Map<String, Double> result = new java.util.LinkedHashMap<>();
            for (String prefix : prefixes) {
                java.util.OptionalDouble avg = medications.stream()
                        .filter(m -> m.getIcdCode() != null && m.getIcdCode().startsWith(prefix))
                        .mapToDouble(m -> m.getPdcRatio() != null ? m.getPdcRatio() : 0.0)
                        .average();
                if (avg.isPresent()) {
                    result.put(prefix, avg.getAsDouble());
                }
            }
            return result;
        }

        public boolean hasMedicationForIcd(String... prefixes) {
            return medications.stream().anyMatch(m -> m.getIcdCode() != null &&
                    Arrays.stream(prefixes).anyMatch(p -> m.getIcdCode().startsWith(p)));
        }

        public long visitCountInWindow(String visitType, int windowDays) {
            LocalDate cutoff = LocalDate.now().minusDays(windowDays);
            return visits.stream()
                    .filter(v -> visitType == null || visitType.equals(v.getVisitType()))
                    .filter(v -> v.getVisitDate() != null && v.getVisitDate().isAfter(cutoff))
                    .count();
        }

        /**
         * 按 ICD 前缀 + 就诊类型 统计 windowDays 内就诊次数。
         * 用于 CHRONIC_DISEASE_CHECK 的医保"2+1"口径（≥2 次门诊或 ≥1 次住院）。
         */
        public long visitCountByIcdPrefix(String[] icdPrefixes, String visitType, int windowDays) {
            if (icdPrefixes == null || icdPrefixes.length == 0) return 0;
            LocalDate cutoff = LocalDate.now().minusDays(windowDays);
            return visits.stream()
                    .filter(v -> v.getVisitDate() != null && v.getVisitDate().isAfter(cutoff))
                    .filter(v -> visitType == null || visitType.equals(v.getVisitType()))
                    .filter(v -> {
                        String code = v.getIcdCode();
                        if (code == null) return false;
                        for (String p : icdPrefixes) {
                            if (p != null && code.startsWith(p)) return true;
                        }
                        return false;
                    })
                    .count();
        }

        public long inpatientCountInWindow(int windowDays) {
            return visitCountInWindow("inpatient", windowDays);
        }

        public long emergencyCountInWindow(int windowDays) {
            return visitCountInWindow("emergency", windowDays);
        }

        public boolean hasRecentDischarge(int windowDays) {
            LocalDate cutoff = LocalDate.now().minusDays(windowDays);
            return visits.stream()
                    .filter(v -> "inpatient".equals(v.getVisitType()))
                    .anyMatch(v -> v.getDischargeDate() != null && v.getDischargeDate().isAfter(cutoff));
        }

        public boolean isLtcCertified() {
            return profile != null && Boolean.TRUE.equals(profile.getIsLtcEligible());
        }

        public boolean isChronicDisease() {
            return profile != null && Boolean.TRUE.equals(profile.getIsChronicDisease());
        }

    }
}
