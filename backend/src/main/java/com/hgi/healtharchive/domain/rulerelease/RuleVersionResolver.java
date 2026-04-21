package com.hgi.healtharchive.domain.rulerelease;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.Set;

@Component
@RequiredArgsConstructor
@Slf4j
public class RuleVersionResolver {

    private static final String FALLBACK_VERSION = "local-dev";
    private static final String DEFAULT_SCOPE_TYPE = "GLOBAL";
    private static final String DEFAULT_SCOPE_KEY = "default";
    private static final Set<String> STRICT_ENVIRONMENTS = Set.of("test", "prod");

    private final RuleReleaseService ruleReleaseService;
    private final RuleReleaseScopeResolver scopeResolver;
    private final Environment environment;
    @Value("${hgi.rule-release.default-city-code:}")
    private String defaultCityCode;

    public RuleReleaseScopeResolution resolvePipelineVersion(String targetKey, String operator) {
        return resolve("PIPELINE", targetKey, operator);
    }

    public RuleReleaseScopeResolution resolveCareGapVersion(String targetKey, String operator) {
        return resolve("CAREGAP", targetKey, operator);
    }

    public RuleReleaseScopeResolution resolvePathwayVersion(String targetKey, String operator) {
        return resolve("PATHWAY", targetKey, operator);
    }

    public RuleReleaseScopeResolution resolveCfeVersion(String targetKey, String operator) {
        return resolve("CFE", targetKey, operator);
    }

    private RuleReleaseScopeResolution resolve(String packageCode, String targetKey, String operator) {
        String runtimeEnv = currentEnvironment();
        try {
            return scopeResolver.resolve(packageCode, new RuleReleaseScopeContext(
                    runtimeEnv,
                    defaultCityCode,
                    null,
                    null,
                    targetKey,
                    operator));
        } catch (IllegalStateException ex) {
            if (STRICT_ENVIRONMENTS.contains(runtimeEnv)) {
                throw ex;
            }
            log.warn("MONITOR: no active rule version for package={} env={}, falling back to {}",
                    packageCode, runtimeEnv, FALLBACK_VERSION);
            return new RuleReleaseScopeResolution(packageCode, FALLBACK_VERSION, DEFAULT_SCOPE_TYPE, DEFAULT_SCOPE_KEY, runtimeEnv, false, true);
        }
    }

    public String currentEnvironment() {
        String[] profiles = environment.getActiveProfiles();
        if (profiles.length == 0) {
            return "dev";
        }
        return Arrays.stream(profiles)
                .map(String::toLowerCase)
                .filter(p -> !p.isBlank())
                .findFirst()
                .orElse("dev");
    }
}
