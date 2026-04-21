package com.hgi.healtharchive.domain.kpi;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface KpiScoreRepository extends JpaRepository<KpiScore, Long> {
    Optional<KpiScore> findByDoctorKeyAndPeriodMonth(String doctorKey, String periodMonth);
    List<KpiScore> findByDoctorKeyOrderByPeriodMonthDesc(String doctorKey);
    List<KpiScore> findByPeriodMonthOrderByTotalScoreDesc(String periodMonth);
}
