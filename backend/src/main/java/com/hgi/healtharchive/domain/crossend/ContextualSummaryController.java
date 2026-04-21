package com.hgi.healtharchive.domain.crossend;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/health")
@RequiredArgsConstructor
public class ContextualSummaryController {

    private final ContextualSummaryService service;

    /**
     * GET /health/{key}/contextual-summary?since={timestamp}
     *
     * 返回参保人的情境感知摘要，时间窗由 since 参数决定。
     * Mock 阶段：忽略 since 具体值，仅用于计算 timeWindowDays。
     * 生产阶段：聚合 care_confirm_records / pathway_health_tasks / appointments / health_metrics
     *          并调用 Claude API 生成 aiNarrative。
     */
    @GetMapping("/{key}/contextual-summary")
    public ApiResponse<ContextualSummaryDto> getContextualSummary(
        @PathVariable String key,
        @RequestParam(defaultValue = "0") long since
    ) {
        return ApiResponse.ok(service.getSummary(key, since));
    }
}
