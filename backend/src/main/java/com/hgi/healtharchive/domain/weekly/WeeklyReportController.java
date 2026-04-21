package com.hgi.healtharchive.domain.weekly;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class WeeklyReportController {

    private final WeeklyReportService weeklyReportService;

    @GetMapping("/weekly-report/{key}")
    public ApiResponse<WeeklyReportData> getWeeklyReport(@PathVariable String key) {
        return ApiResponse.ok(weeklyReportService.buildReport(key));
    }
}
