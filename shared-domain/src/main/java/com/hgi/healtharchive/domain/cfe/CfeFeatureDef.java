package com.hgi.healtharchive.domain.cfe;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "cfe_feature_def")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class CfeFeatureDef {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "feature_code", nullable = false, unique = true, length = 60)
    private String featureCode;

    @Column(name = "feature_name", nullable = false, length = 100)
    private String featureName;

    @Column(name = "feature_tier", nullable = false, length = 20)
    private String featureTier;

    @Column(name = "semantic_role", nullable = false, length = 30)
    private String semanticRole;

    @Column(name = "value_type", nullable = false, length = 20)
    private String valueType;

    @Column(name = "logic_description", columnDefinition = "TEXT")
    private String logicDescription;

    @Column(name = "evaluation_json", columnDefinition = "TEXT")
    private String evaluationJson;

    @Column(name = "cfe_rule_ref", length = 10)
    private String cfeRuleRef;

    @Column(name = "confidence", length = 10)
    private String confidence;

    @Column(name = "depends_on_feature_codes_json", columnDefinition = "TEXT")
    private String dependsOnFeatureCodesJson;

    @Column(name = "exclusion_feature_codes_json", columnDefinition = "TEXT")
    private String exclusionFeatureCodesJson;

    @Column(name = "consumer_scope_json", columnDefinition = "TEXT")
    private String consumerScopeJson;

    @Column(name = "review_trigger_policy", length = 30)
    private String reviewTriggerPolicy;

    @Column(name = "review_days")
    private Integer reviewDays;

    @Column(name = "enabled")
    private Boolean enabled;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
