package com.hgi.healtharchive.domain.cfe;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface CfeFeatureDefRepository extends JpaRepository<CfeFeatureDef, Long> {
    List<CfeFeatureDef> findBySemanticRoleAndEnabledTrue(String semanticRole);
    List<CfeFeatureDef> findByEnabledTrue();
    Optional<CfeFeatureDef> findByFeatureCode(String featureCode);
}
