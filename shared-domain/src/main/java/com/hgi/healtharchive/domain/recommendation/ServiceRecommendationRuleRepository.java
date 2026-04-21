package com.hgi.healtharchive.domain.recommendation;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ServiceRecommendationRuleRepository extends JpaRepository<ServiceRecommendationRule, Long> {

    List<ServiceRecommendationRule> findByTriggerScenarioAndActiveTrueOrderByPriorityAsc(String triggerScenario);

    List<ServiceRecommendationRule> findAllByOrderByTriggerScenarioAscPriorityAsc();
}
