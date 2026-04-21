package com.hgi.healtharchive.domain.homevisit;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface IncidentReportRepository extends JpaRepository<IncidentReport, Long> {
    List<IncidentReport> findTop20ByOrderByIncidentTimeDesc();
    List<IncidentReport> findAllByOrderByIncidentTimeDesc();
    Page<IncidentReport> findAllByOrderByIncidentTimeDesc(Pageable pageable);
}
