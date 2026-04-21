package com.hgi.healtharchive.domain.ltcvideo;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/**
 * 视频标注仓储。
 */
public interface LtcVideoAnnotationRepository extends JpaRepository<LtcVideoAnnotation, Long> {

    /**
     * 按时间轴顺序查询标注。
     */
    List<LtcVideoAnnotation> findBySessionIdOrderByTimestampMs(Long sessionId);
}
