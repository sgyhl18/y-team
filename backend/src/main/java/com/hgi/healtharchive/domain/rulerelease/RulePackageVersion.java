package com.hgi.healtharchive.domain.rulerelease;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "rule_package_version")
@Data
public class RulePackageVersion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "package_id", nullable = false)
    private Long packageId;

    @Column(name = "version_code", nullable = false)
    private String versionCode;

    @Column(name = "version_label")
    private String versionLabel;

    @Column(name = "version_notes")
    private String versionNotes;

    @Column(name = "source_type", nullable = false)
    private String sourceType;

    @Column(name = "artifact_ref")
    private String artifactRef;

    @Column(name = "status", nullable = false)
    private String status;

    @Column(name = "created_by")
    private String createdBy;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }
}
