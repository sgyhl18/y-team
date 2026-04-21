package com.hgi.healtharchive.domain.hgi;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "annual_insurance_stats")
@Data
public class AnnualInsuranceStat {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "stat_year")
    private Integer statYear;

    @Column(name = "op_visits")
    private Integer opVisits;

    @Column(name = "op_total_cost")
    private Integer opTotalCost;

    @Column(name = "admissions")
    private Integer admissions;

    @Column(name = "ip_total_cost")
    private Integer ipTotalCost;

    @Column(name = "op_oop")
    private Integer opOop;

    @Column(name = "ip_oop")
    private Integer ipOop;

    @Column(name = "oy_oop")
    private Integer oyOop;

    @Column(name = "oop_total")
    private Integer oopTotal;

    @Column(name = "oop_within_pi")
    private Integer oopWithinPi;

    @Column(name = "oop_above_pi")
    private Integer oopAbovePi;

    @Column(name = "has_htn")
    private Boolean hasHtn;

    @Column(name = "has_dm")
    private Boolean hasDm;

    @Column(name = "has_cad")
    private Boolean hasCad;

    /** Python-calibrated expected annual cost (mu) for P-score Monte Carlo. Overrides op+ip sum when set. */
    @Column(name = "expected_annual_cost")
    private Double expectedAnnualCost;

    /** Python-calibrated disease multiplier for catastrophe probability. Overrides CCI-derived value when set. */
    @Column(name = "disease_mult")
    private Double diseaseMult;

    @Column(name = "pool_paid")
    private Integer poolPaid;

    @Column(name = "account_paid")
    private Integer accountPaid;

    @Column(name = "commercial_paid")
    private Integer commercialPaid;

    @Column(name = "cash_paid")
    private Integer cashPaid;

    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
