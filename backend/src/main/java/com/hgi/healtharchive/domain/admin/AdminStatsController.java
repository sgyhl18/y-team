package com.hgi.healtharchive.domain.admin;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin")
@RequiredArgsConstructor
public class AdminStatsController {

    private final AdminStatsService adminStatsService;

    // GET /admin/stats/overview
    @GetMapping("/stats/overview")
    public ApiResponse<Map<String, Object>> getOverview() {
        return ApiResponse.ok(adminStatsService.getOverview());
    }

    // GET /admin/stats/trend?days=30
    @GetMapping("/stats/trend")
    public ApiResponse<List<Map<String, Object>>> getTrend(
            @RequestParam(defaultValue = "30") int days) {
        return ApiResponse.ok(adminStatsService.getTrend(days));
    }

    // GET /admin/doctors
    @GetMapping("/doctors")
    public ApiResponse<List<Map<String, Object>>> getDoctors() {
        return ApiResponse.ok(adminStatsService.getDoctorStats());
    }

    // GET /admin/services?status=
    @GetMapping("/services")
    public ApiResponse<List<Map<String, Object>>> getServices(
            @RequestParam(required = false, defaultValue = "") String status) {
        return ApiResponse.ok(adminStatsService.getServiceList(status));
    }

    // PATCH /admin/services/{id}/approve
    @PatchMapping("/services/{id}/approve")
    public ApiResponse<Map<String, Object>> approveService(@PathVariable Long id) {
        return ApiResponse.ok(adminStatsService.approveService(id, true));
    }

    // PATCH /admin/services/{id}/reject
    @PatchMapping("/services/{id}/reject")
    public ApiResponse<Map<String, Object>> rejectService(@PathVariable Long id) {
        return ApiResponse.ok(adminStatsService.approveService(id, false));
    }

    // GET /admin/patients
    @GetMapping("/patients")
    public ApiResponse<List<Map<String, Object>>> getPatients() {
        return ApiResponse.ok(adminStatsService.getPatientList());
    }
}
