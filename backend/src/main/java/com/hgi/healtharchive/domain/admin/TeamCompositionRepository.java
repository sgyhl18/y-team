package com.hgi.healtharchive.domain.admin;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TeamCompositionRepository extends JpaRepository<TeamComposition, Long> {
    List<TeamComposition> findByIsActiveTrue();
    Optional<TeamComposition> findByDoctorIdAndIsActiveTrue(Long doctorId);
}
