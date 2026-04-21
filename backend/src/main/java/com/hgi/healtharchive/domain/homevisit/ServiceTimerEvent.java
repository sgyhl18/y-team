package com.hgi.healtharchive.domain.homevisit;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "service_timer_events")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ServiceTimerEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "visit_id", nullable = false)
    private Long visitId;

    @Column(name = "item_id")
    private Long itemId;

    @Column(name = "event_type", nullable = false, length = 24)
    private String eventType;

    @Column(name = "accumulated_sec", nullable = false)
    private Integer accumulatedSec;

    @Column(name = "actor_id", nullable = false, length = 64)
    private String actorId;

    @Column(name = "actor_role", nullable = false, length = 16)
    private String actorRole;

    @Column(name = "device_id", length = 128)
    private String deviceId;

    @Column(length = 64)
    private String geolocation;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }
}

