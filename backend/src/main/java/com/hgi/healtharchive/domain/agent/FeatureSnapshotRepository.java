package com.hgi.healtharchive.domain.agent;

import org.springframework.data.jpa.repository.JpaRepository;

public interface FeatureSnapshotRepository extends JpaRepository<FeatureSnapshot, Long> {
    boolean existsByPersonaKeyAndSnapshotMonthAndFeatureDomain(String personaKey, String snapshotMonth, String featureDomain);
}
