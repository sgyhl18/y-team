package com.hgi.healtharchive.domain.ltcsupervision;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

/**
 * 监督报告仓储。
 */
public interface LtcSupervisionReportRepository extends JpaRepository<LtcSupervisionReport, Long> {

    /**
     * 按任务查询报告。
     */
    Optional<LtcSupervisionReport> findByTaskId(Long taskId);
}
