package com.hgi.healtharchive.domain.hgi;

import jakarta.persistence.*;
import lombok.Data;

@Entity
@Table(name = "clinical_checks")
@Data
public class ClinicalCheck {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "disease_path", nullable = false, length = 30)
    private String diseasePath;

    @Column(name = "check_code", nullable = false, length = 30)
    private String checkCode;

    @Column(name = "check_name", length = 100)
    private String checkName;

    @Column(name = "is_completed", nullable = false)
    private Boolean isCompleted = false;
}
