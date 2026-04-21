package com.hgi.healtharchive.domain.ruleexec;

import com.hgi.healtharchive.integration.ruleengine.RuleEngineRequestContext;

public record RuleExecutionRequest(
        String targetKey,
        String ruleVersion,
        String operator,
        String triggerSource,
        String replayDataMode,
        String scopeType,
        String scopeKey,
        boolean scopeFallbackUsed,
        String requestId,
        String traceId,
        int timeoutMs
) {
    public RuleExecutionRequest withRuleVersion(String effectiveRuleVersion) {
        return new RuleExecutionRequest(targetKey, effectiveRuleVersion, operator, triggerSource, replayDataMode, scopeType, scopeKey, scopeFallbackUsed, requestId, traceId, timeoutMs);
    }

    public RuleExecutionRequest withScope(String effectiveRuleVersion, String scopeType, String scopeKey, boolean scopeFallbackUsed) {
        return new RuleExecutionRequest(targetKey, effectiveRuleVersion, operator, triggerSource, replayDataMode, scopeType, scopeKey, scopeFallbackUsed, requestId, traceId, timeoutMs);
    }

    public RuleEngineRequestContext toRuleEngineContext() {
        return new RuleEngineRequestContext(requestId, traceId, ruleVersion, operator, timeoutMs);
    }
}
