package com.hgi.healtharchive.domain.audit;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Entity
@Table(name = "health_event_log")
@Data
public class HealthEventLog {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false)
    private String personaKey;

    @Column(name = "event_type", nullable = false)
    private String eventType;

    @Column(name = "event_category")
    private String eventCategory;

    @Column(name = "source_domain", nullable = false)
    private String sourceDomain;

    @Column(name = "source_id")
    private String sourceId;

    @Column(name = "actor_key")
    private String actorKey;

    @Column(name = "entity_type")
    private String entityType;

    @Column(name = "entity_id")
    private String entityId;

    @Column(name = "event_summary", nullable = false)
    private String eventSummary;

    @Column(name = "event_data", columnDefinition = "TEXT")
    private String eventData;

    @Column(name = "context_json", columnDefinition = "TEXT")
    private String contextJson;

    @Column(name = "result_json", columnDefinition = "TEXT")
    private String resultJson;

    @Column(name = "rule_version")
    private String ruleVersion;

    @Column(name = "occurred_at", nullable = false)
    private LocalDateTime occurredAt;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (occurredAt == null) occurredAt = LocalDateTime.now();
    }
}
