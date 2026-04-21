package com.hgi.healtharchive.domain.rulerelease;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "rule_active_release")
@Data
public class RuleActiveRelease {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "package_id", nullable = false)
    private Long packageId;

    @Column(name = "environment", nullable = false)
    private String environment;

    @Column(name = "scope_type", nullable = false)
    private String scopeType;

    @Column(name = "scope_key", nullable = false)
    private String scopeKey;

    @Column(name = "scope_priority", nullable = false)
    private Integer scopePriority;

    @Column(name = "version_id", nullable = false)
    private Long versionId;

    @Column(name = "updated_by")
    private String updatedBy;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        if (updatedAt == null) {
            updatedAt = LocalDateTime.now();
        }
        if (scopePriority == null) {
            scopePriority = 0;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
