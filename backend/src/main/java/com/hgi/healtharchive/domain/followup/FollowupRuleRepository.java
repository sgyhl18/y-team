package com.hgi.healtharchive.domain.followup;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface FollowupRuleRepository extends JpaRepository<FollowupRule, Long> {
    List<FollowupRule> findByEnabledTrue();
    List<FollowupRule> findByDiseaseIcdIn(List<String> icds);
}
