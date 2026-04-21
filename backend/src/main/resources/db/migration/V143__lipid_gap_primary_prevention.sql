-- V143: LIPID 一级预防 gap 体系扩展（芹芹 2026-04-17 拍板路线 A）
--
-- 背景：E2E 批 2 发现 chen_lipid（纯高血脂 E78）触发 0 gap，根因：
--   1) CFE 层无 DYSLIPIDEMIA_CONFIRMED feature 定义（StratificationEngine 引用但未产出）
--   2) CareGap 层 ASCVD_* eligibility 严格要求 CHD_PRESENT，纯 LIPID 不触发
--   3) 整个规则库缺 LIPID 专用 gap
--
-- 芹芹拍板：新增 4 条 LIPID_* gap 覆盖一级预防 — LDL 达标 / 他汀 / 年度血脂 / 饮食宣教
-- 临床依据：ACC/AHA 2018 一级预防指南 — 低-中风险成人 LDL 目标 <3.4 mmol/L
-- 业务价值：系统能力从二级预防（ASCVD）+ 共病（HTN/DM/LIPID 组合）扩到一级预防（纯 LIPID）

-- ========================
-- Part 1: CFE feature DYSLIPIDEMIA_CONFIRMED
-- ========================
-- 依据：ICD E78（所有亚型 E78.0-E78.9）门诊 2+1 规则判定高脂血症确诊
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type, evaluation_json, depends_on_feature_codes_json, review_days) VALUES
('DYSLIPIDEMIA_CONFIRMED', '高脂血症确诊', 'ATOMIC', 'DISEASE_IDENTITY', 'BOOLEAN',
  '{"type":"CHRONIC_DISEASE_CHECK","params":{"icdPrefixes":["E78"],"confidence":"HIGH"}}',
  NULL, 365);

-- ========================
-- Part 2: 4 条 LIPID_* gap 定义
-- ========================

-- #1 LIPID_LDL_PRIMARY_PREVENTION: LDL 一级预防达标（阈值 3.4 mmol/L 低-中风险成人）
INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('LIPID_LDL_PRIMARY_PREVENTION', '高脂血症LDL达标(一级预防)', 'OUTCOME', 'LIPID', 'ROLLING',
  '{"interval_days":180}',
  '[{"field":"diagnosis","op":"contains","value":"LIPID"}]',
  '{"conditions":[{"type":"LAB_VALUE","metric":"ldl","op":"<","value":3.4,"within_days":365}]}',
  NULL, '{}', 0.04, true, 1,
  'CORE', 'STRUCTURED_ONLY', 365, 'BUNDLE_LIPID_PRIMARY',
  'ELIGIBILITY_FALLBACK', false, true, false);

-- #2 LIPID_STATIN_PRIMARY: 纯高血脂他汀一级预防用药
INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('LIPID_STATIN_PRIMARY', '高脂血症他汀治疗(一级预防)', 'PROCESS', 'LIPID', 'ROLLING',
  '{"interval_days":365}',
  '[{"field":"diagnosis","op":"contains","value":"LIPID"}]',
  '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"statin_therapy_record","within_days":365}]}',
  NULL, '{}', 0.03, true, 1,
  'CORE', 'STRUCTURED_ONLY', 365, 'BUNDLE_LIPID_PRIMARY',
  'ELIGIBILITY_FALLBACK', false, true, false);

-- #3 LIPID_ANNUAL: 年度血脂检测
INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('LIPID_ANNUAL', '高脂血症年度血脂检查', 'SCREENING', 'LIPID', 'CALENDAR',
  '{"period":"YEAR","interval_days":365}',
  '[{"field":"diagnosis","op":"contains","value":"LIPID"}]',
  '{"conditions":[{"type":"LAB_PRESENT","metric":"ldl","within_days":365}]}',
  NULL, '{}', 0.02, true, 1,
  'IMPORTANT', 'STRUCTURED_ONLY', 365, 'BUNDLE_LIPID_PRIMARY',
  'ELIGIBILITY_FALLBACK', false, true, false);

-- #4 LIPID_DIET_COUNSEL: 高脂血症饮食宣教
INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('LIPID_DIET_COUNSEL', '高脂血症饮食宣教', 'PROCESS', 'LIPID', 'ROLLING',
  '{"interval_days":180}',
  '[{"field":"diagnosis","op":"contains","value":"LIPID"}]',
  '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"diet_assess_date","within_days":180}]}',
  NULL, '{}', 0.02, true, 1,
  'IMPORTANT', 'STRUCTURED_ONLY', 180, 'BUNDLE_LIPID_PRIMARY',
  'ELIGIBILITY_FALLBACK', false, true, false);
