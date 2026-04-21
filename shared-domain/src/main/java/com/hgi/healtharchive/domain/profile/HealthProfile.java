package com.hgi.healtharchive.domain.profile;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "health_profiles")
@Data
public class HealthProfile {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", unique = true, nullable = false, length = 50)
    private String personaKey;

    @Column(nullable = false, length = 20)
    private String name;

    @Column(name = "birth_date")
    private LocalDate birthDate;

    @Column(length = 5)
    private String gender;

    @Column(name = "insurance_type", length = 20)
    private String insuranceType;

    @Column(name = "insurance_id", length = 30)
    private String insuranceId;

    @Column(length = 20)
    private String phone;

    @Column(length = 10)
    private String relation;

    @Column(name = "is_ltc_eligible")
    private Boolean isLtcEligible = false;

    @Column(name = "ltc_level", length = 5)
    private String ltcLevel;

    @Column(name = "is_chronic_disease")
    private Boolean isChronicDisease = false;

    @Column(name = "psn_no", length = 20)
    private String psnNo;

    @Column(name = "team_name", length = 100)
    private String teamName;

    @Column(name = "doctor_name", length = 50)
    private String doctorName;

    @Column(name = "doctor_key", length = 50)
    private String doctorKey;

    @Column(length = 200)
    private String address;

    @Column(name = "grid_code", length = 50)
    private String gridCode;

    @Column(name = "population_category", length = 50)
    private String populationCategory;

    @Column(name = "has_active_referral")
    private Boolean hasActiveReferral = false;

    @Column(name = "acct_balance")
    private java.math.BigDecimal acctBalance = java.math.BigDecimal.ZERO;

    @Column(name = "emergency_contacts", columnDefinition = "TEXT")
    private String emergencyContacts;

    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
