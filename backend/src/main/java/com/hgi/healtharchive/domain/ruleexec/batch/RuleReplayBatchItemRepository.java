package com.hgi.healtharchive.domain.ruleexec.batch;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RuleReplayBatchItemRepository extends JpaRepository<RuleReplayBatchItem, Long> {
    List<RuleReplayBatchItem> findByBatchIdOrderByIdAsc(Long batchId);
    Optional<RuleReplayBatchItem> findFirstByBatchIdAndStatusOrderByIdAsc(Long batchId, String status);
    long countByBatchIdAndStatus(Long batchId, String status);
}
