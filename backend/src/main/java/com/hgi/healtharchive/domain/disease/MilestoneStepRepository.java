package com.hgi.healtharchive.domain.disease;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MilestoneStepRepository extends JpaRepository<MilestoneStep, Long> {
    List<MilestoneStep> findByMilestoneIdOrderByStepOrderAsc(String milestoneId);
}
