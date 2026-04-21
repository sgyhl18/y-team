-- =============================================================================
-- V25: 扩展 care_gap_instances + seed 25 规则 + 13 阈值 profile + 35 字段映射
-- =============================================================================

-- 1. 扩展现有 care_gap_instances 表
ALTER TABLE care_gap_instances
    ADD COLUMN anchor_date          DATE        COMMENT '计划锚点日期';

ALTER TABLE care_gap_instances
    ADD COLUMN evidence_json        TEXT        COMMENT '上传证据列表 JSON';

ALTER TABLE care_gap_instances
    ADD COLUMN exempt_reason        VARCHAR(255) COMMENT '豁免原因';

ALTER TABLE care_gap_instances
    ADD COLUMN exempt_by            VARCHAR(64) COMMENT '豁免操作人';

ALTER TABLE care_gap_instances
    ADD COLUMN closed_condition_key VARCHAR(64) COMMENT '触发关闭的条件 key';

ALTER TABLE care_gap_instances
    ADD COLUMN team_name            VARCHAR(100) COMMENT '负责团队';

-- 更新现有 status 值对齐新状态机
UPDATE care_gap_instances SET status = 'DUE'    WHERE status = 'normal';
UPDATE care_gap_instances SET status = 'OVERDUE' WHERE status = 'overdue';
UPDATE care_gap_instances SET status = 'CLOSED'  WHERE status = 'closed';

-- 2. Seed 13 个阈值 Profile
INSERT INTO care_gap_threshold_profiles (profile_code, profile_name, thresholds_json) VALUES
('BP_CONTROL_DEFAULT',     '血压控制-标准',     '{"systolic_target":130,"diastolic_target":80,"unit":"mmHg"}'),
('BP_CONTROL_ELDERLY',     '血压控制-老年',     '{"systolic_target":140,"diastolic_target":90,"unit":"mmHg"}'),
('BP_CONTROL_DM',          '血压控制-糖尿病',   '{"systolic_target":130,"diastolic_target":80,"unit":"mmHg"}'),
('DM_HBA1C_STANDARD',      '糖化血红蛋白-标准', '{"hba1c_target":7.0,"unit":"%"}'),
('DM_HBA1C_ELDERLY',       '糖化血红蛋白-老年', '{"hba1c_target":8.0,"unit":"%"}'),
('DM_HBA1C_STRICT',        '糖化血红蛋白-严格', '{"hba1c_target":6.5,"unit":"%"}'),
('DM_FPG_STANDARD',        '空腹血糖-标准',     '{"fpg_target_min":4.4,"fpg_target_max":7.0,"unit":"mmol/L"}'),
('DM_LDL_STANDARD',        'LDL胆固醇-标准',   '{"ldl_target":1.8,"unit":"mmol/L"}'),
('DM_LDL_HIGH_RISK',       'LDL胆固醇-高危',   '{"ldl_target":1.4,"unit":"mmol/L"}'),
('RENAL_GFR_MONITOR',      '肾功能GFR监测',    '{"gfr_threshold":60,"creatinine_threshold_male":104,"creatinine_threshold_female":84,"unit":"mL/min/1.73m2"}'),
('BMI_STANDARD',           'BMI标准范围',       '{"bmi_min":18.5,"bmi_max":24.0,"unit":"kg/m2"}'),
('SMOKING_CESSATION',      '戒烟评估',          '{"target":"cessation","assessment_tool":"Fagerstrom"}'),
('FOOT_EXAM_STANDARD',     '足部检查标准',      '{"monofilament_sites":10,"minimum_pass":8}');

-- 3. Seed 35 个字段映射
INSERT INTO care_gap_field_mappings (field_key, source_type, display_name, unit, description) VALUES
('last_bp_systolic',    'LIS',    '最近收缩压',     'mmHg',       '最近一次血压记录的收缩压值'),
('last_bp_diastolic',   'LIS',    '最近舒张压',     'mmHg',       '最近一次血压记录的舒张压值'),
('last_bp_date',        'LIS',    '最近血压日期',   NULL,         '最近一次血压测量日期'),
('last_hba1c',          'LIS',    '最近糖化血红蛋白','%',          '最近一次HbA1c检测值'),
('last_hba1c_date',     'LIS',    'HbA1c检测日期', NULL,         '最近一次HbA1c检测日期'),
('last_fpg',            'LIS',    '最近空腹血糖',   'mmol/L',     '最近一次空腹血糖值'),
('last_fpg_date',       'LIS',    '空腹血糖日期',   NULL,         '最近一次空腹血糖测量日期'),
('last_ldl',            'LIS',    '最近LDL胆固醇',  'mmol/L',     '最近一次LDL-C检测值'),
('last_ldl_date',       'LIS',    'LDL检测日期',   NULL,         '最近一次LDL-C检测日期'),
('last_creatinine',     'LIS',    '最近肌酐',       'μmol/L',    '最近一次肌酐检测值'),
('last_gfr',            'LIS',    '估算GFR',        'mL/min',     'eGFR估算值'),
('last_urine_acr',      'LIS',    '尿白蛋白/肌酐比','mg/g',       '最近一次尿ACR值'),
('foot_exam_date',      'FORM',   '足部检查日期',   NULL,         '最近一次足部检查完成日期'),
('eye_exam_date',       'FORM',   '眼底检查日期',   NULL,         '最近一次眼底检查完成日期'),
('smoking_status',      'FORM',   '吸烟状态',       NULL,         'never/former/current'),
('smoking_counsel_date','FORM',   '戒烟宣教日期',   NULL,         '最近一次戒烟宣教日期'),
('diet_assess_date',    'FORM',   '饮食评估日期',   NULL,         '最近一次饮食评估日期'),
('exercise_counsel_date','FORM',  '运动宣教日期',   NULL,         '最近一次运动宣教日期'),
('lifestyle_counsel_date','FORM', '生活方式宣教日期',NULL,        '最近一次综合生活方式宣教日期'),
('dm_edu_date',         'FORM',   '糖尿病教育日期', NULL,         '最近一次糖尿病自我管理教育日期'),
('med_review_date',     'FORM',   '用药复查日期',   NULL,         '最近一次用药复查日期'),
('insulin_review_date', 'FORM',   '胰岛素方案复查', NULL,         '最近一次胰岛素方案审核日期'),
('cardio_risk_date',    'FORM',   '心血管风险评估', NULL,         '最近一次心血管风险综合评估日期'),
('combined_visit_date', 'FORM',   '综合随访日期',   NULL,         '最近一次高血压+糖尿病综合随访日期'),
('antihyp_adherence',   'FORM',   '降压药依从性',   NULL,         'good/fair/poor'),
('dm_med_adherence',    'FORM',   '降糖药依从性',   NULL,         'good/fair/poor'),
('last_antihyp_meds',   'MANUAL', '当前降压药列表', NULL,         '当前使用的降压药物名称列表'),
('last_dm_meds',        'MANUAL', '当前降糖药列表', NULL,         '当前使用的降糖药物名称列表'),
('bp_measure_q3_done',  'FORM',   '季度血压测量完成',NULL,        '本季度是否完成血压测量'),
('bp_measure_q1_done',  'FORM',   '年度血压测量完成',NULL,        '本年度是否完成年度血压评估'),
('renal_monitor_date',  'LIS',    '肾功能监测日期', NULL,         '最近一次肾功能全套检测日期'),
('lab_recall_done',     'FORM',   '检验召回完成',   NULL,         '是否完成检验召回任务'),
('referral_status',     'MANUAL', '转诊状态',       NULL,         'pending/accepted/closed'),
('doc_upload_date',     'UPLOAD', '文件上传日期',   NULL,         '最近一次证明文件上传日期'),
('bmi_value',           'FORM',   'BMI值',          'kg/m2',      '最近一次BMI测量值');

-- 4. Seed 25 条规则定义
-- HTN × 10
INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode, schedule_json, eligibility_json, close_conditions_json, auto_actions_json, kpi_contribution, threshold_profile_code) VALUES
('HTN_BP_CTRL',       '血压达标管理',         'OUTCOME',   'HTN', 'ROLLING',
 '{"interval_days":90,"overdue_threshold_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
 '[{"type":"THRESHOLD_MET","field":"last_bp_systolic","threshold_profile":"BP_CONTROL_DEFAULT"},{"type":"MANUAL_CLOSE"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_HTN"}]',
 1.5, 'BP_CONTROL_DEFAULT'),

('HTN_BP_MEAS_Q3',    '季度血压测量',         'PROCESS',   'HTN', 'CALENDAR',
 '{"period":"QUARTER","overdue_threshold_days":7}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"bp_measure_q3_done"},{"type":"LAB_RESULT_EXISTS","field":"last_bp_systolic","within_days":90}]',
 '[{"trigger":"DUE","action":"REMIND"},{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_HTN"}]',
 1.0, NULL),

('HTN_BP_MEAS_Q1',    '年度血压综合评估',     'SCREENING', 'HTN', 'CALENDAR',
 '{"period":"YEAR","overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"bp_measure_q1_done"},{"type":"WORK_ORDER_DONE","work_order_type":"WO_FU_HTN"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_HTN"}]',
 1.0, NULL),

('HTN_ANTIHYP_REVIEW','降压方案审查',         'PROCESS',   'HTN', 'ROLLING',
 '{"interval_days":180,"overdue_threshold_days":21}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"last_antihyp_meds","op":"not_empty"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"med_review_date","within_days":180},{"type":"WORK_ORDER_DONE","work_order_type":"WO_MED_REVIEW"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_MED_REVIEW"}]',
 1.0, NULL),

('HTN_ANTIHYP_ADHERE','降压药依从性评估',     'PROCESS',   'HTN', 'ROLLING',
 '{"interval_days":90,"overdue_threshold_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"last_antihyp_meds","op":"not_empty"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"antihyp_adherence","within_days":90}]',
 '[{"trigger":"OVERDUE","action":"REMIND"}]',
 0.8, NULL),

('HTN_LIFESTYLE',     '生活方式干预宣教',     'PROCESS',   'HTN', 'ROLLING',
 '{"interval_days":180,"overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"lifestyle_counsel_date","within_days":180},{"type":"WORK_ORDER_DONE","work_order_type":"WO_EDU"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_EDU"}]',
 0.8, NULL),

('HTN_DIET_ASSESS',   '饮食评估',             'SCREENING', 'HTN', 'ROLLING',
 '{"interval_days":365,"overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"diet_assess_date","within_days":365}]',
 '[{"trigger":"OVERDUE","action":"REMIND"}]',
 0.6, NULL),

('HTN_SMOKE_SCREEN',  '吸烟状态筛查',         'SCREENING', 'HTN', 'ROLLING',
 '{"interval_days":365,"overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"smoking_status","within_days":365},{"type":"FORM_FIELD_PRESENT","field":"smoking_counsel_date","within_days":365}]',
 '[{"trigger":"OVERDUE","action":"REMIND"}]',
 0.6, NULL),

('HTN_RENAL_MONITOR', '肾功能监测',           'SCREENING', 'HTN', 'ROLLING',
 '{"interval_days":365,"overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
 '[{"type":"LAB_RESULT_EXISTS","field":"last_creatinine","within_days":365},{"type":"LAB_RESULT_EXISTS","field":"last_urine_acr","within_days":365}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_LAB_RECALL"}]',
 1.0, 'RENAL_GFR_MONITOR'),

('HTN_CARDIO_RISK',   '心血管风险综合评估',   'SCREENING', 'HTN', 'ROLLING',
 '{"interval_days":365,"overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"age","op":"gte","value":40}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"cardio_risk_date","within_days":365}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_HTN"}]',
 1.0, NULL),

-- DM × 14
('DM_HBA1C_CTRL',     '糖化血红蛋白达标',     'OUTCOME',   'DM', 'ROLLING',
 '{"interval_days":90,"overdue_threshold_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"THRESHOLD_MET","field":"last_hba1c","threshold_profile":"DM_HBA1C_STANDARD"},{"type":"MANUAL_CLOSE"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_DM"}]',
 1.5, 'DM_HBA1C_STANDARD'),

('DM_HBA1C_Q3',       '季度糖化血红蛋白检测', 'SCREENING', 'DM', 'CALENDAR',
 '{"period":"QUARTER","overdue_threshold_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"LAB_RESULT_EXISTS","field":"last_hba1c","within_days":90}]',
 '[{"trigger":"DUE","action":"REMIND"},{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_LAB_RECALL"}]',
 1.0, NULL),

('DM_HBA1C_Q1',       '年度HbA1c综合评估',    'SCREENING', 'DM', 'CALENDAR',
 '{"period":"YEAR","overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"LAB_RESULT_EXISTS","field":"last_hba1c","within_days":365}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_DM"}]',
 1.0, NULL),

('DM_FPG_MEAS',       '空腹血糖监测',         'PROCESS',   'DM', 'ROLLING',
 '{"interval_days":30,"overdue_threshold_days":7}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"LAB_RESULT_EXISTS","field":"last_fpg","within_days":30},{"type":"FORM_FIELD_PRESENT","field":"last_fpg_date","within_days":30}]',
 '[{"trigger":"OVERDUE","action":"REMIND"}]',
 0.8, 'DM_FPG_STANDARD'),

('DM_INSULIN_REVIEW', '胰岛素方案复查',        'PROCESS',   'DM', 'ROLLING',
 '{"interval_days":90,"overdue_threshold_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"DM"},{"field":"last_dm_meds","op":"contains","value":"胰岛素"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"insulin_review_date","within_days":90},{"type":"WORK_ORDER_DONE","work_order_type":"WO_MED_REVIEW"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_MED_REVIEW"}]',
 1.0, NULL),

('DM_MED_ADHERE',     '降糖药依从性评估',     'PROCESS',   'DM', 'ROLLING',
 '{"interval_days":90,"overdue_threshold_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"DM"},{"field":"last_dm_meds","op":"not_empty"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"dm_med_adherence","within_days":90}]',
 '[{"trigger":"OVERDUE","action":"REMIND"}]',
 0.8, NULL),

('DM_FOOT_EXAM',      '足部检查',             'SCREENING', 'DM', 'ROLLING',
 '{"interval_days":365,"overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"foot_exam_date","within_days":365}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_DM"}]',
 1.0, 'FOOT_EXAM_STANDARD'),

('DM_EYE_EXAM',       '眼底检查',             'SCREENING', 'DM', 'ROLLING',
 '{"interval_days":365,"overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"eye_exam_date","within_days":365},{"type":"DOC_UPLOADED","doc_type":"eye_exam_report"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_DM"}]',
 1.0, NULL),

('DM_RENAL_FUNC',     '肾功能检测',           'SCREENING', 'DM', 'ROLLING',
 '{"interval_days":365,"overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"LAB_RESULT_EXISTS","field":"last_creatinine","within_days":365},{"type":"LAB_RESULT_EXISTS","field":"last_urine_acr","within_days":365}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_LAB_RECALL"}]',
 1.0, 'RENAL_GFR_MONITOR'),

('DM_LDL_CTRL',       'LDL胆固醇达标',        'OUTCOME',   'DM', 'ROLLING',
 '{"interval_days":180,"overdue_threshold_days":21}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"THRESHOLD_MET","field":"last_ldl","threshold_profile":"DM_LDL_STANDARD"},{"type":"MANUAL_CLOSE"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_DM"}]',
 1.2, 'DM_LDL_STANDARD'),

('DM_BP_CTRL',        '糖尿病血压达标',        'OUTCOME',   'DM', 'ROLLING',
 '{"interval_days":90,"overdue_threshold_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"THRESHOLD_MET","field":"last_bp_systolic","threshold_profile":"BP_CONTROL_DM"},{"type":"MANUAL_CLOSE"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_DM"}]',
 1.2, 'BP_CONTROL_DM'),

('DM_DIET_COUNSEL',   '糖尿病饮食宣教',        'PROCESS',   'DM', 'ROLLING',
 '{"interval_days":180,"overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"diet_assess_date","within_days":180},{"type":"WORK_ORDER_DONE","work_order_type":"WO_EDU"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_EDU"}]',
 0.8, NULL),

('DM_EXERCISE',       '运动处方执行',          'PROCESS',   'DM', 'ROLLING',
 '{"interval_days":90,"overdue_threshold_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"exercise_counsel_date","within_days":90}]',
 '[{"trigger":"OVERDUE","action":"REMIND"}]',
 0.6, NULL),

('DM_EDU',            '糖尿病自我管理教育',    'CLOSURE',   'DM', 'ROLLING',
 '{"interval_days":365,"overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"dm_edu_date","within_days":365},{"type":"WORK_ORDER_DONE","work_order_type":"WO_EDU"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_EDU"}]',
 1.0, NULL),

-- COMBO × 1
('COMBO_CHRONIC_MGMT','高血压+糖尿病综合管理', 'PROCESS',  'COMBO', 'ROLLING',
 '{"interval_days":90,"overdue_threshold_days":14,"closes_gap_codes":["HTN_BP_MEAS_Q3","DM_FPG_MEAS"]}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"WORK_ORDER_DONE","work_order_type":"WO_FU_COMBINED"},{"type":"MANUAL_CLOSE"}]',
 '[{"trigger":"DUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_COMBINED"}]',
 2.0, NULL);
