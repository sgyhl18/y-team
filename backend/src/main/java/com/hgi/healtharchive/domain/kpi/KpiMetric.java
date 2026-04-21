package com.hgi.healtharchive.domain.kpi;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "kpi_metrics")
public class KpiMetric {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "metric_code", nullable = false, unique = true, length = 10)
    private String metricCode;

    @Column(name = "metric_name", nullable = false, length = 50)
    private String metricName;

    @Column(nullable = false)
    private Integer weight;

    @Column(name = "formula_type", nullable = false, length = 30)
    private String formulaType;

    @Column(name = "data_source", length = 100)
    private String dataSource;

    @Column(nullable = false)
    private Boolean enabled = true;

    @Column(nullable = false)
    private Integer version = 1;

    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
