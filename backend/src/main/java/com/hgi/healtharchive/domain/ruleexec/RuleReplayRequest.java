package com.hgi.healtharchive.domain.ruleexec;

public record RuleReplayRequest(
        String targetKey,
        String replayMode,
        String replayDataMode,
        Long sourceTraceId,
        String ruleVersionOverride,
        String scopeTypeOverride,
        String scopeKeyOverride,
        Boolean scopeFallbackUsedOverride,
        String operator,
        String reason,
        String requestId,
        String idempotencyKey,
        int timeoutMs
) {
}
