package com.hgi.healtharchive.domain.admin;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "city_ltc_configs")
@Data
public class AdminCityLtcConfig {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "city_code", nullable = false, unique = true, length = 20)
    private String cityCode;

    @Column(name = "levels_json", nullable = false, columnDefinition = "TEXT")
    private String levelsJson;

    @Column(name = "daily_benefit", nullable = false)
    private int dailyBenefit;

    @Column(name = "agency_fee", nullable = false)
    private int agencyFee;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();
}
