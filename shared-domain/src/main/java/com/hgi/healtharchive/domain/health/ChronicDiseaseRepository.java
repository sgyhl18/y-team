package com.hgi.healtharchive.domain.health;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ChronicDiseaseRepository extends JpaRepository<ChronicDisease, Long> {
    List<ChronicDisease> findByPersonaKey(String personaKey);
    List<ChronicDisease> findByIcdCode(String icdCode);
}
