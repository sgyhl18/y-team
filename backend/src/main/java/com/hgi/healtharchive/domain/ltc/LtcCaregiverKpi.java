package com.hgi.healtharchive.domain.ltc;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "ltc_caregiver_kpi")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcCaregiverKpi {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "caregiver_key", length = 50)
    private String caregiverKey;
    @Column(name = "caregiver_name", nullable = false, length = 50)
    private String caregiverName;
    @Column(name = "period", nullable = false, length = 7)
    private String period;
    @Column(name = "service_count", nullable = false)
    private Integer serviceCount;
    @Column(name = "score", nullable = false, precision = 5, scale = 1)
    private BigDecimal score;
    @Column(name = "payout_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal payoutAmount;
    @Column(name = "status", nullable = false, length = 20)
    private String status;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
