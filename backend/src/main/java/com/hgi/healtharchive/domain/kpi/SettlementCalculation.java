package com.hgi.healtharchive.domain.kpi;

import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "settlement_calculations",
        uniqueConstraints = @UniqueConstraint(name = "uk_settle_doctor_period", columnNames = {"doctor_key", "period_month"}))
public class SettlementCalculation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "doctor_key", nullable = false, length = 50)
    private String doctorKey;

    @Column(name = "period_month", nullable = false, length = 7)
    private String periodMonth;

    @Column(name = "kpi_score_id", nullable = false)
    private Long kpiScoreId;

    @Column(name = "kpi_total_score", nullable = false, precision = 5, scale = 1)
    private BigDecimal kpiTotalScore = BigDecimal.ZERO;

    @Column(name = "score_tier", length = 5)
    private String scoreTier;

    @Column(name = "rank_in_period")
    private Integer rankInPeriod;

    @Column(name = "total_doctors")
    private Integer totalDoctors;

    @Column(name = "maturity_label", length = 10)
    private String maturityLabel = "LOW";

    @Column(name = "base_amount", nullable = false)
    private Integer baseAmount = 0;

    @Column(name = "performance_pool", nullable = false)
    private Integer performancePool = 0;

    @Column(name = "performance_ratio", nullable = false, precision = 5, scale = 4)
    private BigDecimal performanceRatio = BigDecimal.ZERO;

    @Column(name = "settlement_amount", nullable = false)
    private Integer settlementAmount = 0;

    @Column(name = "settlement_mode", nullable = false, length = 10)
    private String settlementMode = "SHADOW";

    @Column(name = "calculated_at", nullable = false)
    private LocalDateTime calculatedAt;
}
