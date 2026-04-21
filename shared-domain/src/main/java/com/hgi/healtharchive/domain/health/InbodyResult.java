package com.hgi.healtharchive.domain.health;

import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "inbody_results")
public class InbodyResult {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", length = 50, nullable = false)
    private String personaKey;

    @Column(name = "measured_at", nullable = false)
    private LocalDateTime measuredAt;

    @Column(nullable = false, precision = 5, scale = 1)
    private BigDecimal weight;

    @Column(nullable = false, precision = 4, scale = 1)
    private BigDecimal bmi;

    @Column(name = "body_fat", nullable = false, precision = 4, scale = 1)
    private BigDecimal bodyFat;

    @Column(name = "muscle_mass", nullable = false, precision = 5, scale = 1)
    private BigDecimal muscleMass;

    @Column(name = "visceral_fat", nullable = false)
    private Integer visceralFat;

    @Column(nullable = false)
    private Integer bmr;

    private String device;

    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
