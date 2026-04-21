package com.hgi.healtharchive.domain.ltc;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.math.BigDecimal;
import java.util.List;

public interface LtcCaregiverKpiRepository extends JpaRepository<LtcCaregiverKpi, Long> {
    List<LtcCaregiverKpi> findByPeriodOrderByCaregiverNameAsc(String period);
    List<LtcCaregiverKpi> findAllByOrderByPeriodDescCaregiverNameAsc();
    Page<LtcCaregiverKpi> findByPeriodOrderByCaregiverNameAsc(String period, Pageable pageable);
    Page<LtcCaregiverKpi> findAllByOrderByPeriodDescCaregiverNameAsc(Pageable pageable);
    java.util.Optional<LtcCaregiverKpi> findTopByCaregiverKeyAndPeriodOrderByIdDesc(String caregiverKey, String period);
    long countByCaregiverKeyAndPeriodAndStatus(String caregiverKey, String period, String status);

    @Query("""
        select coalesce(sum(k.payoutAmount), 0)
        from LtcCaregiverKpi k
        where k.caregiverKey = :caregiverKey
          and k.period = :period
          and k.status = :status
        """)
    BigDecimal sumPayoutAmountByCaregiverKeyAndPeriodAndStatus(String caregiverKey, String period, String status);
}
