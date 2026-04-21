package com.hgi.healtharchive.domain.disease;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface BenefitMatrixRepository extends JpaRepository<BenefitMatrix, Long> {
    List<BenefitMatrix> findByPopulationTag(String populationTag);
    List<BenefitMatrix> findByMilestoneIdAndStepId(String milestoneId, String stepId);
}
