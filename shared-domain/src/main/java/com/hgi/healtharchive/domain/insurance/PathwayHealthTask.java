package com.hgi.healtharchive.domain.insurance;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "pathway_health_tasks")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PathwayHealthTask {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "pathway_code", nullable = false, length = 20)
    private String pathwayCode;

    @Column(name = "pathway_label", nullable = false, length = 100)
    private String pathwayLabel;

    @Column(name = "layer_code", nullable = false, length = 10)
    private String layerCode;

    @Column(name = "task_name", nullable = false, length = 300)
    private String taskName;

    @Column(name = "task_type", length = 50)
    private String taskType;

    @Column(length = 100)
    private String frequency;

    @Column(name = "trigger_condition", length = 500)
    private String triggerCondition;

    @Column(name = "unlock_benefit", length = 300)
    private String unlockBenefit;

    @Column(name = "service_level", length = 5)
    private String serviceLevel;

    @Column(name = "unlock_points")
    private Integer unlockPoints = 0;

    @Column(name = "health_meaning")
    private String healthMeaning;

    @Column(name = "sort_order")
    private Integer sortOrder;

    @Column(name = "applicable_pathway_code", length = 20)
    private String applicablePathwayCode;

    @Column(name = "applicable_stage_codes_json", length = 500)
    private String applicableStageCodesJson;

    @Column(name = "task_semantic_type", length = 30)
    private String taskSemanticType;

    @Column(name = "no_task_required")
    private Boolean noTaskRequired;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
}
