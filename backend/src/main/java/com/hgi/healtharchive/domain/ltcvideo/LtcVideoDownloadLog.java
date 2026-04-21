package com.hgi.healtharchive.domain.ltcvideo;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 视频下载审计日志。
 */
@Entity
@Table(name = "ltc_video_download_log")
@Data
@NoArgsConstructor
public class LtcVideoDownloadLog {

    /** 主键。 */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 所属会话ID。 */
    @Column(name = "session_id", nullable = false)
    private Long sessionId;

    /** 下载人标识。 */
    @Column(name = "downloaded_by", nullable = false, length = 64)
    private String downloadedBy;

    /** 下载用途。 */
    @Column(name = "download_purpose", length = 200)
    private String downloadPurpose;

    /** 下载IP。 */
    @Column(name = "ip_address", length = 45)
    private String ipAddress;

    /** 创建时间。 */
    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
