package com.hgi.healtharchive.domain.ltcconfig;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity @Table(name = "ltc_risk_score_domains")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcRiskScoreDomain {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "label", nullable = false, length = 50)
    private String label;
    @Column(name = "domain_key", nullable = false, unique = true, length = 30)
    private String domainKey;
    @Column(name = "max_score", nullable = false)
    private Integer maxScore;
    @Column(name = "factors_json", columnDefinition = "TEXT")
    private String factorsJson;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
