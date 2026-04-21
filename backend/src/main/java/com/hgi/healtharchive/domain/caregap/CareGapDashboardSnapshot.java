package com.hgi.healtharchive.domain.caregap;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "care_gap_dashboard_snapshot")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CareGapDashboardSnapshot {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "disease_category", nullable = false, length = 32)
    private String diseaseCategory;

    @Column(name = "gap_type", nullable = false, length = 32)
    private String gapType;

    @Column(name = "color_status", nullable = false, length = 8)
    private String colorStatus;

    @Column(name = "instance_count", nullable = false)
    private Integer instanceCount;

    @Column(name = "unique_users", nullable = false)
    private Integer uniqueUsers;

    @Column(name = "avg_age_days", nullable = false)
    private Integer avgAgeDays;

    @Column(name = "snapshot_at", nullable = false)
    private LocalDateTime snapshotAt;
}

