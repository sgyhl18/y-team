package com.hgi.healtharchive.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * SINGLE-INSTANCE WARNING:
 * This filter enforces request throttling with in-memory buckets only.
 * It protects the current JVM instance, but it does not provide shared limits
 * across multiple backend nodes, background workers, or gateway replicas.
 * Counts reset on restart and can be bypassed by load-balancing across nodes.
 * Treat this as a local safety guard, not a full production quota system.
 */
@Component
@Slf4j
public class RateLimitFilter extends OncePerRequestFilter {

    private static final long BUCKET_TTL_NANOS = java.util.concurrent.TimeUnit.MINUTES.toNanos(10);

    private final ConcurrentHashMap<String, RateLimitBucket> ipBuckets = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, RateLimitBucket> userBuckets = new ConcurrentHashMap<>();
    private final AtomicInteger cleanupCounter = new AtomicInteger();

    @Value("${hgi.rate-limit.login-per-minute:10}")
    private int loginPerMinute;

    @Value("${hgi.rate-limit.user-per-minute:300}")
    private int userPerMinute;

    @Value("${hgi.rate-limit.anonymous-per-minute:60}")
    private int anonymousPerMinute;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        maybeCleanup();

        String path = request.getRequestURI();
        String ip = clientIp(request);

        if (path.endsWith("/auth/login")) {
            RateLimitBucket loginBucket = ipBuckets.computeIfAbsent("login:" + ip, key -> new RateLimitBucket(loginPerMinute));
            if (!loginBucket.tryConsume()) {
                respond429(response, "登录请求过于频繁，请 1 分钟后再试");
                return;
            }
            filterChain.doFilter(request, response);
            return;
        }

        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null
                && authentication.isAuthenticated()
                && authentication.getAuthorities() != null
                && !"anonymousUser".equals(authentication.getPrincipal())) {
            String subject = authentication.getName();
            RateLimitBucket userBucket = userBuckets.computeIfAbsent("user:" + subject, key -> new RateLimitBucket(userPerMinute));
            if (!userBucket.tryConsume()) {
                respond429(response, "请求过于频繁，请稍后重试");
                return;
            }
        } else {
            RateLimitBucket anonymousBucket = ipBuckets.computeIfAbsent("anon:" + ip, key -> new RateLimitBucket(anonymousPerMinute));
            if (!anonymousBucket.tryConsume()) {
                respond429(response, "请求过于频繁，请稍后重试");
                return;
            }
        }

        filterChain.doFilter(request, response);
    }

    private String clientIp(HttpServletRequest request) {
        String forwardedFor = request.getHeader("X-Forwarded-For");
        if (forwardedFor != null && !forwardedFor.isBlank()) {
            return forwardedFor.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }

    private void respond429(HttpServletResponse response, String message) throws IOException {
        log.warn("Rate limit exceeded: message={}", message);
        response.setStatus(429);
        response.setHeader("Retry-After", "60");
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\"code\":429,\"error\":\"RATE_LIMIT_EXCEEDED\",\"msg\":\"" + message + "\"}");
    }

    private void maybeCleanup() {
        if (cleanupCounter.incrementAndGet() % 100 != 0) {
            return;
        }
        cleanup(ipBuckets);
        cleanup(userBuckets);
    }

    private void cleanup(ConcurrentHashMap<String, RateLimitBucket> buckets) {
        long now = System.nanoTime();
        for (Map.Entry<String, RateLimitBucket> entry : buckets.entrySet()) {
            if (now - entry.getValue().lastAccessAt() > BUCKET_TTL_NANOS) {
                buckets.remove(entry.getKey(), entry.getValue());
            }
        }
    }
}
