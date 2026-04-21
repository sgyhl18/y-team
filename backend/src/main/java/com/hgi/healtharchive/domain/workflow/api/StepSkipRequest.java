package com.hgi.healtharchive.domain.workflow.api;

/**
 * POST /doctor|admin/workflow/steps/{id}/skip body。
 * reason 建议填(规则上 Service 允许 null,但 S4 Controller 透传前端)。
 */
public record StepSkipRequest(String reason) {
}
