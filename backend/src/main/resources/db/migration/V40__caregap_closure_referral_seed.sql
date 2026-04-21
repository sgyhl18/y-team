-- =============================================================================
-- V40: 补充 CLOSURE 类型 Care Gap 定义及示例实例
--      新增"上转回转闭环"（COMBO_CLOSURE_POST_REF）
--      对应前端 GAP_TYPE_MAP 中的 CLOSURE 类型展示
-- =============================================================================

-- 1. 插入转诊后回访闭环 gap_def
INSERT INTO care_gap_defs
    (gap_code, gap_name, gap_type, disease_category, schedule_mode,
     schedule_json, eligibility_json, close_conditions_json, auto_actions_json,
     kpi_contribution, threshold_profile_code, enabled, version)
VALUES
('COMBO_CLOSURE_POST_REF',
 '上转回转闭环管理',
 'CLOSURE',
 'COMBO',
 'EVENT_TRIGGERED',
 '{"triggerEvent":"REFERRAL_CREATED","delayDays":7,"overdue_threshold_days":23}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"has_active_referral","op":"eq","value":true}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"post_referral_followup_done"},{"type":"MANUAL_CLOSE"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_COMBO"},{"trigger":"OVERDUE","action":"PUSH_NOTIFICATION","template":"POST_REF_OVERDUE"}]',
 1.50, NULL, TRUE, 1);

-- 2. 插入典型示例实例
--    li_father（李建国）：转诊后回访已逾期（家医尚未跟进专科回复）
--    li_mother（王秀英）：转诊后回访待处理（7天后触发，尚在处理期内）
INSERT INTO care_gap_instances
    (gap_code, gap_name, persona_key, patient_name, due_date, anchor_date,
     status, risk_level, work_order_id, team_name)
VALUES
('COMBO_CLOSURE_POST_REF',
 '上转回转闭环管理',
 'li_father',
 '李建国',
 '2026-03-01',
 '2026-02-07',
 'OVERDUE',
 'R4',
 'WO-2026-REF-001',
 '社区家医A组'),

('COMBO_CLOSURE_POST_REF',
 '上转回转闭环管理',
 'li_mother',
 '王秀英',
 '2026-03-25',
 '2026-03-03',
 'DUE',
 'R3',
 NULL,
 '社区家医A组');
