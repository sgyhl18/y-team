package com.hgi.healtharchive.domain.hgi;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDate;

@Entity
@Table(name = "medication_records")
@Data
public class MedicationRecord {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "icd_code", nullable = false, length = 20)
    private String icdCode;

    @Column(name = "disease_name", length = 100)
    private String diseaseName;

    @Column(name = "drug_name", length = 200)
    private String drugName;

    @Column(name = "start_date")
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    @Column(name = "days_supply")
    private Integer daysSupply;

    @Column(name = "days_covered")
    private Integer daysCovered;

    @Column(name = "pdc_ratio", nullable = false)
    private Double pdcRatio = 0.0;

    @Column(name = "is_mandatory", nullable = false)
    private Boolean isMandatory = false;
}
