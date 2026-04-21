package com.hgi.healtharchive.domain.lab;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface LabResultRepository extends JpaRepository<LabResult, Long> {

    /**
     * 查某 persona 的指定 metric 在 cutoff 之后的最新一条 ACTIVE 值。
     * 用于 LAB_VALUE close condition 判定（拿最新值和阈值比较）。
     */
    Optional<LabResult> findTopByPersonKeyAndMetricCodeAndStatusAndMeasuredAtAfterOrderByMeasuredAtDesc(
            String personKey, String metricCode, String status, LocalDateTime cutoff);

    /**
     * 查某 persona 的指定 metric 在 cutoff 之后所有 ACTIVE 值（用于趋势判断/多点校验）。
     */
    List<LabResult> findByPersonKeyAndMetricCodeAndStatusAndMeasuredAtAfterOrderByMeasuredAtDesc(
            String personKey, String metricCode, String status, LocalDateTime cutoff);

    /**
     * LAB_PRESENT auto-close 支持：只检查某 metric 在 cutoff 之后是否存在 ACTIVE 值，
     * 不比较阈值。
     */
    boolean existsByPersonKeyAndMetricCodeAndStatusAndMeasuredAtAfter(
            String personKey, String metricCode, String status, LocalDateTime cutoff);
}
