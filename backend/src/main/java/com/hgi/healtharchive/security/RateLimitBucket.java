package com.hgi.healtharchive.security;

/**
 * SINGLE-INSTANCE WARNING:
 * This token bucket is an in-memory limiter bound to one JVM process only.
 * It is suitable for local/dev and a single backend instance, but it is not a
 * distributed quota system. In multi-instance or gateway deployments, counters
 * will diverge per node and resets happen on process restart. Promote the
 * limit to Redis or gateway infrastructure before relying on it in production.
 */
class RateLimitBucket {

    private final int capacity;
    private final long refillIntervalNanos;
    private long tokens;
    private long lastRefillAt;
    private long lastAccessAt;

    RateLimitBucket(int perMinute) {
        this.capacity = Math.max(1, perMinute);
        this.refillIntervalNanos = java.util.concurrent.TimeUnit.MINUTES.toNanos(1) / this.capacity;
        long now = System.nanoTime();
        this.tokens = this.capacity;
        this.lastRefillAt = now;
        this.lastAccessAt = now;
    }

    synchronized boolean tryConsume() {
        refill();
        lastAccessAt = System.nanoTime();
        if (tokens > 0) {
            tokens--;
            return true;
        }
        return false;
    }

    long lastAccessAt() {
        return lastAccessAt;
    }

    private void refill() {
        long now = System.nanoTime();
        long elapsed = now - lastRefillAt;
        long tokensToAdd = elapsed / refillIntervalNanos;
        if (tokensToAdd <= 0) {
            return;
        }
        tokens = Math.min(capacity, tokens + tokensToAdd);
        lastRefillAt += tokensToAdd * refillIntervalNanos;
    }
}
