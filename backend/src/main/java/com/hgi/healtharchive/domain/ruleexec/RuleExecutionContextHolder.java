package com.hgi.healtharchive.domain.ruleexec;

public final class RuleExecutionContextHolder {

    private static final ThreadLocal<ExecutionContext> CONTEXT = new ThreadLocal<>();

    private RuleExecutionContextHolder() {}

    public static void set(Long traceId, String targetKey, String ruleVersion) {
        CONTEXT.set(new ExecutionContext(traceId, targetKey, ruleVersion));
    }

    public static ExecutionContext get() {
        return CONTEXT.get();
    }

    public static void clear() {
        CONTEXT.remove();
    }

    public record ExecutionContext(Long traceId, String targetKey, String ruleVersion) {
    }
}
