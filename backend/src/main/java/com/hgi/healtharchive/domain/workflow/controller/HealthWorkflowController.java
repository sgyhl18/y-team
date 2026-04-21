package com.hgi.healtharchive.domain.workflow.controller;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.common.PageUtil;
import com.hgi.healtharchive.domain.workflow.api.BundleDetailDto;
import com.hgi.healtharchive.domain.workflow.api.PlanDetailDto;
import com.hgi.healtharchive.domain.workflow.api.PlanSummaryDto;
import com.hgi.healtharchive.domain.workflow.service.WorkflowQueryService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * S4 参保人端 workflow 查询端点 · 路径 {@code /health/{personaKey}/workflow/*}。
 * 只读访问:Plan 列表 / Plan 详情 / Bundle 详情。
 * 不提供 change-log / events / 写操作(均由 doctor/admin 端触发)。
 */
@RestController
@RequestMapping("/health/{personaKey}/workflow")
@RequiredArgsConstructor
public class HealthWorkflowController {

    private final WorkflowQueryService queryService;

    @GetMapping("/plans")
    public ApiResponse<Page<PlanSummaryDto>> listPlans(
            @PathVariable String personaKey,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(queryService.listPlans(
                List.of(personaKey),
                PageUtil.of(page, size, "updatedAt", Sort.Direction.DESC)));
    }

    @GetMapping("/plans/{planId}")
    public ApiResponse<PlanDetailDto> getPlanDetail(
            @PathVariable String personaKey,
            @PathVariable Long planId) {
        return ApiResponse.ok(queryService.getPlanDetail(planId, List.of(personaKey)));
    }

    @GetMapping("/bundles/{bundleId}")
    public ApiResponse<BundleDetailDto> getBundleDetail(
            @PathVariable String personaKey,
            @PathVariable Long bundleId) {
        return ApiResponse.ok(queryService.getBundleDetail(bundleId, List.of(personaKey)));
    }
}
