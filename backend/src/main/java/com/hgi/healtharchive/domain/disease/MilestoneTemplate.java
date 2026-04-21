package com.hgi.healtharchive.domain.disease;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "milestone_templates")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class MilestoneTemplate {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "milestone_id", nullable = false, unique = true, length = 64)
    private String milestoneId;

    @Column(name = "name", nullable = false, length = 128)
    private String name;

    @Column(name = "disease_code", nullable = false, length = 32)
    private String diseaseCode;

    @Column(name = "time_window_days", nullable = false)
    private Integer timeWindowDays;

    @Column(name = "escalation_policy", length = 64)
    private String escalationPolicy;

    @Column(name = "display_order", nullable = false)
    private Integer displayOrder;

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
