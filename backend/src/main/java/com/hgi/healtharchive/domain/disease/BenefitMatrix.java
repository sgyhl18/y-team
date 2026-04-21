package com.hgi.healtharchive.domain.disease;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "benefit_matrix")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class BenefitMatrix {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "population_tag", nullable = false, length = 64)
    private String populationTag;

    @Column(name = "milestone_id", nullable = false, length = 64)
    private String milestoneId;

    @Column(name = "step_id", nullable = false, length = 64)
    private String stepId;

    @Column(name = "reward_strategy_code", nullable = false, length = 64)
    private String rewardStrategyCode;

    @Column(name = "priority", nullable = false)
    private Integer priority;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() { createdAt = LocalDateTime.now(); }
}
