package com.hgi.healtharchive.domain.agent;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "feature_snapshots")
@Data
public class FeatureSnapshot {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false)
    private String personaKey;

    @Column(name = "snapshot_month", nullable = false)
    private String snapshotMonth;

    @Column(name = "snapshot_at")
    private LocalDateTime snapshotAt;

    @Column(name = "feature_domain", nullable = false)
    private String featureDomain;

    @Column(name = "features_json", nullable = false, columnDefinition = "TEXT")
    private String featuresJson;

    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
