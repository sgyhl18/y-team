package com.hgi.healtharchive.domain.disease;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface MilestoneTemplateRepository extends JpaRepository<MilestoneTemplate, Long> {
    List<MilestoneTemplate> findByDiseaseCodeOrderByDisplayOrderAsc(String diseaseCode);
    Optional<MilestoneTemplate> findByMilestoneId(String milestoneId);
    List<MilestoneTemplate> findByEnabledTrue();
}
