package com.hgi.healtharchive.domain.health;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface HealthServiceChecklistRepository extends JpaRepository<HealthServiceChecklistItem, Long> {
    List<HealthServiceChecklistItem> findByPersonaKeyOrderByItemIdAsc(String personaKey);
    Optional<HealthServiceChecklistItem> findByPersonaKeyAndItemId(String personaKey, String itemId);
}
