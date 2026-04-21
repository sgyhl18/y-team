package com.hgi.healtharchive.domain.health;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "vital_correction_log")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VitalCorrectionLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "vital_id", nullable = false)
    private Long vitalId;

    @Column(name = "correction_type", nullable = false, length = 16)
    private String correctionType;

    @Column(name = "original_value1", precision = 10, scale = 2)
    private BigDecimal originalValue1;

    @Column(name = "original_value2", precision = 10, scale = 2)
    private BigDecimal originalValue2;

    @Column(name = "corrected_value1", precision = 10, scale = 2)
    private BigDecimal correctedValue1;

    @Column(name = "corrected_value2", precision = 10, scale = 2)
    private BigDecimal correctedValue2;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String reason;

    @Column(name = "corrector_id", nullable = false, length = 64)
    private String correctorId;

    @Column(name = "corrector_role", nullable = false, length = 16)
    private String correctorRole;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }
}

