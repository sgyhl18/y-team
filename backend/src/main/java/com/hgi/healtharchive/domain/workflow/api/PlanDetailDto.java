package com.hgi.healtharchive.domain.workflow.api;

import com.hgi.healtharchive.domain.plan.PersonalActionPlan;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Plan 详情 · Plan 主信息 + Bundle 概要数组(每个概要含 stepSummary 4 字段计数)。
 *
 * <p>Step 明细不在此接口返回,需单独调 {@code GET /{role}/workflow/bundles/{id}}
 * 拿 {@link BundleDetailDto}。
 *
 * <p>前端画 Plan 进度页:1 次请求可画出 Plan 卡片 + N 个 Bundle 概览 + 每个 Bundle 进度条
 * (不用 N+1 调 Bundle 详情)。
 */
public record PlanDetailDto(
        Long planId,
        String personaKey,
        String planCode,
        String planName,
        String status,
        String currentPhase,
        String goalSummary,
        String ownerRole,
        Integer priorityScore,
        LocalDateTime startAt,
        LocalDateTime effectiveAt,
        LocalDateTime reviewDueAt,
        LocalDateTime completedAt,
        LocalDateTime closedAt,
        String closeReasonCode,
        String closeReasonText,
        String approvalStatus,
        String ruleVersion,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        List<BundleSummaryDto> bundleSummary
) {
    public static PlanDetailDto of(PersonalActionPlan p, List<BundleSummaryDto> bundles) {
        return new PlanDetailDto(
                p.getPlanId(),
                p.getPersonaKey(),
                p.getPlanCode(),
                p.getPlanName(),
                p.getStatus(),
                p.getCurrentPhase(),
                p.getGoalSummary(),
                p.getOwnerRole(),
                p.getPriorityScore(),
                p.getStartAt(),
                p.getEffectiveAt(),
                p.getReviewDueAt(),
                p.getCompletedAt(),
                p.getClosedAt(),
                p.getCloseReasonCode(),
                p.getCloseReasonText(),
                p.getApprovalStatus(),
                p.getRuleVersion(),
                p.getCreatedAt(),
                p.getUpdatedAt(),
                bundles
        );
    }
}
