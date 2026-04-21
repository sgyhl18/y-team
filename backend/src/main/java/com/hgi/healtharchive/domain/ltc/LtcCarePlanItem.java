package com.hgi.healtharchive.domain.ltc;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "ltc_care_plan_items")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcCarePlanItem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;
    @Column(name = "patient_name", nullable = false, length = 100)
    private String patientName;
    @Column(name = "service_code", nullable = false, length = 20)
    private String serviceCode;
    @Column(name = "service_name", nullable = false, length = 100)
    private String serviceName;
    @Column(name = "category", nullable = false, length = 20)
    private String category;
    @Column(name = "frequency", length = 50)
    private String frequency;
    @Column(name = "responsible_role", length = 50)
    private String responsibleRole;
    @Column(name = "monthly_count", nullable = false)
    private Integer monthlyCount;
    @Column(name = "unit_cost", nullable = false, precision = 8, scale = 2)
    private BigDecimal unitCost;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
