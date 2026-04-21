-- V128: 新建 4 条 CBVD_* CareGap 给脑卒中/脑血管病患者
--
-- 背景（2026-04-17 波 2 第二轮）：
-- 现有 ASCVD_ANTIPLATELET_REVIEW / ASCVD_LDL_CONTROL / ASCVD_STATIN_THERAPY /
-- ASCVD_LIPID_ANNUAL 4 条 gap 的 gap_name 都是"冠心病XXX"、eligibility value 为 "CHD"，
-- 实际是冠心病专用，命名上挪用了 ASCVD 前缀造成语义错位。
--
-- 芹芹 2026-04-17 拍板（路线 A）：保留 ASCVD_* 作为 CHD 专用不改，
-- 新建 4 条对应 CBVD_* gap 给脑卒中/脑血管病人群（CBVD = cerebrovascular disease）。
-- 抗血小板、他汀、LDL 控制、血脂年检同理适用于脑卒中二级预防（ASCVD 大类下 CBVD 子类）。
--
-- CFE 依赖：CBVD_PRESENT feature（V127 已定义，覆盖 ICD I60-I64/I69）。
-- 引擎依赖：CareGapEvaluationEngine.mapDiagnosisToFeature 已加 "CBVD" → "CBVD_PRESENT" 映射。
-- eligibility_json 保持与 ASCVD_* 同 array 格式：[{field:diagnosis, op:contains, value:CBVD}]。

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('CBVD_ANTIPLATELET_REVIEW', '脑卒中抗血小板方案复核', 'PROCESS', 'CBVD', 'ROLLING',
  '{"interval_days":180}',
  '[{"field":"diagnosis","op":"contains","value":"CBVD"}]',
  '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"antiplatelet_review_record","within_days":365}]}',
  NULL, '{}', 0.03, true, 1,
  'CORE', 'STRUCTURED_ONLY', 365, 'BUNDLE_CBVD_CORE',
  'ELIGIBILITY_FALLBACK', false, true, false);

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('CBVD_STATIN_THERAPY', '脑卒中他汀治疗', 'PROCESS', 'CBVD', 'ROLLING',
  '{"interval_days":180}',
  '[{"field":"diagnosis","op":"contains","value":"CBVD"}]',
  '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"statin_therapy_record","within_days":365}]}',
  NULL, '{}', 0.03, true, 1,
  'CORE', 'STRUCTURED_ONLY', 365, 'BUNDLE_CBVD_CORE',
  'ELIGIBILITY_FALLBACK', false, true, false);

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('CBVD_LDL_CONTROL', '脑卒中LDL达标', 'OUTCOME', 'CBVD', 'ROLLING',
  '{"interval_days":180}',
  '[{"field":"diagnosis","op":"contains","value":"CBVD"}]',
  '{"conditions":[{"type":"LAB_VALUE","metric":"ldl","op":"<","value":1.8,"within_days":365}]}',
  NULL, '{}', 0.03, true, 1,
  'CORE', 'STRUCTURED_ONLY', 365, 'BUNDLE_CBVD_CORE',
  'ELIGIBILITY_FALLBACK', false, true, false);

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('CBVD_LIPID_ANNUAL', '脑卒中年度血脂检查', 'SCREENING', 'CBVD', 'CALENDAR',
  '{"period":"YEAR","interval_days":365}',
  '[{"field":"diagnosis","op":"contains","value":"CBVD"}]',
  '{"conditions":[{"type":"LAB_PRESENT","metric":"lipid_panel","within_days":365}]}',
  NULL, '{}', 0.03, true, 1,
  'IMPORTANT', 'STRUCTURED_ONLY', 365, 'BUNDLE_CBVD_CORE',
  'ELIGIBILITY_FALLBACK', false, true, false);
