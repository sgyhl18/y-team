-- ============================================================
-- V46: Phase C Batch 1A — 16 Static Chronic Disease Rules
-- CHD/ASCVD(4) + HF(3) + AF(2) + CKD(3) + COPD(3) + Asthma(1)
-- ============================================================

-- ── CHD/ASCVD (4 rules) ──

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('ASCVD_LIPID_ANNUAL', '冠心病年度血脂检查', 'SCREENING', 'CHD', 'CALENDAR',
  '{"period":"YEAR","interval_days":365}',
  '[{"field":"diagnosis","op":"contains","value":"CHD"}]',
  '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"lipid_panel","within_days":365}]}',
  NULL, '{}', 0.03, true, 1,
  'IMPORTANT', 'STRUCTURED_ONLY', 365, 'BUNDLE_CHD_CORE',
  'ELIGIBILITY_FALLBACK', false, true, false);

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('ASCVD_LDL_CONTROL', '冠心病LDL达标', 'OUTCOME', 'CHD', 'ROLLING',
  '{"interval_days":180}',
  '[{"field":"diagnosis","op":"contains","value":"CHD"}]',
  '{"conditions":[{"type":"THRESHOLD_MET","profile":"ASCVD_LDL_TARGET"}]}',
  '{"metric":"ldl_c","op":"gte","value":1.8}',
  '{}', 0.05, true, 1,
  'CORE', 'STRUCTURED_ONLY', 180, 'BUNDLE_CHD_CORE',
  'ELIGIBILITY_FALLBACK', false, true, false);

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('ASCVD_STATIN_THERAPY', '冠心病他汀治疗', 'PROCESS', 'CHD', 'ROLLING',
  '{"interval_days":90}',
  '[{"field":"diagnosis","op":"contains","value":"CHD"}]',
  '{"conditions":[{"type":"MED_RECORD_EXISTS","field":"statin_record"}]}',
  NULL, '{}', 0.04, true, 1,
  'CORE', 'STRUCTURED_ONLY', NULL, 'BUNDLE_CHD_CORE',
  'ELIGIBILITY_FALLBACK', false, true, false);

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('ASCVD_ANTIPLATELET_REVIEW', '冠心病抗血小板方案复核', 'PROCESS', 'CHD', 'ROLLING',
  '{"interval_days":180}',
  '[{"field":"diagnosis","op":"contains","value":"CHD"}]',
  '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"antiplatelet_review_record","within_days":365}]}',
  NULL, '{}', 0.03, true, 1,
  'CORE', 'STRUCTURED_ONLY', 365, 'BUNDLE_CHD_CORE',
  'ELIGIBILITY_FALLBACK', false, true, false);

-- ── HF (3 rules — RASI/BB downgraded to REVIEW) ──

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('HF_ANNUAL_REVIEW', '心衰年度复查', 'PROCESS', 'HF', 'CALENDAR',
  '{"period":"YEAR","interval_days":365}',
  '[{"field":"diagnosis","op":"contains","value":"HF"}]',
  '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"hf_annual_review_record","within_days":365}]}',
  NULL, '{}', 0.03, true, 1,
  'IMPORTANT', 'STRUCTURED_OR_VERIFIED_DOC', 365, 'BUNDLE_HF_CORE',
  'ELIGIBILITY_FALLBACK', false, true, false);

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('HF_RASI_REVIEW', '心衰RASI用药复核', 'PROCESS', 'HF', 'ROLLING',
  '{"interval_days":180}',
  '[{"field":"diagnosis","op":"contains","value":"HF"}]',
  '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"hf_rasi_review_record","within_days":365}]}',
  NULL, '{}', 0.03, true, 1,
  'CORE', 'STRUCTURED_ONLY', 365, 'BUNDLE_HF_CORE',
  'ELIGIBILITY_FALLBACK', false, true, false);

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('HF_BB_REVIEW', '心衰BB用药复核', 'PROCESS', 'HF', 'ROLLING',
  '{"interval_days":180}',
  '[{"field":"diagnosis","op":"contains","value":"HF"}]',
  '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"hf_bb_review_record","within_days":365}]}',
  NULL, '{}', 0.03, true, 1,
  'CORE', 'STRUCTURED_ONLY', 365, 'BUNDLE_HF_CORE',
  'ELIGIBILITY_FALLBACK', false, true, false);

-- ── AF (2 rules — ANTICOAG downgraded to REVIEW) ──

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('AF_ANNUAL_REVIEW', '房颤年度复查', 'PROCESS', 'AF', 'CALENDAR',
  '{"period":"YEAR","interval_days":365}',
  '[{"field":"diagnosis","op":"contains","value":"AF"}]',
  '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"af_annual_review_record","within_days":365}]}',
  NULL, '{}', 0.03, true, 1,
  'IMPORTANT', 'STRUCTURED_OR_VERIFIED_DOC', 365, 'BUNDLE_AF_CORE',
  'ELIGIBILITY_FALLBACK', false, true, false);

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('AF_ANTICOAG_REVIEW', '房颤抗凝策略复核', 'PROCESS', 'AF', 'ROLLING',
  '{"interval_days":180}',
  '[{"field":"diagnosis","op":"contains","value":"AF"}]',
  '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"af_anticoag_review_record","within_days":365}]}',
  NULL, '{}', 0.03, true, 1,
  'CORE', 'STRUCTURED_ONLY', 365, 'BUNDLE_AF_CORE',
  'ELIGIBILITY_FALLBACK', false, true, false);

-- ── CKD (3 rules) ──

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('CKD_ANNUAL_REVIEW', '慢性肾病年度复查', 'PROCESS', 'CKD', 'CALENDAR',
  '{"period":"YEAR","interval_days":365}',
  '[{"field":"diagnosis","op":"contains","value":"CKD"}]',
  '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"ckd_annual_review_record","within_days":365}]}',
  NULL, '{}', 0.03, true, 1,
  'IMPORTANT', 'STRUCTURED_OR_VERIFIED_DOC', 365, 'BUNDLE_CKD_CORE',
  'ELIGIBILITY_FALLBACK', false, true, false);

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('CKD_EGFR_ANNUAL', '慢性肾病eGFR年度检测', 'SCREENING', 'CKD', 'CALENDAR',
  '{"period":"YEAR","interval_days":365}',
  '[{"field":"diagnosis","op":"contains","value":"CKD"}]',
  '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"eGFR","within_days":365}]}',
  NULL, '{}', 0.03, true, 1,
  'CORE', 'STRUCTURED_ONLY', 365, 'BUNDLE_CKD_CORE',
  'ELIGIBILITY_FALLBACK', false, true, false);

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('CKD_ALBUMINURIA_ANNUAL', '慢性肾病白蛋白尿年度检测', 'SCREENING', 'CKD', 'CALENDAR',
  '{"period":"YEAR","interval_days":365}',
  '[{"field":"diagnosis","op":"contains","value":"CKD"}]',
  '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"uacr","within_days":365}]}',
  NULL, '{}', 0.03, true, 1,
  'CORE', 'STRUCTURED_ONLY', 365, 'BUNDLE_CKD_CORE',
  'ELIGIBILITY_FALLBACK', false, true, false);

-- ── COPD (3 rules) ──

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('COPD_ANNUAL_REVIEW', '慢阻肺年度复查', 'PROCESS', 'COPD', 'CALENDAR',
  '{"period":"YEAR","interval_days":365}',
  '[{"field":"diagnosis","op":"contains","value":"COPD"}]',
  '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"copd_annual_review_record","within_days":365}]}',
  NULL, '{}', 0.03, true, 1,
  'IMPORTANT', 'STRUCTURED_OR_VERIFIED_DOC', 365, 'BUNDLE_COPD_CORE',
  'ELIGIBILITY_FALLBACK', false, true, false);

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('COPD_SPIROMETRY_2Y', '慢阻肺肺功能检测(2年)', 'SCREENING', 'COPD', 'CALENDAR',
  '{"period":"YEAR","interval_days":730}',
  '[{"field":"diagnosis","op":"contains","value":"COPD"}]',
  '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"spirometry","within_days":730}]}',
  NULL, '{}', 0.03, true, 1,
  'IMPORTANT', 'STRUCTURED_ONLY', 730, 'BUNDLE_COPD_CORE',
  'ELIGIBILITY_FALLBACK', false, true, false);

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('COPD_INHALER_ADHERENCE', '慢阻肺吸入剂依从性', 'PROCESS', 'COPD', 'ROLLING',
  '{"interval_days":90}',
  '[{"field":"diagnosis","op":"contains","value":"COPD"}]',
  '{"conditions":[{"type":"PDC_THRESHOLD_MET","field":"copd_inhaler_pdc","op":"gte","value":80}]}',
  NULL, '{}', 0.03, true, 1,
  'IMPORTANT', 'STRUCTURED_ONLY', NULL, 'BUNDLE_COPD_CORE',
  'ELIGIBILITY_FALLBACK', false, true, false);

-- ── Asthma (1 rule) ──

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, trigger_conditions_json,
  auto_actions_json, kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated)
VALUES ('ASTHMA_ANNUAL_REVIEW', '哮喘年度复查', 'PROCESS', 'ASTHMA', 'CALENDAR',
  '{"period":"YEAR","interval_days":365}',
  '[{"field":"diagnosis","op":"contains","value":"ASTHMA"}]',
  '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"asthma_annual_review_record","within_days":365}]}',
  NULL, '{}', 0.03, true, 1,
  'IMPORTANT', 'STRUCTURED_OR_VERIFIED_DOC', 365, 'BUNDLE_ASTHMA_CORE',
  'ELIGIBILITY_FALLBACK', false, true, false);
