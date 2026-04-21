package com.hgi.healtharchive.domain.workflow.api;

import com.hgi.healtharchive.domain.bundle.service.BundleOrchestratorService;

import java.util.List;

/**
 * POST /admin/workflow/orchestrate/dry-run 响应。
 *
 * <p>只返"前端能看懂的结论":触发了什么信号、会生成哪些 Bundle、涉及哪些 Plan 决策、
 * 有没有 existing 被 suppress。不返完整 ArbitrationResultDraftDto / 内部 proposalId。
 *
 * <p>与 {@link OrchestrateResultDto} 字段对齐,但没有 activatedBundleInstanceIds
 * (dry-run 不持久化,不分配 instance id)。
 */
public record DryRunPreviewDto(
        String personaKey,
        String executionId,
        List<String> signalsTriggered,
        List<String> proposedBundles,
        List<PlanDecisionSummaryDto> planDecisions,
        int suppressedExisting
) {
    public static DryRunPreviewDto of(String personaKey,
                                      BundleOrchestratorService.DryRunResult result,
                                      List<String> signalsTriggered) {
        return new DryRunPreviewDto(
                personaKey,
                result.executionId(),
                signalsTriggered,
                result.arbitration().proposals().stream()
                        .map(p -> p.bundleCode()).toList(),
                result.planDecisions().stream()
                        .map(PlanDecisionSummaryDto::from).toList(),
                (int) result.arbitration().decisions().stream()
                        .filter(d -> "SUPPRESSED".equals(d.decisionType())).count()
        );
    }
}
