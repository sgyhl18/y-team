package com.hgi.healtharchive.domain.pathway;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "pathway_def")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PathwayDef {

    @Id
    @Column(name = "pathway_code", length = 32)
    private String pathwayCode;

    @Column(name = "pathway_name", nullable = false, length = 64)
    private String pathwayName;

    @Column(name = "disease_domain", nullable = false, length = 32)
    private String diseaseDomain;

    @Column(name = "entry_criteria_json", nullable = false, columnDefinition = "TEXT")
    private String entryCriteriaJson;

    @Column(name = "exit_criteria_json", columnDefinition = "TEXT")
    private String exitCriteriaJson;

    @Column(name = "pathway_priority", nullable = false)
    private Integer pathwayPriority;

    @Column(name = "max_duration_days")
    private Integer maxDurationDays;

    @Column(name = "entry_layers_json", nullable = false, columnDefinition = "TEXT")
    private String entryLayersJson;

    @Column(name = "retain_layers_json", nullable = false, columnDefinition = "TEXT")
    private String retainLayersJson;

    @Column(name = "owner_role", nullable = false, length = 32)
    private String ownerRole;

    @Column(length = 15)
    @Builder.Default
    private String status = "ACTIVE";

    @Column(length = 8)
    @Builder.Default
    private String version = "v1.0";

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }
}
