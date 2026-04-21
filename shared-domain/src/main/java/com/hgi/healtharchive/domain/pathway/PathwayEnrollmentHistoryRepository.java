package com.hgi.healtharchive.domain.pathway;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PathwayEnrollmentHistoryRepository extends JpaRepository<PathwayEnrollmentHistory, Long> {

    List<PathwayEnrollmentHistory> findByPersonaKeyAndPathwayCodeOrderByChangedAtDesc(
            String personaKey, String pathwayCode);

    List<PathwayEnrollmentHistory> findByPersonaKeyOrderByChangedAtDesc(String personaKey);
}
