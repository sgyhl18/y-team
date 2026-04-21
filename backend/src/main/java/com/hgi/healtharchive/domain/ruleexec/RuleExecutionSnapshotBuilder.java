package com.hgi.healtharchive.domain.ruleexec;

import com.hgi.healtharchive.domain.health.ChronicDisease;
import com.hgi.healtharchive.domain.health.ChronicDiseaseRepository;
import com.hgi.healtharchive.domain.health.VitalMeasurement;
import com.hgi.healtharchive.domain.health.VitalMeasurementRepository;
import com.hgi.healtharchive.domain.med.CareGapInstance;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollment;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollmentRepository;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Component
@RequiredArgsConstructor
public class RuleExecutionSnapshotBuilder {

    private final HealthProfileRepository healthProfileRepository;
    private final ChronicDiseaseRepository chronicDiseaseRepository;
    private final VitalMeasurementRepository vitalMeasurementRepository;
    private final CareGapInstanceRepository careGapInstanceRepository;
    private final ProfileTaskRepository profileTaskRepository;
    private final PathwayEnrollmentRepository pathwayEnrollmentRepository;

    public RuleExecutionSnapshotPayload build(RuleExecutionType executionType, RuleExecutionRequest request) {
        String targetKey = request.targetKey();
        Optional<HealthProfile> profileOpt = healthProfileRepository.findByPersonaKey(targetKey);
        List<ChronicDisease> chronicDiseases = chronicDiseaseRepository.findByPersonaKey(targetKey);
        List<VitalMeasurement> latestVitals = vitalMeasurementRepository.findByPersonaKeyOrderByMeasuredAtDesc(targetKey)
                .stream()
                .limit(6)
                .toList();
        List<CareGapInstance> activeGaps = careGapInstanceRepository.findByPersonaKey(targetKey).stream()
                .filter(gap -> "DUE".equalsIgnoreCase(gap.getStatus()) || "OVERDUE".equalsIgnoreCase(gap.getStatus()))
                .toList();
        List<ProfileTask> activeTasks = profileTaskRepository.findByPersonaKeyAndCompletedFalseOrderByPriorityDesc(targetKey);
        List<PathwayEnrollment> activeEnrollments = pathwayEnrollmentRepository.findByPersonaKeyAndStatus(targetKey, "ACTIVE");

        return new RuleExecutionSnapshotPayload(
                targetKey,
                executionType.name(),
                request.ruleVersion(),
                request.triggerSource(),
                request.operator(),
                buildProfileSummary(profileOpt.orElse(null)),
                buildChronicSummary(chronicDiseases),
                buildVitalsSummary(latestVitals),
                buildCareGapSummary(activeGaps),
                buildTaskSummary(activeTasks),
                buildTaskOrigins(activeTasks),
                buildPathwaySummary(activeEnrollments)
        );
    }

    private Map<String, Object> buildProfileSummary(HealthProfile profile) {
        Map<String, Object> summary = new LinkedHashMap<>();
        if (profile == null) {
            summary.put("available", false);
            return summary;
        }
        summary.put("available", true);
        summary.put("name", profile.getName());
        summary.put("gender", profile.getGender());
        summary.put("insuranceType", profile.getInsuranceType());
        summary.put("ltcLevel", profile.getLtcLevel());
        summary.put("doctorKey", profile.getDoctorKey());
        summary.put("hasActiveReferral", profile.getHasActiveReferral());
        return summary;
    }

    private Map<String, Object> buildChronicSummary(List<ChronicDisease> diseases) {
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("count", diseases.size());
        summary.put("diseaseCodes", diseases.stream()
                .map(d -> d.getIcdCode() != null && !d.getIcdCode().isBlank() ? d.getIcdCode() : d.getDiseaseName())
                .distinct()
                .toList());
        summary.put("diseaseNames", diseases.stream()
                .map(ChronicDisease::getDiseaseName)
                .distinct()
                .toList());
        return summary;
    }

    private Map<String, Object> buildVitalsSummary(List<VitalMeasurement> latestVitals) {
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("count", latestVitals.size());
        Map<String, Object> byMetric = new LinkedHashMap<>();
        latestVitals.stream()
                .collect(java.util.stream.Collectors.toMap(
                        VitalMeasurement::getMetricType,
                        vital -> {
                            Map<String, Object> mapped = new LinkedHashMap<>();
                            mapped.put("value1", vital.getValue1());
                            mapped.put("value2", vital.getValue2());
                            mapped.put("unit", vital.getUnit());
                            mapped.put("measuredAt", vital.getMeasuredAt());
                            return mapped;
                        },
                        (left, right) -> left,
                        LinkedHashMap::new))
                .forEach(byMetric::put);
        summary.put("metrics", byMetric);
        return summary;
    }

    private Map<String, Object> buildCareGapSummary(List<CareGapInstance> activeGaps) {
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("activeCount", activeGaps.size());
        summary.put("gapCodes", activeGaps.stream().map(CareGapInstance::getGapCode).distinct().toList());
        summary.put("statuses", activeGaps.stream().map(CareGapInstance::getStatus).distinct().toList());
        return summary;
    }

    private Map<String, Object> buildTaskSummary(List<ProfileTask> activeTasks) {
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("pendingCount", activeTasks.size());
        summary.put("taskTypes", activeTasks.stream()
                .map(task -> task.getTaskType() != null ? task.getTaskType() : task.getActionType())
                .filter(value -> value != null && !value.isBlank())
                .distinct()
                .toList());
        summary.put("sourceTypes", activeTasks.stream()
                .map(ProfileTask::getSourceType)
                .filter(value -> value != null && !value.isBlank())
                .distinct()
                .toList());
        return summary;
    }

    private List<Map<String, Object>> buildTaskOrigins(List<ProfileTask> activeTasks) {
        Map<Long, String> gapCodeById = careGapInstanceRepository.findAllById(activeTasks.stream()
                        .map(ProfileTask::getCareGapInstanceId)
                        .filter(java.util.Objects::nonNull)
                        .distinct()
                        .toList())
                .stream()
                .collect(java.util.stream.Collectors.toMap(CareGapInstance::getId, CareGapInstance::getGapCode));
        return activeTasks.stream()
                .map(task -> {
                    String careGapCode = resolveCareGapCode(task, gapCodeById);
                    String clinicalContextKey = resolveClinicalContextKey(task, careGapCode);
                    Map<String, Object> origin = new LinkedHashMap<>();
                    origin.put("taskId", task.getId());
                    origin.put("taskType", firstNonBlank(task.getTaskType(), task.getActionType(), task.getTitle()));
                    origin.put("clinicalContextKey", clinicalContextKey);
                    origin.put("diseaseCode", normalizeDiseaseCode(
                            firstNonBlank(clinicalContextKey, careGapCode, task.getPathwayCode(), task.getStageCode(), task.getSourceRuleCode(), task.getTitle())));
                    origin.put("careGapCode", careGapCode);
                    origin.put("pathwayCode", task.getPathwayCode());
                    origin.put("pathwayStage", task.getStageCode());
                    origin.put("sourceRuleCode", task.getSourceRuleCode());
                    origin.put("sourceType", task.getSourceType());
                    origin.put("dueDate", task.getDueDate());
                    return origin;
                })
                .toList();
    }

    private Map<String, Object> buildPathwaySummary(List<PathwayEnrollment> activeEnrollments) {
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("activeCount", activeEnrollments.size());
        summary.put("pathways", activeEnrollments.stream()
                .map(enrollment -> {
                    Map<String, Object> pathway = new LinkedHashMap<>();
                    pathway.put("pathwayCode", enrollment.getPathwayCode());
                    pathway.put("currentStageCode", enrollment.getCurrentStageCode());
                    pathway.put("enrolledAt", enrollment.getEnrolledAt());
                    return pathway;
                })
                .toList());
        return summary;
    }

    private String resolveCareGapCode(ProfileTask task, Map<Long, String> gapCodeById) {
        if (task.getCareGapInstanceId() == null) {
            return null;
        }
        return gapCodeById.get(task.getCareGapInstanceId());
    }

    private String resolveClinicalContextKey(ProfileTask task, String careGapCode) {
        return firstNonBlank(
                task.getClinicalContextKey(),
                careGapCode,
                task.getSourceRuleCode(),
                task.getPathwayCode(),
                task.getStageCode());
    }

    private String normalizeDiseaseCode(String clinicalContextKey) {
        if (clinicalContextKey == null || clinicalContextKey.isBlank()) {
            return null;
        }
        String upper = clinicalContextKey.toUpperCase();
        if (upper.contains("HTN")) {
            return "HTN";
        }
        if (upper.contains("DM")) {
            return "DM";
        }
        if (upper.contains("COPD")) {
            return "COPD";
        }
        if (upper.contains("STROKE")) {
            return "STROKE";
        }
        return null;
    }

    private String firstNonBlank(String... candidates) {
        for (String candidate : candidates) {
            if (candidate != null && !candidate.isBlank()) {
                return candidate;
            }
        }
        return null;
    }
}
