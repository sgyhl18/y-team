package com.hgi.healtharchive.domain.rulerelease;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "rule_release_record")
@Data
public class RuleReleaseRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "package_id", nullable = false)
    private Long packageId;

    @Column(name = "from_version_id")
    private Long fromVersionId;

    @Column(name = "to_version_id", nullable = false)
    private Long toVersionId;

    @Column(name = "release_action", nullable = false)
    private String releaseAction;

    @Column(name = "environment", nullable = false)
    private String environment;

    @Column(name = "scope_type", nullable = false)
    private String scopeType;

    @Column(name = "scope_key", nullable = false)
    private String scopeKey;

    @Column(name = "scope_priority", nullable = false)
    private Integer scopePriority;

    @Column(name = "scope_note", length = 200)
    private String scopeNote;

    @Column(name = "request_id", nullable = false)
    private String requestId;

    @Column(name = "released_by")
    private String releasedBy;

    @Column(name = "release_note")
    private String releaseNote;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
        if (scopePriority == null) {
            scopePriority = 0;
        }
    }
}
