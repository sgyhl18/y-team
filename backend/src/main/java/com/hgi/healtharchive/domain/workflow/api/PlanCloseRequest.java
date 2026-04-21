package com.hgi.healtharchive.domain.workflow.api;

/**
 * POST /admin/workflow/plans/{planId}/close body。
 * closeCode 必须在 COMPLETED / CANCELLED / TERMINATED(由 Service 层校验)。
 */
public record PlanCloseRequest(String closeCode, String reasonText) {
}
