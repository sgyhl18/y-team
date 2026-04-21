package com.hgi.healtharchive.domain.disease;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "evidence_rules")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class EvidenceRule {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "code", nullable = false, unique = true, length = 64)
    private String code;

    @Column(name = "name", nullable = false, length = 128)
    private String name;

    @Column(name = "disease_code", nullable = false, length = 32)
    private String diseaseCode;

    @Column(name = "source_type", nullable = false, length = 20)
    private String sourceType;

    @Column(name = "source_table", nullable = false, length = 64)
    private String sourceTable;

    @Column(name = "source_field", nullable = false, length = 64)
    private String sourceField;

    @Column(name = "match_type", nullable = false, length = 20)
    private String matchType;

    @Column(name = "match_value", nullable = false, columnDefinition = "TEXT")
    private String matchValue;

    @Column(name = "time_window_days", nullable = false)
    private Integer timeWindowDays;

    @Column(name = "enabled", nullable = false)
    private Boolean enabled;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    void onCreate() { createdAt = updatedAt = LocalDateTime.now(); }

    @PreUpdate
    void onUpdate() { updatedAt = LocalDateTime.now(); }
}
