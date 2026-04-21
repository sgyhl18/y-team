package com.hgi.healtharchive.domain.homevisit;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Entity
@Table(
        name = "visit_action_execution",
        uniqueConstraints = @UniqueConstraint(name = "uk_visit_action", columnNames = {"visit_id", "action_id"}),
        indexes = @Index(name = "idx_vae_visit", columnList = "visit_id")
)
public class VisitActionExecution {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "visit_id", nullable = false)
    private Long visitId;

    @Column(name = "action_id", nullable = false)
    private Long actionId;

    @Column(name = "service_code", length = 20)
    private String serviceCode;

    @Column(name = "action_name", nullable = false, length = 100)
    private String actionName;

    @Column(name = "structured_type", length = 30)
    private String structuredType;

    @Column(name = "status", nullable = false, length = 20)
    private String status = "started";

    @Column(name = "started_at")
    private LocalDateTime startedAt;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    @Column(name = "actual_duration_sec")
    private Integer actualDurationSec;

    @Column(name = "structured_data", columnDefinition = "TEXT")
    private String structuredData;

    @Column(name = "evidence_json", columnDefinition = "TEXT")
    private String evidenceJson;

    @Column(name = "caregiver_note", length = 500)
    private String caregiverNote;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();
}
