package com.hgi.healtharchive.domain.followup;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "doctor_settlements")
public class DoctorSettlement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "doctor_key", nullable = false, length = 50)
    private String doctorKey;

    @Column(name = "task_no", length = 50)
    private String taskNo;

    @Column(name = "settlement_type", nullable = false, length = 30)
    private String settlementType;

    @Column(name = "resident_desc", length = 100)
    private String residentDesc;

    @Column(nullable = false)
    private Integer amount = 0;

    @Column(nullable = false, length = 20)
    private String status = "PENDING";

    @Column(name = "settled_date")
    private LocalDate settledDate;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    @Column(name = "service_time")
    private LocalDateTime serviceTime;

    @Column(name = "process_type", length = 50)
    private String processType;

    @Column(name = "q_score")
    private Integer qScore;

    @Column(name = "q_grade", length = 5)
    private String qGrade;

    @Column(name = "audit_rate", length = 10)
    private String auditRate;

    @Column(name = "audit_result", length = 20)
    private String auditResult;

    @Column(name = "audit_at")
    private LocalDateTime auditAt;

    @Column(name = "audit_by", length = 50)
    private String auditBy;

    @Column(name = "reject_reason", columnDefinition = "TEXT")
    private String rejectReason;

    @Column(name = "evidence_gps", nullable = false)
    private Boolean evidenceGps = false;

    @Column(name = "evidence_photo", nullable = false)
    private Integer evidencePhoto = 0;

    @Column(name = "evidence_audio", nullable = false)
    private Integer evidenceAudio = 0;

    @Column(name = "evidence_audio_issue", nullable = false)
    private Boolean evidenceAudioIssue = false;

    @Column(name = "period_month", nullable = false, length = 7)
    private String periodMonth = "2024-02";
}
