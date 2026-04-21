package com.hgi.healtharchive.domain.audit;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface HealthEventLogRepository extends JpaRepository<HealthEventLog, Long> {
    List<HealthEventLog> findByPersonaKeyOrderByOccurredAtDesc(String personaKey);
    List<HealthEventLog> findByPersonaKeyAndEventTypeOrderByOccurredAtDesc(String personaKey, String eventType);
    List<HealthEventLog> findByEntityTypeAndEntityIdOrderByOccurredAtDesc(String entityType, String entityId);
    List<HealthEventLog> findBySourceDomainAndSourceIdOrderByOccurredAtDesc(String sourceDomain, String sourceId);
    List<HealthEventLog> findByEventTypeAndCreatedAtBetweenOrderByCreatedAtDesc(String eventType, LocalDateTime start, LocalDateTime end);
    long countByEventTypeAndCreatedAtAfter(String eventType, LocalDateTime after);
    List<HealthEventLog> findByEventCategoryOrderByCreatedAtDesc(String eventCategory);
}
