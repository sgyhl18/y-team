package com.hgi.healtharchive.domain.admin;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin/dashboard")
@RequiredArgsConstructor
public class AdminDashboardController {

    private final AdminDashboardService dashboardService;

    /** 服务驾驶舱 KPI 汇总 */
    @GetMapping("/service-stats")
    public ApiResponse<Map<String, Object>> getServiceStats() {
        return ApiResponse.ok(dashboardService.getServiceStats());
    }

    /** 服务监测明细：家医侧未完成随访 + 未完结工单（不含照护师/长护） */
    @GetMapping("/service-monitoring/overdue-details")
    public ApiResponse<List<Map<String, Object>>> getServiceMonitoringOverdueDetails() {
        return ApiResponse.ok(dashboardService.getServiceMonitoringOverdueDetails());
    }

    /** 获取年度关键参数（默认取当年） */
    @GetMapping("/payment-params")
    public ApiResponse<Map<String, Object>> getPaymentParams(
            @RequestParam(defaultValue = "0") int year) {
        int y = year > 0 ? year : LocalDate.now().getYear();
        return ApiResponse.ok(dashboardService.getPaymentParams(y));
    }

    /** 保存/更新年度关键参数 */
    @PutMapping("/payment-params")
    public ApiResponse<Map<String, Object>> savePaymentParams(
            @RequestParam(defaultValue = "0") int year,
            @RequestBody Map<String, Object> body) {
        int y = year > 0 ? year : LocalDate.now().getYear();
        return ApiResponse.ok(dashboardService.savePaymentParams(y, body));
    }

    /** 人头费预付测算台账 */
    @GetMapping("/payment-forecast")
    public ApiResponse<Map<String, Object>> getPaymentForecast(
            @RequestParam(defaultValue = "0") int year) {
        int y = year > 0 ? year : LocalDate.now().getYear();
        return ApiResponse.ok(dashboardService.getPaymentForecast(y));
    }
}
