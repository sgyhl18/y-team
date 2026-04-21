package com.hgi.healtharchive.domain.cfe;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface CfeFeatureResultHistoryRepository extends JpaRepository<CfeFeatureResultHistory, Long> {
    List<CfeFeatureResultHistory> findByPersonaKeyAndFeatureCodeOrderByEvaluatedAtDesc(
            String personaKey, String featureCode);
    List<CfeFeatureResultHistory> findByPersonaKeyOrderByEvaluatedAtDesc(String personaKey);
}
