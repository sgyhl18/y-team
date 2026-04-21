package com.hgi.healtharchive.domain.ltcsupervision;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/**
 * 监督记录仓储。
 */
public interface LtcSupervisionRecordRepository extends JpaRepository<LtcSupervisionRecord, Long> {

    /**
     * 按任务查询记录。
     */
    List<LtcSupervisionRecord> findByTaskId(Long taskId);
}
