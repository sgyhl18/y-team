package com.hgi.healtharchive.domain.admin;

import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "annual_payment_params")
@Data
public class AnnualPaymentParams {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "`year`", nullable = false)
    private int year;

    @Column(name = "region_key", length = 50)
    private String regionKey = "default";

    /** 基础人头费（元/人/年），默认 85 */
    @Column(name = "base_capitation_fee", precision = 10, scale = 2)
    private BigDecimal baseCapitationFee = new BigDecimal("85.00");

    /** 预付比例，默认 0.90 */
    @Column(name = "prepay_ratio", precision = 5, scale = 4)
    private BigDecimal prepayRatio = new BigDecimal("0.9000");

    /** 公卫补助（元/人/年），默认 60 */
    @Column(name = "public_health_fee", precision = 10, scale = 2)
    private BigDecimal publicHealthFee = new BigDecimal("60.00");

    /** 普通门诊报销比例，默认 0.70 */
    @Column(name = "opd_reimburse_rate", precision = 5, scale = 4)
    private BigDecimal opdReimburseRate = new BigDecimal("0.7000");

    /** 特定清单报销比例，默认 0.90 */
    @Column(name = "special_reimburse_rate", precision = 5, scale = 4)
    private BigDecimal specialReimburseRate = new BigDecimal("0.9000");

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();
}
