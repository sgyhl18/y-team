package com.hgi.healtharchive.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Map;
import java.util.UUID;

/**
 * Injects request-level MDC context for every HTTP request.
 *
 * <p>SINGLE-INSTANCE WARNING:
 * This implementation uses servlet-thread MDC only. It is safe for a single
 * Spring Boot instance and classic servlet request flow, but it does not
 * propagate across async executors, schedulers, message queues, or multi-hop
 * distributed traces. If the service is split or scaled behind gateways,
 * move request correlation to gateway / OpenTelemetry / shared tracing infra.
 */
@Component
public class MdcContextFilter extends OncePerRequestFilter {

    public static final String MDC_REQUEST_ID = "requestId";
    public static final String MDC_USER_KEY = "userKey";
    public static final String MDC_USER_TYPE = "userType";
    /** MDC 字段：机构标识，用于按机构过滤日志。 */
    public static final String MDC_ORG_KEY = "orgKey";
    public static final String MDC_CLIENT_IP = "clientIp";
    public static final String HEADER_REQUEST_ID = "X-Request-Id";

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        try {
            String requestId = request.getHeader(HEADER_REQUEST_ID);
            if (!StringUtils.hasText(requestId)) {
                requestId = UUID.randomUUID().toString();
            }
            MDC.put(MDC_REQUEST_ID, requestId);
            MDC.put(MDC_CLIENT_IP, clientIp(request));
            response.setHeader(HEADER_REQUEST_ID, requestId);

            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
            if (authentication != null
                    && authentication.isAuthenticated()
                    && authentication.getDetails() instanceof Map<?, ?> details) {
                Object userKey = details.get("userKey");
                Object userType = details.get("userType");
                if (userKey != null && StringUtils.hasText(userKey.toString())) {
                    MDC.put(MDC_USER_KEY, userKey.toString());
                }
                if (userType != null && StringUtils.hasText(userType.toString())) {
                    MDC.put(MDC_USER_TYPE, userType.toString());
                }
                Object orgKey = details.get("orgKey");
                if (orgKey != null && StringUtils.hasText(orgKey.toString())) {
                    MDC.put(MDC_ORG_KEY, orgKey.toString());
                }
            }

            filterChain.doFilter(request, response);
        } finally {
            MDC.clear();
        }
    }

    private String clientIp(HttpServletRequest request) {
        String forwardedFor = request.getHeader("X-Forwarded-For");
        if (StringUtils.hasText(forwardedFor)) {
            return forwardedFor.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
