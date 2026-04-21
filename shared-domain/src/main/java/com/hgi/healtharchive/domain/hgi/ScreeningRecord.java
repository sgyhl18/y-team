package com.hgi.healtharchive.domain.hgi;

import jakarta.persistence.*;
import lombok.Data;

@Entity
@Table(name = "screening_records")
@Data
public class ScreeningRecord {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "item_code", nullable = false, length = 20)
    private String itemCode;

    @Column(name = "item_name", length = 100)
    private String itemName;

    @Column(name = "is_completed", nullable = false)
    private Boolean isCompleted = false;
}
