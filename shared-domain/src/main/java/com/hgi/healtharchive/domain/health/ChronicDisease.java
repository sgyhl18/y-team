package com.hgi.healtharchive.domain.health;

import jakarta.persistence.*;
import lombok.Data;

@Entity
@Table(name = "chronic_diseases")
@Data
public class ChronicDisease {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "disease_name", nullable = false, length = 100)
    private String diseaseName;

    @Column(name = "icd_code", length = 20)
    private String icdCode;

    @Column(length = 20)
    private String severity;

    @Column(length = 500)
    private String description;

    @Column(name = "system_category", length = 50)
    private String systemCategory;
}
