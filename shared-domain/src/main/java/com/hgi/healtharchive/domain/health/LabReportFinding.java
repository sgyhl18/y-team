package com.hgi.healtharchive.domain.health;

import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "lab_report_findings")
public class LabReportFinding {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "report_id", nullable = false)
    private LabReport report;

    @Column(name = "item_name", length = 100, nullable = false)
    private String itemName;

    @Column(name = "item_value", length = 50, nullable = false)
    private String itemValue;

    @Column(name = "ref_range", length = 50)
    private String refRange;

    @Column(nullable = false)
    private Boolean abnormal = false;
}
