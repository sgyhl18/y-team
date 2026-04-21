package com.hgi.healtharchive.domain.ltc;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "ltc_review_cases")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcReviewCase {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "order_id", nullable = false)
    private Long orderId;
    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;
    @Column(name = "patient_name", nullable = false, length = 100)
    private String patientName;
    @Column(name = "caregiver_name", length = 50)
    private String caregiverName;
    @Column(name = "reviewer_name", length = 50)
    private String reviewerName;
    @Column(name = "evidence_type", nullable = false, length = 20)
    private String evidenceType;
    @Column(name = "result", nullable = false, length = 20)
    private String result;
    @Column(name = "review_date")
    private LocalDate reviewDate;
    @Column(name = "notes", length = 300)
    private String notes;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
    @PrePersist void onCreate() { createdAt = updatedAt = LocalDateTime.now(); }
    @PreUpdate  void onUpdate() { updatedAt = LocalDateTime.now(); }
}
