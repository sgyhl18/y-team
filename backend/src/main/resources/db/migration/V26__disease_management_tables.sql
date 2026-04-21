-- =============================================================================
-- V26: 专病管理系统核心表
-- 7 disease rulebooks: HTN / DM / CHD / COPD / STROKE / HEALTHY_ADULT / CHILDREN
-- =============================================================================

-- 1. 专病队列规则（人群识别）
CREATE TABLE disease_queues (
    id                      BIGINT AUTO_INCREMENT PRIMARY KEY,
    code                    VARCHAR(64)  NOT NULL UNIQUE COMMENT 'e.g. HN_HTN_G3_COMP_QUEUE',
    name                    VARCHAR(128) NOT NULL,
    disease_code            VARCHAR(32)  NOT NULL COMMENT 'HTN_G3_comp/DM_comp/CHD_PCI_post/COPD/STROKE_rehab/HEALTHY_ADULT/CHILDREN',
    tier                    VARCHAR(20)  NOT NULL COMMENT 'QUEUE/HIGH_RISK',
    identification_rules    TEXT         NOT NULL COMMENT 'JSON: {any_of:[...], all_of:[...]}',
    target_count            INT          NOT NULL DEFAULT 0,
    current_count           INT          NOT NULL DEFAULT 0,
    enrolled_count          INT          NOT NULL DEFAULT 0,
    enabled                 BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at              TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_dq_disease_code (disease_code),
    INDEX idx_dq_tier (tier)
);

-- 2. 里程碑模板
CREATE TABLE milestone_templates (
    id                      BIGINT AUTO_INCREMENT PRIMARY KEY,
    milestone_id            VARCHAR(64)  NOT NULL UNIQUE COMMENT 'e.g. HTN_M1_BASELINE',
    name                    VARCHAR(128) NOT NULL,
    disease_code            VARCHAR(32)  NOT NULL,
    time_window_days        INT          NOT NULL DEFAULT 90,
    escalation_policy       VARCHAR(64)  COMMENT 'e.g. ALERT_DOCTOR',
    display_order           INT          NOT NULL DEFAULT 0,
    enabled                 BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at              TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_mt_disease_code (disease_code)
);

-- 3. 里程碑步骤（milestone_templates 的子表）
CREATE TABLE milestone_steps (
    id                      BIGINT AUTO_INCREMENT PRIMARY KEY,
    milestone_id            VARCHAR(64)  NOT NULL COMMENT 'FK to milestone_templates.milestone_id',
    step_id                 VARCHAR(64)  NOT NULL COMMENT 'e.g. HTN_M1_S1',
    task_code               VARCHAR(64)  NOT NULL,
    task_name               VARCHAR(128) NOT NULL,
    evidence_code           VARCHAR(64)  NOT NULL COMMENT 'FK to evidence_rules.code',
    deadline_days           INT          NOT NULL DEFAULT 30,
    reminder_days           VARCHAR(128) COMMENT 'JSON array: [7,3,1]',
    step_order              INT          NOT NULL DEFAULT 0,
    created_at              TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ms_milestone_id (milestone_id),
    UNIQUE KEY uk_milestone_step (milestone_id, step_id)
);

-- 4. 证据规则（验收标准）
CREATE TABLE evidence_rules (
    id                      BIGINT AUTO_INCREMENT PRIMARY KEY,
    code                    VARCHAR(64)  NOT NULL UNIQUE COMMENT 'e.g. EV_HTN_BP_MEASURE',
    name                    VARCHAR(128) NOT NULL,
    disease_code            VARCHAR(32)  NOT NULL,
    source_type             VARCHAR(20)  NOT NULL COMMENT 'INSURANCE_DB/PLATFORM_DB',
    source_table            VARCHAR(64)  NOT NULL,
    source_field            VARCHAR(64)  NOT NULL,
    match_type              VARCHAR(20)  NOT NULL COMMENT 'ICD/KEYWORD/RANGE/COUNT/EXISTS',
    match_value             TEXT         NOT NULL,
    time_window_days        INT          NOT NULL DEFAULT 90,
    enabled                 BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at              TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_er_disease_code (disease_code),
    INDEX idx_er_code (code)
);

-- 5. 权益库
CREATE TABLE benefit_items (
    id                      BIGINT AUTO_INCREMENT PRIMARY KEY,
    code                    VARCHAR(64)  NOT NULL UNIQUE COMMENT 'e.g. BEN_HTN_BP_MONITOR',
    name                    VARCHAR(128) NOT NULL,
    tier                    VARCHAR(20)  NOT NULL COMMENT 'LOW/MED/HIGH',
    category                VARCHAR(64)  NOT NULL COMMENT 'e.g. 健康监测/专家咨询/药品优惠',
    value                   DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    unit                    VARCHAR(32)  NOT NULL COMMENT 'e.g. 次/元/份',
    valid_days              INT          NOT NULL DEFAULT 30,
    description             TEXT,
    enabled                 BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at              TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_bi_tier (tier),
    INDEX idx_bi_category (category)
);

-- 6. 奖励策略（里程碑步骤 → 权益映射）
CREATE TABLE reward_strategies (
    id                      BIGINT AUTO_INCREMENT PRIMARY KEY,
    code                    VARCHAR(64)  NOT NULL UNIQUE COMMENT 'e.g. RWD_HTN_M1_S1_QUEUE',
    name                    VARCHAR(128) NOT NULL,
    milestone_id            VARCHAR(64)  NOT NULL COMMENT 'FK to milestone_templates.milestone_id',
    step_id                 VARCHAR(64)  NOT NULL COMMENT 'FK to milestone_steps.step_id',
    population_tier         VARCHAR(20)  NOT NULL COMMENT 'QUEUE/HIGH_RISK',
    benefit_codes           TEXT         NOT NULL COMMENT 'JSON array: ["BEN_HTN_BP_MONITOR","BEN_HTN_CONSULT"]',
    total_cap_value         DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    enabled                 BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at              TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_rs_milestone_step (milestone_id, step_id),
    INDEX idx_rs_population_tier (population_tier)
);

-- 7. 权益矩阵（人群标签 × 里程碑步骤 → 奖励策略）
CREATE TABLE benefit_matrix (
    id                      BIGINT AUTO_INCREMENT PRIMARY KEY,
    population_tag          VARCHAR(64)  NOT NULL COMMENT 'e.g. HTN_G3_comp_QUEUE',
    milestone_id            VARCHAR(64)  NOT NULL,
    step_id                 VARCHAR(64)  NOT NULL,
    reward_strategy_code    VARCHAR(64)  NOT NULL COMMENT 'FK to reward_strategies.code',
    priority                INT          NOT NULL DEFAULT 0,
    created_at              TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_matrix (population_tag, milestone_id, step_id)
);
