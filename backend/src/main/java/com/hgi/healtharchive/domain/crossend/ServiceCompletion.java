package com.hgi.healtharchive.domain.crossend;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "service_completions")
public class ServiceCompletion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "followup_task_id")
    private Long followupTaskId;

    @Column(name = "home_visit_id")
    private Long homeVisitId;

    @Column(name = "patient_key", nullable = false, length = 50)
    private String patientKey;

    @Column(name = "doctor_key", nullable = false, length = 50)
    private String doctorKey;

    @Column(name = "service_summary", columnDefinition = "TEXT")
    private String serviceSummary;

    @Column(name = "verification_method", length = 20)
    private String verificationMethod;

    @Column(name = "evidence_json", columnDefinition = "TEXT")
    private String evidenceJson;

    @Column(name = "location_json", columnDefinition = "TEXT")
    private String locationJson;

    @Column(name = "patient_task_id")
    private Long patientTaskId;

    @Column(name = "patient_confirmed")
    private Boolean patientConfirmed = false;

    @Column(name = "patient_confirm_time")
    private LocalDateTime patientConfirmTime;

    @Column(name = "status", nullable = false, length = 30)
    private String status = "pending_patient_confirmation";

    @Column(name = "approval_status", nullable = false, length = 20)
    private String approvalStatus = "pending";

    @Column(name = "approved_at")
    private LocalDateTime approvedAt;

    @Column(name = "approved_by", length = 50)
    private String approvedBy;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
