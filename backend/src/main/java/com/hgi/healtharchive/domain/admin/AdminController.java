package com.hgi.healtharchive.domain.admin;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.appointment.Appointment;
import com.hgi.healtharchive.domain.hgi.HgiScore;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;
    private final AdminEnrolleesService enrolleesService;
    private final JdbcTemplate jdbcTemplate;

    @GetMapping("/stats")
    public ApiResponse<Map<String, Object>> stats() {
        return ApiResponse.ok(adminService.getStats());
    }

    @GetMapping("/appointments")
    public ApiResponse<Page<Appointment>> appointments(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "100") int size,
            @RequestParam(defaultValue = "30d") String dateRange) {
        return ApiResponse.ok(adminService.getAppointments(page, size, dateRange));
    }

    @GetMapping("/appointments/summary")
    public ApiResponse<Map<String, Object>> appointmentSummary(
            @RequestParam(defaultValue = "30d") String dateRange) {
        return ApiResponse.ok(adminService.getAppointmentSummary(dateRange));
    }

    @PatchMapping("/appointments/{id}")
    public ApiResponse<Appointment> updateAppointmentStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        return ApiResponse.ok(adminService.updateAppointmentStatus(id, body.get("status")));
    }

    @PostMapping("/hgi/{key}/recalculate")
    public ApiResponse<HgiScore> recalculate(@PathVariable String key) {
        return ApiResponse.ok(adminService.recalculateScore(key));
    }

    @PostMapping("/hgi/recalculate-all")
    public ApiResponse<List<HgiScore>> recalculateAll() {
        return ApiResponse.ok(adminService.recalculateAll());
    }

    @GetMapping("/hgi/{key}/history")
    public ApiResponse<List<HgiScore>> scoreHistory(@PathVariable String key) {
        return ApiResponse.ok(adminService.getScoreHistory(key));
    }

    @GetMapping("/enrollees")
    public ApiResponse<Page<EnrolleeListItemDto>> enrollees(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "100") int size) {
        return ApiResponse.ok(enrolleesService.getEnrollees(
                com.hgi.healtharchive.common.PageUtil.ofAdmin(page, size, "id", org.springframework.data.domain.Sort.Direction.ASC)
        ));
    }

    @GetMapping("/enrollees/summary")
    public ApiResponse<Map<String, Object>> enrolleeSummary() {
        return ApiResponse.ok(enrolleesService.getSummary());
    }

    @PostMapping("/sql")
    public ApiResponse<Map<String, Object>> executeSql(@RequestBody Map<String, String> body) {
        String sql = body.get("sql");
        if (sql == null || sql.isBlank()) {
            return ApiResponse.ok(Map.of("affected", 0));
        }
        int total = 0;
        for (String stmt : sql.split(";")) {
            String trimmed = stmt.trim();
            if (!trimmed.isEmpty()) {
                jdbcTemplate.execute(trimmed);
                total++;
            }
        }
        return ApiResponse.ok(Map.of("affected", total));
    }
}
