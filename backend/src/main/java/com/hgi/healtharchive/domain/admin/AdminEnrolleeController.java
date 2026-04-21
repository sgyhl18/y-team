package com.hgi.healtharchive.domain.admin;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Enrollee detail endpoint.
 * List endpoint is handled by AdminController GET /admin/enrollees.
 */
@RestController
@RequestMapping("/admin/enrollees")
@RequiredArgsConstructor
public class AdminEnrolleeController {

    private final AdminEnrolleeService enrolleeService;
    private final AdminClinicalSummaryService clinicalSummaryService;

    @GetMapping("/{personaKey}")
    public ApiResponse<Map<String, Object>> detail(@PathVariable String personaKey) {
        return ApiResponse.ok(enrolleeService.getEnrolleeDetail(personaKey));
    }

    @GetMapping("/{personaKey}/clinical-summary")
    public ApiResponse<Map<String, Object>> clinicalSummary(@PathVariable String personaKey) {
        return ApiResponse.ok(clinicalSummaryService.getClinicalSummary(personaKey));
    }

    @GetMapping("/{personaKey}/settlements")
    public ApiResponse<List<Map<String, Object>>> getSettlements(@PathVariable String personaKey) {
        return ApiResponse.ok(enrolleeService.getSettlements(personaKey));
    }
}
