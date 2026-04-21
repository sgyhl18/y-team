package com.hgi.healtharchive.domain.ruleexec.batch;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "rule_replay_batch_item")
@Data
public class RuleReplayBatchItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "batch_id", nullable = false)
    private Long batchId;

    @Column(name = "target_key", nullable = false, length = 64)
    private String targetKey;

    @Column(name = "source_trace_id")
    private Long sourceTraceId;

    @Column(name = "execution_type", nullable = false, length = 32)
    private String executionType;

    @Column(nullable = false, length = 16)
    private String status;

    @Column(name = "idempotency_key", nullable = false, length = 128)
    private String idempotencyKey;

    @Column(name = "rule_version_effective", length = 32)
    private String ruleVersionEffective;

    @Column(name = "replay_data_mode", nullable = false, length = 32)
    private String replayDataMode;

    @Column(name = "scope_type", length = 32)
    private String scopeType;

    @Column(name = "scope_key", length = 64)
    private String scopeKey;

    @Column(name = "scope_fallback_used", nullable = false)
    private Boolean scopeFallbackUsed = false;

    @Column(name = "clinical_context_key", length = 64)
    private String clinicalContextKey;

    @Column(name = "disease_code", length = 32)
    private String diseaseCode;

    @Column(name = "care_gap_code", length = 64)
    private String careGapCode;

    @Column(name = "pathway_code", length = 64)
    private String pathwayCode;

    @Column(name = "result_trace_id")
    private Long resultTraceId;

    @Column(name = "error_code", length = 64)
    private String errorCode;

    @Column(name = "error_message", length = 500)
    private String errorMessage;

    @Column(name = "started_at")
    private LocalDateTime startedAt;

    @Column(name = "finished_at")
    private LocalDateTime finishedAt;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;
}
