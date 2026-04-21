package com.hgi.healtharchive.domain.ruleexec;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "rule_execution_snapshot")
@Data
public class RuleExecutionSnapshot {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "trace_id", nullable = false, unique = true)
    private Long traceId;

    @Column(name = "execution_type", nullable = false, length = 32)
    private String executionType;

    @Column(name = "target_key", nullable = false, length = 64)
    private String targetKey;

    @Column(name = "rule_version", length = 32)
    private String ruleVersion;

    @Column(name = "snapshot_type", nullable = false, length = 32)
    private String snapshotType;

    @Column(name = "snapshot_schema_version", nullable = false)
    private Integer snapshotSchemaVersion;

    @Column(name = "payload_json", nullable = false, columnDefinition = "TEXT")
    private String payloadJson;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;
}
