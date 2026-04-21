package com.hgi.healtharchive.domain.ruleexec;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class RuleAuditEventService {

    private final RuleAuditEventRepository repository;
    private final ObjectMapper objectMapper;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordReplayStarted(RuleReplayRequest request) {
        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("reason", request.reason());
        detail.put("replayMode", request.replayMode());
        detail.put("replayDataMode", request.replayDataMode());
        detail.put("requestId", request.requestId());
        detail.put("idempotencyKey", request.idempotencyKey());
        record(buildBase("replay_started", request.targetKey(), "STARTED", detail)
                .traceId(request.sourceTraceId())
                .ruleVersion(request.ruleVersionOverride())
                .scope(request.scopeTypeOverride(), request.scopeKeyOverride()));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordReplayStarted(RuleExecutionTrace trace, String reason) {
        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("reason", reason);
        detail.put("replayMode", trace.getReplayMode());
        detail.put("replayDataMode", trace.getReplayDataMode());
        detail.put("requestId", trace.getRequestId());
        detail.put("idempotencyKey", trace.getIdempotencyKey());
        record(buildBase("replay_started", trace.getTargetKey(), "STARTED", detail)
                .traceId(trace.getId())
                .ruleVersion(trace.getRuleVersion())
                .scope(trace.getScopeType(), trace.getScopeKey()));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordReplayFinished(RuleExecutionTrace trace) {
        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("replayMode", trace.getReplayMode());
        detail.put("replayDataMode", trace.getReplayDataMode());
        detail.put("errorCode", trace.getErrorCode());
        detail.put("errorMessage", trace.getErrorMessage());
        record(buildBase("replay_finished", trace.getTargetKey(), trace.getStatus(), detail)
                .traceId(trace.getId())
                .ruleVersion(trace.getRuleVersion())
                .scope(trace.getScopeType(), trace.getScopeKey()));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordReplayFinishedFallback(RuleReplayRequest request, String status, String errorCode, String errorMessage) {
        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("replayMode", request.replayMode());
        detail.put("replayDataMode", request.replayDataMode());
        detail.put("errorCode", errorCode);
        detail.put("errorMessage", errorMessage);
        record(buildBase("replay_finished", request.targetKey(), status, detail)
                .traceId(request.sourceTraceId())
                .ruleVersion(request.ruleVersionOverride())
                .scope(request.scopeTypeOverride(), request.scopeKeyOverride()));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordBatchStarted(Long batchId, String createdBy, String reason) {
        Map<String, Object> detail = Map.of("createdBy", createdBy, "reason", reason);
        record(buildBase("batch_started", null, "STARTED", detail).batch(batchId, null));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordBatchFinished(Long batchId, String status, Map<String, Object> detail) {
        record(buildBase("batch_finished", null, status, detail).batch(batchId, null));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordBusinessEffect(String eventType, Long traceId, Long batchId, Long batchItemId,
                                     String targetKey, String entityType, Long entityId,
                                     String clinicalContextKey, String diseaseCode,
                                     String careGapCode, String pathwayCode,
                                     String ruleVersion, String scopeType, String scopeKey,
                                     String status, Map<String, Object> detail) {
        record(buildBase(eventType, targetKey, status, detail)
                .traceId(traceId)
                .batch(batchId, batchItemId)
                .entity(entityType, entityId)
                .clinical(clinicalContextKey, diseaseCode, careGapCode, pathwayCode)
                .ruleVersion(ruleVersion)
                .scope(scopeType, scopeKey));
    }

    private void record(AuditEventBuilder builder) {
        RuleAuditEvent event = new RuleAuditEvent();
        event.setTraceId(builder.traceId);
        event.setBatchId(builder.batchId);
        event.setBatchItemId(builder.batchItemId);
        event.setEventType(builder.eventType);
        event.setTargetKey(builder.targetKey);
        event.setEntityType(builder.entityType);
        event.setEntityId(builder.entityId);
        event.setClinicalContextKey(builder.clinicalContextKey);
        event.setDiseaseCode(builder.diseaseCode);
        event.setCareGapCode(builder.careGapCode);
        event.setPathwayCode(builder.pathwayCode);
        event.setRuleVersion(builder.ruleVersion);
        event.setScopeType(builder.scopeType);
        event.setScopeKey(builder.scopeKey);
        event.setStatus(builder.status);
        event.setDetailJson(toJson(builder.detail));
        event.setCreatedAt(LocalDateTime.now());
        repository.save(event);
    }

    private String toJson(Map<String, Object> detail) {
        if (detail == null || detail.isEmpty()) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(detail);
        } catch (JsonProcessingException ex) {
            return "{\"serializationError\":true}";
        }
    }

    private AuditEventBuilder buildBase(String eventType, String targetKey, String status, Map<String, Object> detail) {
        AuditEventBuilder builder = new AuditEventBuilder();
        builder.eventType = eventType;
        builder.targetKey = targetKey;
        builder.status = status;
        builder.detail = detail;
        return builder;
    }

    private static final class AuditEventBuilder {
        private Long traceId;
        private Long batchId;
        private Long batchItemId;
        private String eventType;
        private String targetKey;
        private String entityType;
        private Long entityId;
        private String clinicalContextKey;
        private String diseaseCode;
        private String careGapCode;
        private String pathwayCode;
        private String ruleVersion;
        private String scopeType;
        private String scopeKey;
        private String status;
        private Map<String, Object> detail;

        private AuditEventBuilder traceId(Long traceId) {
            this.traceId = traceId;
            return this;
        }

        private AuditEventBuilder batch(Long batchId, Long batchItemId) {
            this.batchId = batchId;
            this.batchItemId = batchItemId;
            return this;
        }

        private AuditEventBuilder entity(String entityType, Long entityId) {
            this.entityType = entityType;
            this.entityId = entityId;
            return this;
        }

        private AuditEventBuilder clinical(String clinicalContextKey, String diseaseCode,
                                           String careGapCode, String pathwayCode) {
            this.clinicalContextKey = clinicalContextKey;
            this.diseaseCode = diseaseCode;
            this.careGapCode = careGapCode;
            this.pathwayCode = pathwayCode;
            return this;
        }

        private AuditEventBuilder ruleVersion(String ruleVersion) {
            this.ruleVersion = ruleVersion;
            return this;
        }

        private AuditEventBuilder scope(String scopeType, String scopeKey) {
            this.scopeType = scopeType;
            this.scopeKey = scopeKey;
            return this;
        }
    }
}
