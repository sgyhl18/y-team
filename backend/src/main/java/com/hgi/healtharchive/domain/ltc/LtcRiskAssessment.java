package com.hgi.healtharchive.domain.ltc;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "ltc_risk_assessments")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LtcRiskAssessment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 64)
    private String personaKey;

    @Column(name = "assessment_version", nullable = false)
    private Integer assessmentVersion;

    // ─── 6 维度积分（对照 rules/11-ltc-risk-plan.md §3）────────────────────
    @Column(name = "fall_score", nullable = false)
    private Integer fallScore;      // 跌倒风险 maxScore=6

    @Column(name = "asp_score", nullable = false)
    private Integer aspScore;       // 误吸风险 maxScore=6

    @Column(name = "pu_score", nullable = false)
    private Integer puScore;        // 压疮风险 maxScore=6

    @Column(name = "clinical_score", nullable = false)
    private Integer clinicalScore;  // 临床不稳定 maxScore=6

    @Column(name = "tube_score", nullable = false)
    private Integer tubeScore;      // 导管风险 maxScore=4

    @Column(name = "bh_score", nullable = false)
    private Integer bhScore;        // 行为/认知 maxScore=4（MMSE<24=2, 精神行为症状=2）

    // ─── 5 条硬触发（对照 rules/11-ltc-risk-plan.md §2）────────────────────
    @Column(name = "ht1_recent_fall", nullable = false)
    private Boolean ht1RecentFall;              // 30天内跌倒致骨折/颅脑损伤/急诊
    @Column(name = "ht1_triggered_at")
    private LocalDateTime ht1TriggeredAt;
    @Column(name = "ht1_expires_at")
    private LocalDateTime ht1ExpiresAt;         // 有效期 14 天

    @Column(name = "ht2_aspiration_pneumonia", nullable = false)
    private Boolean ht2AspirationPneumonia;     // 90天内误吸性肺炎/严重呛咳住院史
    @Column(name = "ht2_triggered_at")
    private LocalDateTime ht2TriggeredAt;
    @Column(name = "ht2_expires_at")
    private LocalDateTime ht2ExpiresAt;         // 有效期 14 天

    @Column(name = "ht3_pressure_sore", nullable = false)
    private Boolean ht3PressureSore;            // III期及以上压疮或评估后快速恶化
    @Column(name = "ht3_triggered_at")
    private LocalDateTime ht3TriggeredAt;
    @Column(name = "ht3_expires_at")
    private LocalDateTime ht3ExpiresAt;         // 有效期 30 天

    @Column(name = "ht4_vital_unstable", nullable = false)
    private Boolean ht4VitalUnstable;           // 生命体征严重不稳定（血糖/血压临界值）
    @Column(name = "ht4_triggered_at")
    private LocalDateTime ht4TriggeredAt;
    @Column(name = "ht4_expires_at")
    private LocalDateTime ht4ExpiresAt;         // 有效期 7 天

    @Column(name = "ht5_solo_adl_severe", nullable = false)
    private Boolean ht5SoloAdlSevere;           // 独居+严重ADL依赖(Barthel≤20)+无可靠照护者
    @Column(name = "ht5_triggered_at")
    private LocalDateTime ht5TriggeredAt;
    @Column(name = "ht5_expires_at")
    private LocalDateTime ht5ExpiresAt;         // 有效期 30 天

    // ─── 风险结果 ──────────────────────────────────────────────────────────
    @Column(name = "risk_color", nullable = false, length = 8)
    private String riskColor;           // RED / YELLOW / BLUE

    @Column(name = "base_template_code", nullable = false, length = 32)
    private String baseTemplateCode;

    @Column(name = "addon_rules_json", columnDefinition = "TEXT")
    private String addonRulesJson;

    // ─── 人工覆盖（rules/11-ltc-risk-plan.md §5）──────────────────────────
    // 约束：禁止 RED → BLUE（跨两级降级）；有效期过后自动回落系统颜色
    @Column(name = "original_color", length = 8)
    private String originalColor;

    @Column(name = "override_color", length = 8)
    private String overrideColor;

    @Column(name = "override_expiry_datetime")
    private LocalDateTime overrideExpiryDatetime;

    @Column(name = "override_reason_code", length = 32)
    private String overrideReasonCode;

    @Column(name = "override_by", length = 64)
    private String overrideBy;

    @Column(name = "override_at")
    private LocalDateTime overrideAt;

    // ─── 评估元信息 ────────────────────────────────────────────────────────
    @Column(name = "assessed_by", nullable = false, length = 64)
    private String assessedBy;

    @Column(name = "assessed_at", nullable = false)
    private LocalDateTime assessedAt;

    @Column(name = "is_current", nullable = false)
    private Boolean isCurrent;
}
