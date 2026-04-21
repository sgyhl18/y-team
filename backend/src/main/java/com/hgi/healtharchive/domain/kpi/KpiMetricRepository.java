package com.hgi.healtharchive.domain.kpi;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface KpiMetricRepository extends JpaRepository<KpiMetric, Long> {
    List<KpiMetric> findByEnabledTrueOrderByIdAsc();
}
