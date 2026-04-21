-- V139: seed 一条王大妈"糖化血红蛋白季度检查"pending followup_task
--
-- E2E 02 step 8 断言: GET /doctor/tasks/priority contains "HbA1c"
-- /doctor/tasks/priority 逻辑：查 doctor 的未完成（status != completed）followup_tasks，
-- 按优先级排序取前 5 条。需要 diseaseName 或 reason 含 "HbA1c" 字样。
--
-- 业务故事：家医张建国给王大妈下"糖化血红蛋白季度检查"医嘱，到期未完成，
-- 出现在医生工作台优先级队列里提醒随访。

INSERT INTO followup_tasks (
    patient_key, doctor_key, disease_name, due_date, status,
    task_no, task_type, template_name, trigger_source,
    reason, call_note, push_to_patient, created_at
) VALUES (
    'li_mother', 'doc_main', '2型糖尿病', '2026-04-20', 'pending',
    'T20260417WM01', '红', 'hba1c_q3_check', '系统规则',
    '糖化血红蛋白 HbA1c 季度检查到期', '请提醒王大妈到社区卫生服务中心抽血复查 HbA1c',
    true, '2026-04-15 10:00:00'
);
