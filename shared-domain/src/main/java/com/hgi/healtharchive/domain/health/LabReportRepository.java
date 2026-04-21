package com.hgi.healtharchive.domain.health;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LabReportRepository extends JpaRepository<LabReport, Long> {
    List<LabReport> findByPersonaKeyOrderByReportDateDesc(String personaKey);
}
