package com.hgi.healtharchive.domain.ltcconfig;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcKpiSamplingPolicyRepository extends JpaRepository<LtcKpiSamplingPolicy, Long> {
    List<LtcKpiSamplingPolicy> findAllByOrderByColorAsc();
}
