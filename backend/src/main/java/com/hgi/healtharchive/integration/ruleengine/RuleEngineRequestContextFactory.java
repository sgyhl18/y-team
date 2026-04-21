package com.hgi.healtharchive.integration.ruleengine;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
public class RuleEngineRequestContextFactory {

    private static final String DEFAULT_RULE_VERSION = "local-dev";
    private static final int DEFAULT_TIMEOUT_MS = 10_000;

    public RuleEngineRequestContext internal(String label) {
        String requestId = label + "-" + UUID.randomUUID().toString().substring(0, 8);
        return new RuleEngineRequestContext(requestId, requestId, DEFAULT_RULE_VERSION, "system", DEFAULT_TIMEOUT_MS);
    }

    public RuleEngineRequestContext create(HttpServletRequest request) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String operator = auth != null && auth.getName() != null ? auth.getName() : "system";

        String requestId = headerOrRandom(request, "X-Request-Id");
        String traceId = headerOrDefault(request, "X-Trace-Id", requestId);
        String ruleVersion = headerOrDefault(request, "X-Rule-Version", DEFAULT_RULE_VERSION);
        int timeoutMs = parseTimeout(headerOrDefault(request, "X-Timeout-Ms", String.valueOf(DEFAULT_TIMEOUT_MS)));

        return new RuleEngineRequestContext(requestId, traceId, ruleVersion, operator, timeoutMs);
    }

    private String headerOrRandom(HttpServletRequest request, String name) {
        String value = request.getHeader(name);
        return value == null || value.isBlank() ? UUID.randomUUID().toString() : value;
    }

    private String headerOrDefault(HttpServletRequest request, String name, String defaultValue) {
        String value = request.getHeader(name);
        return value == null || value.isBlank() ? defaultValue : value;
    }

    private int parseTimeout(String raw) {
        try {
            return Integer.parseInt(raw);
        } catch (NumberFormatException ex) {
            return DEFAULT_TIMEOUT_MS;
        }
    }
}
