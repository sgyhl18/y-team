package com.hgi.healtharchive.domain.record;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDate;

@Entity
@Table(name = "physical_exam_reports")
@Data
public class PhysicalExamReport {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "exam_date")
    private LocalDate examDate;

    @Column(length = 50)
    private String source;

    @Column(length = 200)
    private String summary;

    @Column(name = "abnormal_count")
    private Integer abnormalCount;
}
