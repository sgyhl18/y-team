package com.hgi.healtharchive.domain.resident;

import jakarta.persistence.*;
import lombok.Data;

@Entity
@Table(name = "resident_ltc_details")
@Data
public class ResidentLtcDetail {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, unique = true, length = 50)
    private String personaKey;

    @Column(name = "ltc_level", length = 10)
    private String ltcLevel;

    @Column(name = "emergency_name", length = 50)
    private String emergencyName;

    @Column(name = "emergency_phone", length = 20)
    private String emergencyPhone;

    @Column(name = "emergency_relation", length = 20)
    private String emergencyRelation;

    @Column(name = "risk_tags", length = 200)
    private String riskTags;

    @Column(name = "care_plan_items", length = 500)
    private String carePlanItems;
}
