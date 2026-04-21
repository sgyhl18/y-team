package com.hgi.healtharchive.domain.ltcconfig;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/admin/ltc/config")
@RequiredArgsConstructor
public class AdminLtcConfigController {

    private final AdminLtcConfigService service;

    @GetMapping("/service-items")
    public ApiResponse<List<LtcServiceItemDto>> serviceItems(
            @RequestParam(required = false) String category) {
        return ApiResponse.ok(service.getServiceItems(category));
    }

    @GetMapping("/sop-templates")
    public ApiResponse<List<LtcSopTemplateDto>> sopTemplates() {
        return ApiResponse.ok(service.getSopTemplates());
    }

    @GetMapping("/risk/hard-triggers")
    public ApiResponse<List<LtcRiskHardTriggerDto>> hardTriggers() {
        return ApiResponse.ok(service.getHardTriggers());
    }

    @GetMapping("/risk/score-domains")
    public ApiResponse<List<LtcRiskScoreDomainDto>> scoreDomains() {
        return ApiResponse.ok(service.getScoreDomains());
    }

    @GetMapping("/risk/threshold")
    public ApiResponse<LtcRiskThresholdConfigDto> threshold() {
        return ApiResponse.ok(service.getThresholdConfig());
    }

    @GetMapping("/plan/base-templates")
    public ApiResponse<List<LtcPlanBaseTemplateDto>> planBaseTemplates() {
        return ApiResponse.ok(service.getPlanBaseTemplates());
    }

    @GetMapping("/plan/addon-rules")
    public ApiResponse<List<LtcPlanAddonRuleDto>> planAddonRules() {
        return ApiResponse.ok(service.getPlanAddonRules());
    }

    @GetMapping("/kpi/rules")
    public ApiResponse<List<LtcKpiRuleDto>> kpiRules(
            @RequestParam(required = false) String ruleType) {
        return ApiResponse.ok(service.getKpiRules(ruleType));
    }

    @GetMapping("/kpi/sampling")
    public ApiResponse<List<LtcKpiSamplingPolicyDto>> kpiSampling() {
        return ApiResponse.ok(service.getSamplingPolicies());
    }
}
