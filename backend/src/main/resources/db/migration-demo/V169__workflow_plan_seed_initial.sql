-- =============================================================================
-- V169: Workflow/Plan/Bundle 初始 seed
-- Sprint S1 交付 4/4:seed
--
-- 放 db/migration-demo/ 而非 db/migration/:
--   · Plan B 首批 demo seed (2 plan_def + 3 bundle_def + 12 step_def + 6 trigger_map)
--   · Flyway 只跑一次,不累积(feedback #41 设计)
--   · production 环境若需同样模板,另建 V169-prod 版走 db/migration/
--
-- 权威依据:
--   · care_plan_def × 2 (E-1 双 plan 模板)
--   · action_bundle_def × 3 (E-1 最小集: HTN_INTENSIVE/DM_INTENSIVE/POST_DISCHARGE_7D)
--   · action_bundle_step_def × 12 (每 bundle 4 step)
--   · action_bundle_trigger_map × 6 (F=6 覆盖 3 bundle 主要入口 + 合并/附着场景)
--
-- INSERT IGNORE 兜底:若 V169 因某种原因被重跑,不累积 orphan
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 2 个 Plan 模板
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO care_plan_def (plan_code, plan_name, plan_type, clinical_domain,
    goal_template, review_cycle_days, auto_activation_flag, default_owner_role,
    source_ref, rule_version, enabled) VALUES
('CHRONIC_DUAL_CONTROL_PLAN',
 '慢病双管理计划(HTN+DM)',
 'CHRONIC', 'MIXED',
 '血压控制达标 + HbA1c 达标 + 并发症筛查',
 90, FALSE, 'GP',
 '5.2_§1', 'v1.0', TRUE),
('POST_ACUTE_TRANSITION_PLAN',
 '出院后过渡期计划',
 'TRANSITION', 'POST_ACUTE',
 '出院 30 天内完成衔接随访 + 用药核对 + 风险评估',
 30, TRUE, 'CARE_MGR',
 '5.2_§2', 'v1.0', TRUE);

-- ---------------------------------------------------------------------------
-- 3 个 Bundle 模板(E-1 最小集)
-- 注意:target_plan_code 字段在 V170 ALTER 后才存在。本文件 V169 为保持 Flyway
-- 已 applied 历史不可变,不在 INSERT 里填该字段。V170 的 UPDATE 会按 bundle_code
-- 回填 target_plan_code,两条 migration 配合达成"每 bundle 显式声明 target_plan"。
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO action_bundle_def (bundle_code, bundle_name, bundle_type, clinical_domain,
    priority_score, sla_days, completion_mode, can_merge_flag,
    source_ref, owner_domain, rule_version, enabled) VALUES
('HTN_INTENSIVE',
 'HTN 强化管理',     'SINGLE_DOMAIN', 'HTN',
 700, 90, 'ALL_MANDATORY', TRUE,
 '5.1_§2.1', 'CARDIO_METAB', 'v1.0', TRUE),
('DM_INTENSIVE',
 'DM 强化管理',      'SINGLE_DOMAIN', 'DM',
 700, 90, 'ALL_MANDATORY', TRUE,
 '5.1_§2.2', 'CARDIO_METAB', 'v1.0', TRUE),
('POST_DISCHARGE_7D',
 '出院 7 天随访',    'EPISODE',       'POST_ACUTE',
 900, 7,  'ALL_MANDATORY', FALSE,
 '5.1_§3.1', 'TRANSITION',   'v1.0', TRUE);

-- ---------------------------------------------------------------------------
-- 12 个 Step 模板(每 bundle 4 step)
-- step_class 按 C-4:临床关键/临床一般/行政/参与度
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO action_bundle_step_def (step_code, bundle_code, sequence_no, step_name,
    step_class, step_type, mandatory_flag, skip_allowed_flag, due_offset_iso,
    owner_role, escalation_role, source_ref) VALUES

-- HTN_INTENSIVE (4 step)
('HTN_BP_HOMEMONITOR',  'HTN_INTENSIVE', 1, '家庭血压监测布置',
 'CLINICAL_GENERAL',  'EDUCATION', TRUE,  FALSE, 'P3D',
 'NURSE', 'GP', '5.1_§2.1.1'),
('HTN_MED_REVIEW',      'HTN_INTENSIVE', 2, '降压药方案复核',
 'CLINICAL_CRITICAL', 'REVIEW',    TRUE,  FALSE, 'P7D',
 'GP',    'CHIEF_MD', '5.1_§2.1.2'),
('HTN_LIFESTYLE_EDU',   'HTN_INTENSIVE', 3, '生活方式宣教',
 'ENGAGEMENT',        'EDUCATION', FALSE, TRUE,  'P14D',
 'CARE_MGR', NULL, '5.1_§2.1.3'),
('HTN_30D_FOLLOWUP',    'HTN_INTENSIVE', 4, '30 天复诊',
 'CLINICAL_CRITICAL', 'VISIT',     TRUE,  FALSE, 'P30D',
 'GP', 'CHIEF_MD', '5.1_§2.1.4'),

-- DM_INTENSIVE (4 step)
('DM_HBA1C_REVIEW',     'DM_INTENSIVE',  1, 'HbA1c 复查',
 'CLINICAL_CRITICAL', 'LAB',       TRUE,  FALSE, 'P90D',
 'NURSE', 'GP', '5.1_§2.2.1'),
('DM_MED_REVIEW',       'DM_INTENSIVE',  2, '降糖方案复核',
 'CLINICAL_CRITICAL', 'REVIEW',    TRUE,  FALSE, 'P7D',
 'GP', 'CHIEF_MD', '5.1_§2.2.2'),
('DM_FOOT_CHECK',       'DM_INTENSIVE',  3, '足部检查',
 'CLINICAL_GENERAL',  'VISIT',     TRUE,  TRUE,  'P30D',
 'NURSE', 'GP', '5.1_§2.2.3'),
('DM_DIET_EDU',         'DM_INTENSIVE',  4, '饮食宣教',
 'ENGAGEMENT',        'EDUCATION', FALSE, TRUE,  'P14D',
 'CARE_MGR', NULL, '5.1_§2.2.4'),

-- POST_DISCHARGE_7D (4 step)
('PD_48H_CALL',         'POST_DISCHARGE_7D', 1, '出院 48h 回访',
 'CLINICAL_CRITICAL', 'CALL',      TRUE, FALSE, 'P2D',
 'NURSE', 'GP', '5.1_§3.1.1'),
('PD_MED_RECONCILE',    'POST_DISCHARGE_7D', 2, '出院用药核对',
 'CLINICAL_CRITICAL', 'REVIEW',    TRUE, FALSE, 'P2D',
 'GP', 'CHIEF_MD', '5.1_§3.1.2'),
('PD_HOME_VISIT',       'POST_DISCHARGE_7D', 3, '上门评估',
 'CLINICAL_GENERAL',  'VISIT',     TRUE, TRUE,  'P5D',
 'CARE_MGR', 'GP', '5.1_§3.1.3'),
('PD_7D_FOLLOWUP',      'POST_DISCHARGE_7D', 4, '7 天门诊复诊',
 'CLINICAL_CRITICAL', 'VISIT',     TRUE, FALSE, 'P7D',
 'GP', 'CHIEF_MD', '5.1_§3.1.4');

-- ---------------------------------------------------------------------------
-- 6 条 trigger_map(F=6 覆盖 3 bundle 主要入口)
-- 芹芹 2026-04-19 拍板(S0 规则 1/2):
--   · DM_UNCONTROLLED 已由 V168 alias FPG_UNCONTROLLED,可直接引用
--   · EP_POST_DISCHARGE_30D 已由 V168 DISCHARGE_WINDOW 建立,可直接引用
-- 决策 2 精细化:同 trigger_map_id skip;不同 trigger_map 按 coexist_policy 处理
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO action_bundle_trigger_map (trigger_expr, bundle_code, priority, domain,
    coexist_policy, auto_create_flag, source_ref, enabled) VALUES
('HTN_UNCONTROLLED',
 'HTN_INTENSIVE',     700, 'CHRONIC_CONTROL',  'EXCLUSIVE_WITHIN_DOMAIN', TRUE, '5.3_§1', TRUE),
('DM_UNCONTROLLED',
 'DM_INTENSIVE',      700, 'CHRONIC_CONTROL',  'EXCLUSIVE_WITHIN_DOMAIN', TRUE, '5.3_§2', TRUE),
('EP_POST_DISCHARGE_30D',
 'POST_DISCHARGE_7D', 900, 'TRANSITION_CARE',  'PARALLEL',                TRUE, '5.3_§3', TRUE),
('HTN_UNCONTROLLED AND DM_UNCONTROLLED',
 'HTN_INTENSIVE',     800, 'CHRONIC_CONTROL',  'MERGEABLE',               TRUE, '5.3_§4', TRUE),
('EP_POST_DISCHARGE_30D AND MULTIMORBIDITY_HIGH',
 'POST_DISCHARGE_7D', 900, 'TRANSITION_CARE',  'ATTACH',                  TRUE, '5.3_§5', TRUE),
('EP_POST_DISCHARGE_30D',
 'POST_DISCHARGE_7D', 990, 'ACUTE_EVENT',      'PARALLEL',                TRUE, '5.3_§6_readmission', TRUE);
