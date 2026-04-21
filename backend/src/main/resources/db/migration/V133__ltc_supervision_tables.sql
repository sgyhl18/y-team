-- 天津评估监督：任务表 + 记录表 + 报告表

CREATE TABLE ltc_supervision_task (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
    archive_no      VARCHAR(32)  NOT NULL                     COMMENT '关联档案编号',
    persona_key     VARCHAR(64)  NOT NULL                     COMMENT '参保人标识',
    patient_name    VARCHAR(100) NOT NULL                     COMMENT '参保人姓名',
    assessment_id   BIGINT       DEFAULT NULL                 COMMENT '关联评估ID',
    supervisor_key  VARCHAR(64)  DEFAULT NULL                 COMMENT '管理岗标识（指派人）',
    specialist_key  VARCHAR(64)  NOT NULL                     COMMENT '专员标识（执行人）',
    status          VARCHAR(20)  NOT NULL DEFAULT 'ASSIGNED'  COMMENT 'LtcTaskStatus 枚举',
    assigned_at     DATETIME(6)  NOT NULL                     COMMENT '指派时间',
    accepted_at     DATETIME(6)  DEFAULT NULL                 COMMENT '接收时间',
    sla_deadline    DATETIME(6)  DEFAULT NULL                 COMMENT 'SLA 截止时间',
    completed_at    DATETIME(6)  DEFAULT NULL                 COMMENT '完成时间',
    source_system   VARCHAR(20)  DEFAULT 'LOCAL'              COMMENT '数据来源: LOCAL / CSB',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_task_specialist (specialist_key, status),
    INDEX idx_task_archive (archive_no)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE ltc_supervision_record (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
    task_id         BIGINT       NOT NULL                     COMMENT '所属任务ID',
    form_type       VARCHAR(30)  NOT NULL                     COMMENT 'BASIC_FORM / SUPERVISION_FORM',
    form_data_json  TEXT         NOT NULL                     COMMENT '表单数据JSON',
    signature_url   VARCHAR(256) DEFAULT NULL                 COMMENT '签名文件URL',
    submitted_by    VARCHAR(64)  NOT NULL                     COMMENT '提交人标识',
    submitted_at    DATETIME(6)  NOT NULL                     COMMENT '提交时间',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_record_task (task_id)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE ltc_supervision_report (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
    task_id         BIGINT       NOT NULL                     COMMENT '所属任务ID',
    archive_no      VARCHAR(32)  NOT NULL                     COMMENT '关联档案编号',
    report_pdf_key  VARCHAR(256) DEFAULT NULL                 COMMENT '报告PDF存储key',
    issues_json     TEXT         DEFAULT NULL                 COMMENT '问题列表JSON',
    video_ref_ids   TEXT         DEFAULT NULL                 COMMENT '关联视频ID列表',
    generated_at    DATETIME(6)  NOT NULL                     COMMENT '生成时间',
    generated_by    VARCHAR(64)  NOT NULL                     COMMENT '生成人标识',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_report_archive (archive_no)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
