package com.hgi.healtharchive.domain.ltcconfig;

import jakarta.persistence.*;
import lombok.*;

@Entity @Table(name = "ltc_kpi_sampling_policies")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcKpiSamplingPolicy {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "color", nullable = false, unique = true, length = 10)
    private String color;
    @Column(name = "rate", nullable = false)
    private Integer rate;
    @Column(name = "by_credit_enabled", nullable = false)
    private Boolean byCreditEnabled;
    @Column(name = "by_payer_enabled", nullable = false)
    private Boolean byPayerEnabled;
}
