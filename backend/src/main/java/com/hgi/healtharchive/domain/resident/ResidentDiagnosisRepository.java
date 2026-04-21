package com.hgi.healtharchive.domain.resident;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ResidentDiagnosisRepository extends JpaRepository<ResidentDiagnosis, Long> {
    List<ResidentDiagnosis> findByPersonaKeyOrderByIdDesc(String personaKey);
    List<ResidentDiagnosis> findByPersonaKeyAndMaindiagFlagOrderByIdDesc(String personaKey, Integer flag);
}
