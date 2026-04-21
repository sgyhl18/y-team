package com.hgi.healtharchive.domain.workflow.api;

/**
 * POST /doctor|admin/workflow/plans/{planId}/phase body。
 * reasonText 可选(未来做运营审计时必填,但 S4 Sprint 边界先放开)。
 */
public record PhaseChangeRequest(String newPhase, String reasonText) {
}
