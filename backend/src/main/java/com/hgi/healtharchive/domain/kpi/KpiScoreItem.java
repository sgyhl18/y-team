package com.hgi.healtharchive.domain.kpi;

import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;

@Data
@Entity
@Table(name = "kpi_score_items")
public class KpiScoreItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "kpi_score_id", nullable = false)
    private Long kpiScoreId;

    @Column(name = "metric_code", nullable = false, length = 10)
    private String metricCode;

    @Column(name = "raw_rate", precision = 5, scale = 2)
    private BigDecimal rawRate;

    @Column(name = "weighted_score", nullable = false, precision = 5, scale = 1)
    private BigDecimal weightedScore = BigDecimal.ZERO;

    @Column
    private Integer numerator;

    @Column
    private Integer denominator;

    @Column(name = "detail_json", columnDefinition = "TEXT")
    private String detailJson;
}
