package com.hgi.healtharchive.domain.riskeval;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequiredArgsConstructor
public class RiskEvalController {

    private final RiskEvalService service;

    /** 触发全量风控评估，更新所有 persona 的险种推荐 */
    @PostMapping("/admin/risk-eval/run")
    public ApiResponse<RiskEvalService.EvalSummary> runEvaluation() {
        return ApiResponse.ok(service.runEvaluation());
    }

    /** 查看所有 persona 的当前推荐（管理端） */
    @GetMapping("/admin/risk-eval/results")
    public ApiResponse<List<InsuranceRecommendation>> getAllResults() {
        return ApiResponse.ok(service.getAllRecommendations());
    }

    /** 查看单个 persona 的险种推荐（参保人端调用） */
    @GetMapping("/health/{personaKey}/insurance-recs")
    public ApiResponse<RiskEvalService.InsuranceRecsResponse> getPersonaRecs(@PathVariable String personaKey) {
        return ApiResponse.ok(service.getRecommendationsWithCoverage(personaKey));
    }
}
