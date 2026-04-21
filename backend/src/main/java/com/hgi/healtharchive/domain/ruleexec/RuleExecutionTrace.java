package com.hgi.healtharchive.domain.ruleexec;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "rule_execution_trace")
@Data
public class RuleExecutionTrace {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "request_id", nullable = false, length = 64)
    private String requestId;

    @Column(name = "trace_id", nullable = false, length = 64)
    private String traceId;

    @Column(name = "execution_type", nullable = false, length = 32)
    private String executionType;

    @Column(name = "target_key", nullable = false, length = 64)
    private String targetKey;

    @Column(name = "rule_version", length = 32)
    private String ruleVersion;

    @Column(length = 64)
    private String operator;

    @Column(name = "trigger_source", length = 32)
    private String triggerSource;

    @Column(name = "request_payload_json", columnDefinition = "TEXT")
    private String requestPayloadJson;

    @Column(name = "replay_source_trace_id")
    private Long replaySourceTraceId;

    @Column(name = "replay_mode", length = 32)
    private String replayMode;

    @Column(name = "replay_data_mode", length = 32)
    private String replayDataMode;

    @Column(name = "scope_type", length = 32)
    private String scopeType;

    @Column(name = "scope_key", length = 64)
    private String scopeKey;

    @Column(name = "scope_fallback_used", nullable = false)
    private Boolean scopeFallbackUsed = false;

    @Column(name = "idempotency_key", length = 128)
    private String idempotencyKey;

    @Column(nullable = false, length = 16)
    private String status;

    @Column(name = "started_at", nullable = false)
    private LocalDateTime startedAt;

    @Column(name = "finished_at")
    private LocalDateTime finishedAt;

    @Column(name = "duration_ms")
    private Long durationMs;

    @Column(name = "error_code", length = 64)
    private String errorCode;

    @Column(name = "error_message", length = 500)
    private String errorMessage;
}
