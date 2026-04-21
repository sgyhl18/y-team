package com.hgi.healtharchive.domain.ltcconfig;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcRiskHardTriggerRepository extends JpaRepository<LtcRiskHardTrigger, Long> {
    List<LtcRiskHardTrigger> findAllByOrderByIdAsc();
}
