package com.hgi.healtharchive.domain.hgi;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ClinicalCheckRepository extends JpaRepository<ClinicalCheck, Long> {
    List<ClinicalCheck> findByPersonaKey(String personaKey);
}
