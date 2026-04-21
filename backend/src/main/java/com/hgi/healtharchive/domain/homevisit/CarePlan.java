package com.hgi.healtharchive.domain.homevisit;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "care_plans")
public class CarePlan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "patient_key", nullable = false)
    private String patientKey;

    @Column(name = "ltc_level")
    private String ltcLevel;

    @Column(name = "service_type")
    private String serviceType;

    @Column(name = "frequency")
    private String frequency;

    @Column(name = "caregiver_key")
    private String caregiverKey;

    @Column(name = "status", nullable = false)
    private String status = "active";

    @Column(name = "start_date")
    private LocalDate startDate;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();
}
