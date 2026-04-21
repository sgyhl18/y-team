package com.hgi.healtharchive.domain.pathway;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PathwayDefRepository extends JpaRepository<PathwayDef, String> {

    List<PathwayDef> findByStatusOrderByPathwayPriorityAsc(String status);

    Optional<PathwayDef> findByPathwayCode(String pathwayCode);
}
