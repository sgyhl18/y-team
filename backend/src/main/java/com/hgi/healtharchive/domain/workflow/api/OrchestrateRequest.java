package com.hgi.healtharchive.domain.workflow.api;

/**
 * POST /admin/workflow/orchestrate · /admin/workflow/orchestrate/dry-run body。
 *
 * <p>芹芹 S4 第 5 条拍板:signals 不接受前端 JSON,后端内部按 personaKey 自动捞。
 * <p>realtime 可选,默认 false = 读 cfe_feature_result 缓存;
 * true = 强制 CfeEvaluationEngine 现场重算(慢,排查用)。
 */
public record OrchestrateRequest(
        String personaKey,
        Boolean realtime
) {
    public boolean realtimeOrDefault() {
        return Boolean.TRUE.equals(realtime);
    }
}
