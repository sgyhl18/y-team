-- V125: 健康档案 Tab — 补充近期 seed 数据（让"最近动态"有内容）
-- V2 已有 2026-01/02 的基础 seed，本次补充 2026-04 近期数据
-- 覆盖：李大爷（患病 R3）+ 王大妈（患病 R2）+ 李先生（健康）

-- ==================== 李大爷 近期医疗记录 ====================
INSERT INTO medical_visit_records
  (persona_key, visit_date, hospital_name, department, visit_type, diagnosis, total_cost, pool_paid, account_paid, cash_paid)
VALUES
  ('li_father', '2026-04-12', '杨浦区中心医院', '神经内科', 'chronic_special', '脑卒中后遗症门慢特取药', 520.00, 416.00, 0, 104.00),
  ('li_father', '2026-04-05', '杨浦区中心医院', '康复科',   'outpatient',      '康复科复诊评估（头部MRI复查）', 860.00, 688.00, 0, 172.00),
  ('li_father', '2026-03-28', '杨浦区中心医院', '心血管内科', 'chronic_special', '高血压门慢特取药', 380.00, 304.00, 0, 76.00);

-- ==================== 李大爷 近期长护记录 ====================
INSERT INTO ltc_service_records
  (persona_key, service_date, service_type, caregiver_name, duration_hours, fund_paid, personal_paid, status)
VALUES
  ('li_father', '2026-04-14', '居家护理（康复训练）',     '刘康复师', 1, 81.00, 9.00, 'confirmed'),
  ('li_father', '2026-04-10', '居家护理（基础生活照料）', '张护士',   1, 81.00, 9.00, 'confirmed'),
  ('li_father', '2026-04-06', '居家护理（医疗照护）',     '李护工',   1, 81.00, 9.00, 'confirmed'),
  ('li_father', '2026-03-30', '居家护理（基础生活照料）', '张护士',   1, 81.00, 9.00, 'confirmed');

-- ==================== 李大爷 当月长护额度 ====================
INSERT INTO ltc_monthly_quotas
  (persona_key, `year_month`, total_sessions, used_sessions, personal_paid_total)
VALUES
  ('li_father', '2026-04', 26, 3, 27.00);

-- ==================== 王大妈 近期医疗记录 ====================
INSERT INTO medical_visit_records
  (persona_key, visit_date, hospital_name, department, visit_type, diagnosis, total_cost, pool_paid, account_paid, cash_paid)
VALUES
  ('li_mother', '2026-04-10', '社区卫生服务中心', '慢病门诊', 'chronic_special', '2型糖尿病随访取药（二甲双胍+达格列净）', 420.00, 336.00, 0, 84.00),
  ('li_mother', '2026-03-25', '杨浦区中心医院',   '内分泌科', 'outpatient',      '糖尿病专科复诊（HbA1c 复查）', 380.00, 304.00, 0, 76.00);

-- ==================== 李先生 近期记录 ====================
INSERT INTO medical_visit_records
  (persona_key, visit_date, hospital_name, department, visit_type, diagnosis, total_cost, pool_paid, account_paid, cash_paid)
VALUES
  ('li_main', '2026-04-02', '杨浦区中心医院', '心血管内科', 'outpatient', '高血压待查复诊', 320.00, 0, 320.00, 0);

-- ==================== 李大爷 近期体检 ====================
INSERT INTO physical_exam_reports
  (persona_key, exam_date, source, summary, abnormal_count)
VALUES
  ('li_father', '2026-03-20', '社区老年人体检', '血压 142/88（偏高），LDL 3.8（偏高），脑梗恢复期，建议内分泌科复查血脂', 2);
