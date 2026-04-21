package com.hgi.healtharchive.domain.bundle;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "action_bundle_def")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class ActionBundleDef {

    @Id
    @Column(name = "bundle_code", length = 60)
    private String bundleCode;

    @Column(name = "bundle_name", nullable = false, length = 100)
    private String bundleName;

    @Column(name = "bundle_type", nullable = false, length = 30)
    private String bundleType;

    @Column(name = "clinical_domain", nullable = false, length = 20)
    private String clinicalDomain;

    @Column(name = "priority_score", nullable = false)
    private Integer priorityScore;

    @Column(name = "sla_days", nullable = false)
    private Integer slaDays;

    @Column(name = "completion_mode", nullable = false, length = 15)
    private String completionMode;

    @Column(name = "can_merge_flag", nullable = false)
    private Boolean canMergeFlag;

    @Column(name = "merge_key_rule", length = 100)
    private String mergeKeyRule;

    @Column(name = "suppression_rule", length = 100)
    private String suppressionRule;

    @Column(name = "source_ref", length = 60)
    private String sourceRef;

    @Column(name = "owner_domain", nullable = false, length = 20)
    private String ownerDomain;

    @Column(name = "rule_version", nullable = false, length = 20)
    private String ruleVersion;

    @Column(name = "enabled", nullable = false)
    private Boolean enabled;

    @Column(name = "target_plan_code", length = 60)
    private String targetPlanCode;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;
}
