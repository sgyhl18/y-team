package com.hgi.healtharchive.domain.ruleexec.batch;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.time.LocalDateTime;

public interface RuleReplayBatchRepository extends JpaRepository<RuleReplayBatch, Long> {
    Optional<RuleReplayBatch> findByBatchCode(String batchCode);
    Optional<RuleReplayBatch> findFirstByStatusOrderByCreatedAtAsc(String status);
    List<RuleReplayBatch> findTop20ByOrderByCreatedAtDesc();
    boolean existsByStatus(String status);
    List<RuleReplayBatch> findByCreatedAtAfterOrderByCreatedAtDesc(LocalDateTime createdAt);
    List<RuleReplayBatch> findByCreatedAtAfterAndStatusOrderByCreatedAtDesc(LocalDateTime createdAt, String status);
}
