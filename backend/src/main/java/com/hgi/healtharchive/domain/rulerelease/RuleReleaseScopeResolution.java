package com.hgi.healtharchive.domain.rulerelease;

public record RuleReleaseScopeResolution(
        String packageCode,
        String versionCode,
        String scopeType,
        String scopeKey,
        String environment,
        boolean matched,
        boolean fallbackUsed
) {
}
