-- V140: 批 1 — 补 bf01_zhou / bf01_wu / bf01_zhao 三个旧 persona 的生产级数据
--
-- 规格来源：Backlog/codex-tasks/s53-production-persona-coverage-spec.md（v2）
-- 断言来源：Backlog/e2e/expected_profiles.json
-- 时间轴：v2-A 规范 — 所有日期用 DATE_SUB(CURRENT_DATE, INTERVAL N DAY) 相对基准日
-- 目的：让这 3 persona 从"populationLayer=null / gap=0"变成有完整规则命中

-- ============================================================
-- Persona 1: bf01_zhou 周大爷（HTN 单病，60 岁男）
-- 预期：L2 慢病稳定 / R1-R2 / gap 5-8 条 / auto-close ≥1 / PDC 0.85-0.95
-- ============================================================

-- 1.1 medical_visit_records +2 条（带 icd_code，让 2+1 口径达标）
INSERT INTO medical_visit_records (persona_key, visit_date, hospital_name, department, visit_type, diagnosis, icd_code, total_cost, pool_paid, account_paid, cash_paid) VALUES
('bf01_zhou', DATE_ADD(CURRENT_DATE, INTERVAL -10 DAY), '上海市杨浦区社区卫生服务中心', '全科', 'outpatient', '高血压复诊', 'I10', 180.00, 120.00, 40.00, 20.00),
('bf01_zhou', DATE_ADD(CURRENT_DATE, INTERVAL -50 DAY), '上海市杨浦区社区卫生服务中心', '全科', 'outpatient', '高血压开药', 'I10', 160.00, 100.00, 40.00, 20.00);

-- 1.2 lab_results +3 条 BP（系统血压记录在 vital_measurements 表更合理，但为了统一 lab_results 接口先放此表）
INSERT INTO lab_results (person_key, metric_code, metric_name, result_value, result_unit, measured_at, abnormal_flag, source_type) VALUES
('bf01_zhou', 'systolic_bp',  '收缩压', 135.0, 'mmHg', DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -10 DAY), 'N', 'SEED'),
('bf01_zhou', 'systolic_bp',  '收缩压', 140.0, 'mmHg', DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -40 DAY), 'H', 'SEED'),
('bf01_zhou', 'systolic_bp',  '收缩压', 138.0, 'mmHg', DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -180 DAY), 'N', 'SEED');

-- 1.3 medication_records UPDATE 补字段（原 seed 只有 icd_code + pdc_ratio，其他字段 NULL）
UPDATE medication_records
SET drug_name = '氨氯地平片 5mg qd',
    start_date = DATE_ADD(CURRENT_DATE, INTERVAL -365 DAY),
    end_date   = DATE_ADD(CURRENT_DATE, INTERVAL 180 DAY),
    days_supply  = 365,
    days_covered = 330
WHERE persona_key = 'bf01_zhou' AND icd_code = 'I10';

-- 1.4 followup_tasks +2 条 completed（支持 FORM_FIELD_PRESENT auto-close）
INSERT INTO followup_tasks (patient_key, doctor_key, disease_name, due_date, status, task_no, task_type, template_name, trigger_source, reason, created_at) VALUES
('bf01_zhou', 'doc_main', '高血压', DATE_ADD(CURRENT_DATE, INTERVAL -20 DAY), 'completed', 'T20ZHOU01', '黄', 'bp_control_quarterly', '社区规则', '高血压季度血压达标复核',
  DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -30 DAY)),
('bf01_zhou', 'doc_main', '高血压', DATE_ADD(CURRENT_DATE, INTERVAL -80 DAY), 'completed', 'T20ZHOU02', '黄', 'antihyp_adherence_review', '社区规则', '降压药方案依从性复核',
  DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -90 DAY));

-- ============================================================
-- Persona 2: bf01_wu 吴阿姨（DM 单病，58 岁女，低依从性）
-- 预期：L3 慢病控制差 / R2 / gap 10-15 条 / auto-close 0 / PDC 0.50-0.65
-- ============================================================

-- 2.1 medical_visit_records +3 条
INSERT INTO medical_visit_records (persona_key, visit_date, hospital_name, department, visit_type, diagnosis, icd_code, total_cost, pool_paid, account_paid, cash_paid) VALUES
('bf01_wu', DATE_ADD(CURRENT_DATE, INTERVAL -15 DAY),  '上海市杨浦区社区卫生服务中心', '内分泌科', 'outpatient',       '2型糖尿病复诊', 'E11', 220.00, 140.00, 50.00, 30.00),
('bf01_wu', DATE_ADD(CURRENT_DATE, INTERVAL -55 DAY),  '上海市杨浦区社区卫生服务中心', '内分泌科', 'outpatient',       '2型糖尿病随访', 'E11', 200.00, 130.00, 40.00, 30.00),
('bf01_wu', DATE_ADD(CURRENT_DATE, INTERVAL -100 DAY), '上海市杨浦区社区卫生服务中心', '内分泌科', 'chronic_special',  '糖尿病特殊病种',  'E11', 300.00, 180.00, 60.00, 60.00);

-- 2.2 lab_results +5 条（HbA1c 3 条 + FPG 2 条，HbA1c 三条都 >7 证明 DM_UNCONTROLLED 连续 2 次判定）
INSERT INTO lab_results (person_key, metric_code, metric_name, loinc_code, result_value, result_unit, measured_at, abnormal_flag, source_type) VALUES
('bf01_wu', 'hba1c', '糖化血红蛋白', '4548-4', 7.2, '%',      DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -12 DAY), 'H', 'SEED'),
('bf01_wu', 'hba1c', '糖化血红蛋白', '4548-4', 7.5, '%',      DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -45 DAY), 'H', 'SEED'),
('bf01_wu', 'hba1c', '糖化血红蛋白', '4548-4', 7.8, '%',      DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -180 DAY), 'H', 'SEED'),
('bf01_wu', 'fpg',   '空腹血糖',     '1558-6', 7.8, 'mmol/L', DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -12 DAY), 'H', 'SEED'),
('bf01_wu', 'fpg',   '空腹血糖',     '1558-6', 8.2, 'mmol/L', DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -45 DAY), 'H', 'SEED');

-- 2.3 medication_records UPDATE 补字段 + 新增格列美脲
UPDATE medication_records
SET drug_name = '二甲双胍缓释片 500mg bid',
    start_date = DATE_ADD(CURRENT_DATE, INTERVAL -365 DAY),
    end_date   = DATE_ADD(CURRENT_DATE, INTERVAL 180 DAY),
    days_supply  = 365,
    days_covered = 200
WHERE persona_key = 'bf01_wu' AND icd_code = 'E11';

INSERT INTO medication_records (persona_key, icd_code, disease_name, drug_name, start_date, end_date, days_supply, days_covered, pdc_ratio, is_mandatory) VALUES
('bf01_wu', 'E11', '2型糖尿病', '格列美脲片 2mg qd',
  DATE_ADD(CURRENT_DATE, INTERVAL -200 DAY), DATE_ADD(CURRENT_DATE, INTERVAL 165 DAY),
  365, 220, 0.60, false);

-- 2.4 followup_tasks +2 条 completed
INSERT INTO followup_tasks (patient_key, doctor_key, disease_name, due_date, status, task_no, task_type, template_name, trigger_source, reason, created_at) VALUES
('bf01_wu', 'doc_main', '2型糖尿病', DATE_ADD(CURRENT_DATE, INTERVAL -25 DAY), 'completed', 'T20WU01', '黄', 'hba1c_q3_check', '系统规则', '糖化血红蛋白季度检查',
  DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -35 DAY)),
('bf01_wu', 'doc_main', '2型糖尿病', DATE_ADD(CURRENT_DATE, INTERVAL -80 DAY), 'completed', 'T20WU02', '黄', 'dm_foot_exam', '系统规则', '糖尿病足部检查年度筛查',
  DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -90 DAY));

-- ============================================================
-- Persona 3: bf01_zhao 赵师傅（CHD 单病，55 岁男，二级预防依从好）
-- 预期：L2-L3 / R2-R3 / gap 8-12 条 / auto-close ≥3 / PDC 0.80-0.95
-- ============================================================

-- 3.1 medical_visit_records +4 条（含 1 次 inpatient 支架术后复查）
INSERT INTO medical_visit_records (persona_key, visit_date, hospital_name, department, visit_type, diagnosis, icd_code, total_cost, pool_paid, account_paid, cash_paid) VALUES
('bf01_zhao', DATE_ADD(CURRENT_DATE, INTERVAL -20 DAY),  '上海仁济医院', '心内科', 'outpatient',      '冠心病随访',      'I25', 380.00, 240.00, 90.00, 50.00),
('bf01_zhao', DATE_ADD(CURRENT_DATE, INTERVAL -60 DAY),  '上海仁济医院', '心内科', 'outpatient',      '冠心病复诊',      'I25', 360.00, 230.00, 80.00, 50.00),
('bf01_zhao', DATE_ADD(CURRENT_DATE, INTERVAL -120 DAY), '上海市杨浦区社区卫生服务中心', '全科', 'chronic_special', '冠心病特殊病种', 'I25', 300.00, 180.00, 60.00, 60.00),
('bf01_zhao', DATE_ADD(CURRENT_DATE, INTERVAL -200 DAY), '上海仁济医院', '心内科', 'inpatient',       '支架术后复查',    'I25', 8800.00, 6200.00, 1500.00, 1100.00);

-- 3.2 lab_results +4 条（LDL 3 条，最新 1.7 < 1.8 达标，触发 LAB_VALUE auto-close；+ lipid_panel 占位触发 LAB_PRESENT）
INSERT INTO lab_results (person_key, metric_code, metric_name, loinc_code, result_value, result_unit, measured_at, abnormal_flag, source_type) VALUES
('bf01_zhao', 'ldl',         '低密度脂蛋白胆固醇', '2089-1', 1.7, 'mmol/L', DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -15 DAY), 'N', 'SEED'),
('bf01_zhao', 'ldl',         '低密度脂蛋白胆固醇', '2089-1', 1.9, 'mmol/L', DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -45 DAY), 'N', 'SEED'),
('bf01_zhao', 'ldl',         '低密度脂蛋白胆固醇', '2089-1', 2.1, 'mmol/L', DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -120 DAY), 'H', 'SEED'),
('bf01_zhao', 'lipid_panel', '血脂全套检测',       '57698-3', 0.0, 'panel',  DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -15 DAY), 'N', 'SEED');

-- 3.3 medication_records 重建（原 PDC=0 不合理）+ 新增他汀
UPDATE medication_records
SET drug_name = '阿司匹林肠溶片 100mg qd',
    start_date = DATE_ADD(CURRENT_DATE, INTERVAL -365 DAY),
    end_date   = DATE_ADD(CURRENT_DATE, INTERVAL 180 DAY),
    days_supply  = 365,
    days_covered = 310,
    pdc_ratio    = 0.85
WHERE persona_key = 'bf01_zhao' AND icd_code = 'I25';

INSERT INTO medication_records (persona_key, icd_code, disease_name, drug_name, start_date, end_date, days_supply, days_covered, pdc_ratio, is_mandatory) VALUES
('bf01_zhao', 'I25', '冠心病', '阿托伐他汀钙片 20mg qn',
  DATE_ADD(CURRENT_DATE, INTERVAL -300 DAY), DATE_ADD(CURRENT_DATE, INTERVAL 65 DAY),
  365, 320, 0.88, true);

-- 3.4 followup_tasks +3 条 completed（抗血小板 / 他汀 / 血脂全套）
INSERT INTO followup_tasks (patient_key, doctor_key, disease_name, due_date, status, task_no, task_type, template_name, trigger_source, reason, created_at) VALUES
('bf01_zhao', 'doc_main', '冠心病', DATE_ADD(CURRENT_DATE, INTERVAL -20 DAY), 'completed', 'T20ZHAO01', '黄', 'antiplatelet_review_record', '系统规则', '抗血小板方案复核',
  DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -30 DAY)),
('bf01_zhao', 'doc_main', '冠心病', DATE_ADD(CURRENT_DATE, INTERVAL -50 DAY), 'completed', 'T20ZHAO02', '黄', 'statin_therapy_record', '系统规则', '他汀治疗复核',
  DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -60 DAY)),
('bf01_zhao', 'doc_main', '冠心病', DATE_ADD(CURRENT_DATE, INTERVAL -80 DAY), 'completed', 'T20ZHAO03', '黄', 'lipid_panel_check', '系统规则', '年度血脂全套检查',
  DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -90 DAY));
