package com.hgi.healtharchive.domain.ltcconfig;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity @Table(name = "ltc_plan_base_templates")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcPlanBaseTemplate {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "code", nullable = false, unique = true, length = 30)
    private String code;
    @Column(name = "name", nullable = false, length = 100)
    private String name;
    @Column(name = "level_badge", nullable = false, length = 10)
    private String levelBadge;
    @Column(name = "mode_badge", nullable = false, length = 10)
    private String modeBadge;
    @Column(name = "cognitive_tag", length = 50)
    private String cognitiveTag;
    @Column(name = "min_freq", length = 20)
    private String minFreq;
    @Column(name = "default_duration", length = 20)
    private String defaultDuration;
    @Column(name = "mandatory_modules", columnDefinition = "TEXT")
    private String mandatoryModules;
    @Column(name = "notes", length = 300)
    private String notes;
    @Column(name = "version", nullable = false, length = 10)
    private String version;
    @Column(name = "active", nullable = false)
    private Boolean active;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
