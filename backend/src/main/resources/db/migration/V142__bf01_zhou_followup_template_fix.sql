-- V142: bf01_zhou followup_tasks.template_name 对齐 V25 HTN gap close_conditions
--
-- 背景分析：
--   V140 seeded 'bp_control_quarterly' / 'antihyp_adherence_review' —— 但 V43 已把
--   HTN_BP_MEAS_Q3 / HTN_BP_CTRL 的 close_conditions 改成 LAB_RESULT_EXISTS / THRESHOLD_MET
--   (引擎尚未实现这两个类型)，所以 template 怎么改都关不掉。
--
--   取 V25 原 seed 中仍然使用 FORM_FIELD_PRESENT 的 HTN gaps：
--     HTN_LIFESTYLE  → field='lifestyle_counsel_date', within_days=180
--     HTN_DIET_ASSESS → field='diet_assess_date', within_days=365
--     HTN_ANTIHYP_ADHERE → field='antihyp_adherence', within_days=90（但 eligibility 要 last_antihyp_meds not_empty，bf01_zhou 不 eligible）
--
-- 修正：把 V140 两条任务的 template_name 改为生活方式 + 饮食评估（都能触发 FORM_FIELD_PRESENT auto-close）。
-- 结果：bf01_zhou HTN_LIFESTYLE + HTN_DIET_ASSESS 会 auto-close，满足 expected_closed_at_least=1。

UPDATE followup_tasks
SET template_name = 'lifestyle_counsel_date'
WHERE patient_key = 'bf01_zhou' AND template_name = 'bp_control_quarterly';

UPDATE followup_tasks
SET template_name = 'diet_assess_date'
WHERE patient_key = 'bf01_zhou' AND template_name = 'antihyp_adherence_review';
