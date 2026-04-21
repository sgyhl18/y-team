package com.hgi.healtharchive.domain.health;

import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface VitalMeasurementRepository extends JpaRepository<VitalMeasurement, Long> {
    List<VitalMeasurement> findByPersonaKeyAndMetricTypeOrderByMeasuredAtDesc(String personaKey, String metricType);
    List<VitalMeasurement> findByPersonaKeyOrderByMeasuredAtDesc(String personaKey);
    Optional<VitalMeasurement> findTop1ByPersonaKeyAndMetricTypeOrderByMeasuredAtDesc(String personaKey, String metricType);
    List<VitalMeasurement> findByPersonaKeyAndMetricTypeAndMeasuredAtAfter(String personaKey, String metricType, LocalDateTime since);
}
