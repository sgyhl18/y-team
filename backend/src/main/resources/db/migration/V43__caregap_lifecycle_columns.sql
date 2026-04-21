-- =============================================================================
-- V43: BF-03 Phase 26-A — Care Gap 全生命周期元数据列
--      gap_tier / evidence_mode / evidence_validity_days / bundle_group_code
--      trigger_mode / orchestration_only / include_in_denominator / deprecated
--      trigger_conditions_json + close_conditions_json 精确回填
--      索引优化
-- =============================================================================

-- ─── 1. care_gap_defs 加列 ──────────────────────────────────────────────────

ALTER TABLE care_gap_defs ADD COLUMN gap_tier VARCHAR(20) COMMENT 'CORE / IMPORTANT / MONITOR';
ALTER TABLE care_gap_defs ADD COLUMN evidence_mode VARCHAR(40) COMMENT '证据接受模式';
ALTER TABLE care_gap_defs ADD COLUMN evidence_validity_days INT COMMENT '证据有效天数';
ALTER TABLE care_gap_defs ADD COLUMN bundle_group_code VARCHAR(40) COMMENT '所属 Bundle 分组';
ALTER TABLE care_gap_defs ADD COLUMN trigger_mode VARCHAR(30) DEFAULT 'ELIGIBILITY_FALLBACK' COMMENT 'ELIGIBILITY_FALLBACK / REAL_METRIC_TRIGGER';
ALTER TABLE care_gap_defs ADD COLUMN orchestration_only BOOLEAN DEFAULT FALSE COMMENT '编排信号规则，不创建独立实例';
ALTER TABLE care_gap_defs ADD COLUMN include_in_denominator BOOLEAN DEFAULT TRUE COMMENT '是否计入 gap 分母';
ALTER TABLE care_gap_defs ADD COLUMN deprecated BOOLEAN DEFAULT FALSE COMMENT '废弃标记，不再创建新实例';
ALTER TABLE care_gap_defs ADD COLUMN trigger_conditions_json TEXT COMMENT 'OUTCOME 规则的触发条件配置';

-- ─── 2. 回填 gap_tier ──────────────────────────────────────────────────────

-- CORE (10)
UPDATE care_gap_defs SET gap_tier = 'CORE' WHERE gap_code IN (
  'HTN_BP_CTRL','HTN_BP_MEAS_Q3','HTN_ANTIHYP_REVIEW','HTN_ANTIHYP_ADHERE',
  'DM_HBA1C_CTRL','DM_HBA1C_Q3','DM_MED_ADHERE','DM_EYE_EXAM',
  'DM_RENAL_FUNC','COMBO_CHRONIC_MGMT');

-- IMPORTANT (7)
UPDATE care_gap_defs SET gap_tier = 'IMPORTANT' WHERE gap_code IN (
  'HTN_RENAL_MONITOR','HTN_CARDIO_RISK','DM_LDL_CTRL','DM_BP_CTRL',
  'DM_FOOT_EXAM','DM_INSULIN_REVIEW','COMBO_CLOSURE_POST_REF');

-- MONITOR (9)
UPDATE care_gap_defs SET gap_tier = 'MONITOR' WHERE gap_code IN (
  'HTN_LIFESTYLE','HTN_DIET_ASSESS','HTN_SMOKE_SCREEN',
  'DM_DIET_COUNSEL','DM_EXERCISE','DM_EDU',
  'HTN_BP_MEAS_Q1','DM_HBA1C_Q1','DM_FPG_MEAS');

-- ─── 3. 回填 evidence_mode ─────────────────────────────────────────────────

UPDATE care_gap_defs SET evidence_mode = 'STRUCTURED_ONLY' WHERE gap_code IN (
  'HTN_BP_CTRL','HTN_BP_MEAS_Q3','HTN_BP_MEAS_Q1','HTN_ANTIHYP_ADHERE',
  'DM_HBA1C_CTRL','DM_HBA1C_Q3','DM_HBA1C_Q1','DM_FPG_MEAS',
  'DM_MED_ADHERE','DM_LDL_CTRL','DM_BP_CTRL','DM_RENAL_FUNC',
  'HTN_RENAL_MONITOR','DM_INSULIN_REVIEW','HTN_ANTIHYP_REVIEW');

UPDATE care_gap_defs SET evidence_mode = 'STRUCTURED_OR_VERIFIED_DOC' WHERE gap_code IN (
  'DM_EYE_EXAM','HTN_CARDIO_RISK','COMBO_CLOSURE_POST_REF');

UPDATE care_gap_defs SET evidence_mode = 'ANY_VERIFIED_EVIDENCE' WHERE gap_code IN (
  'HTN_LIFESTYLE','HTN_DIET_ASSESS','HTN_SMOKE_SCREEN',
  'DM_DIET_COUNSEL','DM_EXERCISE','DM_EDU',
  'DM_FOOT_EXAM','COMBO_CHRONIC_MGMT');

-- ─── 4. 回填 evidence_validity_days ────────────────────────────────────────

-- 季度监测 = 90 天
UPDATE care_gap_defs SET evidence_validity_days = 90 WHERE gap_code IN (
  'HTN_BP_MEAS_Q3','DM_HBA1C_Q3','DM_FPG_MEAS');

-- 年度筛查/教育 = 365 天
UPDATE care_gap_defs SET evidence_validity_days = 365 WHERE gap_code IN (
  'HTN_BP_MEAS_Q1','DM_HBA1C_Q1','HTN_LIFESTYLE','HTN_DIET_ASSESS',
  'HTN_SMOKE_SCREEN','HTN_RENAL_MONITOR','HTN_CARDIO_RISK',
  'DM_EYE_EXAM','DM_FOOT_EXAM','DM_RENAL_FUNC',
  'DM_DIET_COUNSEL','DM_EXERCISE','DM_EDU');

-- OUTCOME 达标 = 180 天
UPDATE care_gap_defs SET evidence_validity_days = 180 WHERE gap_code IN (
  'DM_HBA1C_CTRL','DM_LDL_CTRL','DM_BP_CTRL','HTN_BP_CTRL');

-- 持续性规则无固定有效期（NULL）：HTN_ANTIHYP_REVIEW, HTN_ANTIHYP_ADHERE,
-- DM_MED_ADHERE, DM_INSULIN_REVIEW, COMBO_CHRONIC_MGMT, COMBO_CLOSURE_POST_REF

-- ─── 5. 回填 bundle_group_code ─────────────────────────────────────────────

UPDATE care_gap_defs SET bundle_group_code = 'BUNDLE_HTN_CORE' WHERE gap_code IN (
  'HTN_BP_CTRL','HTN_BP_MEAS_Q3','HTN_ANTIHYP_REVIEW','HTN_ANTIHYP_ADHERE',
  'HTN_BP_MEAS_Q1','HTN_RENAL_MONITOR','HTN_CARDIO_RISK',
  'HTN_LIFESTYLE','HTN_DIET_ASSESS','HTN_SMOKE_SCREEN');

UPDATE care_gap_defs SET bundle_group_code = 'BUNDLE_DM_MONITORING' WHERE gap_code IN (
  'DM_HBA1C_CTRL','DM_HBA1C_Q3','DM_FPG_MEAS','DM_LDL_CTRL','DM_BP_CTRL',
  'DM_MED_ADHERE','DM_HBA1C_Q1','DM_INSULIN_REVIEW');

UPDATE care_gap_defs SET bundle_group_code = 'BUNDLE_DM_COMPLICATION_SCREEN' WHERE gap_code IN (
  'DM_FOOT_EXAM','DM_EYE_EXAM','DM_RENAL_FUNC');

UPDATE care_gap_defs SET bundle_group_code = 'BUNDLE_DM_LIFESTYLE' WHERE gap_code IN (
  'DM_DIET_COUNSEL','DM_EXERCISE','DM_EDU');

UPDATE care_gap_defs SET bundle_group_code = 'BUNDLE_HTN_DM_COMBO'
  WHERE gap_code = 'COMBO_CHRONIC_MGMT';

UPDATE care_gap_defs SET bundle_group_code = 'BUNDLE_REFERRAL_CLOSURE'
  WHERE gap_code = 'COMBO_CLOSURE_POST_REF';

-- ─── 6. COMBO 规则标记为编排信号 ───────────────────────────────────────────

UPDATE care_gap_defs SET orchestration_only = TRUE, include_in_denominator = FALSE
  WHERE gap_code IN ('COMBO_CHRONIC_MGMT','COMBO_CLOSURE_POST_REF');

-- ─── 7. OUTCOME trigger 条件配置 ──────────────────────────────────────────

UPDATE care_gap_defs SET trigger_conditions_json =
  '{"metric":"systolic_bp","op":"gte","value":140,"or":{"metric":"diastolic_bp","op":"gte","value":90}}'
  WHERE gap_code = 'HTN_BP_CTRL';

UPDATE care_gap_defs SET trigger_conditions_json =
  '{"metric":"hba1c","op":"gte","value":7.0}'
  WHERE gap_code = 'DM_HBA1C_CTRL';

UPDATE care_gap_defs SET trigger_conditions_json =
  '{"metric":"ldl_c","op":"gte","value":2.6,"note":"risk-stratified, use threshold_profile for personalized target"}'
  WHERE gap_code = 'DM_LDL_CTRL';

UPDATE care_gap_defs SET trigger_conditions_json =
  '{"metric":"systolic_bp","op":"gte","value":130,"or":{"metric":"diastolic_bp","op":"gte","value":80},"note":"DM patient BP target stricter than general HTN"}'
  WHERE gap_code = 'DM_BP_CTRL';

-- ─── 8. close_conditions_json 精确回填 ────────────────────────────────────
-- V25 已有 close_conditions_json 但格式不一致或不精确，此处覆盖为标准化格式

-- OUTCOME 类 → THRESHOLD_MET
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"THRESHOLD_MET","profile":"BP_CONTROL_DEFAULT"},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'HTN_BP_CTRL';
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"THRESHOLD_MET","profile":"DM_HBA1C_STANDARD"},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'DM_HBA1C_CTRL';
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"THRESHOLD_MET","profile":"DM_LDL_STANDARD"},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'DM_LDL_CTRL';
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"THRESHOLD_MET","profile":"BP_CONTROL_DM"},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'DM_BP_CTRL';

-- SCREENING 类 → LAB_RESULT_EXISTS
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"LAB_RESULT_EXISTS","field":"last_bp_systolic","within_days":90},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'HTN_BP_MEAS_Q3';
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"LAB_RESULT_EXISTS","field":"last_bp_systolic","within_days":365},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'HTN_BP_MEAS_Q1';
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"LAB_RESULT_EXISTS","field":"last_hba1c","within_days":90},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'DM_HBA1C_Q3';
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"LAB_RESULT_EXISTS","field":"last_hba1c","within_days":365},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'DM_HBA1C_Q1';
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"LAB_RESULT_EXISTS","field":"last_fpg","within_days":30},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'DM_FPG_MEAS';
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"LAB_RESULT_EXISTS","field":"last_creatinine","within_days":365},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'HTN_RENAL_MONITOR';
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"LAB_RESULT_EXISTS","field":"last_urine_acr","within_days":365},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'DM_RENAL_FUNC';
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"LAB_RESULT_EXISTS","field":"eye_exam_date","within_days":365},{"type":"DOC_UPLOADED","doc_type":"eye_exam_report"},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'DM_EYE_EXAM';

-- PROCESS 用药类 → MED_RECORD_EXISTS / PDC_THRESHOLD_MET
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"MED_RECORD_EXISTS","field":"med_review_date","within_days":180},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'HTN_ANTIHYP_REVIEW';
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"PDC_THRESHOLD_MET","field":"antihyp_adherence","value":"good"},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'HTN_ANTIHYP_ADHERE';
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"PDC_THRESHOLD_MET","field":"dm_med_adherence","value":"good"},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'DM_MED_ADHERE';
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"MED_RECORD_EXISTS","field":"insulin_review_date","within_days":90},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'DM_INSULIN_REVIEW';

-- PROCESS 教育/表单类 → FORM_FIELD_PRESENT
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"FORM_FIELD_PRESENT","field":"lifestyle_counsel_date","within_days":365},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'HTN_LIFESTYLE';
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"FORM_FIELD_PRESENT","field":"diet_assess_date","within_days":365},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'HTN_DIET_ASSESS';
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"FORM_FIELD_PRESENT","field":"smoking_status","within_days":365},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'HTN_SMOKE_SCREEN';
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"FORM_FIELD_PRESENT","field":"cardio_risk_date","within_days":365},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'HTN_CARDIO_RISK';
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"FORM_FIELD_PRESENT","field":"foot_exam_date","within_days":365},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'DM_FOOT_EXAM';
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"FORM_FIELD_PRESENT","field":"diet_assess_date","within_days":180},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'DM_DIET_COUNSEL';
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"FORM_FIELD_PRESENT","field":"exercise_counsel_date","within_days":90},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'DM_EXERCISE';
UPDATE care_gap_defs SET close_conditions_json =
  '[{"type":"FORM_FIELD_PRESENT","field":"dm_edu_date","within_days":365},{"type":"MANUAL_CLOSE"}]'
  WHERE gap_code = 'DM_EDU';

-- ─── 9. NOT NULL 约束 + CHECK ─────────────────────────────────────────────

ALTER TABLE care_gap_defs MODIFY COLUMN gap_tier VARCHAR(20) NOT NULL COMMENT 'CORE / IMPORTANT / MONITOR';

ALTER TABLE care_gap_defs ADD CONSTRAINT chk_gap_tier
  CHECK (gap_tier IN ('CORE','IMPORTANT','MONITOR'));

ALTER TABLE care_gap_defs ADD CONSTRAINT chk_evidence_mode
  CHECK (evidence_mode IS NULL OR evidence_mode IN ('STRUCTURED_ONLY','STRUCTURED_OR_VERIFIED_DOC','ANY_VERIFIED_EVIDENCE'));

ALTER TABLE care_gap_defs ADD CONSTRAINT chk_trigger_mode
  CHECK (trigger_mode IN ('ELIGIBILITY_FALLBACK','REAL_METRIC_TRIGGER'));

-- ─── 10. 索引优化 ────────────────────────────────────────────────────────

CREATE INDEX idx_cgi_status_due ON care_gap_instances(status, due_date);
CREATE INDEX idx_cgi_persona_status ON care_gap_instances(persona_key, status);
