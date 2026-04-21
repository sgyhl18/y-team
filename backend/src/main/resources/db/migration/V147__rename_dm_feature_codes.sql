-- V147: 重命名 DM CFE feature codes — 消除"FPG 代理 ≠ DM 总体"语义误导
--
-- 芹芹 2026-04-17 判决（必改 11 条中的 #11）：
--   DM_CONTROLLED / DM_POOR_CONTROL 命名误导：以 FPG（空腹血糖）代理判断 DM 控制状态，
--   却叫"糖尿病控制达标/不佳"，暗示覆盖了完整 DM 控制定义（HbA1c/PPG 等），
--   会被下游模块误解为"DM 整体控制"而不是"仅 FPG 代理"。
--
-- 新名称规则：
--   DM_CONTROLLED   → FPG_CONTROLLED          （FPG<7.0 的控制代理）
--   DM_UNCONTROLLED → FPG_UNCONTROLLED         （FPG≥7.0 的未达标代理）
--   DM_POOR_CONTROL → SEVERE_HYPERGLYCEMIA_FLAG（FPG≥11.1 的显著高血糖信号）
--
-- 同步修正范围：cfe_feature_def / cfe_feature_result / cfe_feature_result_history
--              / pathway_stage_def entry_criteria_json
--              / episode_flag_def trigger_feature_codes_json

-- ── 1. cfe_feature_def ────────────────────────────────────────────────────
UPDATE cfe_feature_def
SET feature_code = 'FPG_CONTROLLED', feature_name = '空腹血糖控制达标（FPG 代理，非 DM 总体）'
WHERE feature_code = 'DM_CONTROLLED';

UPDATE cfe_feature_def
SET feature_code = 'FPG_UNCONTROLLED', feature_name = '空腹血糖未控制（FPG 代理，非 DM 总体）'
WHERE feature_code = 'DM_UNCONTROLLED';

UPDATE cfe_feature_def
SET feature_code = 'SEVERE_HYPERGLYCEMIA_FLAG', feature_name = '显著高血糖信号（FPG≥11.1，安全升级触发）'
WHERE feature_code = 'DM_POOR_CONTROL';

-- ── 2. cfe_feature_result（运行时缓存） ────────────────────────────────────
UPDATE cfe_feature_result SET feature_code = 'FPG_CONTROLLED' WHERE feature_code = 'DM_CONTROLLED';
UPDATE cfe_feature_result SET feature_code = 'FPG_UNCONTROLLED' WHERE feature_code = 'DM_UNCONTROLLED';
UPDATE cfe_feature_result SET feature_code = 'SEVERE_HYPERGLYCEMIA_FLAG' WHERE feature_code = 'DM_POOR_CONTROL';

-- ── 3. cfe_feature_result_history（审计链） ────────────────────────────────
UPDATE cfe_feature_result_history SET feature_code = 'FPG_CONTROLLED' WHERE feature_code = 'DM_CONTROLLED';
UPDATE cfe_feature_result_history SET feature_code = 'FPG_UNCONTROLLED' WHERE feature_code = 'DM_UNCONTROLLED';
UPDATE cfe_feature_result_history SET feature_code = 'SEVERE_HYPERGLYCEMIA_FLAG' WHERE feature_code = 'DM_POOR_CONTROL';

-- ── 4. pathway_stage_def entry_criteria_json ─────────────────────────────
-- PW_DM_STABLE / PW_DM_INTENSIFIED 的 requires_cfe 数组引用旧 code
UPDATE pathway_stage_def
SET entry_criteria_json = '{"requires_cfe":["FPG_CONTROLLED"]}'
WHERE stage_code = 'PW_DM_STABLE';

UPDATE pathway_stage_def
SET entry_criteria_json = '{"requires_cfe":["FPG_UNCONTROLLED"]}'
WHERE stage_code = 'PW_DM_INTENSIFIED';

-- ── 5. episode_flag_def trigger_feature_codes_json ────────────────────────
UPDATE episode_flag_def
SET trigger_feature_codes_json = '["HTN_SEVERELY_UNCONTROLLED","SEVERE_HYPERGLYCEMIA_FLAG","CKD_SEVERE_RISK"]'
WHERE episode_flag_code = 'EP_SEVERE_CONTROL_FAILURE';
