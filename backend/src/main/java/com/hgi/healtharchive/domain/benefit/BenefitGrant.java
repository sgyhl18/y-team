package com.hgi.healtharchive.domain.benefit;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "benefit_grants")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class BenefitGrant {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "grant_no", nullable = false, unique = true, length = 50)
    private String grantNo;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "persona_name", length = 100)
    private String personaName;

    @Column(name = "source_type", nullable = false, length = 50)
    private String sourceType;

    @Column(name = "source_ref", length = 100)
    private String sourceRef;

    @Column(name = "grant_type", nullable = false, length = 50)
    private String grantType;

    @Column(name = "amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal amount;

    @Column(name = "description", length = 500)
    private String description;

    @Column(name = "expires_at")
    private LocalDate expiresAt;

    @Column(name = "status", nullable = false, length = 20)
    private String status;

    @Column(name = "granted_at")
    private LocalDateTime grantedAt;

    @Column(name = "redeemed_at")
    private LocalDateTime redeemedAt;

    @Column(name = "admin_note", length = 500)
    private String adminNote;

    @Column(name = "created_by", length = 100)
    private String createdBy;
}
