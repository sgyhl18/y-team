-- ============================================================
-- V49: Pathway Enrollment Engine V1 — Stage Skeleton
-- 4 tables + 9 pathway definitions + 38 stage definitions
-- ============================================================

-- ── 1. pathway_def — 路径定义 ──────────────────────────────────
CREATE TABLE pathway_def (
    pathway_code        VARCHAR(32) PRIMARY KEY,
    pathway_name        VARCHAR(64) NOT NULL,
    disease_domain      VARCHAR(32) NOT NULL COMMENT 'HTN/DM/CKD/COPD/HF/CHD/STROKE/CANCER/LTC',
    entry_criteria_json TEXT NOT NULL COMMENT '入组条件 {"requires":["HTN_PRESENT"]} or {"requires_strat_tag":[...]}',
    exit_criteria_json  TEXT COMMENT '毕业/退出条件 (future)',
    pathway_priority    INT NOT NULL COMMENT '优先级 lower=higher',
    max_duration_days   INT COMMENT '最大路径持续天数 NULL=无限',
    entry_layers_json   TEXT NOT NULL COMMENT '可入组的层级 ["L2","L3","L4"]',
    retain_layers_json  TEXT NOT NULL COMMENT '已入组后保留的层级 ["L2","L3","L4","L5"]',
    owner_role          VARCHAR(32) NOT NULL COMMENT 'GP/CARE_MGR/REHAB/LTC_ASSESSOR',
    status              VARCHAR(15) NOT NULL DEFAULT 'ACTIVE',
    version             VARCHAR(8) NOT NULL DEFAULT 'v1.0',
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='路径定义表';

-- ── 2. pathway_stage_def — 阶段定义 ───────────────────────────
CREATE TABLE pathway_stage_def (
    stage_code              VARCHAR(48) PRIMARY KEY,
    pathway_code            VARCHAR(32) NOT NULL,
    stage_order             INT NOT NULL COMMENT '阶段顺序 1=入组 2=稳定 3=强化...',
    stage_name              VARCHAR(64) NOT NULL,
    entry_criteria_json     TEXT NOT NULL COMMENT '进入此阶段的条件',
    escalation_criteria_json TEXT COMMENT '升级到下一阶段的条件',
    management_plan_json    TEXT COMMENT '管理计划(随访频率/检查/教育) future:tasks',
    milestone_json          TEXT COMMENT '里程碑定义',
    max_stage_days          INT COMMENT '此阶段最大天数',
    transition_mode         VARCHAR(20) NOT NULL DEFAULT 'PLACEHOLDER' COMMENT 'ACTIVE=可自动转换 PLACEHOLDER=占位',
    created_at              TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (pathway_code) REFERENCES pathway_def(pathway_code),
    INDEX idx_psd_pathway (pathway_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='路径阶段定义表';

-- ── 3. pathway_enrollment — 入组记录 ──────────────────────────
CREATE TABLE pathway_enrollment (
    id                    BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key           VARCHAR(50) NOT NULL,
    pathway_code          VARCHAR(32) NOT NULL,
    current_stage_code    VARCHAR(48) NOT NULL,
    enrolled_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_stage_change_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    stage_change_count    INT NOT NULL DEFAULT 0,
    status                VARCHAR(15) NOT NULL DEFAULT 'ACTIVE' COMMENT 'ACTIVE/GRADUATED/EXITED/SUSPENDED',
    exit_reason           VARCHAR(128),
    exited_at             TIMESTAMP NULL,
    entry_reason_json     TEXT COMMENT '{"source":"CFE","features":["HTN_PRESENT"],"layer":"L3"}',
    last_evaluated_at     TIMESTAMP NULL,
    FOREIGN KEY (pathway_code) REFERENCES pathway_def(pathway_code),
    UNIQUE KEY uk_persona_pathway (persona_key, pathway_code),
    INDEX idx_pe_persona (persona_key),
    INDEX idx_pe_status (persona_key, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='路径入组记录表';

-- ── 4. pathway_enrollment_history — 变更历史 ──────────────────
CREATE TABLE pathway_enrollment_history (
    id                  BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key         VARCHAR(50) NOT NULL,
    pathway_code        VARCHAR(32) NOT NULL,
    from_stage_code     VARCHAR(48),
    to_stage_code       VARCHAR(48),
    from_status         VARCHAR(15),
    to_status           VARCHAR(15),
    change_reason       VARCHAR(30) NOT NULL COMMENT 'INITIAL_ENROLL/STAGE_ADVANCE/EXIT/REACTIVATE/REEVALUATION',
    change_detail_json  TEXT COMMENT '{"trigger":"layer_change","from_layer":"L3","to_layer":"L5"}',
    changed_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_peh_persona (persona_key, pathway_code),
    INDEX idx_peh_time (persona_key, changed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='路径入组变更历史';


-- ============================================================
-- 9 Pathway Definitions
-- ============================================================

INSERT INTO pathway_def (pathway_code, pathway_name, disease_domain, entry_criteria_json, pathway_priority,
    entry_layers_json, retain_layers_json, owner_role) VALUES
('PW_HTN', '高血压管理路径', 'HTN',
    '{"requires":["HTN_PRESENT"]}', 30,
    '["L2","L3","L4"]', '["L2","L3","L4","L5"]', 'GP'),
('PW_DM', '糖尿病管理路径', 'DM',
    '{"requires":["DM_PRESENT"]}', 25,
    '["L2","L3","L4"]', '["L2","L3","L4","L5"]', 'GP'),
('PW_CHD', '冠心病管理路径', 'CHD',
    '{"requires":["CHD_PRESENT"]}', 20,
    '["L2","L3","L4"]', '["L2","L3","L4","L5"]', 'GP'),
('PW_CKD', '慢性肾脏病管理路径', 'CKD',
    '{"requires":["CKD_PRESENT"]}', 20,
    '["L2","L3","L4"]', '["L2","L3","L4","L5"]', 'CARE_MGR'),
('PW_COPD', 'COPD管理路径', 'COPD',
    '{"requires":["COPD_PRESENT"]}', 30,
    '["L2","L3","L4"]', '["L2","L3","L4","L5"]', 'GP'),
('PW_HF', '心力衰竭管理路径', 'HF',
    '{"requires":["HF_PRESENT"]}', 15,
    '["L3","L4"]', '["L2","L3","L4","L5"]', 'CARE_MGR'),
('PW_STROKE', '卒中康复路径', 'STROKE',
    '{"requires_strat_tag":["V05_stroke_rehab"]}', 10,
    '["L3","L4","L5"]', '["L3","L4","L5"]', 'REHAB'),
('PW_CANCER', '肿瘤管理路径', 'CANCER',
    '{"requires_strat_tag":["C02_cancer_diagnosis","C03_cancer_surgery","C04_cancer_advanced","C06_palliative","C05_cancer_remission"]}', 10,
    '["L3","L4"]', '["L2","L3","L4"]', 'CARE_MGR'),
('PW_LTC', '长期照护路径', 'LTC',
    '{"requires_strat_tag":["N04_ltc_threshold","disability"]}', 5,
    '["L5"]', '["L5"]', 'LTC_ASSESSOR');


-- ============================================================
-- 38 Stage Definitions (9 pathways × 4-5 stages each)
-- ============================================================

-- ── PW_HTN (4 stages) ──────────────────────────────────────────
INSERT INTO pathway_stage_def (stage_code, pathway_code, stage_order, stage_name, entry_criteria_json, transition_mode) VALUES
('PW_HTN_ENROLLED', 'PW_HTN', 1, '入组评估', '{"default":true}', 'ACTIVE'),
('PW_HTN_STABLE', 'PW_HTN', 2, '稳定管理', '{"requires_cfe":["HTN_CONTROLLED"]}', 'PLACEHOLDER'),
('PW_HTN_INTENSIFIED', 'PW_HTN', 3, '强化管理', '{"requires_cfe":["HTN_UNCONTROLLED"]}', 'PLACEHOLDER'),
('PW_HTN_GRADUATED', 'PW_HTN', 4, '毕业', '{"continuous_controlled_days":365}', 'PLACEHOLDER');

-- ── PW_DM (4 stages) ──────────────────────────────────────────
INSERT INTO pathway_stage_def (stage_code, pathway_code, stage_order, stage_name, entry_criteria_json, transition_mode) VALUES
('PW_DM_ENROLLED', 'PW_DM', 1, '入组评估', '{"default":true}', 'ACTIVE'),
('PW_DM_STABLE', 'PW_DM', 2, '稳定管理', '{"requires_cfe":["DM_CONTROLLED"]}', 'PLACEHOLDER'),
('PW_DM_INTENSIFIED', 'PW_DM', 3, '强化管理', '{"requires_cfe":["DM_UNCONTROLLED"]}', 'PLACEHOLDER'),
('PW_DM_MAINTENANCE', 'PW_DM', 4, '维持管理', '{"continuous_controlled_days":365}', 'PLACEHOLDER');

-- ── PW_CHD (4 stages) ─────────────────────────────────────────
INSERT INTO pathway_stage_def (stage_code, pathway_code, stage_order, stage_name, entry_criteria_json, transition_mode) VALUES
('PW_CHD_ENROLLED', 'PW_CHD', 1, '入组评估', '{"default":true}', 'ACTIVE'),
('PW_CHD_SECONDARY_PREVENTION', 'PW_CHD', 2, '二级预防', '{"requires_cfe":["CHD_SECONDARY_PREVENTION"]}', 'PLACEHOLDER'),
('PW_CHD_POST_ACS_WINDOW', 'PW_CHD', 3, 'ACS后窗口期', '{"requires_episode":["POST_ACS_90D"]}', 'PLACEHOLDER'),
('PW_CHD_MAINTENANCE', 'PW_CHD', 4, '长期维持', '{"stable_months":6}', 'PLACEHOLDER');

-- ── PW_CKD (5 stages) ─────────────────────────────────────────
INSERT INTO pathway_stage_def (stage_code, pathway_code, stage_order, stage_name, entry_criteria_json, transition_mode) VALUES
('PW_CKD_ENROLLED', 'PW_CKD', 1, '入组评估', '{"default":true}', 'ACTIVE'),
('PW_CKD_STABLE_G1_3A', 'PW_CKD', 2, 'G1-3a稳定管理', '{"requires_cfe":["CKD_EGFR_GTE_45"]}', 'PLACEHOLDER'),
('PW_CKD_INTENSIFIED_G3B_4', 'PW_CKD', 3, 'G3b-4强化管理', '{"requires_cfe":["CKD_EGFR_LT_45"]}', 'PLACEHOLDER'),
('PW_CKD_PREDIALYSIS', 'PW_CKD', 4, '透析前准备', '{"requires_cfe":["CKD_EGFR_LT_30"]}', 'PLACEHOLDER'),
('PW_CKD_RRT', 'PW_CKD', 5, '透析管理', '{"requires_cfe":["CKD_ON_DIALYSIS"]}', 'PLACEHOLDER');

-- ── PW_COPD (4 stages) ────────────────────────────────────────
INSERT INTO pathway_stage_def (stage_code, pathway_code, stage_order, stage_name, entry_criteria_json, transition_mode) VALUES
('PW_COPD_ENROLLED', 'PW_COPD', 1, '入组评估', '{"default":true}', 'ACTIVE'),
('PW_COPD_STABLE', 'PW_COPD', 2, '稳定管理', '{"requires_cfe":["COPD_STABLE"]}', 'PLACEHOLDER'),
('PW_COPD_INTENSIFIED', 'PW_COPD', 3, '强化管理', '{"requires_cfe":["COPD_FREQUENT_EXAC"]}', 'PLACEHOLDER'),
('PW_COPD_MAINTENANCE', 'PW_COPD', 4, '维持管理', '{"exacerbation_free_months":12}', 'PLACEHOLDER');

-- ── PW_HF (4 stages) ──────────────────────────────────────────
INSERT INTO pathway_stage_def (stage_code, pathway_code, stage_order, stage_name, entry_criteria_json, transition_mode) VALUES
('PW_HF_ENROLLED', 'PW_HF', 1, '入组评估', '{"default":true}', 'ACTIVE'),
('PW_HF_STABLE', 'PW_HF', 2, '稳定管理', '{"requires_cfe":["HF_STABLE"]}', 'PLACEHOLDER'),
('PW_HF_INTENSIFIED', 'PW_HF', 3, '强化管理', '{"requires_cfe":["HF_UNSTABLE"]}', 'PLACEHOLDER'),
('PW_HF_PALLIATIVE', 'PW_HF', 4, '姑息治疗', '{"requires_cfe":["HF_NYHA_IV"]}', 'PLACEHOLDER');

-- ── PW_STROKE (5 stages) ──────────────────────────────────────
INSERT INTO pathway_stage_def (stage_code, pathway_code, stage_order, stage_name, entry_criteria_json, max_stage_days, transition_mode) VALUES
('PW_STROKE_ACUTE', 'PW_STROKE', 1, '急性期', '{"default":true}', 30, 'ACTIVE'),
('PW_STROKE_EARLY_REHAB', 'PW_STROKE', 2, '早期康复', '{"days_since_event_min":30}', 60, 'PLACEHOLDER'),
('PW_STROKE_CONTINUED_REHAB', 'PW_STROKE', 3, '持续康复', '{"days_since_event_min":90}', 90, 'PLACEHOLDER'),
('PW_STROKE_MAINTENANCE', 'PW_STROKE', 4, '维持管理', '{"days_since_event_min":180}', NULL, 'PLACEHOLDER'),
('PW_STROKE_LTC', 'PW_STROKE', 5, '长护衔接', '{"requires_strat_tag":["N04_ltc_threshold"]}', NULL, 'PLACEHOLDER');

-- ── PW_CANCER (4 stages) ──────────────────────────────────────
INSERT INTO pathway_stage_def (stage_code, pathway_code, stage_order, stage_name, entry_criteria_json, transition_mode) VALUES
('PW_CANCER_ACTIVE_TX', 'PW_CANCER', 1, '活动治疗', '{"default":true}', 'ACTIVE'),
('PW_CANCER_SURVEILLANCE', 'PW_CANCER', 2, '监测随访', '{"requires_strat_tag":["C05_cancer_remission"]}', 'PLACEHOLDER'),
('PW_CANCER_SURVIVORSHIP', 'PW_CANCER', 3, '生存者管理', '{"remission_years_min":2}', 'PLACEHOLDER'),
('PW_CANCER_PALLIATIVE', 'PW_CANCER', 4, '姑息治疗', '{"requires_strat_tag":["C06_palliative"]}', 'PLACEHOLDER');

-- ── PW_LTC (4 stages) ─────────────────────────────────────────
INSERT INTO pathway_stage_def (stage_code, pathway_code, stage_order, stage_name, entry_criteria_json, transition_mode) VALUES
('PW_LTC_ASSESSMENT', 'PW_LTC', 1, '统一需求评估', '{"default":true}', 'ACTIVE'),
('PW_LTC_CARE_PLAN', 'PW_LTC', 2, '个性化照护计划', '{"assessment_completed":true}', 'PLACEHOLDER'),
('PW_LTC_ACTIVE_CARE', 'PW_LTC', 3, 'SOP执行与KPI监测', '{"care_plan_approved":true}', 'PLACEHOLDER'),
('PW_LTC_REVIEW', 'PW_LTC', 4, '功能复评与计划调整', '{"days_since_active_care_min":90}', 'PLACEHOLDER');
