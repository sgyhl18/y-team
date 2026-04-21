package com.hgi.healtharchive.domain.caregap;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "care_gap_defs")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class CareGapDef {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "gap_code", nullable = false, unique = true, length = 64)
    private String gapCode;

    @Column(name = "gap_name", nullable = false, length = 128)
    private String gapName;

    @Column(name = "gap_type", nullable = false, length = 20)
    private String gapType;

    @Column(name = "disease_category", nullable = false, length = 20)
    private String diseaseCategory;

    @Column(name = "schedule_mode", nullable = false, length = 30)
    private String scheduleMode;

    @Column(name = "schedule_json", columnDefinition = "TEXT")
    private String scheduleJson;

    @Column(name = "eligibility_json", columnDefinition = "TEXT")
    private String eligibilityJson;

    @Column(name = "close_conditions_json", columnDefinition = "TEXT")
    private String closeConditionsJson;

    @Column(name = "auto_actions_json", columnDefinition = "TEXT")
    private String autoActionsJson;

    @Column(name = "kpi_contribution", precision = 3, scale = 2)
    private BigDecimal kpiContribution;

    @Column(name = "threshold_profile_code", length = 64)
    private String thresholdProfileCode;

    @Column(name = "enabled")
    private Boolean enabled;

    @Column(name = "version")
    private Integer version;

    @Column(name = "gap_tier", nullable = false, length = 20)
    private String gapTier;

    @Column(name = "evidence_mode", length = 40)
    private String evidenceMode;

    @Column(name = "evidence_validity_days")
    private Integer evidenceValidityDays;

    @Column(name = "bundle_group_code", length = 40)
    private String bundleGroupCode;

    @Column(name = "trigger_mode", length = 30)
    private String triggerMode;

    @Column(name = "orchestration_only")
    private Boolean orchestrationOnly;

    @Column(name = "include_in_denominator")
    private Boolean includeInDenominator;

    @Column(name = "deprecated")
    private Boolean deprecated;

    @Column(name = "trigger_conditions_json", columnDefinition = "TEXT")
    private String triggerConditionsJson;

    @Column(name = "waiver_allowed")
    private Boolean waiverAllowed;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist void onCreate() { createdAt = updatedAt = LocalDateTime.now(); }
    @PreUpdate  void onUpdate() { updatedAt = LocalDateTime.now(); }
}
