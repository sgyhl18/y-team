package com.hgi.healtharchive.domain.ruleexec.batch;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin/rule-execution/replay-batches")
@RequiredArgsConstructor
public class RuleReplayBatchAdminController {

    private final RuleReplayBatchService batchService;

    @PostMapping("/personas")
    public ApiResponse<Map<String, Object>> createPersonaBatch(@RequestBody PersonaBatchRequest request, Authentication auth) {
        RuleReplayBatch batch = batchService.createPersonaBatch(
                request.personaKeys(), request.reason(), operator(auth), request.replayDataMode(), request.scopeMode());
        return ApiResponse.ok(Map.of(
                "batchId", batch.getId(),
                "batchCode", batch.getBatchCode(),
                "totalCount", batch.getTotalCount(),
                "status", batch.getStatus()
        ));
    }

    @PostMapping("/traces")
    public ApiResponse<Map<String, Object>> createTraceBatch(@RequestBody TraceBatchRequest request, Authentication auth) {
        RuleReplayBatch batch = batchService.createTraceBatch(request.traceIds(), request.reason(), operator(auth));
        return ApiResponse.ok(Map.of(
                "batchId", batch.getId(),
                "batchCode", batch.getBatchCode(),
                "totalCount", batch.getTotalCount(),
                "status", batch.getStatus()
        ));
    }

    @PostMapping("/{batchId}/cancel")
    public ApiResponse<Map<String, Object>> cancelBatch(@PathVariable Long batchId) {
        batchService.cancelBatch(batchId);
        return ApiResponse.ok(batchService.getBatchDetail(batchId));
    }

    @GetMapping
    public ApiResponse<List<RuleReplayBatch>> listBatches() {
        return ApiResponse.ok(batchService.findRecentBatches());
    }

    @GetMapping("/{batchId}")
    public ApiResponse<Map<String, Object>> getBatch(@PathVariable Long batchId) {
        return ApiResponse.ok(batchService.getBatchDetail(batchId));
    }

    private String operator(Authentication auth) {
        return auth != null && auth.getName() != null ? auth.getName() : "system";
    }

    public record PersonaBatchRequest(List<String> personaKeys, String reason, String replayDataMode, String scopeMode) {}
    public record TraceBatchRequest(List<Long> traceIds, String reason) {}
}
