package com.hgi.healtharchive.domain.ltcvideo;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

/**
 * 视频会话仓储。
 */
public interface LtcVideoSessionRepository extends JpaRepository<LtcVideoSession, Long> {

    /**
     * 按会话编码查询。
     */
    Optional<LtcVideoSession> findBySessionCode(String sessionCode);

    /**
     * 按状态查询列表。
     */
    List<LtcVideoSession> findByStatus(String status);

    /**
     * 按专员查询分页列表。
     */
    Page<LtcVideoSession> findBySpecialistKey(String specialistKey, Pageable pageable);

    /**
     * 按机构查询分页列表。
     */
    Page<LtcVideoSession> findByOrgKey(String orgKey, Pageable pageable);

    /**
     * 按档案编号查询分页列表。
     */
    Page<LtcVideoSession> findByArchiveNo(String archiveNo, Pageable pageable);
}
