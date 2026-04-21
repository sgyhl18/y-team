package com.hgi.healtharchive.domain.task;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.health.HealthService;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class TaskDisplayService {

    private final ProfileTaskRepository taskRepository;
    private final HealthService healthService;
    private final CareGapInstanceRepository careGapInstanceRepository;
    private final ObjectMapper objectMapper;

    public Map<String, Object> loadDisplayData(Long taskId) {
        ProfileTask task = taskRepository.findById(taskId)
                .orElseThrow(() -> new IllegalArgumentException("Task not found: " + taskId));
        List<String> fields = parseFields(task.getDisplayFieldsJson());
        if (fields.isEmpty()) {
            return Collections.emptyMap();
        }
        Map<String, Object> result = new LinkedHashMap<>();
        for (String field : fields) {
            result.put(field, resolveField(field, task.getPersonaKey()));
        }
        return result;
    }

    private Object resolveField(String field, String personaKey) {
        return switch (field) {
            case "latest_bp_3" -> healthService.getVitals(personaKey, "blood_pressure").stream().limit(3).toList();
            case "latest_bg_3" -> healthService.getVitals(personaKey, "blood_glucose").stream().limit(3).toList();
            case "gap_count_overdue" -> careGapInstanceRepository.findByPersonaKey(personaKey).stream()
                    .filter(g -> "OVERDUE".equals(g.getStatus())).count();
            case "caregap_history" -> careGapInstanceRepository.findByPersonaKey(personaKey).stream().limit(5).toList();
            case "last_followup_date" -> null;
            case "last_followup_note" -> null;
            default -> {
                log.warn("Unknown display field: {}", field);
                yield null;
            }
        };
    }

    private List<String> parseFields(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }
}

