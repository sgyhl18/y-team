package com.hgi.healtharchive.domain.plan;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "care_plan_def")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class CarePlanDef {

    @Id
    @Column(name = "plan_code", length = 60)
    private String planCode;

    @Column(name = "plan_name", nullable = false, length = 100)
    private String planName;

    @Column(name = "plan_type", nullable = false, length = 30)
    private String planType;

    @Column(name = "clinical_domain", nullable = false, length = 30)
    private String clinicalDomain;

    @Column(name = "goal_template", columnDefinition = "TEXT")
    private String goalTemplate;

    @Column(name = "phase_flow_json", columnDefinition = "TEXT")
    private String phaseFlowJson;

    @Column(name = "review_cycle_days", nullable = false)
    private Integer reviewCycleDays;

    @Column(name = "auto_activation_flag", nullable = false)
    private Boolean autoActivationFlag;

    @Column(name = "default_owner_role", length = 30)
    private String defaultOwnerRole;

    @Column(name = "entry_criteria_expr", columnDefinition = "TEXT")
    private String entryCriteriaExpr;

    @Column(name = "exit_criteria_expr", columnDefinition = "TEXT")
    private String exitCriteriaExpr;

    @Column(name = "rule_version", length = 20)
    private String ruleVersion;

    @Column(name = "source_ref", length = 60)
    private String sourceRef;

    @Column(name = "enabled", nullable = false)
    private Boolean enabled;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;
}
