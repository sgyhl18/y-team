package com.hgi.healtharchive.domain.resident;

import jakarta.persistence.*;
import lombok.Data;

@Entity
@Table(name = "resident_diagnoses")
@Data
public class ResidentDiagnosis {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "mdtrt_id", length = 30)
    private String mdtrtId;

    @Column(name = "setl_id", length = 30)
    private String setlId;

    @Column(name = "maindiag_flag", columnDefinition = "TINYINT")
    private Integer maindiagFlag;

    @Column(name = "diag_code", length = 20)
    private String diagCode;

    @Column(name = "diag_name", length = 200)
    private String diagName;

    @Column(name = "dise_codg", length = 20)
    private String diseCodg;

    @Column(name = "dise_name", length = 100)
    private String diseName;
}
