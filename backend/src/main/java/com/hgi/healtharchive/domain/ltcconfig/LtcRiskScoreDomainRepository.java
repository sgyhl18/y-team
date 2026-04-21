package com.hgi.healtharchive.domain.ltcconfig;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcRiskScoreDomainRepository extends JpaRepository<LtcRiskScoreDomain, Long> {
    List<LtcRiskScoreDomain> findAllByOrderByIdAsc();
}
