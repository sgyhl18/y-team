package com.hgi.healtharchive.domain.admin;

import com.hgi.healtharchive.domain.caregap.CareGapDef;
import com.hgi.healtharchive.domain.caregap.CareGapDefRepository;
import com.hgi.healtharchive.domain.health.ChronicDiseaseRepository;
import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import com.hgi.healtharchive.domain.hgi.MedicationRecordRepository;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import com.hgi.healtharchive.domain.record.MedicalVisitRecordRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminClinicalSummaryService {

    private final ChronicDiseaseRepository chronicDiseaseRepository;
    private final MedicationRecordRepository medicationRecordRepository;
    private final MedicalVisitRecordRepository medicalVisitRecordRepository;
    private final HgiScoreRepository hgiScoreRepository;
    private final CareGapInstanceRepository careGapInstanceRepository;
    private final CareGapDefRepository careGapDefRepository;

    public Map<String, Object> getClinicalSummary(String personaKey) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("diagnoses", chronicDiseaseRepository.findByPersonaKey(personaKey).stream()
                .map(d -> d.getDiseaseName())
                .filter(name -> name != null && !name.isBlank())
                .distinct()
                .limit(3)
                .toList());
        result.put("currentMeds", medicationRecordRepository.findByPersonaKey(personaKey).stream()
                .map(m -> m.getDiseaseName())
                .filter(name -> name != null && !name.isBlank())
                .distinct()
                .limit(5)
                .toList());

        var latestVisit = medicalVisitRecordRepository.findByPersonaKeyOrderByVisitDateDesc(personaKey).stream()
                .findFirst()
                .orElse(null);
        result.put("lastVisitDate", latestVisit != null && latestVisit.getVisitDate() != null
                ? latestVisit.getVisitDate().toString()
                : null);
        result.put("lastVisitDiagnosis", latestVisit != null ? latestVisit.getDiagnosis() : null);

        result.put("riskLevel", hgiScoreRepository.findTopByPersonaKeyOrderByCalculatedAtDesc(personaKey)
                .map(score -> {
                    String level = score.getRiskLevel();
                    if ("R3".equals(level)) {
                        return "高";
                    }
                    if ("R2".equals(level)) {
                        return "中";
                    }
                    return "低";
                })
                .orElse(null));

        Set<String> validGapCodes = careGapDefRepository.findByIncludeInDenominatorTrue().stream()
                .map(CareGapDef::getGapCode)
                .collect(Collectors.toSet());
        List<String> activeCareGaps = careGapInstanceRepository.findByPersonaKey(personaKey).stream()
                .filter(inst -> validGapCodes.contains(inst.getGapCode()))
                .filter(inst -> "DUE".equals(inst.getStatus()) || "OVERDUE".equals(inst.getStatus()))
                .map(inst -> inst.getGapName() != null && !inst.getGapName().isBlank() ? inst.getGapName() : inst.getGapCode())
                .distinct()
                .limit(3)
                .toList();
        result.put("activeCareGaps", activeCareGaps);
        return result;
    }
}
