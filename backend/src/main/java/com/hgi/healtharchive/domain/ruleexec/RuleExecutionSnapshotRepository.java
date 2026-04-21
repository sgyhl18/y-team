package com.hgi.healtharchive.domain.ruleexec;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface RuleExecutionSnapshotRepository extends JpaRepository<RuleExecutionSnapshot, Long> {
    Optional<RuleExecutionSnapshot> findByTraceId(Long traceId);
    Optional<RuleExecutionSnapshot> findTopByTargetKeyOrderByCreatedAtDesc(String targetKey);
}
