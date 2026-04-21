-- 天津全周期档案：档案主表 + 文档表 + 事件表 + 编号序列表

CREATE TABLE ltc_archive (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
    archive_no      VARCHAR(32)  NOT NULL UNIQUE              COMMENT '档案编号 TJ-LTC-YYYYMMDD-NNNN',
    persona_key     VARCHAR(64)  NOT NULL                     COMMENT '参保人标识',
    patient_name    VARCHAR(100) NOT NULL                     COMMENT '参保人姓名',
    id_card_masked  VARCHAR(22)  DEFAULT NULL                 COMMENT '脱敏身份证号',
    specialist_key  VARCHAR(64)  NOT NULL                     COMMENT '责任专员标识',
    status          VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE'    COMMENT '状态: ACTIVE / CLOSED',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_archive_persona (persona_key),
    INDEX idx_archive_specialist (specialist_key)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE ltc_archive_document (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
    archive_id      BIGINT       NOT NULL                     COMMENT '所属档案ID',
    doc_type        VARCHAR(30)  NOT NULL                     COMMENT 'LtcDocType 枚举值',
    doc_title       VARCHAR(200) DEFAULT NULL                 COMMENT '文档标题',
    doc_ref_id      BIGINT       DEFAULT NULL                 COMMENT '来源记录ID（可选）',
    doc_ref_table   VARCHAR(64)  DEFAULT NULL                 COMMENT '来源表名（可选）',
    storage_key     VARCHAR(256) DEFAULT NULL                 COMMENT 'ObjectStorageGateway key',
    is_scan         BOOLEAN      NOT NULL DEFAULT FALSE       COMMENT '是否扫描件',
    uploaded_by     VARCHAR(64)  DEFAULT NULL                 COMMENT '上传人标识',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    UNIQUE idx_doc_dedup (archive_id, doc_type, doc_ref_id),
    INDEX idx_doc_archive_type (archive_id, doc_type),
    INDEX idx_doc_storage (archive_id, doc_type, storage_key)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE ltc_archive_event (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
    archive_id      BIGINT       NOT NULL                     COMMENT '所属档案ID',
    event_type      VARCHAR(50)  NOT NULL                     COMMENT '事件类型',
    event_detail    TEXT         DEFAULT NULL                 COMMENT '事件详情JSON',
    operator_key    VARCHAR(64)  NOT NULL                     COMMENT '操作人标识',
    operator_name   VARCHAR(100) DEFAULT NULL                 COMMENT '操作人姓名',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_event_archive (archive_id)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE ltc_archive_sequence (
    seq_date    DATE NOT NULL PRIMARY KEY                     COMMENT '日期',
    seq_value   INT  NOT NULL DEFAULT 0                       COMMENT '当日已分配序号',
    updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
