package com.hgi.healtharchive.domain.ruleexec;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/admin/rule-execution")
@RequiredArgsConstructor
public class BusinessIdempotencyAdminController {

    private final BusinessIdempotencyService businessIdempotencyService;

    @GetMapping("/idempotency")
    public ApiResponse<List<BusinessIdempotencyRecord>> getIdempotencyRecords(
            @RequestParam(name = "targetKey", defaultValue = "") String targetKey,
            @RequestParam(name = "domainType", defaultValue = "") String domainType,
            @RequestParam(name = "sourceTraceId", required = false) Long sourceTraceId) {
        return ApiResponse.ok(businessIdempotencyService.find(
                targetKey.isBlank() ? null : targetKey,
                domainType.isBlank() ? null : domainType,
                sourceTraceId
        ));
    }
}
