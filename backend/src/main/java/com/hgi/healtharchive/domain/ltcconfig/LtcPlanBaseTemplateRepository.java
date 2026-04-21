package com.hgi.healtharchive.domain.ltcconfig;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcPlanBaseTemplateRepository extends JpaRepository<LtcPlanBaseTemplate, Long> {
    List<LtcPlanBaseTemplate> findAllByOrderByCodeAsc();
    List<LtcPlanBaseTemplate> findByActive(Boolean active);
}
