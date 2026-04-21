package com.hgi.healtharchive.domain.bundle;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OverrideLogRepository extends JpaRepository<OverrideLog, Long> {
    List<OverrideLog> findByBundleInstanceIdOrderByCreatedAtDesc(Long bundleInstanceId);
    List<OverrideLog> findByStepInstanceIdOrderByCreatedAtDesc(Long stepInstanceId);
    List<OverrideLog> findByTraceId(String traceId);
}
