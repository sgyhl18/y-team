package com.hgi.healtharchive.domain.ruleexec;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.pathway.PathwayAssignmentResult;
import com.hgi.healtharchive.domain.pathway.TaskGenerationResult;
import com.hgi.healtharchive.domain.rulerelease.RuleReleaseScopeResolution;
import com.hgi.healtharchive.domain.rulerelease.RuleVersionResolver;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineClient;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineRemoteException;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineResultApplier;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class RuleExecutionFacade {

    private final RuleEngineClient ruleEngineClient;
    private final RuleEngineResultApplier resultApplier;
    private final RuleExecutionTraceService traceService;
    private final RuleVersionResolver versionResolver;
    private final RuleExecutionSnapshotBuilder snapshotBuilder;
    private final RuleExecutionSnapshotRepository snapshotRepository;
    private final ObjectMapper objectMapper;

    public Map<String, Object> runFull(RuleExecutionRequest request) {
        return executeRunFull(request, null, null, null);
    }

    public Map<String, Object> replayRunFull(RuleReplayRequest request) {
        RuleReplayMode replayMode = parseReplayMode(request.replayMode());
        RuleExecutionRequest executionRequest = new RuleExecutionRequest(
                request.targetKey(),
                resolveReplayVersion(request, replayMode),
                request.operator(),
                replayMode.name(),
                resolveReplayDataMode(request),
                request.scopeTypeOverride(),
                request.scopeKeyOverride(),
                Boolean.TRUE.equals(request.scopeFallbackUsedOverride()),
                request.requestId(),
                request.requestId(),
                request.timeoutMs()
        );
        return executeRunFull(executionRequest, request.sourceTraceId(), replayMode, request.idempotencyKey());
    }

    private Map<String, Object> executeRunFull(RuleExecutionRequest request, Long replaySourceTraceId,
                                               RuleReplayMode replayMode, String idempotencyKey) {
        RuleReleaseScopeResolution scopeResolution = resolveRunFullScope(request);
        RuleExecutionRequest effectiveRequest = request.withScope(
                scopeResolution.versionCode(),
                scopeResolution.scopeType(),
                scopeResolution.scopeKey(),
                scopeResolution.fallbackUsed());
        RuleExecutionTrace trace = replayMode == null
                ? traceService.start(RuleExecutionType.RUN_FULL, effectiveRequest)
                : traceService.startReplay(RuleExecutionType.RUN_FULL, effectiveRequest, replaySourceTraceId, replayMode, idempotencyKey);
        boolean partial = false;
        String partialMessage = null;

        try {
            saveSnapshot(trace, effectiveRequest);
            RuleExecutionContextHolder.set(trace.getId(), effectiveRequest.targetKey(), effectiveRequest.ruleVersion());
            Map<String, Object> result = ruleEngineClient.runFull(effectiveRequest.targetKey(), effectiveRequest.toRuleEngineContext());
            JsonNode root = objectMapper.valueToTree(result);

            JsonNode cfeNode = root.path("cfe");
            if (cfeNode.isMissingNode() || cfeNode.isNull()) {
                traceService.stepFailed(trace.getId(), RuleExecutionStepCode.CFE, Map.of("targetKey", effectiveRequest.targetKey()), "Missing cfe result");
                throw new IllegalStateException("Missing cfe result");
            }
            traceService.stepSuccess(trace.getId(), RuleExecutionStepCode.CFE, Map.of("targetKey", effectiveRequest.targetKey()), cfeNode);

            JsonNode stratNode = root.path("stratification");
            if (stratNode.isMissingNode() || stratNode.isNull()) {
                traceService.stepFailed(trace.getId(), RuleExecutionStepCode.STRAT, Map.of("targetKey", effectiveRequest.targetKey()), "Missing stratification result");
                throw new IllegalStateException("Missing stratification result");
            }
            traceService.stepSuccess(trace.getId(), RuleExecutionStepCode.STRAT, Map.of("targetKey", effectiveRequest.targetKey()), stratNode);

            JsonNode careGapNode = root.path("careGap");
            partial = partial | applySoftStep(trace.getId(), RuleExecutionStepCode.CAREGAP, careGapNode, () ->
                    resultApplier.applyCareGapResult(effectiveRequest.targetKey(), objectMapper.convertValue(careGapNode, Map.class)));
            if (partial && partialMessage == null) {
                partialMessage = "Soft-failed during CAREGAP/PATHWAY/TASKS apply";
            }

            JsonNode pathwayNode = root.path("pathway");
            partial = partial | applySoftStep(trace.getId(), RuleExecutionStepCode.PATHWAY, pathwayNode, () ->
                    resultApplier.applyPathwayResult(effectiveRequest.targetKey(), objectMapper.convertValue(pathwayNode, PathwayAssignmentResult.class)));
            if (partial && partialMessage == null) {
                partialMessage = "Soft-failed during CAREGAP/PATHWAY/TASKS apply";
            }

            JsonNode tasksNode = root.path("taskGeneration");
            partial = partial | applySoftStep(trace.getId(), RuleExecutionStepCode.TASKS, tasksNode, () ->
                    resultApplier.applyTaskGenerationResult(effectiveRequest.targetKey(), objectMapper.convertValue(tasksNode, TaskGenerationResult.class)));
            if (partial && partialMessage == null) {
                partialMessage = "Soft-failed during CAREGAP/PATHWAY/TASKS apply";
            }

            if (partial) {
                traceService.finishPartial(trace.getId(), partialMessage);
            } else {
                traceService.finishSuccess(trace.getId());
            }
            return result;
        } catch (RuleEngineRemoteException ex) {
            traceService.finishFailed(trace.getId(), mapRemoteError(ex), ex.getUserMessage());
            throw ex;
        } catch (IllegalStateException ex) {
            traceService.finishFailed(trace.getId(), mapIllegalState(ex), ex.getMessage());
            throw ex;
        } catch (Exception ex) {
            traceService.finishFailed(trace.getId(), "RULE_ENGINE_RESULT_APPLY_FAILED", ex.getMessage());
            throw ex;
        } finally {
            RuleExecutionContextHolder.clear();
        }
    }

    private boolean applySoftStep(Long traceId, RuleExecutionStepCode stepCode, JsonNode output, Runnable applyAction) {
        Map<String, Object> input = new LinkedHashMap<>();
        input.put("stepCode", stepCode.name());
        try {
            applyAction.run();
            traceService.stepSuccess(traceId, stepCode, input, output);
            return false;
        } catch (Exception ex) {
            log.warn("Soft-failed applying {} result: {}", stepCode, ex.getMessage());
            traceService.stepFailed(traceId, stepCode, input, ex.getMessage());
            return true;
        }
    }

    private String mapRemoteError(RuleEngineRemoteException ex) {
        return switch (ex.getErrorCode()) {
            case 5031 -> "RULE_ENGINE_UNAVAILABLE";
            case 5041 -> "RULE_ENGINE_TIMEOUT";
            case 5021 -> "RULE_ENGINE_AUTH_FAILED";
            case 5022 -> "RULE_ENGINE_UPSTREAM_4XX";
            case 5023 -> "RULE_ENGINE_UPSTREAM_5XX";
            default -> "RULE_ENGINE_UPSTREAM_5XX";
        };
    }

    private String mapIllegalState(IllegalStateException ex) {
        String message = ex.getMessage();
        if (message != null && message.contains("Local rule-engine client is not on the classpath")) {
            return "RULE_ENGINE_UNAVAILABLE";
        }
        if (message != null && message.contains("No active rule version")) {
            return "RULE_VERSION_NOT_RELEASED";
        }
        return "RULE_ENGINE_RESULT_INVALID";
    }

    private RuleReleaseScopeResolution resolveRunFullScope(RuleExecutionRequest request) {
        if (request.ruleVersion() != null && !request.ruleVersion().isBlank() && request.scopeType() != null && request.scopeKey() != null) {
            return new RuleReleaseScopeResolution("PIPELINE", request.ruleVersion().trim(), request.scopeType(), request.scopeKey(),
                    versionResolver.currentEnvironment(), true, request.scopeFallbackUsed());
        }
        if (request.ruleVersion() != null && !request.ruleVersion().isBlank() && "DEBUG_OVERRIDE".equalsIgnoreCase(request.triggerSource())) {
            return new RuleReleaseScopeResolution("PIPELINE", request.ruleVersion().trim(), "GLOBAL", "default",
                    versionResolver.currentEnvironment(), true, false);
        }
        if (request.ruleVersion() != null && !request.ruleVersion().isBlank()
                && (RuleReplayMode.TRACE_REPLAY.name().equalsIgnoreCase(request.triggerSource())
                || RuleReplayMode.COMPENSATION_RETRY.name().equalsIgnoreCase(request.triggerSource()))) {
            return new RuleReleaseScopeResolution("PIPELINE", request.ruleVersion().trim(),
                    request.scopeType() != null ? request.scopeType() : "GLOBAL",
                    request.scopeKey() != null ? request.scopeKey() : "default",
                    versionResolver.currentEnvironment(),
                    true,
                    request.scopeFallbackUsed());
        }
        return versionResolver.resolvePipelineVersion(request.targetKey(), request.operator());
    }

    private String resolveReplayVersion(RuleReplayRequest request, RuleReplayMode replayMode) {
        if (request.ruleVersionOverride() != null && !request.ruleVersionOverride().isBlank()) {
            return request.ruleVersionOverride().trim();
        }
        return switch (replayMode) {
            case TRACE_REPLAY, COMPENSATION_RETRY -> request.ruleVersionOverride();
            case MANUAL_REPLAY -> null;
        };
    }

    private RuleReplayMode parseReplayMode(String replayMode) {
        if (replayMode == null || replayMode.isBlank()) {
            throw new IllegalArgumentException("replayMode is required");
        }
        try {
            return RuleReplayMode.valueOf(replayMode.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Unsupported replayMode: " + replayMode);
        }
    }

    private String resolveReplayDataMode(RuleReplayRequest request) {
        if (request.replayDataMode() != null && !request.replayDataMode().isBlank()) {
            return request.replayDataMode().trim().toUpperCase();
        }
        return RuleReplayDataMode.CURRENT_DATA.name();
    }

    private void saveSnapshot(RuleExecutionTrace trace, RuleExecutionRequest request) {
        if (!RuleExecutionType.RUN_FULL.name().equals(trace.getExecutionType())) {
            return;
        }
        try {
            RuleExecutionSnapshotPayload payload = snapshotBuilder.build(RuleExecutionType.RUN_FULL, request);
            RuleExecutionSnapshot snapshot = new RuleExecutionSnapshot();
            snapshot.setTraceId(trace.getId());
            snapshot.setExecutionType(trace.getExecutionType());
            snapshot.setTargetKey(trace.getTargetKey());
            snapshot.setRuleVersion(trace.getRuleVersion());
            snapshot.setSnapshotType("RUN_FULL_MINIMAL");
            snapshot.setSnapshotSchemaVersion(1);
            snapshot.setPayloadJson(objectMapper.writeValueAsString(payload));
            snapshot.setCreatedAt(java.time.LocalDateTime.now());
            snapshotRepository.save(snapshot);
        } catch (Exception ex) {
            log.warn("Failed to save rule execution snapshot for trace {}: {}", trace.getId(), ex.getMessage());
        }
    }
}
