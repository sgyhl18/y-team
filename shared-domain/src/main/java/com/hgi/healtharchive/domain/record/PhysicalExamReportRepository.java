package com.hgi.healtharchive.domain.record;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PhysicalExamReportRepository extends JpaRepository<PhysicalExamReport, Long> {
    List<PhysicalExamReport> findByPersonaKeyOrderByExamDateDesc(String personaKey);
    Page<PhysicalExamReport> findByPersonaKeyOrderByExamDateDesc(String personaKey, Pageable pageable);
}
