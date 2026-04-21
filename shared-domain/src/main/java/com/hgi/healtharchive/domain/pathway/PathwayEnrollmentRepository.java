package com.hgi.healtharchive.domain.pathway;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.List;
import java.util.Optional;

public interface PathwayEnrollmentRepository
        extends JpaRepository<PathwayEnrollment, Long>, JpaSpecificationExecutor<PathwayEnrollment> {

    List<PathwayEnrollment> findByPersonaKey(String personaKey);

    List<PathwayEnrollment> findByPersonaKeyAndStatus(String personaKey, String status);

    List<PathwayEnrollment> findByStatusOrderByEnrolledAtAsc(String status);

    Optional<PathwayEnrollment> findByPersonaKeyAndPathwayCode(String personaKey, String pathwayCode);
}
