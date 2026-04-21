package com.hgi.healtharchive.domain.homevisit;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "service_checkin_tokens")
@Data
public class ServiceCheckinToken {

    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "visit_id", nullable = false)
    private Long visitId;

    @Column(nullable = false, length = 64)
    private String token;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "used_at")
    private LocalDateTime usedAt;
}
