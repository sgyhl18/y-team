package com.hgi.healtharchive.domain.ltc;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "ltc_assessments")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcAssessment {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "application_id", nullable = false)
    private Long applicationId;
    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;
    @Column(name = "patient_name", nullable = false, length = 100)
    private String patientName;
    @Column(name = "assessor_name", length = 50)
    private String assessorName;
    @Column(name = "scheduled_date")
    private LocalDate scheduledDate;
    @Column(name = "actual_date")
    private LocalDate actualDate;
    @Column(name = "ltc_level_result", length = 5)
    private String ltcLevelResult;
    @Column(name = "status", nullable = false, length = 20)
    private String status;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
    @PrePersist void onCreate() { createdAt = updatedAt = LocalDateTime.now(); }
    @PreUpdate  void onUpdate() { updatedAt = LocalDateTime.now(); }
}
