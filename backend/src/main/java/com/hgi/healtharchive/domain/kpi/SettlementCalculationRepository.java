package com.hgi.healtharchive.domain.kpi;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SettlementCalculationRepository extends JpaRepository<SettlementCalculation, Long> {
    Optional<SettlementCalculation> findByDoctorKeyAndPeriodMonth(String doctorKey, String periodMonth);
    List<SettlementCalculation> findByDoctorKeyOrderByPeriodMonthDesc(String doctorKey);
    List<SettlementCalculation> findByPeriodMonthOrderByKpiTotalScoreDesc(String periodMonth);
}
