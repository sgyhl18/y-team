package com.hgi.healtharchive.domain.hgi;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "member_policies")
@Data
public class MemberPolicy {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "product_code", nullable = false, length = 50)
    private String productCode;

    @Column(name = "policy_no", length = 100)
    private String policyNo;

    @Column(name = "insurer_name", length = 100)
    private String insurerName;

    @Column(name = "active")
    private Boolean active;

    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
