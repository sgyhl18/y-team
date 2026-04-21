package com.hgi.healtharchive.domain.insurance;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AudienceRuleRepository extends JpaRepository<AudienceRule, Long> {
    List<AudienceRule> findAllByOrderByPriorityAsc();
    List<AudienceRule> findByEnabledTrueOrderByPriorityAsc();
}
