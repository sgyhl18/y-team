package com.hgi.healtharchive.domain.hgi;

import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "hgi_score_history")
@Data
public class HgiScoreHistory {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false)
    private String personaKey;

    @Column(name = "snapshot_month", nullable = false)
    private String snapshotMonth;

    @Column(name = "h_score")
    private BigDecimal hScore;

    @Column(name = "p_score")
    private BigDecimal pScore;

    @Column(name = "r_tier")
    private String rTier;

    @Column(name = "hgi_total")
    private BigDecimal hgiTotal;

    @Column(name = "layer_code")
    private String layerCode;

    @Column(name = "h_dimensions_json", columnDefinition = "TEXT")
    private String hDimensionsJson;

    @Column(name = "p_breakdown_json", columnDefinition = "TEXT")
    private String pBreakdownJson;

    @Column(name = "calculated_at")
    private LocalDateTime calculatedAt;
}
