-- =============================================================================
-- V44: BF-03 Phase 26-A — 规则拆分与新增
--      DM_RENAL_FUNC → deprecated（保留兼容壳）
--      新增 DM_KIDNEY_SCREEN_UACR / DM_KIDNEY_SCREEN_EGFR / HTN_NO_ACTIVE_ANTIHYP_TX
-- =============================================================================

-- ─── 1. DM_RENAL_FUNC 标记 deprecated ─────────────────────────────────────

UPDATE care_gap_defs SET deprecated = TRUE WHERE gap_code = 'DM_RENAL_FUNC';

-- ─── 2. 新增 DM_KIDNEY_SCREEN_UACR ───────────────────────────────────────

INSERT INTO care_gap_defs (
  gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, auto_actions_json,
  kpi_contribution, threshold_profile_code, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated,
  trigger_conditions_json)
VALUES (
  'DM_KIDNEY_SCREEN_UACR',
  '尿白蛋白/肌酐比检测(UACR)',
  'SCREENING', 'DM', 'CALENDAR',
  '{"period":"YEAR","interval_days":365,"overdue_threshold_days":30}',
  '[{"field":"diagnosis","op":"contains","value":"DM"}]',
  '[{"type":"LAB_RESULT_EXISTS","field":"last_urine_acr","within_days":365},{"type":"MANUAL_CLOSE"}]',
  '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_LAB_RECALL"}]',
  0.50, 'RENAL_GFR_MONITOR', TRUE, 1,
  'CORE', 'STRUCTURED_ONLY', 365, 'BUNDLE_DM_COMPLICATION_SCREEN',
  'ELIGIBILITY_FALLBACK', FALSE, TRUE, FALSE,
  NULL);

-- ─── 3. 新增 DM_KIDNEY_SCREEN_EGFR ───────────────────────────────────────

INSERT INTO care_gap_defs (
  gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, auto_actions_json,
  kpi_contribution, threshold_profile_code, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated,
  trigger_conditions_json)
VALUES (
  'DM_KIDNEY_SCREEN_EGFR',
  'eGFR/肌酐检测',
  'SCREENING', 'DM', 'CALENDAR',
  '{"period":"YEAR","interval_days":365,"overdue_threshold_days":30}',
  '[{"field":"diagnosis","op":"contains","value":"DM"}]',
  '[{"type":"LAB_RESULT_EXISTS","field":"last_gfr","within_days":365},{"type":"MANUAL_CLOSE"}]',
  '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_LAB_RECALL"}]',
  0.50, 'RENAL_GFR_MONITOR', TRUE, 1,
  'CORE', 'STRUCTURED_ONLY', 365, 'BUNDLE_DM_COMPLICATION_SCREEN',
  'ELIGIBILITY_FALLBACK', FALSE, TRUE, FALSE,
  NULL);

-- ─── 4. 新增 HTN_NO_ACTIVE_ANTIHYP_TX ────────────────────────────────────

INSERT INTO care_gap_defs (
  gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, auto_actions_json,
  kpi_contribution, threshold_profile_code, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated,
  trigger_conditions_json)
VALUES (
  'HTN_NO_ACTIVE_ANTIHYP_TX',
  '高血压确诊未用药',
  'PROCESS', 'HTN', 'ROLLING',
  '{"interval_days":90,"overdue_threshold_days":14}',
  '[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"last_antihyp_meds","op":"eq","value":""}]',
  '[{"type":"MED_RECORD_EXISTS","field":"last_antihyp_meds"},{"type":"MANUAL_CLOSE"}]',
  '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_MED_REVIEW"}]',
  0.80, NULL, TRUE, 1,
  'CORE', 'STRUCTURED_ONLY', NULL, 'BUNDLE_HTN_CORE',
  'ELIGIBILITY_FALLBACK', FALSE, TRUE, FALSE,
  NULL);
