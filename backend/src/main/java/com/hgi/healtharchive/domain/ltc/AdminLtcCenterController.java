package com.hgi.healtharchive.domain.ltc;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.common.PageUtil;
import com.hgi.healtharchive.domain.homevisit.IncidentReport;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin/ltc")
@RequiredArgsConstructor
public class AdminLtcCenterController {

    private final AdminLtcCenterService service;

    @GetMapping("/applications")
    public ApiResponse<Page<LtcApplicationDto>> applications(
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "100") int size) {
        return ApiResponse.ok(service.getApplications(
                status,
                PageUtil.ofAdmin(page, size, "applyDate", Sort.Direction.DESC)
        ));
    }

    @GetMapping("/applications/summary")
    public ApiResponse<Map<String, Object>> applicationSummary() {
        return ApiResponse.ok(service.getApplicationSummary());
    }

    @GetMapping("/assessments")
    public ApiResponse<Page<LtcAssessmentDto>> assessments(
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "100") int size) {
        return ApiResponse.ok(service.getAssessments(
                status,
                PageUtil.ofAdmin(page, size, "createdAt", Sort.Direction.DESC)
        ));
    }

    @GetMapping("/benefits")
    public ApiResponse<Page<LtcBenefitEnrollmentDto>> benefits(
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "100") int size) {
        return ApiResponse.ok(service.getBenefits(
                status,
                PageUtil.ofAdmin(page, size, "createdAt", Sort.Direction.DESC)
        ));
    }

    @GetMapping("/care-plans")
    public ApiResponse<Page<LtcCarePlanItemDto>> carePlans(
            @RequestParam(required = false) String personaKey,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "100") int size) {
        return ApiResponse.ok(service.getCarePlanItems(
                personaKey,
                PageUtil.ofAdmin(page, size, "createdAt", Sort.Direction.DESC)
        ));
    }

    @GetMapping("/orders")
    public ApiResponse<Page<LtcDispatchOrderDto>> orders(
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "100") int size) {
        return ApiResponse.ok(service.getOrders(
                status,
                PageUtil.ofAdmin(page, size, "serviceDate", Sort.Direction.DESC)
        ));
    }

    @GetMapping("/fulfillment")
    public ApiResponse<Page<LtcFulfillmentDto>> fulfillment(
            @RequestParam(required = false) String personaKey,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "100") int size) {
        return ApiResponse.ok(service.getFulfillment(
                personaKey,
                PageUtil.ofAdmin(page, size, "serviceDate", Sort.Direction.DESC)
        ));
    }

    @GetMapping("/incidents")
    public ApiResponse<Page<IncidentReport>> incidents(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "100") int size) {
        return ApiResponse.ok(service.getIncidents(
                PageUtil.ofAdmin(page, size, "incidentTime", Sort.Direction.DESC)
        ));
    }

    @GetMapping("/review")
    public ApiResponse<Page<LtcReviewCaseDto>> review(
            @RequestParam(required = false) String result,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "100") int size) {
        return ApiResponse.ok(service.getReviewCases(
                result,
                PageUtil.ofAdmin(page, size, "createdAt", Sort.Direction.DESC)
        ));
    }

    @GetMapping("/kpi")
    public ApiResponse<Page<LtcCaregiverKpiDto>> kpi(
            @RequestParam(required = false) String period,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "100") int size) {
        return ApiResponse.ok(service.getKpi(
                period,
                PageUtil.ofAdmin(page, size, "period", Sort.Direction.DESC)
        ));
    }
}
