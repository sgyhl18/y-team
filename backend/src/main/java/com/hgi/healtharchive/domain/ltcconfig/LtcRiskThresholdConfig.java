package com.hgi.healtharchive.domain.ltcconfig;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity @Table(name = "ltc_risk_threshold_config")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcRiskThresholdConfig {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "red_min", nullable = false)
    private Integer redMin;
    @Column(name = "yellow_min", nullable = false)
    private Integer yellowMin;
    @Column(name = "yellow_max", nullable = false)
    private Integer yellowMax;
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
