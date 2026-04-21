package com.hgi.healtharchive.domain.med;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "med_team_kpi")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class MedTeamKpi {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "team_name", nullable = false, length = 100)
    private String teamName;

    @Column(name = "period", nullable = false, length = 20)
    private String period;

    @Column(name = "metric_key", nullable = false, length = 50)
    private String metricKey;

    @Column(name = "metric_label", nullable = false, length = 100)
    private String metricLabel;

    @Column(name = "metric_value", nullable = false)
    private Double metricValue;

    @Column(name = "target_value", nullable = false)
    private Double targetValue;

    @Column(name = "unit", nullable = false, length = 20)
    private String unit;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
