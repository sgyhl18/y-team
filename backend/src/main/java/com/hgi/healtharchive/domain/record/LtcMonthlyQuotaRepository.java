package com.hgi.healtharchive.domain.record;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface LtcMonthlyQuotaRepository extends JpaRepository<LtcMonthlyQuota, Long> {
    Optional<LtcMonthlyQuota> findTopByPersonaKeyOrderByYearMonthDesc(String personaKey);
}
