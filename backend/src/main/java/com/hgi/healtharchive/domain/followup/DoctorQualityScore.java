package com.hgi.healtharchive.domain.followup;

import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "doctor_quality_scores")
public class DoctorQualityScore {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "doctor_key", nullable = false, length = 50)
    private String doctorKey;

    @Column(name = "period_month", nullable = false, length = 7)
    private String periodMonth;

    @Column(nullable = false, length = 30)
    private String dimension;

    @Column(name = "dimension_name", nullable = false, length = 50)
    private String dimensionName;

    @Column(nullable = false)
    private Integer score;

    @Column(nullable = false)
    private Integer total;

    @Column(name = "items_json", columnDefinition = "TEXT")
    private String itemsJson;
}
