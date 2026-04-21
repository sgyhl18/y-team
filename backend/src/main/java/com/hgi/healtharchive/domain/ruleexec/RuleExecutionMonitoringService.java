package com.hgi.healtharchive.domain.ruleexec;

import com.hgi.healtharchive.domain.ruleexec.batch.RuleReplayBatch;
import com.hgi.healtharchive.domain.ruleexec.batch.RuleReplayBatchRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class RuleExecutionMonitoringService {

    private final RuleExecutionTraceRepository traceRepository;
    private final RuleReplayBatchRepository batchRepository;
    private final RuleAuditEventRepository auditEventRepository;

    public Map<String, Object> summarizeExecutions(int hours) {
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime currentStart = now.minusHours(hours);
        LocalDateTime previousStart = currentStart.minusHours(hours);

        List<RuleExecutionTrace> current = traceRepository.findByStartedAtAfterOrderByStartedAtDesc(currentStart);
        List<RuleExecutionTrace> previous = traceRepository.findByStartedAtAfterOrderByStartedAtDesc(previousStart).stream()
                .filter(trace -> trace.getStartedAt().isBefore(currentStart))
                .toList();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("hours", hours);
        result.put("currentWindow", summarizeTraceWindow(current));
        result.put("previousWindow", summarizeTraceWindow(previous));
        return result;
    }

    public Map<String, Object> summarizeBatches(int hours) {
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime currentStart = now.minusHours(hours);
        LocalDateTime previousStart = currentStart.minusHours(hours);

        List<RuleReplayBatch> current = batchRepository.findByCreatedAtAfterOrderByCreatedAtDesc(currentStart);
        List<RuleReplayBatch> previous = batchRepository.findByCreatedAtAfterOrderByCreatedAtDesc(previousStart).stream()
                .filter(batch -> batch.getCreatedAt().isBefore(currentStart))
                .toList();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("hours", hours);
        result.put("currentWindow", summarizeBatchWindow(current));
        result.put("previousWindow", summarizeBatchWindow(previous));
        return result;
    }

    public List<Map<String, Object>> topFailures(int hours) {
        LocalDateTime since = LocalDateTime.now().minusHours(hours);
        List<RuleExecutionTrace> traces = traceRepository.findByStartedAtAfterOrderByStartedAtDesc(since);

        Map<String, Long> counts = new LinkedHashMap<>();
        for (RuleExecutionTrace trace : traces) {
            String key = classifyTrace(trace);
            counts.merge(key, 1L, Long::sum);
        }
        return counts.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .map(entry -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("category", entry.getKey());
                    row.put("count", entry.getValue());
                    return row;
                })
                .toList();
    }

    public List<RuleExecutionTrace> failedTraces(int hours) {
        return traceRepository.findByStartedAtAfterOrderByStartedAtDesc(LocalDateTime.now().minusHours(hours)).stream()
                .filter(trace -> RuleExecutionStatus.FAILED.name().equals(trace.getStatus())
                        || RuleExecutionStatus.PARTIAL.name().equals(trace.getStatus()))
                .toList();
    }

    public List<RuleReplayBatch> failedBatches(int hours) {
        return batchRepository.findByCreatedAtAfterOrderByCreatedAtDesc(LocalDateTime.now().minusHours(hours)).stream()
                .filter(batch -> List.of("FAILED", "PARTIAL", "CANCELLED").contains(batch.getStatus()))
                .toList();
    }

    private Map<String, Object> summarizeTraceWindow(List<RuleExecutionTrace> traces) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("total", traces.size());
        result.put("success", countTraceStatus(traces, RuleExecutionStatus.SUCCESS.name()));
        result.put("partial", countTraceStatus(traces, RuleExecutionStatus.PARTIAL.name()));
        result.put("failed", countTraceStatus(traces, RuleExecutionStatus.FAILED.name()));
        result.put("technicalFailures", traces.stream()
                .filter(trace -> trace.getErrorCode() != null && !trace.getErrorCode().isBlank())
                .count());
        result.put("businessNoOp", traces.stream().filter(trace -> "BUSINESS_NO_OP".equals(classifyTrace(trace))).count());
        result.put("businessSuppressed", traces.stream().filter(trace -> "BUSINESS_SUPPRESSED".equals(classifyTrace(trace))).count());
        result.put("scopeTypes", traces.stream()
                .filter(trace -> trace.getScopeType() != null)
                .collect(Collectors.groupingBy(RuleExecutionTrace::getScopeType, LinkedHashMap::new, Collectors.counting())));
        result.put("replayDataModes", traces.stream()
                .filter(trace -> trace.getReplayDataMode() != null)
                .collect(Collectors.groupingBy(RuleExecutionTrace::getReplayDataMode, LinkedHashMap::new, Collectors.counting())));
        return result;
    }

    private Map<String, Object> summarizeBatchWindow(List<RuleReplayBatch> batches) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("total", batches.size());
        result.put("success", countBatchStatus(batches, "SUCCESS"));
        result.put("partial", countBatchStatus(batches, "PARTIAL"));
        result.put("failed", countBatchStatus(batches, "FAILED"));
        result.put("cancelled", countBatchStatus(batches, "CANCELLED"));
        return result;
    }

    private long countTraceStatus(List<RuleExecutionTrace> traces, String status) {
        return traces.stream().filter(trace -> status.equals(trace.getStatus())).count();
    }

    private long countBatchStatus(List<RuleReplayBatch> batches, String status) {
        return batches.stream().filter(batch -> status.equals(batch.getStatus())).count();
    }

    private String classifyTrace(RuleExecutionTrace trace) {
        if (trace.getErrorCode() != null && !trace.getErrorCode().isBlank()) {
            return trace.getErrorCode();
        }
        List<RuleAuditEvent> events = auditEventRepository.findByTraceIdOrderByCreatedAtAsc(trace.getId());
        boolean hasCreated = events.stream().anyMatch(event -> event.getEventType().endsWith("_created"));
        boolean hasSkipped = events.stream().anyMatch(event -> event.getEventType().endsWith("_skipped_duplicate"));
        if (!hasCreated && !hasSkipped) {
            return "BUSINESS_NO_OP";
        }
        if (!hasCreated && hasSkipped) {
            return "BUSINESS_SUPPRESSED";
        }
        return "SUCCESS";
    }
}
