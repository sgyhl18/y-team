package com.hgi.healtharchive.domain.record;

import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;

@Entity
@Table(name = "ltc_monthly_quotas")
@Data
public class LtcMonthlyQuota {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "year_month", length = 7)
    private String yearMonth; // 2026-02

    @Column(name = "total_sessions")
    private Integer totalSessions;

    @Column(name = "used_sessions")
    private Integer usedSessions;

    @Column(name = "personal_paid_total", precision = 10, scale = 2)
    private BigDecimal personalPaidTotal;
}
