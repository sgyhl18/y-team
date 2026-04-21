package com.hgi.healtharchive.domain.admin;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "city_insurance_plans")
@Data
public class AdminCityInsurancePlan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "city_code", nullable = false, length = 20)
    private String cityCode;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(name = "pooling_ratio", nullable = false)
    private int poolingRatio;

    @Column(name = "account_ratio", nullable = false)
    private int accountRatio;

    @Column(nullable = false)
    private int deductible;

    @Column(name = "max_cap", nullable = false)
    private int maxCap;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder = 1;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();
}
