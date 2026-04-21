package com.hgi.healtharchive.domain.homevisit;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface VisitActionExecutionRepository extends JpaRepository<VisitActionExecution, Long> {
    List<VisitActionExecution> findByVisitIdOrderByIdAsc(Long visitId);
    Optional<VisitActionExecution> findByVisitIdAndActionId(Long visitId, Long actionId);
    List<VisitActionExecution> findByVisitIdIn(List<Long> visitIds);
}
