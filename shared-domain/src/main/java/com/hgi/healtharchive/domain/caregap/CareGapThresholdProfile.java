package com.hgi.healtharchive.domain.caregap;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "care_gap_threshold_profiles")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class CareGapThresholdProfile {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "profile_code", nullable = false, unique = true, length = 64)
    private String profileCode;

    @Column(name = "profile_name", nullable = false, length = 128)
    private String profileName;

    @Column(name = "thresholds_json", columnDefinition = "TEXT", nullable = false)
    private String thresholdsJson;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
