package com.hgi.healtharchive.domain.hgi;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "hgi_scores")
@Data
public class HgiScore {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @JsonProperty("hScore")
    @Column(name = "h_score")
    private Integer hScore;

    @JsonProperty("pScore")
    @Column(name = "p_score")
    private Integer pScore;

    @Column(name = "total_score")
    private Integer totalScore;

    @Column(name = "score_label", length = 20)
    private String scoreLabel;

    // Radar dimensions (0-100)
    @Column(name = "dim_disease_burden")
    private Integer dimDiseaseBurden;

    @Column(name = "dim_recent_stability")
    private Integer dimRecentStability;

    @Column(name = "dim_medication_adherence")
    private Integer dimMedicationAdherence;

    @Column(name = "dim_followup_completion")
    private Integer dimFollowupCompletion;

    @Column(name = "dim_active_management")
    private Integer dimActiveManagement;

    // P score details
    @Column(name = "cash_paid_6m")
    private Integer cashPaid6m;

    @Column(name = "account_paid_6m")
    private Integer accountPaid6m;

    // OOP decomposition (from annual_insurance_stats)
    @Column(name = "oop_above_pi")
    private Integer oopAbovePi;

    @Column(name = "oop_within_pi")
    private Integer oopWithinPi;

    // Commercial product coverage simulation (JSON array)
    @Column(name = "coverage_json", columnDefinition = "TEXT")
    private String coverageJson;

    @Column(name = "layer_code", length = 10)
    private String layerCode;

    @Column(name = "risk_level", length = 10)
    private String riskLevel;

    @Column(name = "drug_gap")
    private Boolean drugGap = false;

    @Column(name = "risk_desc", length = 500)
    private String riskDesc;

    @Column(name = "calculated_at")
    private LocalDateTime calculatedAt;
}
