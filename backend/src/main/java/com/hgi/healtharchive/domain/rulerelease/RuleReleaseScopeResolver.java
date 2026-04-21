package com.hgi.healtharchive.domain.rulerelease;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

@Component
@RequiredArgsConstructor
public class RuleReleaseScopeResolver {

    private static final Set<String> STRICT_ENVIRONMENTS = Set.of("test", "prod");

    private final RuleReleaseService ruleReleaseService;

    public RuleReleaseScopeResolution resolve(String packageCode, RuleReleaseScopeContext context) {
        String environment = normalizeEnvironment(context.environment());
        List<ScopeCandidate> candidates = new ArrayList<>();
        if (context.pilotCode() != null && !context.pilotCode().isBlank()) {
            candidates.add(new ScopeCandidate("PILOT", context.pilotCode(), false));
        }
        if (context.orgCode() != null && !context.orgCode().isBlank()) {
            candidates.add(new ScopeCandidate("ORG", context.orgCode(), false));
        }
        if (context.cityCode() != null && !context.cityCode().isBlank()) {
            candidates.add(new ScopeCandidate("CITY", context.cityCode(), false));
        }
        candidates.add(new ScopeCandidate("GLOBAL", "default", true));

        for (ScopeCandidate candidate : candidates) {
            var active = ruleReleaseService.findActiveRelease(packageCode, environment, candidate.scopeType(), candidate.scopeKey());
            if (active.isPresent()) {
                String versionCode = ruleReleaseService.versionCode(active.get().getVersionId());
                return new RuleReleaseScopeResolution(
                        packageCode,
                        versionCode,
                        candidate.scopeType(),
                        candidate.scopeKey(),
                        environment,
                        true,
                        candidate.fallbackUsed());
            }
        }

        if (STRICT_ENVIRONMENTS.contains(environment)) {
            throw new IllegalStateException("No active rule scope for package=%s env=%s".formatted(packageCode, environment));
        }
        return new RuleReleaseScopeResolution(packageCode, "local-dev", "GLOBAL", "default", environment, false, true);
    }

    private String normalizeEnvironment(String environment) {
        if (environment == null || environment.isBlank()) {
            return "dev";
        }
        return environment.trim().toLowerCase();
    }

    private record ScopeCandidate(String scopeType, String scopeKey, boolean fallbackUsed) {
    }
}
