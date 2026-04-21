package com.hgi.healtharchive.domain.rulerelease;

public record RuleReleaseScopeContext(
        String environment,
        String cityCode,
        String orgCode,
        String pilotCode,
        String targetKey,
        String operator
) {
}
