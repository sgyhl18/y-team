package com.hgi.healtharchive.domain.homevisit;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "caregiver_order_rejections")
public class CaregiverOrderRejection {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "order_id", nullable = false)
    private Long orderId;

    @Column(name = "caregiver_key", nullable = false, length = 50)
    private String caregiverKey;

    @Column(nullable = false, length = 32)
    private String reason;

    @Column(name = "auto_timeout", nullable = false)
    private boolean autoTimeout;

    @Column(name = "rejected_at", nullable = false)
    private LocalDateTime rejectedAt = LocalDateTime.now();

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
