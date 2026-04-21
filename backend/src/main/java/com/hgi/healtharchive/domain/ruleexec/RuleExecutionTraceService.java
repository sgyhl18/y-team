package com.hgi.healtharchive.domain.ruleexec;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class RuleExecutionTraceService {

    private final RuleExecutionTraceRepository traceRepository;
    private final RuleExecutionStepRepository stepRepository;
    private final ObjectMapper objectMapper;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public RuleExecutionTrace start(RuleExecutionType type, RuleExecutionRequest request) {
        return startTrace(type, request, null, null, null);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public RuleExecutionTrace startReplay(RuleExecutionType type, RuleExecutionRequest request,
                                          Long sourceTraceId, RuleReplayMode replayMode, String idempotencyKey) {
        return startTrace(type, request, sourceTraceId, replayMode, idempotencyKey);
    }

    @Transactional(readOnly = true)
    public java.util.Optional<RuleExecutionTrace> findLatestByRequestId(String requestId) {
        return traceRepository.findTopByRequestIdOrderByStartedAtDesc(requestId);
    }

    @Transactional(readOnly = true)
    public java.util.Optional<RuleExecutionTrace> findLatestByIdempotencyKey(String idempotencyKey) {
        return traceRepository.findTopByIdempotencyKeyOrderByStartedAtDesc(idempotencyKey);
    }

    private RuleExecutionTrace startTrace(RuleExecutionType type, RuleExecutionRequest request,
                                          Long sourceTraceId, RuleReplayMode replayMode, String idempotencyKey) {
        RuleExecutionTrace trace = new RuleExecutionTrace();
        trace.setRequestId(request.requestId());
        trace.setTraceId(request.traceId());
        trace.setExecutionType(type.name());
        trace.setTargetKey(request.targetKey());
        trace.setRuleVersion(request.ruleVersion());
        trace.setOperator(request.operator());
        trace.setTriggerSource(request.triggerSource());
        trace.setRequestPayloadJson(writeJson(request));
        trace.setReplaySourceTraceId(sourceTraceId);
        trace.setReplayMode(replayMode != null ? replayMode.name() : null);
        trace.setReplayDataMode(request.replayDataMode());
        trace.setScopeType(request.scopeType());
        trace.setScopeKey(request.scopeKey());
        trace.setScopeFallbackUsed(request.scopeFallbackUsed());
        trace.setIdempotencyKey(idempotencyKey);
        trace.setStatus(RuleExecutionStatus.RUNNING.name());
        trace.setStartedAt(LocalDateTime.now());
        return traceRepository.saveAndFlush(trace);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void stepSuccess(Long traceId, RuleExecutionStepCode stepCode, Object input, Object output) {
        RuleExecutionStep step = new RuleExecutionStep();
        step.setTraceIdRef(traceId);
        step.setStepCode(stepCode.name());
        step.setStatus(RuleExecutionStatus.SUCCESS.name());
        step.setInputJson(writeJson(input));
        step.setOutputJson(writeJson(output));
        step.setCreatedAt(LocalDateTime.now());
        stepRepository.saveAndFlush(step);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void stepFailed(Long traceId, RuleExecutionStepCode stepCode, Object input, String errorMessage) {
        RuleExecutionStep step = new RuleExecutionStep();
        step.setTraceIdRef(traceId);
        step.setStepCode(stepCode.name());
        step.setStatus(RuleExecutionStatus.FAILED.name());
        step.setInputJson(writeJson(input));
        step.setErrorMessage(truncate(errorMessage));
        step.setCreatedAt(LocalDateTime.now());
        stepRepository.saveAndFlush(step);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void stepSkipped(Long traceId, RuleExecutionStepCode stepCode, Object input, Object output) {
        RuleExecutionStep step = new RuleExecutionStep();
        step.setTraceIdRef(traceId);
        step.setStepCode(stepCode.name());
        step.setStatus(RuleExecutionStatus.SKIPPED.name());
        step.setInputJson(writeJson(input));
        step.setOutputJson(writeJson(output));
        step.setCreatedAt(LocalDateTime.now());
        stepRepository.saveAndFlush(step);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void finishSuccess(Long traceId) {
        finish(traceId, RuleExecutionStatus.SUCCESS, null, null);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void finishPartial(Long traceId, String errorMessage) {
        finish(traceId, RuleExecutionStatus.PARTIAL, null, errorMessage);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void finishFailed(Long traceId, String errorCode, String errorMessage) {
        finish(traceId, RuleExecutionStatus.FAILED, errorCode, errorMessage);
    }

    private void finish(Long traceId, RuleExecutionStatus status, String errorCode, String errorMessage) {
        RuleExecutionTrace trace = traceRepository.findById(traceId)
                .orElseThrow(() -> new IllegalArgumentException("Trace not found: " + traceId));
        LocalDateTime finishedAt = LocalDateTime.now();
        trace.setFinishedAt(finishedAt);
        trace.setDurationMs(Duration.between(trace.getStartedAt(), finishedAt).toMillis());
        trace.setStatus(status.name());
        trace.setErrorCode(errorCode);
        trace.setErrorMessage(truncate(errorMessage));
        traceRepository.saveAndFlush(trace);
    }

    private String writeJson(Object value) {
        if (value == null) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException ex) {
            return "{\"serializationError\":true}";
        }
    }

    private String truncate(String text) {
        if (text == null) {
            return null;
        }
        return text.length() <= 500 ? text : text.substring(0, 500);
    }
}
