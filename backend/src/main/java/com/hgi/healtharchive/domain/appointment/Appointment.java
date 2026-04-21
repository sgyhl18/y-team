package com.hgi.healtharchive.domain.appointment;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "appointments")
@Data
public class Appointment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "appointment_no", nullable = false, length = 30, unique = true)
    private String appointmentNo;

    @Column(name = "hospital_name", nullable = false, length = 100)
    private String hospitalName;

    @Column(name = "department", nullable = false, length = 50)
    private String department;

    @Column(name = "appointment_date", nullable = false)
    private LocalDate appointmentDate;

    @Column(name = "appointment_time", nullable = false, length = 10)
    private String appointmentTime;

    @Column(name = "patient_name", nullable = false, length = 50)
    private String patientName;

    @Column(name = "appointment_type", length = 20)
    private String appointmentType;

    @Column(name = "appointment_type_name", length = 50)
    private String appointmentTypeName;

    @Column(name = "source_type", length = 30)
    private String sourceType;

    @Column(name = "team_name", length = 100)
    private String teamName;

    @Column(name = "doctor_name", length = 50)
    private String doctorName;

    @Column(name = "linked_care_gap_id")
    private Long linkedCareGapId;

    @Column(name = "linked_care_gap_code", length = 64)
    private String linkedCareGapCode;

    @Column(name = "linked_care_gap_name", length = 128)
    private String linkedCareGapName;

    @Column(name = "result_json", columnDefinition = "TEXT")
    private String resultJson;

    @Column(name = "cancel_reason", length = 500)
    private String cancelReason;

    @Column(length = 20)
    private String status;

    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
