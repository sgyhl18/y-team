package com.hgi.healtharchive.domain.homevisit;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface CarePlanRepository extends JpaRepository<CarePlan, Long> {
    List<CarePlan> findByPatientKeyAndStatus(String patientKey, String status);
    List<CarePlan> findByCaregiverKeyAndStatus(String caregiverKey, String status);
    Optional<CarePlan> findFirstByPatientKeyAndStatus(String patientKey, String status);
}
