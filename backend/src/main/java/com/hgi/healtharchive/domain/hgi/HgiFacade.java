package com.hgi.healtharchive.domain.hgi;

import com.hgi.healtharchive.domain.audit.HealthEventLog;
import com.hgi.healtharchive.domain.audit.HealthEventLogRepository;
import com.hgi.healtharchive.domain.auth.User;
import com.hgi.healtharchive.domain.auth.UserRepository;
import com.hgi.healtharchive.domain.ltc.LtcRiskAssessmentRepository;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import com.hgi.healtharchive.domain.record.MedicalVisitRecord;
import com.hgi.healtharchive.domain.record.MedicalVisitRecordRepository;
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineClient;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineRequestContext;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineStratificationResult;
import com.hgi.healtharchive.integration.ruleengine.local.LocalEngineBridge;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@Component
@RequiredArgsConstructor
public class HgiFacade {

    private final ObjectProvider<LocalEngineBridge> localEngineBridgeProvider;
    private final RuleEngineClient ruleEngineClient;
    private final UserRepository userRepository;
    private final HgiScoreRepository hgiScoreRepository;
    private final CareGapInstanceRepository careGapInstanceRepository;
    private final LtcRiskAssessmentRepository ltcRiskAssessmentRepository;
    private final MedicalVisitRecordRepository medicalVisitRecordRepository;
    private final HealthEventLogRepository healthEventLogRepository;
    private final ProfileTaskRepository profileTaskRepository;

    public Map<String, Object> getOverview(String personaKey) {
        HgiScore latestScore = hgiScoreRepository.findTopByPersonaKeyOrderByCalculatedAtDesc(personaKey).orElse(null);
        User user = userRepository.findByUserKey(personaKey).orElse(null);
        Map<String, Object> overview = buildBaseOverview(personaKey, latestScore);

        Object tasksObj = overview.get("tasks");
        if (tasksObj instanceof List<?> tasks) {
            overview.put("tasks", sortTasks(tasks));
        }

        String populationLayer = user != null ? user.getPopulationLayer() : null;
        if (populationLayer == null || populationLayer.isBlank()) {
            populationLayer = latestScore != null ? latestScore.getLayerCode() : null;
        }
        overview.put("populationLayer", populationLayer);
        overview.put("computedAt", latestScore != null && latestScore.getCalculatedAt() != null
                ? latestScore.getCalculatedAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME)
                : null);
        overview.put("careGapOverdue", careGapInstanceRepository.findByPersonaKey(personaKey).stream()
                .anyMatch(gap -> "OVERDUE".equalsIgnoreCase(gap.getStatus())));
        overview.put("ltcRiskColorRed", ltcRiskAssessmentRepository.findByPersonaKeyAndIsCurrentTrue(personaKey)
                .map(assessment -> "RED".equalsIgnoreCase(assessment.getRiskColor()))
                .orElse(false));
        overview.put("recentIncidents", buildRecentIncidents(personaKey));
        return overview;
    }

    private Map<String, Object> buildBaseOverview(String personaKey, HgiScore latestScore) {
        try {
            return new LinkedHashMap<>(localEngineBridge().getOverview(personaKey));
        } catch (IllegalStateException ex) {
            Map<String, Object> fallback = new LinkedHashMap<>();
            fallback.put("hScore", latestScore != null && latestScore.getHScore() != null ? latestScore.getHScore() : 0);
            fallback.put("pScore", latestScore != null && latestScore.getPScore() != null ? latestScore.getPScore() : 0);
            fallback.put("total", latestScore != null && latestScore.getTotalScore() != null ? latestScore.getTotalScore() : 0);
            fallback.put("label", latestScore != null && latestScore.getScoreLabel() != null ? latestScore.getScoreLabel() : "暂无评估");
            fallback.put("tasks", buildTaskSummaries(personaKey));
            return fallback;
        }
    }

    public Map<String, Object> getGuarantee(String personaKey) {
        return localEngineBridge().getGuarantee(personaKey);
    }

    public Map<String, Object> getRadar(String personaKey) {
        return localEngineBridge().getRadar(personaKey);
    }

    public HgiScore recalculate(String personaKey) {
        return localEngineBridge().recalculateHgi(personaKey);
    }

    public RuleEngineStratificationResult stratify(String personaKey, RuleEngineRequestContext context) {
        return ruleEngineClient.stratify(personaKey, context);
    }

    private LocalEngineBridge localEngineBridge() {
        return localEngineBridgeProvider.getObject();
    }

    private List<Map<String, Object>> sortTasks(List<?> rawTasks) {
        List<Map<String, Object>> mutable = new ArrayList<>();
        rawTasks.stream()
                .filter(Map.class::isInstance)
                .forEach(item -> mutable.add(new LinkedHashMap<>((Map<String, Object>) item)));
        mutable.sort(Comparator
                .comparingInt((Map<String, Object> task) -> priorityOrder(Objects.toString(task.get("priority"), null)))
                .thenComparing(task -> parseDateTime(task.get("dueAt")), Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(task -> parseDateTime(task.get("createdAt")), Comparator.nullsLast(Comparator.naturalOrder())));
        return mutable;
    }

    private int priorityOrder(String priority) {
        if (priority == null) {
            return 3;
        }
        return switch (priority.toLowerCase()) {
            case "high" -> 0;
            case "normal", "medium" -> 1;
            case "low" -> 2;
            default -> 3;
        };
    }

    private List<Map<String, Object>> buildTaskSummaries(String personaKey) {
        List<Map<String, Object>> tasks = new ArrayList<>();
        for (ProfileTask task : profileTaskRepository.findByPersonaKeyAndDisplayStatusAndCompletedFalseOrderByDisplayPriorityAsc(personaKey, "VISIBLE")) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", task.getId());
            item.put("personaKey", task.getPersonaKey());
            item.put("title", task.getTitle());
            item.put("description", task.getDescription());
            item.put("taskType", task.getTaskType());
            item.put("priority", task.getPriority());
            item.put("completed", task.getCompleted());
            item.put("frequency", task.getFrequency());
            item.put("unlockPoints", task.getUnlockPoints());
            item.put("unlockBenefit", task.getUnlockBenefit());
            item.put("actionLabel", task.getActionLabel());
            item.put("actionType", task.getActionType());
            item.put("dueAt", task.getDueDate() != null ? task.getDueDate().atStartOfDay().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME) : null);
            item.put("createdAt", task.getId() != null ? String.format("1970-01-01T00:00:%02d", Math.floorMod(task.getId().intValue(), 60)) : null);
            tasks.add(item);
        }
        return tasks;
    }

    private LocalDateTime parseDateTime(Object value) {
        if (value == null) {
            return null;
        }
        String text = String.valueOf(value);
        if (text.isBlank()) {
            return null;
        }
        try {
            return LocalDateTime.parse(text);
        } catch (Exception ignored) {
        }
        try {
            return LocalDate.parse(text).atStartOfDay();
        } catch (Exception ignored) {
            return null;
        }
    }

    private List<Map<String, String>> buildRecentIncidents(String personaKey) {
        LocalDate thirtyDaysAgo = LocalDate.now().minusDays(30);
        List<Map<String, String>> incidents = new ArrayList<>();

        for (MedicalVisitRecord record : medicalVisitRecordRepository.findByPersonaKeyAndVisitDateAfterOrderByVisitDateDesc(personaKey, thirtyDaysAgo.minusDays(1))) {
            String visitType = record.getVisitType() == null ? "" : record.getVisitType().toLowerCase();
            if (!"inpatient".equals(visitType) && !"emergency".equals(visitType)) {
                continue;
            }
            incidents.add(Map.of(
                    "type", "inpatient".equals(visitType) ? "INCIDENT_HOSPITAL_ADMIT" : "INCIDENT_ER_VISIT",
                    "occurredAt", record.getVisitDate().atStartOfDay().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME)
            ));
        }

        LocalDateTime threshold = LocalDateTime.now().minusDays(30);
        List<HealthEventLog> logs = healthEventLogRepository.findByPersonaKeyOrderByOccurredAtDesc(personaKey);
        logs.stream()
                .filter(log -> log.getOccurredAt() != null && !log.getOccurredAt().isBefore(threshold))
                .filter(log -> "VITAL_CRITICAL_ALERT".equals(log.getEventType())
                        || "CAREGAP_TRIGGERED".equals(log.getEventType())
                        || "INCIDENT_HOSPITAL_ADMIT".equals(log.getEventType())
                        || "INCIDENT_ER_VISIT".equals(log.getEventType()))
                .forEach(log -> incidents.add(Map.of(
                        "type", normalizeIncidentType(log.getEventType()),
                        "occurredAt", log.getOccurredAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME)
                )));
        return incidents;
    }

    private String normalizeIncidentType(String eventType) {
        if ("CAREGAP_TRIGGERED".equals(eventType)) {
            return "VITAL_CRITICAL_ALERT";
        }
        return eventType;
    }
}
