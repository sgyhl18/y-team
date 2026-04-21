-- V129: 补李大爷/王大妈的 medical_visit_records，让 CFE 的 2+1 口径能达标
--
-- 背景（2026-04-17 波 2 第二轮）：
-- CfeRuleEvaluator.evaluateChronicDiseaseCheck 改成医保"2+1"口径后（ICD 命中 +
-- 12 个月内 ≥2 次门诊 OR ≥1 次住院 = confirmed），H2 demo seed 的就诊数据不足：
-- 李大爷 I10/I69 原 medical_visit_records 各 1 次 → 不达 2+1 → 所有 *_PRESENT
-- feature 判 FALSE → CareGap 全空。
--
-- claims 表里已有完整就诊数据（CLM-LF-001~005 / CLM-LM-001~004），但 CFE 只读
-- medical_visit_records，不读 claims（下轮"B 专项"扩 CfeDataAdapter 再解决）。
-- 本 migration 按 claims 里的就诊事件补齐 medical_visit_records，让 2+1 口径在
-- H2 demo 下立即可达标，不阻塞 E2E 演示。
--
-- 真实上线环境（上海医保数据）的 medical_visit_records 有足够的就诊密度，不需
-- 要此 patch。

-- 李大爷：I10（高血压）x2 门诊 + I63/I69（脑血管）x3（2 门诊 + 1 住院）
INSERT INTO medical_visit_records (persona_key, visit_date, hospital_name, department, visit_type, diagnosis, icd_code, total_cost, pool_paid, account_paid, cash_paid) VALUES
('li_father', '2026-01-12', '上海华山医院', '神经内科', 'outpatient', '脑梗死随访', 'I63', 820.00, 260.00, 180.00, 40.00),
('li_father', '2026-02-05', '上海华山医院', '心内科', 'outpatient', '高血压复诊', 'I10', 460.00, 180.00, 60.00, 20.00),
('li_father', '2026-02-22', '上海仁济医院', '康复医学科', 'outpatient', '脑卒中后遗症康复', 'I69', 680.00, 120.00, 260.00, 80.00),
('li_father', '2026-03-01', '上海中山医院', '康复科', 'inpatient', '脑梗死住院康复', 'I63', 18600.00, 1600.00, 2200.00, 1300.00),
('li_father', '2026-03-28', '上海中山医院', '康复科', 'inpatient', '脑卒中住院康复', 'I69', 14200.00, 1200.00, 1500.00, 900.00);

-- 王大妈：E11（糖尿病）x3 门诊/特殊病种 + I10（高血压）x2 门诊
INSERT INTO medical_visit_records (persona_key, visit_date, hospital_name, department, visit_type, diagnosis, icd_code, total_cost, pool_paid, account_paid, cash_paid) VALUES
('li_mother', '2026-01-08', '上海市第六人民医院', '内分泌科', 'outpatient', '2型糖尿病复诊', 'E11', 520.00, 210.00, 70.00, 20.00),
('li_mother', '2026-02-14', '上海市第六人民医院', '内分泌科', 'outpatient', '2型糖尿病随访', 'E11', 760.00, 260.00, 180.00, 40.00),
('li_mother', '2026-03-03', '上海瑞金医院', '心内科', 'outpatient', '高血压复诊', 'I10', 430.00, 160.00, 50.00, 20.00),
('li_mother', '2026-03-22', '上海市第六人民医院', '内分泌科', 'chronic_special', '糖尿病特殊病种复查', 'E11', 980.00, 420.00, 110.00, 30.00),
-- 补王大妈 I10 第 2 次门诊满足 2+1
('li_mother', '2026-03-28', '上海瑞金医院', '心内科', 'outpatient', '高血压随访', 'I10', 380.00, 140.00, 50.00, 20.00);
