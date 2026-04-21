package com.hgi.healtharchive.domain.ltcarchive;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * 档案事件仓储。
 */
public interface LtcArchiveEventRepository extends JpaRepository<LtcArchiveEvent, Long> {

    /**
     * 按档案倒序查询事件。
     */
    Page<LtcArchiveEvent> findByArchiveIdOrderByCreatedAtDesc(Long archiveId, Pageable pageable);
}
