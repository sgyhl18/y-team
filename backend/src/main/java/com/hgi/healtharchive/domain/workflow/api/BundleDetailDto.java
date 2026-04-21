package com.hgi.healtharchive.domain.workflow.api;

import com.hgi.healtharchive.domain.bundle.ActionBundleInstance;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Bundle 详情 · Bundle 主信息 + 该 Bundle 下全部 Step 列表(按 step_code asc)。
 */
public record BundleDetailDto(
        Long bundleInstanceId,
        String bundleCode,
        String personaKey,
        Long parentPlanId,
        String status,
        Integer priorityScore,
        LocalDateTime completeDueAt,
        Integer completionProgressPct,
        Long suppressedByBundleId,
        String suppressedReason,
        LocalDateTime suppressedAt,
        String sourceWorkflowProposalId,
        String ruleVersion,
        LocalDateTime createdAt,
        List<StepDto> steps
) {
    public static BundleDetailDto of(ActionBundleInstance b, List<StepDto> steps) {
        return new BundleDetailDto(
                b.getBundleInstanceId(),
                b.getBundleCode(),
                b.getPersonaKey(),
                b.getParentPlanId(),
                b.getStatus(),
                b.getPriorityScore(),
                b.getCompleteDueAt(),
                b.getCompletionProgressPct(),
                b.getSuppressedByBundleId(),
                b.getSuppressedReason(),
                b.getSuppressedAt(),
                b.getSourceWorkflowProposalId(),
                b.getRuleVersion(),
                b.getCreatedAt(),
                steps
        );
    }
}
