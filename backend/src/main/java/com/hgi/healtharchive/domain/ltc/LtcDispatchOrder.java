package com.hgi.healtharchive.domain.ltc;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "ltc_dispatch_orders")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcDispatchOrder {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;
    @Column(name = "patient_name", nullable = false, length = 100)
    private String patientName;
    @Column(name = "service_type", nullable = false, length = 50)
    private String serviceType;
    @Column(name = "service_date", nullable = false)
    private LocalDate serviceDate;
    @Column(name = "caregiver_name", length = 50)
    private String caregiverName;
    @Column(name = "status", nullable = false, length = 20)
    private String status;
    @Column(name = "notes", length = 300)
    private String notes;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
    @PrePersist void onCreate() { createdAt = updatedAt = LocalDateTime.now(); }
    @PreUpdate  void onUpdate() { updatedAt = LocalDateTime.now(); }
}
