package com.hgi.healtharchive.domain.health;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Data
@Entity
@Table(name = "lab_reports")
public class LabReport {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", length = 50, nullable = false)
    private String personaKey;

    @Column(name = "report_date", nullable = false)
    private LocalDate reportDate;

    @Column(name = "report_type", length = 100, nullable = false)
    private String reportType;

    @Column(length = 200, nullable = false)
    private String hospital;

    @Column(length = 20, nullable = false)
    private String source;

    @Column(length = 20, nullable = false)
    private String status;

    @Column(length = 500)
    private String summary;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @OneToMany(mappedBy = "report", cascade = CascadeType.ALL, fetch = FetchType.EAGER)
    private List<LabReportFinding> findings;
}
