package com.hgi.healtharchive.domain.ruleexec;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "rule_audit_event")
@Data
public class RuleAuditEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "trace_id")
    private Long traceId;

    @Column(name = "batch_id")
    private Long batchId;

    @Column(name = "batch_item_id")
    private Long batchItemId;

    @Column(name = "event_type", nullable = false, length = 64)
    private String eventType;

    @Column(name = "target_key", length = 64)
    private String targetKey;

    @Column(name = "entity_type", length = 64)
    private String entityType;

    @Column(name = "entity_id")
    private Long entityId;

    @Column(name = "clinical_context_key", length = 128)
    private String clinicalContextKey;

    @Column(name = "disease_code", length = 64)
    private String diseaseCode;

    @Column(name = "care_gap_code", length = 64)
    private String careGapCode;

    @Column(name = "pathway_code", length = 64)
    private String pathwayCode;

    @Column(name = "rule_version", length = 32)
    private String ruleVersion;

    @Column(name = "scope_type", length = 32)
    private String scopeType;

    @Column(name = "scope_key", length = 64)
    private String scopeKey;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "detail_json", columnDefinition = "TEXT")
    private String detailJson;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }
}
