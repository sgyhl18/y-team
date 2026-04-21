package com.hgi.healtharchive.domain.ltc;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "ltc_benefit_enrollments")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcBenefitEnrollment {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;
    @Column(name = "patient_name", nullable = false, length = 100)
    private String patientName;
    @Column(name = "ltc_level", nullable = false, length = 5)
    private String ltcLevel;
    @Column(name = "benefit_standard", nullable = false)
    private Integer benefitStandard;
    @Column(name = "status", nullable = false, length = 20)
    private String status;
    @Column(name = "effective_date")
    private LocalDate effectiveDate;
    @Column(name = "next_assess_date")
    private LocalDate nextAssessDate;
    @Column(name = "caregiver_name", length = 50)
    private String caregiverName;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
    @PrePersist void onCreate() { createdAt = updatedAt = LocalDateTime.now(); }
    @PreUpdate  void onUpdate() { updatedAt = LocalDateTime.now(); }
}
