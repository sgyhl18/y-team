package com.hgi.healtharchive.domain.claims;

import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "claims")
@Data
public class Claim {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "claim_id", nullable = false, unique = true)
    private String claimId;

    @Column(name = "persona_key", nullable = false)
    private String personaKey;

    @Column(name = "provider_id")
    private String providerId;

    @Column(name = "provider_name")
    private String providerName;

    private String department;

    @Column(name = "visit_record_id")
    private Long visitRecordId;

    @Column(name = "claim_date", nullable = false)
    private LocalDate claimDate;

    @Column(name = "claim_type", nullable = false)
    private String claimType;

    @Column(name = "drg_code")
    private String drgCode;

    @Column(name = "dip_code")
    private String dipCode;

    @Column(name = "primary_diag")
    private String primaryDiag;

    @Column(name = "total_amount", nullable = false)
    private BigDecimal totalAmount;

    @Column(name = "drug_amount")
    private BigDecimal drugAmount;

    @Column(name = "test_amount")
    private BigDecimal testAmount;

    @Column(name = "material_amount")
    private BigDecimal materialAmount;

    @Column(name = "surgery_amount")
    private BigDecimal surgeryAmount;

    @Column(name = "bed_amount")
    private BigDecimal bedAmount;

    @Column(name = "other_amount")
    private BigDecimal otherAmount;

    @Column(name = "insurance_paid")
    private BigDecimal insurancePaid;

    @Column(name = "self_paid")
    private BigDecimal selfPaid;

    private BigDecimal deductible;

    @Column(name = "admit_date")
    private LocalDate admitDate;

    @Column(name = "discharge_date")
    private LocalDate dischargeDate;

    @Column(name = "los_days")
    private Integer losDays;

    @Column(name = "anomaly_score")
    private BigDecimal anomalyScore;

    @Column(name = "audit_flag")
    private String auditFlag;

    @Column(name = "audit_rule_hits")
    private String auditRuleHits;

    @Column(name = "audited_by")
    private String auditedBy;

    @Column(name = "audited_at")
    private LocalDateTime auditedAt;

    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
