package com.hgi.healtharchive.domain.referralcenter;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.crossend.Referral;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin/referral-center")
@RequiredArgsConstructor
public class AdminReferralCenterController {

    private final ReferralCenterService referralCenterService;

    @GetMapping("/workqueue")
    public ApiResponse<Page<Referral>> getWorkQueue(
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "100") int size,
            @RequestParam(defaultValue = "90d") String dateRange) {
        return ApiResponse.ok(referralCenterService.listWorkQueue(status, page, size, dateRange));
    }

    @PostMapping("/referrals/{id}/route")
    public ApiResponse<Referral> routeReferral(@PathVariable Long id, @RequestBody Map<String, Object> req) {
        return ApiResponse.ok(referralCenterService.routeReferral(id, req));
    }

    @PostMapping("/referrals/{id}/schedule")
    public ApiResponse<Referral> scheduleReferral(@PathVariable Long id, @RequestBody Map<String, Object> req) {
        return ApiResponse.ok(referralCenterService.scheduleReferral(id, req));
    }

    @PostMapping("/referrals/{id}/specialist-done")
    public ApiResponse<Referral> markSpecialistDone(@PathVariable Long id, @RequestBody Map<String, Object> req) {
        return ApiResponse.ok(referralCenterService.markSpecialistDone(id, req));
    }

    @PostMapping("/referrals/{id}/followup")
    public ApiResponse<Referral> updateFollowup(@PathVariable Long id, @RequestBody Map<String, Object> req) {
        return ApiResponse.ok(referralCenterService.updateFollowup(id, req));
    }

    @PostMapping("/referrals/{id}/close")
    public ApiResponse<Referral> closeReferral(@PathVariable Long id) {
        return ApiResponse.ok(referralCenterService.closeReferral(id));
    }

    @PatchMapping("/referrals/{id}/department")
    public ApiResponse<Referral> updateDepartment(@PathVariable Long id, @RequestBody Map<String, Object> req) {
        return ApiResponse.ok(referralCenterService.updateDepartment(id, req));
    }

    @GetMapping("/services")
    public ApiResponse<List<ServiceDirectory>> listServices(@RequestParam(required = false) Boolean fastTrack) {
        if (Boolean.TRUE.equals(fastTrack)) {
            return ApiResponse.ok(referralCenterService.listFastTrackServices());
        }
        return ApiResponse.ok(referralCenterService.listServices());
    }

    @GetMapping("/services/{id}")
    public ApiResponse<ServiceDirectory> getService(@PathVariable Long id) {
        return ApiResponse.ok(referralCenterService.getService(id));
    }

    @PostMapping("/services")
    public ApiResponse<ServiceDirectory> createService(@RequestBody Map<String, Object> req) {
        return ApiResponse.ok(referralCenterService.createService(req));
    }

    @PutMapping("/services/{id}")
    public ApiResponse<ServiceDirectory> updateService(@PathVariable Long id, @RequestBody Map<String, Object> req) {
        return ApiResponse.ok(referralCenterService.updateService(id, req));
    }

    @GetMapping("/stats")
    public ApiResponse<Map<String, Object>> getStats() {
        return ApiResponse.ok(referralCenterService.getReferralStats());
    }
}
