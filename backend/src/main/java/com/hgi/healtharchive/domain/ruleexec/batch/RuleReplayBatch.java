package com.hgi.healtharchive.domain.ruleexec.batch;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "rule_replay_batch")
@Data
public class RuleReplayBatch {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "batch_code", nullable = false, length = 64, unique = true)
    private String batchCode;

    @Column(name = "batch_type", nullable = false, length = 32)
    private String batchType;

    @Column(name = "execution_type", nullable = false, length = 32)
    private String executionType;

    @Column(name = "replay_mode", nullable = false, length = 32)
    private String replayMode;

    @Column(name = "replay_data_mode", nullable = false, length = 32)
    private String replayDataMode;

    @Column(name = "scope_mode", nullable = false, length = 32)
    private String scopeMode;

    @Column(nullable = false, length = 16)
    private String status;

    @Column(nullable = false, length = 300)
    private String reason;

    @Column(name = "created_by", nullable = false, length = 64)
    private String createdBy;

    @Column(name = "total_count", nullable = false)
    private Integer totalCount;

    @Column(name = "success_count", nullable = false)
    private Integer successCount;

    @Column(name = "failed_count", nullable = false)
    private Integer failedCount;

    @Column(name = "skipped_count", nullable = false)
    private Integer skippedCount;

    @Column(name = "cancelled_count", nullable = false)
    private Integer cancelledCount;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "started_at")
    private LocalDateTime startedAt;

    @Column(name = "finished_at")
    private LocalDateTime finishedAt;
}
