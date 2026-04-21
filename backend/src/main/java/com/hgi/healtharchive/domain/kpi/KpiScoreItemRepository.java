package com.hgi.healtharchive.domain.kpi;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface KpiScoreItemRepository extends JpaRepository<KpiScoreItem, Long> {
    List<KpiScoreItem> findByKpiScoreIdOrderByIdAsc(Long kpiScoreId);
    void deleteByKpiScoreId(Long kpiScoreId);
}
