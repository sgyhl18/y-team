package com.hgi.healtharchive.domain.homevisit;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "caregiver_support_requests")
public class CaregiverSupportRequest {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "visit_id", nullable = false)
    private Long visitId;

    @Column(name = "requestor_key", nullable = false, length = 50)
    private String requestorKey;

    @Column(name = "accepter_key", length = 50)
    private String accepterKey;

    @Column(name = "scenarios_json", nullable = false, columnDefinition = "TEXT")
    private String scenariosJson;

    @Column(name = "requested_at", nullable = false)
    private LocalDateTime requestedAt = LocalDateTime.now();

    @Column(name = "accepted_at")
    private LocalDateTime acceptedAt;

    @Column(name = "bonus_awarded", nullable = false)
    private boolean bonusAwarded;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
