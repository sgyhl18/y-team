package com.hgi.healtharchive.domain.ltcconfig;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity @Table(name = "ltc_kpi_rules")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcKpiRule {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "rule_type", nullable = false, length = 20)
    private String ruleType;
    @Column(name = "name", nullable = false, length = 100)
    private String name;
    @Column(name = "score", nullable = false)
    private Integer score;
    @Column(name = "delta", nullable = false)
    private Integer delta;
    @Column(name = "description", length = 300)
    private String description;
    @Column(name = "enabled", nullable = false)
    private Boolean enabled;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
