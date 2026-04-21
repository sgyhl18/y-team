package com.hgi.healtharchive.domain.cfe;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface CfeFeatureResultRepository extends JpaRepository<CfeFeatureResult, Long> {
    List<CfeFeatureResult> findByPersonaKey(String personaKey);
    List<CfeFeatureResult> findByPersonaKeyAndTruthState(String personaKey, String truthState);
    Optional<CfeFeatureResult> findByPersonaKeyAndFeatureCode(String personaKey, String featureCode);
    void deleteByPersonaKey(String personaKey);
}
