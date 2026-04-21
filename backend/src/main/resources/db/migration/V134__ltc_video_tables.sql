-- 天津视频系统：会话表 + 标注表 + 下载日志表

CREATE TABLE ltc_video_session (
    id               BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
    session_code     VARCHAR(64)  NOT NULL UNIQUE              COMMENT '会话编码',
    assessment_id    BIGINT       DEFAULT NULL                 COMMENT '关联评估ID',
    archive_no       VARCHAR(32)  DEFAULT NULL                 COMMENT '关联档案编号',
    assessor_key     VARCHAR(64)  NOT NULL                     COMMENT '评估人员标识',
    specialist_key   VARCHAR(64)  NOT NULL                     COMMENT '专员标识',
    org_key          VARCHAR(64)  DEFAULT NULL                 COMMENT '评估机构标识（机构隔离）',
    status           VARCHAR(20)  NOT NULL DEFAULT 'WAITING'   COMMENT 'WAITING / LIVE / ENDED / ARCHIVED',
    room_id          VARCHAR(64)  DEFAULT NULL                 COMMENT 'VideoGateway 房间ID',
    started_at       DATETIME(6)  DEFAULT NULL                 COMMENT '开始时间',
    ended_at         DATETIME(6)  DEFAULT NULL                 COMMENT '结束时间',
    recording_key    VARCHAR(256) DEFAULT NULL                 COMMENT '录制文件存储key',
    storage_bucket   VARCHAR(64)  DEFAULT 'ltc-video'          COMMENT '存储桶',
    duration_seconds INT         DEFAULT NULL                  COMMENT '时长（秒）',
    created_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_session_specialist (specialist_key, status),
    INDEX idx_session_org (org_key),
    INDEX idx_session_archive (archive_no)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE ltc_video_annotation (
    id           BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
    session_id    BIGINT       NOT NULL                    COMMENT '所属会话ID',
    timestamp_ms  BIGINT       NOT NULL                    COMMENT '视频时间戳（毫秒）',
    content       VARCHAR(500) NOT NULL                    COMMENT '标注内容',
    category      VARCHAR(20)  NOT NULL DEFAULT 'NOTE'     COMMENT '分类: NOTE / VIOLATION / ISSUE',
    annotated_by  VARCHAR(64)  NOT NULL                    COMMENT '标注人标识',
    created_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_annotation_session (session_id)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE ltc_video_download_log (
    id               BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
    session_id       BIGINT       NOT NULL                     COMMENT '所属会话ID',
    downloaded_by    VARCHAR(64)  NOT NULL                     COMMENT '下载人标识',
    download_purpose VARCHAR(200) DEFAULT NULL                 COMMENT '下载用途',
    ip_address       VARCHAR(45)  DEFAULT NULL                 COMMENT '下载IP',
    created_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_download_session (session_id)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
