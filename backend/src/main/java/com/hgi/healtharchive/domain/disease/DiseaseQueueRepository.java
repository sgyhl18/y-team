package com.hgi.healtharchive.domain.disease;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface DiseaseQueueRepository extends JpaRepository<DiseaseQueue, Long> {
    List<DiseaseQueue> findByDiseaseCode(String diseaseCode);
    List<DiseaseQueue> findByTier(String tier);
    Optional<DiseaseQueue> findByCode(String code);
    List<DiseaseQueue> findByEnabledTrue();
}
