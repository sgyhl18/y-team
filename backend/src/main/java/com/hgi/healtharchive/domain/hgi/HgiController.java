package com.hgi.healtharchive.domain.hgi;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineRequestContextFactory;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineStratificationResult;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequiredArgsConstructor
public class HgiController {

    private final HgiFacade facade;
    private final RuleEngineRequestContextFactory contextFactory;

    @GetMapping("/overview/{key}")
    public ApiResponse<Map<String, Object>> overview(@PathVariable String key) {
        return ApiResponse.ok(facade.getOverview(key));
    }

    @GetMapping("/guarantee/{key}")
    public ApiResponse<Map<String, Object>> guarantee(@PathVariable String key) {
        return ApiResponse.ok(facade.getGuarantee(key));
    }

    @GetMapping("/health/{key}/radar")
    public ApiResponse<Map<String, Object>> radar(@PathVariable String key) {
        return ApiResponse.ok(facade.getRadar(key));
    }

    @PostMapping("/hgi/{key}/recalculate")
    public ApiResponse<HgiScore> recalculate(@PathVariable String key) {
        return ApiResponse.ok(facade.recalculate(key));
    }

    @PostMapping("/hgi/{key}/stratify")
    public ApiResponse<RuleEngineStratificationResult> stratify(@PathVariable String key, HttpServletRequest request) {
        return ApiResponse.ok(facade.stratify(key, contextFactory.create(request)));
    }
}
