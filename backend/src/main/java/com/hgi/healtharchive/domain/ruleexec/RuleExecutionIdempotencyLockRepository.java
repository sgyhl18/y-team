package com.hgi.healtharchive.domain.ruleexec;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface RuleExecutionIdempotencyLockRepository extends JpaRepository<RuleExecutionIdempotencyLock, Long> {
    Optional<RuleExecutionIdempotencyLock> findByIdempotencyKeyAndReplayModeAndTargetKey(
            String idempotencyKey, String replayMode, String targetKey);
}
