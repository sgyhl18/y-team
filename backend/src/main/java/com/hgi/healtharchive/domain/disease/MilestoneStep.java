package com.hgi.healtharchive.domain.disease;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "milestone_steps")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class MilestoneStep {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "milestone_id", nullable = false, length = 64)
    private String milestoneId;

    @Column(name = "step_id", nullable = false, length = 64)
    private String stepId;

    @Column(name = "task_code", nullable = false, length = 64)
    private String taskCode;

    @Column(name = "task_name", nullable = false, length = 128)
    private String taskName;

    @Column(name = "evidence_code", nullable = false, length = 64)
    private String evidenceCode;

    @Column(name = "deadline_days", nullable = false)
    private Integer deadlineDays;

    @Column(name = "reminder_days", length = 128)
    private String reminderDays;

    @Column(name = "step_order", nullable = false)
    private Integer stepOrder;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() { createdAt = LocalDateTime.now(); }
}
