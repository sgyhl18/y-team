package com.hgi.healtharchive.domain.ruleexec;

import com.hgi.healtharchive.common.ApiResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin/rule-execution")
@RequiredArgsConstructor
public class RuleExecutionAdminController {

    private final RuleExecutionTraceRepository traceRepository;
    private final RuleExecutionStepRepository stepRepository;
    private final RuleExecutionSnapshotRepository snapshotRepository;
    private final ObjectMapper objectMapper;

    @GetMapping("/traces")
    public ApiResponse<List<RuleExecutionTrace>> getTraces(
            @RequestParam(name = "personaKey", defaultValue = "") String personaKey,
            @RequestParam(name = "executionType", defaultValue = "") String executionType) {
        if (personaKey.isBlank()) {
            return ApiResponse.ok(List.of());
        }
        List<RuleExecutionTrace> traces = traceRepository.findByTargetKeyOrderByStartedAtDesc(personaKey);
        if (!executionType.isBlank()) {
            traces = traces.stream()
                    .filter(t -> executionType.equalsIgnoreCase(t.getExecutionType()))
                    .toList();
        }
        return ApiResponse.ok(traces);
    }

    @GetMapping("/traces/{id}")
    public ApiResponse<Map<String, Object>> getTraceDetail(@PathVariable Long id) {
        RuleExecutionTrace trace = traceRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Trace not found: " + id));
        RuleExecutionSnapshot snapshot = snapshotRepository.findByTraceId(id).orElse(null);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("trace", trace);
        result.put("steps", stepRepository.findByTraceIdRefOrderByIdAsc(id));
        result.put("snapshotAvailable", snapshot != null);
        result.put("snapshotId", snapshot != null ? snapshot.getId() : null);
        result.put("snapshotSchemaVersion", snapshot != null ? snapshot.getSnapshotSchemaVersion() : null);
        result.put("snapshotUsed", false);
        result.put("replayDataMode", trace.getReplayDataMode());
        result.put("scopeType", trace.getScopeType());
        result.put("scopeKey", trace.getScopeKey());
        result.put("scopeFallbackUsed", trace.getScopeFallbackUsed());
        return ApiResponse.ok(result);
    }

    @GetMapping("/traces/{id}/snapshot")
    public ApiResponse<Map<String, Object>> getSnapshot(@PathVariable Long id) {
        RuleExecutionTrace trace = traceRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Trace not found: " + id));
        RuleExecutionSnapshot snapshot = snapshotRepository.findByTraceId(id)
                .orElseThrow(() -> new RuntimeException("Snapshot not found for trace: " + id));
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("traceId", trace.getId());
        result.put("executionType", trace.getExecutionType());
        result.put("targetKey", trace.getTargetKey());
        result.put("ruleVersion", trace.getRuleVersion());
        result.put("snapshotId", snapshot.getId());
        result.put("snapshotType", snapshot.getSnapshotType());
        result.put("snapshotSchemaVersion", snapshot.getSnapshotSchemaVersion());
        result.put("payload", readPayload(snapshot.getPayloadJson()));
        return ApiResponse.ok(result);
    }

    private Object readPayload(String payloadJson) {
        try {
            return objectMapper.readValue(payloadJson, Object.class);
        } catch (Exception ex) {
            Map<String, Object> fallback = new LinkedHashMap<>();
            fallback.put("invalidPayload", true);
            fallback.put("raw", payloadJson);
            return fallback;
        }
    }
}
