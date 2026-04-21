package com.hgi.healtharchive.domain.homevisit;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "incident_reports")
public class IncidentReport {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "caregiver_key", nullable = false, length = 50)
    private String caregiverKey;

    @Column(name = "client_name", nullable = false, length = 50)
    private String clientName;

    @Column(name = "incident_type", nullable = false, length = 50)
    private String incidentType;

    @Column(nullable = false, length = 20)
    private String severity;

    @Column(name = "incident_time", nullable = false)
    private LocalDateTime incidentTime;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "actions_taken", columnDefinition = "TEXT")
    private String actionsTaken;

    @Column(name = "need_support", nullable = false)
    private boolean needSupport;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();
}
