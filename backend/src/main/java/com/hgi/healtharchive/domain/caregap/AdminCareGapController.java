package com.hgi.healtharchive.domain.caregap;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineRequestContextFactory;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/admin/caregap")
@RequiredArgsConstructor
public class AdminCareGapController {

    private final RuleEngineRequestContextFactory contextFactory;
    private final CareGapAdminFacade facade;

    @GetMapping("/defs")
    public ApiResponse<List<CareGapDefDto>> getDefs(
            @RequestParam(required = false) String diseaseCategory) {
        return ApiResponse.ok(facade.getDefs(diseaseCategory));
    }

    @GetMapping("/defs/{gapCode}")
    public ApiResponse<CareGapDefDto> getDef(@PathVariable String gapCode) {
        return ApiResponse.ok(facade.getDef(gapCode));
    }

    @PutMapping("/defs/{gapCode}")
    public ApiResponse<CareGapDefDto> updateDef(
            @PathVariable String gapCode, @RequestBody CareGapDefDto dto) {
        return ApiResponse.ok(facade.updateDef(gapCode, dto));
    }

    @GetMapping("/profiles")
    public ApiResponse<List<CareGapThresholdProfileDto>> getProfiles() {
        return ApiResponse.ok(facade.getProfiles());
    }

    @GetMapping("/field-mappings")
    public ApiResponse<List<CareGapFieldMappingDto>> getFieldMappings() {
        return ApiResponse.ok(facade.getFieldMappings());
    }

    @GetMapping("/instances")
    public ApiResponse<List<CareGapInstanceDto>> getInstances(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String gapCode) {
        return ApiResponse.ok(facade.getInstances(status, gapCode));
    }

    @GetMapping("/summary")
    public ApiResponse<CareGapSummaryDto> getSummary() {
        return ApiResponse.ok(facade.getSummary());
    }

    @PostMapping("/instances/{id}/close")
    public ApiResponse<CareGapInstanceDto> closeInstance(
            @PathVariable Long id, @RequestBody(required = false) java.util.Map<String, String> body) {
        return ApiResponse.ok(facade.closeInstance(id, body != null ? body : java.util.Map.of()));
    }

    @PostMapping("/instances/{id}/exempt")
    public ApiResponse<CareGapInstanceDto> exemptInstance(
            @PathVariable Long id, @RequestBody(required = false) java.util.Map<String, String> body) {
        return ApiResponse.ok(facade.exemptInstance(id, body != null ? body : java.util.Map.of()));
    }

    @PostMapping("/instances/{id}/waiver")
    public ApiResponse<CareGapInstanceDto> waiverInstance(
            @PathVariable Long id, @RequestBody(required = false) java.util.Map<String, String> body) {
        return ApiResponse.ok(facade.waiverInstance(id, body != null ? body : java.util.Map.of()));
    }

    @PostMapping("/instances/{id}/evidence")
    public ApiResponse<CareGapInstanceDto> addEvidence(
            @PathVariable Long id, @RequestBody java.util.Map<String, String> body) {
        return ApiResponse.ok(facade.addEvidence(id, body));
    }

    @PostMapping("/check-overdue")
    public ApiResponse<java.util.Map<String, Integer>> checkOverdue() {
        int transitioned = facade.checkOverdue();
        return ApiResponse.ok(java.util.Map.of("transitioned", transitioned));
    }

    @PostMapping("/evaluate")
    public ApiResponse<java.util.Map<String, Integer>> evaluate() {
        int created = facade.evaluateAll();
        return ApiResponse.ok(java.util.Map.of("created", created));
    }

    @PostMapping("/{personaKey}/evaluate")
    public ApiResponse<java.util.Map<String, Object>> evaluatePersona(
            @PathVariable String personaKey,
            HttpServletRequest request) {
        java.util.Map<String, Object> result = facade.evaluatePersona(personaKey, contextFactory.create(request));
        return ApiResponse.ok(result);
    }

    @PostMapping("/auto-close")
    public ApiResponse<java.util.Map<String, Integer>> autoClose() {
        int closed = facade.autoClose();
        return ApiResponse.ok(java.util.Map.of("closed", closed));
    }

    @PostMapping("/instances/{id}/dispatch")
    public ApiResponse<java.util.Map<String, Object>> dispatchInstance(
            @PathVariable Long id,
            @RequestBody(required = false) java.util.Map<String, Object> body) {
        return ApiResponse.ok(facade.dispatchInstance(id, body != null ? body : java.util.Map.of()));
    }

    @PostMapping("/re-evaluate-triggers")
    public ApiResponse<java.util.Map<String, Integer>> reEvaluateTriggers() {
        int promoted = facade.reEvaluateTriggers();
        return ApiResponse.ok(java.util.Map.of("promoted", promoted));
    }
}
