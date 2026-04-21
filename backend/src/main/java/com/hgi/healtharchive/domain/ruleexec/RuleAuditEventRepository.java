package com.hgi.healtharchive.domain.ruleexec;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface RuleAuditEventRepository extends JpaRepository<RuleAuditEvent, Long> {
    List<RuleAuditEvent> findByTraceIdOrderByCreatedAtAsc(Long traceId);
    List<RuleAuditEvent> findByTargetKeyOrderByCreatedAtDesc(String targetKey);
    List<RuleAuditEvent> findByBatchIdOrderByCreatedAtAsc(Long batchId);
    List<RuleAuditEvent> findByCreatedAtAfterOrderByCreatedAtDesc(LocalDateTime createdAt);
}
