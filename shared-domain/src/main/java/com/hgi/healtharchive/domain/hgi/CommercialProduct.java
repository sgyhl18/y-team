package com.hgi.healtharchive.domain.hgi;

import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "commercial_products")
@Data
public class CommercialProduct {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "product_code", nullable = false, unique = true, length = 50)
    private String productCode;

    @Column(name = "product_name", nullable = false, length = 100)
    private String productName;

    @Column(name = "product_type", nullable = false, length = 50)
    private String productType;

    @Column(name = "deductible")
    private Integer deductible;

    @Column(name = "tier_threshold")
    private Integer tierThreshold;

    @Column(name = "rate_within_tier", precision = 5, scale = 4)
    private BigDecimal rateWithinTier;

    @Column(name = "rate_above_tier", precision = 5, scale = 4)
    private BigDecimal rateAboveTier;

    @Column(name = "max_coverage")
    private Integer maxCoverage;

    @Column(name = "annual_premium", nullable = false, precision = 8, scale = 2)
    private BigDecimal annualPremium;

    @Column(name = "covers_zizhi")
    private Boolean coversZizhi;

    @Column(name = "covers_zifei")
    private Boolean coversZifei;

    @Column(name = "covers_extra_drug")
    private Boolean coversExtraDrug;

    @Column(name = "description", length = 500)
    private String description;

    @Column(name = "active")
    private Boolean active;

    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
