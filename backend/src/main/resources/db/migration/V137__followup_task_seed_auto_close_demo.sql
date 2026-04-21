-- V137: seed 一条"李大爷抗血小板复核已完成"followup_task，让 FORM_FIELD_PRESENT
-- auto-close 路径有 E2E 可验证的数据。
--
-- 背景（2026-04-17 波 3 第一轮第三步）：
-- CareGapEvaluationEngine.shouldAutoClose 的 FORM_FIELD_PRESENT 分支查
-- followup_tasks.template_name + status='completed' + created_at 在 within_days 内。
-- 目标 gap：CBVD_ANTIPLATELET_REVIEW（V128 新加），close 条件：
--   FORM_FIELD_PRESENT field=antiplatelet_review_record within_days=365
-- seed 李大爷已完成的此 template task → 下次 pipeline 触发时 CBVD_ANTIPLATELET_REVIEW
-- 应自动关闭。
--
-- 这是"家医复核完抗血小板方案 → 系统自动关掉 gap → KPI 涨分"的演示闭环。

INSERT INTO followup_tasks (
    patient_key, doctor_key, disease_name, due_date, status,
    task_no, task_type, template_name, trigger_source,
    call_note, created_at
) VALUES (
    'li_father', 'doc_main', '脑卒中后遗症', '2026-03-20', 'completed',
    'T20260320101', '黄', 'antiplatelet_review_record', '家医复核',
    '李大爷抗血小板方案复核完成，阿司匹林 100mg qd 维持，无出血倾向', '2026-03-20 10:00:00'
);
