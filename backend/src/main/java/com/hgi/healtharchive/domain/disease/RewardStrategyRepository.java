package com.hgi.healtharchive.domain.disease;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface RewardStrategyRepository extends JpaRepository<RewardStrategy, Long> {
    List<RewardStrategy> findByMilestoneId(String milestoneId);
    List<RewardStrategy> findByPopulationTier(String populationTier);
    Optional<RewardStrategy> findByCode(String code);
    List<RewardStrategy> findByEnabledTrue();
}
