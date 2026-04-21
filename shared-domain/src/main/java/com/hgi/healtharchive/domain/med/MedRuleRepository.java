package com.hgi.healtharchive.domain.med;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MedRuleRepository extends JpaRepository<MedRule, Long> {
    List<MedRule> findAllByOrderByCategoryAscRuleCodeAsc();
    List<MedRule> findByCategory(String category);
}
