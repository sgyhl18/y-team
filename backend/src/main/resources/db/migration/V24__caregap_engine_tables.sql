-- =============================================================================
-- V24: CARE GAP 引擎核心表
-- =============================================================================

-- 规则定义（25条 GapDef）
CREATE TABLE care_gap_defs (
    id                      BIGINT AUTO_INCREMENT PRIMARY KEY,
    gap_code                VARCHAR(64)  NOT NULL UNIQUE COMMENT 'e.g. HTN_BP_CTRL',
    gap_name                VARCHAR(128) NOT NULL,
    gap_type                VARCHAR(20)  NOT NULL COMMENT 'PROCESS/SCREENING/OUTCOME/CLOSURE',
    disease_category        VARCHAR(20)  NOT NULL COMMENT 'HTN/DM/COMBO',
    schedule_mode           VARCHAR(30)  NOT NULL COMMENT 'ROLLING/CALENDAR/EVENT_TRIGGERED',
    schedule_json           TEXT         COMMENT '{"interval_days":90,"overdue_threshold_days":14}',
    eligibility_json        TEXT         COMMENT '[{"field":"age","op":"gte","value":18}]',
    close_conditions_json   TEXT         COMMENT '[{"type":"WORK_ORDER_DONE","work_order_type":"WO_FU_HTN"}]',
    auto_actions_json       TEXT         COMMENT '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER"}]',
    kpi_contribution        DECIMAL(3,2) NOT NULL DEFAULT 1.00,
    threshold_profile_code  VARCHAR(64)  COMMENT 'FK to care_gap_threshold_profiles.profile_code',
    enabled                 BOOLEAN      NOT NULL DEFAULT TRUE,
    version                 INT          NOT NULL DEFAULT 1,
    created_at              TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 阈值 profile（13个）
CREATE TABLE care_gap_threshold_profiles (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    profile_code    VARCHAR(64)  NOT NULL UNIQUE,
    profile_name    VARCHAR(128) NOT NULL,
    thresholds_json TEXT         NOT NULL COMMENT '{"systolic_target":130,"diastolic_target":80}',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- 字段映射（35个）
CREATE TABLE care_gap_field_mappings (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    field_key    VARCHAR(64)  NOT NULL UNIQUE,
    source_type  VARCHAR(20)  NOT NULL COMMENT 'LIS/FORM/UPLOAD/MANUAL',
    display_name VARCHAR(128) NOT NULL,
    unit         VARCHAR(32),
    description  TEXT
);
