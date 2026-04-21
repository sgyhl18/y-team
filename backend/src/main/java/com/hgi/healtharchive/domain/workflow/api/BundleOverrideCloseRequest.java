package com.hgi.healtharchive.domain.workflow.api;

/**
 * POST /doctor|admin/workflow/bundles/{id}/override-close body。
 * reason 必填,空字符串 Service 层 400。
 */
public record BundleOverrideCloseRequest(String reason) {
}
