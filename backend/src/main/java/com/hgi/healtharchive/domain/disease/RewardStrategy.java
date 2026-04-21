package com.hgi.healtharchive.domain.disease;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "reward_strategies")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class RewardStrategy {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "code", nullable = false, unique = true, length = 64)
    private String code;

    @Column(name = "name", nullable = false, length = 128)
    private String name;

    @Column(name = "milestone_id", nullable = false, length = 64)
    private String milestoneId;

    @Column(name = "step_id", nullable = false, length = 64)
    private String stepId;

    @Column(name = "population_tier", nullable = false, length = 20)
    private String populationTier;

    @Column(name = "benefit_codes", nullable = false, columnDefinition = "TEXT")
    private String benefitCodes;

    @Column(name = "total_cap_value", nullable = false, precision = 10, scale = 2)
    private BigDecimal totalCapValue;

    @Column(name = "enabled", nullable = false)
    private Boolean enabled;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    void onCreate() { createdAt = updatedAt = LocalDateTime.now(); }

    @PreUpdate
    void onUpdate() { updatedAt = LocalDateTime.now(); }
}
