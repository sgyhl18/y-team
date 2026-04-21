package com.hgi.healtharchive.domain.ruleexec;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "rule_business_idempotency",
        uniqueConstraints = @UniqueConstraint(name = "uk_rule_business_idempotency", columnNames = {"domain_type", "business_key", "key_version"}))
@Data
public class BusinessIdempotencyRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "domain_type", nullable = false, length = 32)
    private String domainType;

    @Column(name = "business_key", nullable = false, length = 255)
    private String businessKey;

    @Column(name = "key_version", nullable = false)
    private Integer keyVersion = 1;

    @Column(name = "target_ref", length = 64)
    private String targetRef;

    @Column(name = "source_trace_id")
    private Long sourceTraceId;

    @Column(name = "source_rule_version", length = 32)
    private String sourceRuleVersion;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "entity_type", length = 32)
    private String entityType;

    @Column(name = "entity_id")
    private Long entityId;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    void onCreate() {
        createdAt = updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
