package com.hgi.healtharchive.domain.homevisit;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "caregiver_incident_call_logs")
public class CaregiverIncidentCallLog {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "incident_id", nullable = false)
    private Long incidentId;

    @Column(name = "caregiver_key", nullable = false, length = 50)
    private String caregiverKey;

    @Column(nullable = false, length = 40)
    private String phone;

    @Column(length = 40)
    private String relation;

    @Column(name = "called_at", nullable = false)
    private LocalDateTime calledAt = LocalDateTime.now();

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
