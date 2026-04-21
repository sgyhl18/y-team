package com.hgi.healtharchive.domain.ruleexec;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/admin/rule-execution")
@RequiredArgsConstructor
public class RuleAuditAdminController {

    private final RuleAuditEventRepository auditEventRepository;

    @GetMapping("/traces/{traceId}/audit-events")
    public ApiResponse<List<RuleAuditEvent>> traceAuditEvents(@PathVariable Long traceId) {
        return ApiResponse.ok(auditEventRepository.findByTraceIdOrderByCreatedAtAsc(traceId));
    }

    @GetMapping("/audit-events")
    public ApiResponse<List<RuleAuditEvent>> auditEvents(@RequestParam String targetKey) {
        return ApiResponse.ok(auditEventRepository.findByTargetKeyOrderByCreatedAtDesc(targetKey));
    }

    @GetMapping("/replay-batches/{batchId}/audit-events")
    public ApiResponse<List<RuleAuditEvent>> batchAuditEvents(@PathVariable Long batchId) {
        return ApiResponse.ok(auditEventRepository.findByBatchIdOrderByCreatedAtAsc(batchId));
    }
}
