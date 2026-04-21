package com.hgi.healtharchive.domain.kpi;

import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "kpi_scores",
        uniqueConstraints = @UniqueConstraint(name = "uk_kpi_doctor_period", columnNames = {"doctor_key", "period_month"}))
public class KpiScore {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "doctor_key", nullable = false, length = 50)
    private String doctorKey;

    @Column(name = "period_month", nullable = false, length = 7)
    private String periodMonth;

    @Column(name = "total_score", nullable = false, precision = 5, scale = 1)
    private BigDecimal totalScore = BigDecimal.ZERO;

    @Column(name = "active_weight", nullable = false)
    private Integer activeWeight = 100;

    @Column(name = "raw_score", nullable = false, precision = 5, scale = 1)
    private BigDecimal rawScore = BigDecimal.ZERO;

    @Column(name = "normalized_score", nullable = false, precision = 5, scale = 1)
    private BigDecimal normalizedScore = BigDecimal.ZERO;

    @Column(name = "score_tier", length = 10)
    private String scoreTier;

    @Column(name = "settlement_mode", nullable = false, length = 10)
    private String settlementMode = "SHADOW";

    @Column(name = "calculated_at", nullable = false)
    private LocalDateTime calculatedAt;

    @Column(name = "calculated_by", nullable = false, length = 50)
    private String calculatedBy = "system";
}
