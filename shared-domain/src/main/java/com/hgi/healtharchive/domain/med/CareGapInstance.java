package com.hgi.healtharchive.domain.med;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "care_gap_instances")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class CareGapInstance {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "gap_code", nullable = false, length = 50)
    private String gapCode;

    @Column(name = "gap_name", nullable = false, length = 200)
    private String gapName;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "patient_name", nullable = false, length = 100)
    private String patientName;

    @Column(name = "due_date", nullable = false)
    private LocalDate dueDate;

    @Column(name = "status", nullable = false, length = 20)
    private String status;

    @Column(name = "risk_level", nullable = false, length = 5)
    private String riskLevel;

    @Column(name = "work_order_id", length = 50)
    private String workOrderId;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Column(name = "anchor_date")
    private LocalDate anchorDate;

    @Column(name = "evidence_json", columnDefinition = "TEXT")
    private String evidenceJson;

    @Column(name = "exempt_reason", length = 255)
    private String exemptReason;

    @Column(name = "exempt_by", length = 64)
    private String exemptBy;

    @Column(name = "closed_condition_key", length = 64)
    private String closedConditionKey;

    @Column(name = "team_name", length = 100)
    private String teamName;

    @Column(name = "source_trace_id")
    private Long sourceTraceId;

    @Column(name = "waiver_type", length = 40)
    private String waiverType;

    @Column(name = "waiver_expiry_date")
    private LocalDate waiverExpiryDate;

    @Column(name = "waiver_reason", length = 255)
    private String waiverReason;

    @Column(name = "waiver_by", length = 64)
    private String waiverBy;

    @PrePersist void onCreate() { createdAt = updatedAt = LocalDateTime.now(); }
    @PreUpdate  void onUpdate() { updatedAt = LocalDateTime.now(); }
}
