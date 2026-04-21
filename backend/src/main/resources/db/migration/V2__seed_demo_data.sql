SET NAMES utf8mb4;

-- ==================== HEALTH PROFILES ====================
INSERT INTO health_profiles (persona_key, name, birth_date, gender, insurance_type, insurance_id, phone, relation, is_ltc_eligible, ltc_level, is_chronic_disease) VALUES
('li_main',   '李伟',   '1980-05-10', 'M', '职工医保', '310110198005101234', '13800138000', '本人',     FALSE, NULL, FALSE),
('li_father', '李大爷', '1949-03-15', 'M', '职工医保', '310110194903151234', NULL,          '父亲',     TRUE,  'L5', TRUE),
('li_mother', '王兰',   '1952-07-20', 'F', '居民医保', '310110195207201234', NULL,          '母亲',     FALSE, NULL, TRUE),
('li_wife',   '张梅',   '1983-09-05', 'F', '职工医保', '310110198309051234', NULL,          '配偶',     FALSE, NULL, FALSE),
('li_child',  '李小明', '2015-11-28', 'M', '居民医保', '310110201511281234', NULL,          '子女',     FALSE, NULL, FALSE);

-- ==================== HGI SCORES ====================
INSERT INTO hgi_scores (persona_key, h_score, p_score, total_score, score_label, dim_disease_burden, dim_recent_stability, dim_medication_adherence, dim_followup_completion, dim_active_management, cash_paid_6m, account_paid_6m, risk_level, drug_gap, risk_desc) VALUES
('li_main',   72, 68, 71, '一般',   75, 80, 85, 60, 55, 850,  1200, 'medium', FALSE, '未来五年重大疾病风险约23%，医保外自付缺口约3.2万元/年'),
('li_father', 48, 55, 51, '高风险', 30, 45, 70, 65, 25, 1200, 800,  'high',   TRUE,  '重度失能，现行长护险补偿约覆盖60%护理费用，月缺口约2200元'),
('li_mother', 63, 60, 62, '亚健康', 55, 60, 72, 58, 48, 620,  900,  'medium', TRUE,  '糖尿病+高血压，创新药目录外自付风险较高，建议补充商业保险'),
('li_wife',   85, 78, 83, '一般',   90, 88, 80, 82, 78, 120,  450,  'low',    FALSE, '整体健康状况良好，建议关注女性专项筛查'),
('li_child',  78, 82, 79, '一般',   85, 82, 90, 75, 65, 80,   320,  'low',    FALSE, '生长发育正常，视力需持续关注，近视风险评估偏高');

-- ==================== CHRONIC DISEASES ====================
INSERT INTO chronic_diseases (persona_key, disease_name, icd_code, severity, description, system_category) VALUES
('li_father', '脑卒中后遗症',   'I69.4', 'severe',   '左侧肢体活动受限，认知功能轻度下降，需专业护理', '神经系统'),
('li_father', '高血压2级',      'I10',   'moderate', '规律服用降压药，血压控制尚可，需持续监测',       '心血管'),
('li_mother', '2型糖尿病',      'E11',   'moderate', '口服降糖药治疗中，血糖控制不稳定，HbA1c偏高',   '内分泌'),
('li_mother', '高血压1级',      'I10',   'mild',     '血压轻度升高，服药后基本控制',                   '心血管');

-- ==================== VITAL MEASUREMENTS ====================
-- li_main blood pressure (last 7 readings)
INSERT INTO vital_measurements (persona_key, metric_type, value1, value2, unit, source, measured_at) VALUES
('li_main', 'blood_pressure', 138, 88, 'mmHg', '用户自测',       '2026-02-20 08:30:00'),
('li_main', 'blood_pressure', 142, 92, 'mmHg', '华氏大药房',     '2026-02-15 10:15:00'),
('li_main', 'blood_pressure', 135, 85, 'mmHg', '用户自测',       '2026-02-10 08:45:00'),
('li_main', 'blood_pressure', 140, 90, 'mmHg', '用户自测',       '2026-02-05 09:00:00'),
('li_main', 'blood_pressure', 145, 93, 'mmHg', '华氏大药房',     '2026-01-28 11:30:00'),
('li_main', 'blood_pressure', 138, 87, 'mmHg', '用户自测',       '2026-01-20 08:30:00'),
('li_main', 'blood_pressure', 136, 86, 'mmHg', '用户自测',       '2026-01-15 09:15:00'),
-- li_main steps
('li_main', 'steps', 6500, NULL, '步', '微信运动', '2026-02-20 23:59:00'),
('li_main', 'steps', 8200, NULL, '步', '微信运动', '2026-02-19 23:59:00'),
('li_main', 'steps', 5300, NULL, '步', '微信运动', '2026-02-18 23:59:00'),
('li_main', 'steps', 9100, NULL, '步', '微信运动', '2026-02-17 23:59:00'),
('li_main', 'steps', 7600, NULL, '步', '微信运动', '2026-02-16 23:59:00'),
-- li_father blood pressure
('li_father', 'blood_pressure', 148, 95, 'mmHg', '照护师测量', '2026-02-21 09:00:00'),
('li_father', 'blood_pressure', 152, 98, 'mmHg', '照护师测量', '2026-02-18 09:00:00'),
('li_father', 'blood_pressure', 145, 93, 'mmHg', '照护师测量', '2026-02-14 09:00:00'),
('li_father', 'blood_pressure', 150, 96, 'mmHg', '照护师测量', '2026-02-10 09:00:00'),
-- li_father blood glucose
('li_father', 'blood_glucose', 7.8, NULL, 'mmol/L', '照护师测量', '2026-02-21 07:30:00'),
('li_father', 'blood_glucose', 8.2, NULL, 'mmol/L', '照护师测量', '2026-02-18 07:30:00'),
-- li_mother blood pressure
('li_mother', 'blood_pressure', 145, 90, 'mmHg', '华氏大药房', '2026-02-18 10:00:00'),
('li_mother', 'blood_pressure', 148, 92, 'mmHg', '用户自测',   '2026-02-12 09:30:00'),
('li_mother', 'blood_pressure', 142, 88, 'mmHg', '华氏大药房', '2026-02-05 10:30:00'),
-- li_mother blood glucose
('li_mother', 'blood_glucose', 9.2, NULL, 'mmol/L', '华氏大药房', '2026-02-18 07:00:00'),
('li_mother', 'blood_glucose', 8.8, NULL, 'mmol/L', '用户自测',   '2026-02-10 07:15:00'),
('li_mother', 'blood_glucose', 9.5, NULL, 'mmol/L', '华氏大药房', '2026-02-03 07:00:00'),
('li_mother', 'blood_glucose', 10.1, NULL, 'mmol/L', '用户自测',  '2026-01-25 07:30:00'),
-- li_child vision
('li_child', 'vision', 0.8, 1.0, '裸眼视力', '学校体检', '2025-12-01 10:00:00'),
('li_child', 'vision', 0.9, 1.0, '裸眼视力', '眼科验光', '2025-09-15 14:00:00'),
-- li_child height/weight
('li_child', 'height_weight', 138.5, 32.5, 'cm/kg', '学校体检', '2025-12-01 10:00:00'),
('li_child', 'height_weight', 136.0, 31.0, 'cm/kg', '学校体检', '2025-06-01 10:00:00');

-- ==================== MEDICAL VISIT RECORDS ====================
INSERT INTO medical_visit_records (persona_key, visit_date, hospital_name, department, visit_type, diagnosis, total_cost, pool_paid, account_paid, cash_paid) VALUES
('li_main',   '2026-02-10', '杨浦区中心医院',   '心血管内科', 'outpatient',      '高血压待查',   285.00, 0,      285.00, 0),
('li_main',   '2026-01-15', '杨浦区中医医院',   '普通内科',   'outpatient',      '上呼吸道感染', 156.00, 0,      156.00, 0),
('li_father', '2026-02-15', '杨浦区中心医院',   '神经内科',   'chronic_special', '脑卒中后遗症', 1580.00, 1264.00, 0,     316.00),
('li_father', '2026-01-20', '杨浦区中心医院',   '心血管内科', 'chronic_special', '高血压',       480.00, 384.00,  0,     96.00),
('li_father', '2025-12-10', '杨浦区中心医院',   '康复科',     'outpatient',      '康复训练评估', 380.00, 304.00,  0,     76.00),
('li_mother', '2026-02-18', '社区卫生服务中心', '慢病门诊',   'chronic_special', '2型糖尿病随访', 320.00, 256.00, 0,     64.00),
('li_mother', '2026-01-22', '华氏大药房',       '购药',       'outpatient',      '糖尿病用药',   280.00, 0,      280.00, 0),
('li_wife',   '2026-01-08', '杨浦区妇幼保健院', '妇科',       'outpatient',      '年度体检',     450.00, 0,      450.00, 0),
('li_child',  '2026-02-05', '杨浦区儿童医院',   '眼科',       'outpatient',      '视力检查',     180.00, 0,      180.00, 0),
('li_child',  '2025-12-20', '杨浦区儿童医院',   '儿科',       'outpatient',      '感冒发热',     220.00, 0,      220.00, 0);

-- ==================== LTC SERVICE RECORDS (li_father) ====================
INSERT INTO ltc_service_records (persona_key, service_date, service_type, caregiver_name, duration_hours, fund_paid, personal_paid, status) VALUES
('li_father', '2026-02-20', '居家护理（基础生活照料）', '张护士', 1, 81.00, 9.00, 'confirmed'),
('li_father', '2026-02-18', '居家护理（医疗照护）',     '李护工', 1, 81.00, 9.00, 'confirmed'),
('li_father', '2026-02-15', '居家护理（基础生活照料）', '张护士', 1, 81.00, 9.00, 'confirmed'),
('li_father', '2026-02-22', '居家护理（康复训练）',     '王康复师', 1, 81.00, 9.00, 'pending');

-- ==================== LTC MONTHLY QUOTAS (li_father) ====================
INSERT INTO ltc_monthly_quotas (persona_key, `year_month`, total_sessions, used_sessions, personal_paid_total) VALUES
('li_father', '2026-02', 26, 3, 27.00);

-- ==================== PHYSICAL EXAM REPORTS ====================
INSERT INTO physical_exam_reports (persona_key, exam_date, source, summary, abnormal_count) VALUES
('li_main',   '2025-10-15', '个人上传',       '血压偏高，血脂正常，肝功能正常，建议控制饮食', 1),
('li_father', '2025-11-20', '社区老年人体检', '血压控制一般，心电图示心肌缺血，建议复查',     3),
('li_mother', '2025-09-10', '社区老年人体检', '血糖偏高，HbA1c 8.2%，建议调整用药方案',       2),
('li_wife',   '2026-01-08', '个人上传',       '各项指标基本正常，宫颈细胞学检查正常',          0),
('li_child',  '2025-12-01', '学校体检',       '身高体重正常，左眼视力0.8，建议关注近视',       1);

-- ==================== PROFILE TASKS ====================
INSERT INTO profile_tasks (persona_key, title, description, hgi_boost, priority, action_type, action_label, completed) VALUES
-- li_main tasks
('li_main', '完成7天血压复测', '连续7天早晨记录血压，追踪高血压风险趋势', 3, 'high',   'blood_pressure', '去记录',  FALSE),
('li_main', '上传近期体检报告', '上传最近一次体检报告，更新健康档案',    2, 'normal', 'upload_report',  '去上传',  FALSE),
('li_main', '预约心血管内科复诊', '上次就诊建议3个月后复查，已超期',      3, 'high',   'appointment',    '去预约',  FALSE),
-- li_father tasks
('li_father', '确认长护服务', '本月有1次待确认的长护服务，请确认完成情况', 2, 'high',   'care_confirm',   '去确认',  FALSE),
('li_father', '康复评定复诊', '每季度需进行康复功能评定，距上次已3个月',  3, 'high',   'appointment',    '去预约',  FALSE),
('li_father', 'AD8认知功能自测', '建议每月完成一次认知功能自测，上次已超期', 2, 'normal', 'self_test',   '去自测',  FALSE),
-- li_mother tasks
('li_mother', '补做糖化血红蛋白检测', '上次HbA1c偏高，建议3个月后复查', 3, 'high',   'appointment',    '去预约',  FALSE),
('li_mother', '参与运动处方计划',  '关联沪动保，每周运动达标可获积分奖励', 2, 'normal', 'exercise',       '去参与',  FALSE),
('li_mother', '眼底糖网筛查提醒', '糖尿病患者每年需进行眼底筛查，已过期',  3, 'high',   'appointment',    '去预约',  FALSE),
-- li_wife tasks
('li_wife', '上传年度体检报告', '已完成年度体检，请上传报告更新健康档案',  2, 'normal', 'upload_report',  '去上传',  FALSE),
('li_wife', '宫颈/乳腺专项筛查', '建议每年进行女性专项筛查',              3, 'high',   'appointment',    '去预约',  FALSE),
-- li_child tasks
('li_child', '青少年视力检查', '左眼视力0.8，建议3个月后复查',             3, 'high',   'appointment',    '去预约',  FALSE),
('li_child', '同步学校体检结果', '新学期体检结果已出，请同步到健康档案',   2, 'normal', 'upload_report',  '去上传',  FALSE);
