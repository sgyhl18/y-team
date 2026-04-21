package com.hgi.healtharchive.domain.pathway;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PathwayStageDefRepository extends JpaRepository<PathwayStageDef, String> {

    List<PathwayStageDef> findByPathwayCodeOrderByStageOrderAsc(String pathwayCode);

    Optional<PathwayStageDef> findByStageCode(String stageCode);
}
