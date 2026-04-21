package com.hgi.healtharchive.domain.riskeval;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Entity
@Table(name = "insurance_recommendations")
@Data
public class InsuranceRecommendation {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false)
    private String personaKey;

    @Column(name = "product_code", nullable = false)
    private String productCode;

    @Column(name = "product_name", nullable = false)
    private String productName;

    @Column(name = "badge", nullable = false)
    private String badge;

    @Column(name = "tagline", nullable = false)
    private String tagline;

    @Column(name = "gap_desc", nullable = false)
    private String gapDesc;

    @Column(name = "p_score_gain")
    private Integer pScoreGain = 0;

    @Column(name = "p_score_after")
    private Integer pScoreAfter;

    @Column(name = "theme")
    private String theme = "indigo";

    @Column(name = "action_label")
    private String actionLabel = "去了解";

    @Column(name = "evaluated_at")
    private LocalDateTime evaluatedAt;

    @PrePersist
    @PreUpdate
    protected void onPersist() {
        evaluatedAt = LocalDateTime.now();
    }
}
