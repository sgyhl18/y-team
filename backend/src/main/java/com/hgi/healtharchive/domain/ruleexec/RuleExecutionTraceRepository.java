package com.hgi.healtharchive.domain.ruleexec;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.time.LocalDateTime;

public interface RuleExecutionTraceRepository extends JpaRepository<RuleExecutionTrace, Long> {
    Optional<RuleExecutionTrace> findByRequestId(String requestId);
    Optional<RuleExecutionTrace> findTopByRequestIdOrderByStartedAtDesc(String requestId);
    Optional<RuleExecutionTrace> findTopByIdempotencyKeyOrderByStartedAtDesc(String idempotencyKey);
    List<RuleExecutionTrace> findByTargetKeyOrderByStartedAtDesc(String targetKey);
    List<RuleExecutionTrace> findByReplaySourceTraceIdOrderByStartedAtDesc(Long replaySourceTraceId);
    List<RuleExecutionTrace> findByStartedAtAfterOrderByStartedAtDesc(LocalDateTime startedAt);
    List<RuleExecutionTrace> findByStartedAtAfterAndStatusOrderByStartedAtDesc(LocalDateTime startedAt, String status);
}
