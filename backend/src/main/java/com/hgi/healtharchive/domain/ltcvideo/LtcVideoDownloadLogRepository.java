package com.hgi.healtharchive.domain.ltcvideo;

import org.springframework.data.jpa.repository.JpaRepository;

/**
 * 视频下载审计仓储。
 */
public interface LtcVideoDownloadLogRepository extends JpaRepository<LtcVideoDownloadLog, Long> {
}
