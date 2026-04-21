package com.hgi.healtharchive.domain.ltcconfig;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcPlanAddonRuleRepository extends JpaRepository<LtcPlanAddonRule, Long> {
    List<LtcPlanAddonRule> findAllByOrderByCodeAsc();
    List<LtcPlanAddonRule> findByActive(Boolean active);
}
