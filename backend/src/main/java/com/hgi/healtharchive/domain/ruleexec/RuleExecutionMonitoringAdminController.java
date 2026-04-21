package com.hgi.healtharchive.domain.ruleexec;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.ruleexec.batch.RuleReplayBatch;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin/rule-execution/monitoring")
@RequiredArgsConstructor
public class RuleExecutionMonitoringAdminController {

    private final RuleExecutionMonitoringService monitoringService;

    @GetMapping("/summary")
    public ApiResponse<Map<String, Object>> summary(@RequestParam(defaultValue = "24") int hours) {
        return ApiResponse.ok(Map.of(
                "executions", monitoringService.summarizeExecutions(hours),
                "batches", monitoringService.summarizeBatches(hours)
        ));
    }

    @GetMapping("/failures")
    public ApiResponse<List<Map<String, Object>>> failures(@RequestParam(defaultValue = "24") int hours) {
        return ApiResponse.ok(monitoringService.topFailures(hours));
    }

    @GetMapping("/traces/failed")
    public ApiResponse<List<RuleExecutionTrace>> failedTraces(@RequestParam(defaultValue = "24") int hours) {
        return ApiResponse.ok(monitoringService.failedTraces(hours));
    }

    @GetMapping("/batches/failed")
    public ApiResponse<List<RuleReplayBatch>> failedBatches(@RequestParam(defaultValue = "24") int hours) {
        return ApiResponse.ok(monitoringService.failedBatches(hours));
    }
}
