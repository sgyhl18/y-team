package com.hgi.healtharchive.domain.plan;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PlanChangeLogRepository extends JpaRepository<PlanChangeLog, Long> {
    List<PlanChangeLog> findByPlanIdOrderByCreatedAtDesc(Long planId);
    List<PlanChangeLog> findByTraceId(String traceId);
}
