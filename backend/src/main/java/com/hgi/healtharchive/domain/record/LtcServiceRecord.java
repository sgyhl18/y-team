package com.hgi.healtharchive.domain.record;

import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "ltc_service_records")
@Data
public class LtcServiceRecord {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "service_date")
    private LocalDate serviceDate;

    @Column(name = "service_type", length = 50)
    private String serviceType;

    @Column(name = "caregiver_name", length = 30)
    private String caregiverName;

    @Column(name = "duration_hours")
    private Integer durationHours;

    @Column(name = "fund_paid", precision = 10, scale = 2)
    private BigDecimal fundPaid;

    @Column(name = "personal_paid", precision = 10, scale = 2)
    private BigDecimal personalPaid;

    @Column(length = 20)
    private String status; // confirmed, pending
}
