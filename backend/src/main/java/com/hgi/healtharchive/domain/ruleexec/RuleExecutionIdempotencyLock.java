package com.hgi.healtharchive.domain.ruleexec;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "rule_execution_idempotency_lock")
@Data
public class RuleExecutionIdempotencyLock {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "idempotency_key", nullable = false, length = 128)
    private String idempotencyKey;

    @Column(name = "replay_mode", nullable = false, length = 32)
    private String replayMode;

    @Column(name = "target_key", nullable = false, length = 64)
    private String targetKey;

    @Column(name = "request_id", nullable = false, length = 64)
    private String requestId;

    @Column(name = "trace_id")
    private Long traceId;

    @Column(name = "status", nullable = false, length = 16)
    private String status;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (createdAt == null) {
            createdAt = now;
        }
        if (updatedAt == null) {
            updatedAt = now;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
