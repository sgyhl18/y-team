package com.hgi.healtharchive.domain.health;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface VitalCorrectionLogRepository extends JpaRepository<VitalCorrectionLog, Long> {
    List<VitalCorrectionLog> findByVitalIdOrderByCreatedAtAsc(Long vitalId);
}

