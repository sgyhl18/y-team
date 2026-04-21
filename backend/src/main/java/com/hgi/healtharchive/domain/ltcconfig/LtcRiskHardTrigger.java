package com.hgi.healtharchive.domain.ltcconfig;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity @Table(name = "ltc_risk_hard_triggers")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcRiskHardTrigger {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "condition_text", nullable = false, length = 300)
    private String conditionText;
    @Column(name = "trigger_color", nullable = false, length = 10)
    private String triggerColor;
    @Column(name = "validity_days", nullable = false)
    private Integer validityDays;
    @Column(name = "enabled", nullable = false)
    private Boolean enabled;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
