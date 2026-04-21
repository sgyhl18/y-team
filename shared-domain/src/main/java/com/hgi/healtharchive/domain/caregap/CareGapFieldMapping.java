package com.hgi.healtharchive.domain.caregap;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "care_gap_field_mappings")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class CareGapFieldMapping {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "field_key", nullable = false, unique = true, length = 64)
    private String fieldKey;

    @Column(name = "source_type", nullable = false, length = 20)
    private String sourceType;

    @Column(name = "display_name", nullable = false, length = 128)
    private String displayName;

    @Column(name = "unit", length = 32)
    private String unit;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;
}
