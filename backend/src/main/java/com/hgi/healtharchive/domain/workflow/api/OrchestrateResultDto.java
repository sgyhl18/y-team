package com.hgi.healtharchive.domain.workflow.api;

import com.hgi.healtharchive.domain.bundle.service.BundleOrchestratorService;

import java.util.List;

/**
 * POST /admin/workflow/orchestrate 执行成功响应 · 简化版不返完整内部 DTO。
 *
 * <p>reducer 原则(dry-run/实际执行对齐):signalsTriggered / proposedBundles / planDecisions
 * 与 {@link DryRunPreviewDto} 字段同形,另加 activatedBundleInstanceIds(真实 DB id)
 * 让 admin 可追踪。
 */
public record OrchestrateResultDto(
        String personaKey,
        String executionId,
        List<String> signalsTriggered,
        List<String> proposedBundles,
        List<PlanDecisionSummaryDto> planDecisions,
        int suppressedExisting,
        List<Long> activatedBundleInstanceIds
) {
    public static OrchestrateResultDto of(String personaKey,
                                          BundleOrchestratorService.OrchestrationResult result,
                                          List<String> signalsTriggered) {
        return new OrchestrateResultDto(
                personaKey,
                result.executionId(),
                signalsTriggered,
                result.arbitration().proposals().stream()
                        .map(p -> p.bundleCode()).toList(),
                result.planDecisions().stream()
                        .map(PlanDecisionSummaryDto::from).toList(),
                (int) result.arbitration().decisions().stream()
                        .filter(d -> "SUPPRESSED".equals(d.decisionType())).count(),
                result.activatedBundleInstanceIds()
        );
    }
}
