package com.hgi.healtharchive.domain.homevisit;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CaregiverProfileRepository extends JpaRepository<CaregiverProfile, Long> {
    Optional<CaregiverProfile> findByCaregiverKey(String caregiverKey);
    Optional<CaregiverProfile> findByPhone(String phone);
}
