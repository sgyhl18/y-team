package com.hgi.healtharchive.domain.caregap;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/admin/care-gap/dashboard")
@RequiredArgsConstructor
public class CareGapDashboardController {

    private final CareGapDashboardService careGapDashboardService;

    @GetMapping
    public ApiResponse<Map<String, Object>> getDashboard() {
        return ApiResponse.ok(careGapDashboardService.getLatest());
    }

    @PostMapping("/refresh")
    public ApiResponse<Map<String, Object>> forceRefresh() {
        return ApiResponse.ok(careGapDashboardService.forceRefresh());
    }
}

