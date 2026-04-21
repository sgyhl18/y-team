-- S22-F: 事件型规则不计入 Gap 关闭率分母（芹芹 2026-04-10 确认）
UPDATE care_gap_defs
SET include_in_denominator = FALSE
WHERE trigger_mode = 'EVENT_SCAN';
