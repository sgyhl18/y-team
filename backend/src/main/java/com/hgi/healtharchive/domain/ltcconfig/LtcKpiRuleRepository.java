package com.hgi.healtharchive.domain.ltcconfig;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcKpiRuleRepository extends JpaRepository<LtcKpiRule, Long> {
    List<LtcKpiRule> findAllByOrderByRuleTypeAscIdAsc();
    List<LtcKpiRule> findByRuleType(String ruleType);
}
