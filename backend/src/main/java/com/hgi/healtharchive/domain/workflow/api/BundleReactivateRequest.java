package com.hgi.healtharchive.domain.workflow.api;

/**
 * POST /admin/workflow/bundles/{id}/reactivate body。
 * admin only 异常恢复路径,reason 必填。
 */
public record BundleReactivateRequest(String reason) {
}
