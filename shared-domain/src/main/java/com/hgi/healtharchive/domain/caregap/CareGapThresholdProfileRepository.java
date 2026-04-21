package com.hgi.healtharchive.domain.caregap;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface CareGapThresholdProfileRepository extends JpaRepository<CareGapThresholdProfile, Long> {
    Optional<CareGapThresholdProfile> findByProfileCode(String profileCode);
}
