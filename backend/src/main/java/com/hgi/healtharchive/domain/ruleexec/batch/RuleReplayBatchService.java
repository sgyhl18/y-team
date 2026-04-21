package com.hgi.healtharchive.domain.ruleexec.batch;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.ruleexec.RuleExecutionSnapshot;
import com.hgi.healtharchive.domain.ruleexec.RuleExecutionSnapshotBuilder;
import com.hgi.healtharchive.domain.ruleexec.RuleExecutionSnapshotPayload;
import com.hgi.healtharchive.domain.ruleexec.RuleExecutionSnapshotRepository;
import com.hgi.healtharchive.domain.ruleexec.RuleExecutionTrace;
import com.hgi.healtharchive.domain.ruleexec.RuleExecutionTraceRepository;
import com.hgi.healtharchive.domain.ruleexec.RuleExecutionType;
import com.hgi.healtharchive.domain.ruleexec.RuleAuditEventService;
import com.hgi.healtharchive.domain.ruleexec.RuleReplayDataMode;
import com.hgi.healtharchive.domain.ruleexec.RuleReplayMode;
import com.hgi.healtharchive.domain.rulerelease.RuleReleaseScopeResolution;
import com.hgi.healtharchive.domain.rulerelease.RuleVersionResolver;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.CONFLICT;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
@RequiredArgsConstructor
public class RuleReplayBatchService {

    private static final int MAX_BATCH_SIZE = 100;

    private final RuleReplayBatchRepository batchRepository;
    private final RuleReplayBatchItemRepository itemRepository;
    private final RuleExecutionTraceRepository traceRepository;
    private final RuleExecutionSnapshotRepository snapshotRepository;
    private final RuleExecutionSnapshotBuilder snapshotBuilder;
    private final ObjectMapper objectMapper;
    private final RuleVersionResolver versionResolver;
    private final RuleAuditEventService auditEventService;

    @Transactional
    public RuleReplayBatch createPersonaBatch(List<String> personaKeys, String reason, String operator, String replayDataMode, String scopeMode) {
        List<String> targets = normalizeTargetKeys(personaKeys);
        ensureBatchCreationAllowed(targets, reason);
        String normalizedScopeMode = normalizeScopeMode(scopeMode);
        RuleReplayBatch batch = newBatch(
                "PERSONA_BATCH",
                RuleExecutionType.RUN_FULL.name(),
                RuleReplayMode.MANUAL_REPLAY.name(),
                normalizeReplayDataMode(replayDataMode),
                normalizedScopeMode,
                operator,
                reason,
                targets.size());
        batch = batchRepository.save(batch);
        List<RuleReplayBatchItem> items = new ArrayList<>();
        for (String targetKey : targets) {
            BatchClinicalContext context = resolveClinicalContext(targetKey, null, operator);
            RuleReleaseScopeResolution scopeResolution = resolvePersonaBatchScope(targetKey, operator, normalizedScopeMode);
            RuleReplayBatchItem item = new RuleReplayBatchItem();
            item.setBatchId(batch.getId());
            item.setTargetKey(targetKey);
            item.setExecutionType(RuleExecutionType.RUN_FULL.name());
            item.setStatus("PENDING");
            item.setIdempotencyKey("batch-" + batch.getBatchCode() + "-" + targetKey);
            item.setReplayDataMode(batch.getReplayDataMode());
            item.setScopeType(scopeResolution.scopeType());
            item.setScopeKey(scopeResolution.scopeKey());
            item.setScopeFallbackUsed(scopeResolution.fallbackUsed());
            item.setRuleVersionEffective(scopeResolution.versionCode());
            item.setClinicalContextKey(context.clinicalContextKey());
            item.setDiseaseCode(context.diseaseCode());
            item.setCareGapCode(context.careGapCode());
            item.setPathwayCode(context.pathwayCode());
            item.setCreatedAt(LocalDateTime.now());
            items.add(item);
        }
        itemRepository.saveAll(items);
        return batch;
    }

    @Transactional
    public RuleReplayBatch createTraceBatch(List<Long> traceIds, String reason, String operator) {
        List<Long> normalizedTraceIds = normalizeTraceIds(traceIds);
        if (normalizedTraceIds.size() > MAX_BATCH_SIZE) {
            throw new ResponseStatusException(BAD_REQUEST, "Replay batch exceeds limit 100");
        }
        List<RuleExecutionTrace> traces = traceRepository.findAllById(normalizedTraceIds);
        if (traces.size() != normalizedTraceIds.size()) {
            throw new ResponseStatusException(NOT_FOUND, "Some source traces do not exist");
        }
        LinkedHashSet<String> uniqueTargets = new LinkedHashSet<>();
        for (RuleExecutionTrace trace : traces) {
            if (!RuleExecutionType.RUN_FULL.name().equals(trace.getExecutionType())) {
                throw new ResponseStatusException(BAD_REQUEST, "S40 batch replay only supports RUN_FULL traces");
            }
            if (!uniqueTargets.add(trace.getTargetKey())) {
                throw new ResponseStatusException(BAD_REQUEST, "Duplicate targetKey in trace batch: " + trace.getTargetKey());
            }
        }
        ensureBatchCreationAllowed(new ArrayList<>(uniqueTargets), reason);
        RuleReplayBatch batch = newBatch(
                "TRACE_BATCH",
                RuleExecutionType.RUN_FULL.name(),
                RuleReplayMode.TRACE_REPLAY.name(),
                deriveBatchReplayDataMode(traces),
                "ORIGINAL_SCOPE",
                operator,
                reason,
                traces.size());
        batch = batchRepository.save(batch);
        List<RuleReplayBatchItem> items = new ArrayList<>();
        for (RuleExecutionTrace trace : traces) {
            BatchClinicalContext context = resolveClinicalContext(trace.getTargetKey(), trace.getId(), operator);
            RuleReplayBatchItem item = new RuleReplayBatchItem();
            item.setBatchId(batch.getId());
            item.setTargetKey(trace.getTargetKey());
            item.setSourceTraceId(trace.getId());
            item.setExecutionType(RuleExecutionType.RUN_FULL.name());
            item.setStatus("PENDING");
            item.setIdempotencyKey("batch-" + batch.getBatchCode() + "-trace-" + trace.getId());
            item.setReplayDataMode(defaultReplayDataMode(trace));
            item.setRuleVersionEffective(trace.getRuleVersion());
            item.setScopeType(trace.getScopeType());
            item.setScopeKey(trace.getScopeKey());
            item.setScopeFallbackUsed(Boolean.TRUE.equals(trace.getScopeFallbackUsed()));
            item.setClinicalContextKey(context.clinicalContextKey());
            item.setDiseaseCode(context.diseaseCode());
            item.setCareGapCode(context.careGapCode());
            item.setPathwayCode(context.pathwayCode());
            item.setCreatedAt(LocalDateTime.now());
            items.add(item);
        }
        itemRepository.saveAll(items);
        return batch;
    }

    @Transactional
    public RuleReplayBatch markBatchRunning(Long batchId) {
        RuleReplayBatch batch = getBatch(batchId);
        if ("CANCELLED".equals(batch.getStatus())) {
            return batch;
        }
        if (!"RUNNING".equals(batch.getStatus())) {
            boolean firstStart = batch.getStartedAt() == null;
            batch.setStatus("RUNNING");
            if (batch.getStartedAt() == null) {
                batch.setStartedAt(LocalDateTime.now());
            }
            batchRepository.save(batch);
            if (firstStart) {
                auditEventService.recordBatchStarted(batch.getId(), batch.getCreatedBy(), batch.getReason());
            }
        }
        return batch;
    }

    @Transactional
    public RuleReplayBatchItem markItemRunning(Long itemId) {
        RuleReplayBatchItem item = itemRepository.findById(itemId)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Replay batch item not found"));
        item.setStatus("RUNNING");
        item.setStartedAt(LocalDateTime.now());
        return itemRepository.save(item);
    }

    @Transactional
    public void markItemSuccess(Long itemId, Long resultTraceId, String ruleVersionEffective) {
        RuleReplayBatchItem item = getItem(itemId);
        item.setStatus("SUCCESS");
        item.setResultTraceId(resultTraceId);
        item.setRuleVersionEffective(ruleVersionEffective);
        item.setFinishedAt(LocalDateTime.now());
        itemRepository.save(item);
        refreshBatchSummary(item.getBatchId());
    }

    @Transactional
    public void markItemFailed(Long itemId, String errorCode, String errorMessage, Long resultTraceId, String ruleVersionEffective) {
        RuleReplayBatchItem item = getItem(itemId);
        item.setStatus("FAILED");
        item.setErrorCode(errorCode);
        item.setErrorMessage(trim(errorMessage, 500));
        item.setResultTraceId(resultTraceId);
        item.setRuleVersionEffective(ruleVersionEffective);
        item.setFinishedAt(LocalDateTime.now());
        itemRepository.save(item);
        refreshBatchSummary(item.getBatchId());
    }

    @Transactional
    public void markItemSkipped(Long itemId, Long resultTraceId, String ruleVersionEffective, String errorCode, String errorMessage) {
        RuleReplayBatchItem item = getItem(itemId);
        item.setStatus("SKIPPED");
        item.setResultTraceId(resultTraceId);
        item.setRuleVersionEffective(ruleVersionEffective);
        item.setErrorCode(errorCode);
        item.setErrorMessage(trim(errorMessage, 500));
        item.setFinishedAt(LocalDateTime.now());
        itemRepository.save(item);
        refreshBatchSummary(item.getBatchId());
    }

    @Transactional
    public void cancelBatch(Long batchId) {
        RuleReplayBatch batch = getBatch(batchId);
        if ("SUCCESS".equals(batch.getStatus()) || "FAILED".equals(batch.getStatus())) {
            return;
        }
        batch.setStatus("CANCELLED");
        itemRepository.findByBatchIdOrderByIdAsc(batchId).stream()
                .filter(item -> "PENDING".equals(item.getStatus()))
                .forEach(item -> {
                    item.setStatus("CANCELLED");
                    item.setFinishedAt(LocalDateTime.now());
                    itemRepository.save(item);
                });
        refreshBatchSummary(batchId);
    }

    @Transactional(readOnly = true)
    public Optional<RuleReplayBatch> findRunningBatch() {
        return batchRepository.findFirstByStatusOrderByCreatedAtAsc("RUNNING");
    }

    @Transactional(readOnly = true)
    public Optional<RuleReplayBatch> findPendingBatch() {
        return batchRepository.findFirstByStatusOrderByCreatedAtAsc("PENDING");
    }

    @Transactional(readOnly = true)
    public Optional<RuleReplayBatchItem> findNextPendingItem(Long batchId) {
        return itemRepository.findFirstByBatchIdAndStatusOrderByIdAsc(batchId, "PENDING");
    }

    @Transactional(readOnly = true)
    public List<RuleReplayBatch> findRecentBatches() {
        return batchRepository.findTop20ByOrderByCreatedAtDesc();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getBatchDetail(Long batchId) {
        RuleReplayBatch batch = getBatch(batchId);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("batch", batch);
        result.put("items", itemRepository.findByBatchIdOrderByIdAsc(batchId));
        return result;
    }

    @Transactional
    public void refreshBatchSummary(Long batchId) {
        RuleReplayBatch batch = getBatch(batchId);
        String previousStatus = batch.getStatus();
        List<RuleReplayBatchItem> items = itemRepository.findByBatchIdOrderByIdAsc(batchId);
        int success = count(items, "SUCCESS");
        int failed = count(items, "FAILED");
        int skipped = count(items, "SKIPPED");
        int cancelled = count(items, "CANCELLED");
        int running = count(items, "RUNNING");
        int pending = count(items, "PENDING");
        batch.setSuccessCount(success);
        batch.setFailedCount(failed);
        batch.setSkippedCount(skipped);
        batch.setCancelledCount(cancelled);
        if ("CANCELLED".equals(batch.getStatus()) && pending == 0 && running == 0) {
            batch.setFinishedAt(LocalDateTime.now());
        } else if (running > 0 || pending > 0) {
            if (!"CANCELLED".equals(batch.getStatus())) {
                batch.setStatus("RUNNING");
            }
        } else if (failed == items.size() && items.size() > 0) {
            batch.setStatus("FAILED");
            batch.setFinishedAt(LocalDateTime.now());
        } else if (failed > 0) {
            batch.setStatus("PARTIAL");
            batch.setFinishedAt(LocalDateTime.now());
        } else if (cancelled == items.size() && items.size() > 0) {
            batch.setStatus("CANCELLED");
            batch.setFinishedAt(LocalDateTime.now());
        } else {
            batch.setStatus("SUCCESS");
            batch.setFinishedAt(LocalDateTime.now());
        }
        batchRepository.save(batch);
        if (!Objects.equals(previousStatus, batch.getStatus())
                && List.of("SUCCESS", "FAILED", "PARTIAL", "CANCELLED").contains(batch.getStatus())) {
            Map<String, Object> detail = new LinkedHashMap<>();
            detail.put("totalCount", batch.getTotalCount());
            detail.put("successCount", batch.getSuccessCount());
            detail.put("failedCount", batch.getFailedCount());
            detail.put("skippedCount", batch.getSkippedCount());
            detail.put("cancelledCount", batch.getCancelledCount());
            auditEventService.recordBatchFinished(batch.getId(), batch.getStatus(), detail);
        }
    }

    private RuleReplayBatch newBatch(String batchType, String executionType, String replayMode, String replayDataMode,
                                     String scopeMode,
                                     String operator, String reason, int totalCount) {
        RuleReplayBatch batch = new RuleReplayBatch();
        batch.setBatchCode(UUID.randomUUID().toString());
        batch.setBatchType(batchType);
        batch.setExecutionType(executionType);
        batch.setReplayMode(replayMode);
        batch.setReplayDataMode(replayDataMode);
        batch.setScopeMode(scopeMode);
        batch.setStatus("PENDING");
        batch.setReason(reason.trim());
        batch.setCreatedBy(operator);
        batch.setTotalCount(totalCount);
        batch.setSuccessCount(0);
        batch.setFailedCount(0);
        batch.setSkippedCount(0);
        batch.setCancelledCount(0);
        batch.setCreatedAt(LocalDateTime.now());
        return batch;
    }

    private void ensureBatchCreationAllowed(List<String> targetKeys, String reason) {
        if (reason == null || reason.isBlank()) {
            throw new ResponseStatusException(BAD_REQUEST, "reason is required");
        }
        if (targetKeys.isEmpty()) {
            throw new ResponseStatusException(BAD_REQUEST, "No targets provided");
        }
        if (targetKeys.size() > MAX_BATCH_SIZE) {
            throw new ResponseStatusException(BAD_REQUEST, "Replay batch exceeds limit 100");
        }
        if (batchRepository.existsByStatus("RUNNING")) {
            throw new ResponseStatusException(CONFLICT, "Another replay batch is currently running");
        }
    }

    private List<String> normalizeTargetKeys(List<String> personaKeys) {
        LinkedHashSet<String> unique = new LinkedHashSet<>();
        if (personaKeys != null) {
            personaKeys.stream()
                    .filter(Objects::nonNull)
                    .map(String::trim)
                    .filter(value -> !value.isBlank())
                    .forEach(value -> {
                        if (!unique.add(value)) {
                            throw new ResponseStatusException(BAD_REQUEST, "Duplicate targetKey in batch: " + value);
                        }
                    });
        }
        return new ArrayList<>(unique);
    }

    private List<Long> normalizeTraceIds(List<Long> traceIds) {
        LinkedHashSet<Long> unique = new LinkedHashSet<>();
        if (traceIds != null) {
            traceIds.stream()
                    .filter(Objects::nonNull)
                    .forEach(value -> {
                        if (!unique.add(value)) {
                            throw new ResponseStatusException(BAD_REQUEST, "Duplicate traceId in batch: " + value);
                        }
                    });
        }
        return new ArrayList<>(unique);
    }

    private String normalizeReplayDataMode(String replayDataMode) {
        if (replayDataMode == null || replayDataMode.isBlank()) {
            return RuleReplayDataMode.CURRENT_DATA.name();
        }
        return RuleReplayDataMode.valueOf(replayDataMode.trim().toUpperCase()).name();
    }

    private String normalizeScopeMode(String scopeMode) {
        if (scopeMode == null || scopeMode.isBlank()) {
            return "CURRENT_SCOPE";
        }
        String normalized = scopeMode.trim().toUpperCase();
        if (!List.of("CURRENT_SCOPE", "ORIGINAL_SCOPE").contains(normalized)) {
            throw new ResponseStatusException(BAD_REQUEST, "Unsupported scopeMode: " + scopeMode);
        }
        return normalized;
    }

    private String deriveBatchReplayDataMode(List<RuleExecutionTrace> traces) {
        return traces.stream().allMatch(trace -> RuleReplayDataMode.SNAPSHOT.name().equals(defaultReplayDataMode(trace)))
                ? RuleReplayDataMode.SNAPSHOT.name()
                : RuleReplayDataMode.CURRENT_DATA.name();
    }

    private String defaultReplayDataMode(RuleExecutionTrace trace) {
        return snapshotRepository.findByTraceId(trace.getId()).isPresent()
                ? RuleReplayDataMode.SNAPSHOT.name()
                : RuleReplayDataMode.CURRENT_DATA.name();
    }

    private RuleReleaseScopeResolution resolvePersonaBatchScope(String targetKey, String operator, String scopeMode) {
        if ("ORIGINAL_SCOPE".equals(scopeMode)) {
            RuleExecutionTrace latestTrace = traceRepository.findByTargetKeyOrderByStartedAtDesc(targetKey).stream().findFirst().orElse(null);
            if (latestTrace != null && latestTrace.getScopeType() != null && latestTrace.getScopeKey() != null) {
                return new RuleReleaseScopeResolution(
                        "PIPELINE",
                        latestTrace.getRuleVersion(),
                        latestTrace.getScopeType(),
                        latestTrace.getScopeKey(),
                        versionResolver.currentEnvironment(),
                        true,
                        Boolean.TRUE.equals(latestTrace.getScopeFallbackUsed()));
            }
        }
        return versionResolver.resolvePipelineVersion(targetKey, operator);
    }

    private BatchClinicalContext resolveClinicalContext(String targetKey, Long sourceTraceId, String operator) {
        RuleExecutionSnapshotPayload payload = sourceTraceId != null
                ? snapshotRepository.findByTraceId(sourceTraceId).map(this::readPayload).orElse(null)
                : snapshotRepository.findTopByTargetKeyOrderByCreatedAtDesc(targetKey).map(this::readPayload).orElse(null);
        if (payload == null) {
            payload = snapshotBuilder.build(
                    RuleExecutionType.RUN_FULL,
                    new com.hgi.healtharchive.domain.ruleexec.RuleExecutionRequest(
                            targetKey, null, operator, "BATCH_CONTEXT", RuleReplayDataMode.CURRENT_DATA.name(),
                            null, null, false,
                            UUID.randomUUID().toString(), UUID.randomUUID().toString(), 1_000));
        }
        String clinicalContextKey = null;
        String diseaseCode = null;
        String careGapCode = firstString(payload.careGapSummary(), "gapCodes");
        String pathwayCode = firstPathwayCode(payload.pathwaySummary());
        if (payload.taskOrigins() != null) {
            for (Map<String, Object> origin : payload.taskOrigins()) {
                clinicalContextKey = firstNonBlank(clinicalContextKey, asString(origin.get("clinicalContextKey")));
                diseaseCode = firstNonBlank(diseaseCode, asString(origin.get("diseaseCode")));
                careGapCode = firstNonBlank(careGapCode, asString(origin.get("careGapCode")));
                pathwayCode = firstNonBlank(pathwayCode, asString(origin.get("pathwayCode")));
            }
        }
        if (diseaseCode == null) {
            diseaseCode = firstString(payload.chronicSummary(), "diseaseCodes");
        }
        if (clinicalContextKey == null) {
            clinicalContextKey = firstNonBlank(careGapCode, pathwayCode, diseaseCode);
        }
        return new BatchClinicalContext(clinicalContextKey, diseaseCode, careGapCode, pathwayCode);
    }

    private RuleExecutionSnapshotPayload readPayload(RuleExecutionSnapshot snapshot) {
        try {
            return objectMapper.readValue(snapshot.getPayloadJson(), RuleExecutionSnapshotPayload.class);
        } catch (Exception ex) {
            return null;
        }
    }

    private String firstString(Map<String, Object> container, String key) {
        if (container == null) {
            return null;
        }
        Object value = container.get(key);
        if (value instanceof List<?> list && !list.isEmpty()) {
            Object first = list.getFirst();
            return first != null ? String.valueOf(first) : null;
        }
        return null;
    }

    @SuppressWarnings("unchecked")
    private String firstPathwayCode(Map<String, Object> pathwaySummary) {
        if (pathwaySummary == null) {
            return null;
        }
        Object pathways = pathwaySummary.get("pathways");
        if (pathways instanceof List<?> list && !list.isEmpty() && list.getFirst() instanceof Map<?, ?> map) {
            Object value = ((Map<String, Object>) map).get("pathwayCode");
            return value != null ? String.valueOf(value) : null;
        }
        return null;
    }

    private String asString(Object value) {
        return value == null ? null : String.valueOf(value);
    }

    private String firstNonBlank(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value;
            }
        }
        return null;
    }

    private int count(List<RuleReplayBatchItem> items, String status) {
        return (int) items.stream().filter(item -> status.equals(item.getStatus())).count();
    }

    private String trim(String value, int max) {
        if (value == null) {
            return null;
        }
        return value.length() <= max ? value : value.substring(0, max);
    }

    private RuleReplayBatch getBatch(Long batchId) {
        return batchRepository.findById(batchId)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Replay batch not found"));
    }

    private RuleReplayBatchItem getItem(Long itemId) {
        return itemRepository.findById(itemId)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Replay batch item not found"));
    }

    public record BatchClinicalContext(String clinicalContextKey, String diseaseCode, String careGapCode, String pathwayCode) {}
}
