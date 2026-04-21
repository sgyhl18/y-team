package com.hgi.healtharchive.domain.ltc;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "ltc_applications")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcApplication {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;
    @Column(name = "patient_name", nullable = false, length = 100)
    private String patientName;
    @Column(name = "apply_date", nullable = false)
    private LocalDate applyDate;
    @Column(name = "status", nullable = false, length = 20)
    private String status;
    @Column(name = "materials_ok", nullable = false)
    private Boolean materialsOk;
    @Column(name = "assessor_name", length = 50)
    private String assessorName;
    @Column(name = "notes", length = 500)
    private String notes;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
    @PrePersist void onCreate() { createdAt = updatedAt = LocalDateTime.now(); }
    @PreUpdate  void onUpdate() { updatedAt = LocalDateTime.now(); }
}
