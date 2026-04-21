package com.hgi.healtharchive.domain.pathway;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "pathway_stage_def")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PathwayStageDef {

    @Id
    @Column(name = "stage_code", length = 48)
    private String stageCode;

    @Column(name = "pathway_code", nullable = false, length = 32)
    private String pathwayCode;

    @Column(name = "stage_order", nullable = false)
    private Integer stageOrder;

    @Column(name = "stage_name", nullable = false, length = 64)
    private String stageName;

    @Column(name = "entry_criteria_json", nullable = false, columnDefinition = "TEXT")
    private String entryCriteriaJson;

    @Column(name = "escalation_criteria_json", columnDefinition = "TEXT")
    private String escalationCriteriaJson;

    @Column(name = "management_plan_json", columnDefinition = "TEXT")
    private String managementPlanJson;

    @Column(name = "milestone_json", columnDefinition = "TEXT")
    private String milestoneJson;

    @Column(name = "max_stage_days")
    private Integer maxStageDays;

    @Column(name = "transition_mode", nullable = false, length = 20)
    @Builder.Default
    private String transitionMode = "PLACEHOLDER";

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }
}
