package com.hgi.healtharchive.domain.ltcsupervision;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * 监督任务仓储。
 */
public interface LtcSupervisionTaskRepository extends JpaRepository<LtcSupervisionTask, Long> {

    /**
     * 按专员和状态查询。
     */
    Page<LtcSupervisionTask> findBySpecialistKeyAndStatus(String specialistKey, String status, Pageable pageable);

    /**
     * 按专员查询。
     */
    Page<LtcSupervisionTask> findBySpecialistKey(String specialistKey, Pageable pageable);

    /**
     * 按档案编号查询。
     */
    Page<LtcSupervisionTask> findByArchiveNo(String archiveNo, Pageable pageable);
}
