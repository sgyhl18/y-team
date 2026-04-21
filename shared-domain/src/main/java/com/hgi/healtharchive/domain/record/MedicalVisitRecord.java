package com.hgi.healtharchive.domain.record;

import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "medical_visit_records")
@Data
public class MedicalVisitRecord {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "visit_date")
    private LocalDate visitDate;

    @Column(name = "hospital_name", length = 100)
    private String hospitalName;

    @Column(name = "department", length = 50)
    private String department;

    @Column(name = "visit_type", length = 20)
    private String visitType; // outpatient, inpatient, chronic_special

    @Column(name = "diagnosis", length = 200)
    private String diagnosis;

    @Column(name = "total_cost", precision = 10, scale = 2)
    private BigDecimal totalCost;

    @Column(name = "pool_paid", precision = 10, scale = 2)
    private BigDecimal poolPaid;

    @Column(name = "account_paid", precision = 10, scale = 2)
    private BigDecimal accountPaid;

    @Column(name = "cash_paid", precision = 10, scale = 2)
    private BigDecimal cashPaid;

    // Phase C Batch 1B: event-driven infrastructure fields
    @Column(name = "icd_code", length = 20)
    private String icdCode;

    @Column(name = "admit_date")
    private LocalDate admitDate;

    @Column(name = "discharge_date")
    private LocalDate dischargeDate;

    @Column(name = "event_date")
    private LocalDate eventDate;

    @Column(name = "procedure_date")
    private LocalDate procedureDate;

    @Column(name = "lab_value", precision = 10, scale = 3)
    private BigDecimal labValue;

    @Column(name = "lab_unit", length = 20)
    private String labUnit;

    @Column(name = "lab_reference_high", precision = 10, scale = 3)
    private BigDecimal labReferenceHigh;
}
