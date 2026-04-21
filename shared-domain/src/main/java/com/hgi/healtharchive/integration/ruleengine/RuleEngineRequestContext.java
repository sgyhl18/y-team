package com.hgi.healtharchive.integration.ruleengine;

public record RuleEngineRequestContext(
        String requestId,
        String traceId,
        String ruleVersion,
        String operator,
        int timeoutMs
) {
}
