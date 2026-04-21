-- V126: Rule execution engine foundation — orchestration log + episode flag def

CREATE TABLE engine_orchestration_log (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    person_id        VARCHAR(50)  NOT NULL,
    run_id           VARCHAR(64)  NOT NULL,
    trigger_source   VARCHAR(64),
    sync_mode        VARCHAR(16),
    cfe_status       VARCHAR(16),
    strat_status     VARCHAR(16),
    gap_status       VARCHAR(16),
    pathway_status   VARCHAR(16),
    task_status      VARCHAR(16),
    duration_ms      INT,
    error_message    TEXT,
    created_at       DATETIME     DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_eol_person (person_id),
    INDEX idx_eol_run (run_id)
);

CREATE TABLE episode_flag_def (
    episode_flag_code       VARCHAR(64)  NOT NULL PRIMARY KEY,
    episode_flag_name       VARCHAR(128) NOT NULL,
    flag_group              VARCHAR(32)  NOT NULL,
    default_layer_context   VARCHAR(16)  NOT NULL,
    priority_level          VARCHAR(4)   NOT NULL,
    priority_score          INT          NOT NULL,
    default_owner_role      VARCHAR(32)  NOT NULL,
    expected_duration_days  INT          NOT NULL,
    close_condition_code    VARCHAR(64),
    auto_close_mode         VARCHAR(16)  NOT NULL DEFAULT 'HYBRID',
    trigger_feature_codes_json TEXT,
    suggested_action_bundle VARCHAR(128),
    allow_manual_open       BOOLEAN      DEFAULT TRUE,
    allow_manual_close      BOOLEAN      DEFAULT TRUE,
    status                  VARCHAR(15)  NOT NULL DEFAULT 'ACTIVE',
    version                 VARCHAR(8)   NOT NULL DEFAULT 'v1.0',
    created_at              DATETIME     DEFAULT CURRENT_TIMESTAMP
);

-- 17 core Episode Flag definitions (from HGI-RuleEngine spec)
INSERT INTO episode_flag_def (episode_flag_code, episode_flag_name, flag_group, default_layer_context, priority_level, priority_score, default_owner_role, expected_duration_days, close_condition_code, trigger_feature_codes_json, suggested_action_bundle) VALUES
('EP_POST_DISCHARGE_7D',      '出院后7天窗口',       'acute_window',     'L4',   'P0', 100, 'GP',           7,   'CC_FIRST_ACTION_DONE',  '["POST_DISCHARGE_WINDOW_30D","HOSPITALIZATION_RECENT_180D"]', 'BUNDLE_POST_DISCHARGE_7D'),
('EP_POST_DISCHARGE_30D',     '出院后30天窗口',      'acute_window',     'L4',   'P0',  95, 'GP',          30,   'CC_TIMEBOX_END',        '["POST_DISCHARGE_WINDOW_30D"]',                              'BUNDLE_POST_DISCHARGE_30D'),
('EP_ACUTE_MAJOR_EVENT_30D',  '重大急性事件30天',    'acute_window',     'L4',   'P0', 100, 'CARE_MGR',    30,   'CC_TIMEBOX_END',        '["ACUTE_MAJOR_EVENT_30D"]',                                  'BUNDLE_ACUTE_MAJOR_EVENT'),
('EP_PA_REQUIRED',            '预授权进行中',        'treatment_access', 'L4',   'P1',  90, 'INS_COORD',   30,   'CC_DECISIONED',         '["PA_REQUIRED"]',                                            'BUNDLE_PA_SUBMISSION'),
('EP_HIGH_COST_DRUG_ACTIVE',  '高值药活跃使用',      'treatment_access', 'L4',   'P1',  85, 'INS_COORD',   90,   'CC_RISK_RESOLVED',      '["HIGH_COST_DRUG_ACTIVE"]',                                  'BUNDLE_HIGH_COST_DRUG_MONITOR'),
('EP_CANCER_ACTIVE_TX',       '肿瘤活动治疗期',      'treatment_access', 'L4',   'P1',  90, 'CARE_MGR',    90,   'CC_TRANSITIONED',       '["CANCER_ACTIVE_TREATMENT"]',                                'BUNDLE_ONCO_ACTIVE_TX'),
('EP_MAJOR_PROCEDURE_90D',    '重大手术后90天',      'treatment_access', 'L4',   'P1',  88, 'GP',          90,   'CC_TIMEBOX_END',        '["MAJOR_PROCEDURE_RECENT"]',                                 'BUNDLE_POST_PROCEDURE_90D'),
('EP_CATASTROPHIC_COST_SIGNAL','灾难性费用高风险',   'treatment_access', 'L3',   'P1',  85, 'INS_COORD',   30,   'CC_RISK_RESOLVED',      '["CATASTROPHIC_COST_SIGNAL"]',                               'BUNDLE_OOP_PROTECTION_REVIEW'),
('EP_SEVERE_CONTROL_FAILURE', '严重控制失败',        'disease_safety',   'L3',   'P1',  88, 'GP',          30,   'CC_REVIEW_DONE',        '["HTN_SEVERELY_UNCONTROLLED","DM_POOR_CONTROL","CKD_SEVERE_RISK"]', 'BUNDLE_INTENSIVE_CLINICAL_REVIEW'),
('EP_HYPO_RISK_ACTIVE',       '低血糖安全风险',      'disease_safety',   'L3',   'P1',  92, 'GP',          14,   'CC_RISK_RESOLVED',      '["DM_HYPO_RISK_ACTIVE","DM_SEVERE_HYPO_RISK"]',              'BUNDLE_HYPO_SAFETY_REVIEW'),
('EP_REPEATED_HOSPITALIZATION','重复住院风险',        'disease_safety',   'L3',   'P1',  90, 'CARE_MGR',    30,   'CC_RISK_RESOLVED',      '["REPEATED_HOSPITALIZATION_180D","READMISSION_30D"]',        'BUNDLE_READMISSION_PREVENTION'),
('EP_REHAB_WINDOW_180D',      '康复关键窗口',        'rehab_ltc',        'L5',   'P1',  90, 'REHAB',      180,   'CC_TIMEBOX_END',        '["REHAB_WINDOW_180D"]',                                      'BUNDLE_REHAB_180D'),
('EP_FALL_RISK',              '跌倒高风险',          'rehab_ltc',        'L5',   'P2',  80, 'NURSE',       90,   'CC_PLAN_ESTABLISHED',   '["FALL_RISK_HIGH"]',                                         'BUNDLE_FALL_PREVENTION'),
('EP_DYSPHAGIA_ASPIRATION',   '吞咽障碍/吸入风险',   'rehab_ltc',        'L5',   'P1',  88, 'REHAB',       30,   'CC_REVIEW_DONE',        '["DYSPHAGIA_OR_ASPIRATION_RISK"]',                           'BUNDLE_SWALLOW_SAFETY'),
('EP_LTC_BORDERLINE',         '长护临界状态',        'rehab_ltc',        'L5',   'P1',  90, 'LTC_ASSESSOR', 90,  'CC_DECISIONED',         '["LTC_BORDERLINE"]',                                         'BUNDLE_LTC_PREASSESS'),
('EP_COGNITIVE_RISK',          '认知风险活跃',        'cognitive',        'L1',   'P2',  78, 'GP',          90,   'CC_REVIEW_DONE',        '["COGNITIVE_RISK_ACTIVE","MCI_CONFIRMED"]',                  'BUNDLE_COGNITIVE_SCREEN_FOLLOWUP'),
('EP_HIGH_SERVICE_NEED',       '当前服务强度高',      'orchestration',    'ANY',  'P2',  70, 'CARE_MGR',    30,   NULL,                    '["HIGH_SERVICE_NEED_EPISODE"]',                              NULL);

-- Add medication seed data for Li family (li_father and li_mother)
INSERT INTO medication_records (persona_key, icd_code, disease_name, drug_name, start_date, end_date, days_supply, days_covered, pdc_ratio, is_mandatory) VALUES
('li_father', 'I10',  '高血压',       '氨氯地平片',     '2025-07-01', '2026-06-30', 365, 290, 0.79, true),
('li_father', 'I69.4','脑卒中后遗症', '阿司匹林肠溶片', '2025-07-01', '2026-06-30', 365, 310, 0.85, true),
('li_father', 'I69.4','脑卒中后遗症', '阿托伐他汀钙片', '2025-07-01', '2026-06-30', 365, 260, 0.71, true),
('li_mother', 'E11',  '2型糖尿病',   '二甲双胍缓释片', '2025-07-01', '2026-06-30', 365, 250, 0.68, true),
('li_mother', 'E11',  '2型糖尿病',   '格列美脲片',     '2025-10-01', '2026-06-30', 274, 200, 0.73, false),
('li_mother', 'I10',  '高血压',       '缬沙坦胶囊',     '2025-07-01', '2026-06-30', 365, 270, 0.74, true);
