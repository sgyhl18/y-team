package com.hgi.healtharchive.domain.ruleexec;

import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class RuleReplayService {

    private final RuleExecutionFacade ruleExecutionFacade;
    private final RuleExecutionTraceRepository traceRepository;
    private final RuleExecutionTraceService traceService;
    private final RuleExecutionIdempotencyLockRepository lockRepository;
    private final RuleExecutionSnapshotRepository snapshotRepository;
    private final RuleAuditEventService auditEventService;

    public Map<String, Object> replayByPersona(String targetKey, String operator, String reason, String idempotencyKey,
                                               String replayDataMode) {
        requireReason(reason);
        requireIdempotencyKey(idempotencyKey);
        RuleReplayRequest request = new RuleReplayRequest(
                targetKey,
                RuleReplayMode.MANUAL_REPLAY.name(),
                normalizeReplayDataMode(replayDataMode, RuleReplayDataMode.CURRENT_DATA),
                null,
                null,
                null,
                null,
                null,
                operator,
                reason.trim(),
                UUID.randomUUID().toString(),
                idempotencyKey.trim(),
                10_000
        );
        return executeReplay(request);
    }

    public Map<String, Object> replayByTraceId(Long traceId, String operator, String reason, String idempotencyKey,
                                               String replayDataMode) {
        requireReason(reason);
        requireIdempotencyKey(idempotencyKey);
        RuleExecutionTrace sourceTrace = traceRepository.findById(traceId)
                .orElseThrow(() -> new IllegalArgumentException("Trace not found: " + traceId));
        if (!RuleExecutionType.RUN_FULL.name().equals(sourceTrace.getExecutionType())) {
            throw new IllegalArgumentException("Replay only supports RUN_FULL traces in S36");
        }
        RuleReplayMode replayMode = RuleExecutionStatus.FAILED.name().equals(sourceTrace.getStatus())
                ? RuleReplayMode.COMPENSATION_RETRY
                : RuleReplayMode.TRACE_REPLAY;
        RuleReplayRequest request = new RuleReplayRequest(
                sourceTrace.getTargetKey(),
                replayMode.name(),
                normalizeReplayDataMode(replayDataMode, defaultReplayDataMode(sourceTrace)),
                sourceTrace.getId(),
                sourceTrace.getRuleVersion(),
                sourceTrace.getScopeType(),
                sourceTrace.getScopeKey(),
                sourceTrace.getScopeFallbackUsed(),
                operator,
                reason.trim(),
                UUID.randomUUID().toString(),
                idempotencyKey.trim(),
                10_000
        );
        return executeReplay(request);
    }

    public Map<String, Object> getReplayChain(Long traceId) {
        RuleExecutionTrace sourceTrace = traceRepository.findById(traceId)
                .orElseThrow(() -> new IllegalArgumentException("Trace not found: " + traceId));
        List<RuleExecutionTrace> replays = traceRepository.findByReplaySourceTraceIdOrderByStartedAtDesc(traceId);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("sourceTrace", sourceTrace);
        result.put("sourceRuleVersion", sourceTrace.getRuleVersion());
        result.put("sourceStatus", sourceTrace.getStatus());
        result.put("replayCount", replays.size());
        result.put("replays", replays);
        return result;
    }

    private Map<String, Object> executeReplay(RuleReplayRequest request) {
        RuleExecutionIdempotencyLock lock = acquireLock(request);
        RuleExecutionTrace trace = null;
        try {
            ruleExecutionFacade.replayRunFull(request);
        } catch (RuntimeException ex) {
            updateLock(lock, RuleExecutionStatus.FAILED, latestTraceId(request.requestId()));
        }

        trace = traceService.findLatestByRequestId(request.requestId()).orElse(null);
        if (trace == null) {
            auditEventService.recordReplayStarted(request);
            auditEventService.recordReplayFinishedFallback(
                    request,
                    RuleExecutionStatus.FAILED.name(),
                    "REPLAY_TRACE_MISSING",
                    "Replay trace not found for requestId=" + request.requestId());
            throw new IllegalStateException("Replay trace not found for requestId=" + request.requestId());
        }
        updateLock(lock, RuleExecutionStatus.valueOf(trace.getStatus()), trace.getId());
        auditEventService.recordReplayStarted(trace, request.reason());
        auditEventService.recordReplayFinished(trace);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("traceId", trace.getId());
        result.put("targetKey", trace.getTargetKey());
        result.put("executionType", trace.getExecutionType());
        result.put("ruleVersion", trace.getRuleVersion());
        result.put("status", trace.getStatus());
        result.put("replayMode", trace.getReplayMode());
        result.put("replayDataMode", trace.getReplayDataMode());
        result.put("replaySourceTraceId", trace.getReplaySourceTraceId());
        result.put("idempotencyKey", trace.getIdempotencyKey());
        result.put("scopeType", trace.getScopeType());
        result.put("scopeKey", trace.getScopeKey());
        result.put("scopeFallbackUsed", trace.getScopeFallbackUsed());
        result.put("errorCode", trace.getErrorCode());
        result.put("errorMessage", trace.getErrorMessage());
        return result;
    }

    @Transactional
    protected RuleExecutionIdempotencyLock acquireLock(RuleReplayRequest request) {
        RuleReplayMode replayMode = RuleReplayMode.valueOf(request.replayMode());
        try {
            RuleExecutionIdempotencyLock lock = new RuleExecutionIdempotencyLock();
            lock.setIdempotencyKey(request.idempotencyKey());
            lock.setReplayMode(replayMode.name());
            lock.setTargetKey(request.targetKey());
            lock.setRequestId(request.requestId());
            lock.setStatus(RuleExecutionStatus.RUNNING.name());
            return lockRepository.saveAndFlush(lock);
        } catch (DataIntegrityViolationException ex) {
            RuleExecutionIdempotencyLock existing = lockRepository.findByIdempotencyKeyAndReplayModeAndTargetKey(
                            request.idempotencyKey(), replayMode.name(), request.targetKey())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "RULE_EXECUTION_DUPLICATE_REQUEST"));
            RuleExecutionStatus existingStatus = RuleExecutionStatus.valueOf(existing.getStatus());
            if (existingStatus == RuleExecutionStatus.FAILED) {
                existing.setRequestId(request.requestId());
                existing.setStatus(RuleExecutionStatus.RUNNING.name());
                existing.setTraceId(null);
                return lockRepository.saveAndFlush(existing);
            }
            throw new ResponseStatusException(HttpStatus.CONFLICT, "RULE_EXECUTION_DUPLICATE_REQUEST");
        }
    }

    @Transactional
    protected void updateLock(RuleExecutionIdempotencyLock lock, RuleExecutionStatus status, Long traceId) {
        lock.setStatus(status.name());
        lock.setTraceId(traceId);
        lockRepository.saveAndFlush(lock);
    }

    private Long latestTraceId(String requestId) {
        return traceService.findLatestByRequestId(requestId)
                .map(RuleExecutionTrace::getId)
                .orElse(null);
    }

    private void requireReason(String reason) {
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("reason is required");
        }
    }

    private void requireIdempotencyKey(String idempotencyKey) {
        if (idempotencyKey == null || idempotencyKey.isBlank()) {
            throw new IllegalArgumentException("idempotencyKey is required");
        }
    }

    private String defaultReplayDataMode(RuleExecutionTrace sourceTrace) {
        if (snapshotRepository.findByTraceId(sourceTrace.getId()).isPresent()) {
            return RuleReplayDataMode.SNAPSHOT.name();
        }
        return RuleReplayDataMode.CURRENT_DATA.name();
    }

    private String normalizeReplayDataMode(String requestedMode, RuleReplayDataMode fallback) {
        if (requestedMode == null || requestedMode.isBlank()) {
            return fallback.name();
        }
        return RuleReplayDataMode.valueOf(requestedMode.trim().toUpperCase()).name();
    }

    private String normalizeReplayDataMode(String requestedMode, String fallback) {
        if (requestedMode == null || requestedMode.isBlank()) {
            return fallback;
        }
        return RuleReplayDataMode.valueOf(requestedMode.trim().toUpperCase()).name();
    }
}
