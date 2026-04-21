package com.hgi.healtharchive.domain.health;

import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "vital_measurements")
@Data
public class VitalMeasurement {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "metric_type", nullable = false, length = 30)
    private String metricType; // blood_pressure, blood_glucose, steps, height_weight, vision

    @Column(name = "value1")
    private BigDecimal value1; // systolic / glucose / steps / height / vision_left

    @Column(name = "value2")
    private BigDecimal value2; // diastolic / null / null / weight / vision_right

    @Column(length = 20)
    private String unit;

    @Column(length = 50)
    private String source;

    @Column(name = "recorder_id", length = 64)
    private String recorderId;

    @Column(name = "correction_version", nullable = false)
    private Integer correctionVersion = 0;

    @Column(name = "is_corrected", nullable = false)
    private Boolean isCorrected = false;

    @Column(name = "measured_at")
    private LocalDateTime measuredAt;
}
