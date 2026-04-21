-- Phase C Batch 1B: Event-driven CARE GAP infrastructure + 8 event rules
-- Adds structured ICD code + lab value columns to medical_visit_records
-- Adds 4 date columns for production readiness (demo uses visit_date as anchor)

-- 1. medical_visit_records schema extension
ALTER TABLE medical_visit_records ADD COLUMN icd_code VARCHAR(20);
ALTER TABLE medical_visit_records ADD COLUMN admit_date DATE;
ALTER TABLE medical_visit_records ADD COLUMN discharge_date DATE;
ALTER TABLE medical_visit_records ADD COLUMN event_date DATE;
ALTER TABLE medical_visit_records ADD COLUMN procedure_date DATE;
ALTER TABLE medical_visit_records ADD COLUMN lab_value DECIMAL(10,3);
ALTER TABLE medical_visit_records ADD COLUMN lab_unit VARCHAR(20);
ALTER TABLE medical_visit_records ADD COLUMN lab_reference_high DECIMAL(10,3);

-- 2. Indexes for event scanning
CREATE INDEX idx_mvr_persona_visit_type ON medical_visit_records(persona_key, visit_type, visit_date);
CREATE INDEX idx_mvr_persona_icd ON medical_visit_records(persona_key, icd_code, visit_date);

-- 3. Extend trigger_mode constraint to include EVENT_SCAN
-- MySQL 8.0.16+ and H2 both support DROP CONSTRAINT for named CHECK constraints
ALTER TABLE care_gap_defs DROP CONSTRAINT chk_trigger_mode;
ALTER TABLE care_gap_defs ADD CONSTRAINT chk_trigger_mode
  CHECK (trigger_mode IN ('ELIGIBILITY_FALLBACK','REAL_METRIC_TRIGGER','EVENT_SCAN'));

-- 4. 8 event-triggered care gap rules

INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode,
  schedule_json, eligibility_json, close_conditions_json, auto_actions_json,
  kpi_contribution, enabled, version,
  gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
  trigger_mode, orchestration_only, include_in_denominator, deprecated, trigger_conditions_json)
VALUES
-- POST_ACS_CARDIAC_REHAB: cardiac rehab referral within 14d of ACS discharge
('POST_ACS_CARDIAC_REHAB', 'ACS后心脏康复转介', 'PROCESS', 'CHD', 'EVENT_TRIGGERED',
 '{"triggerEvent":"ACS_DISCHARGE","eventFilter":{"visit_type":["inpatient"],"icd_prefix":["I20","I21","I22","I23","I24","I25"]},"lookback_days":365,"delay_days":14,"interval_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"CHD"}]',
 '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"cardiac_rehab_referral","within_days":30}]}',
 '{}', 1.5, true, 1,
 'CORE', 'STRUCTURED_OR_VERIFIED_DOC', 30, 'BUNDLE_CHD_CORE',
 'EVENT_SCAN', false, true, false, NULL),

-- POST_ACS_LIPID_RECHECK_4_8W: lipid recheck 4-8 weeks post-ACS
('POST_ACS_LIPID_RECHECK_4_8W', 'ACS后血脂复查(4-8周)', 'SCREENING', 'CHD', 'EVENT_TRIGGERED',
 '{"triggerEvent":"ACS_DISCHARGE","eventFilter":{"visit_type":["inpatient"],"icd_prefix":["I20","I21","I22","I23","I24","I25"]},"lookback_days":365,"delay_days":28,"interval_days":56}',
 '[{"field":"diagnosis","op":"contains","value":"CHD"}]',
 '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"lipid_panel","within_days":56}]}',
 '{}', 1.2, true, 1,
 'CORE', 'STRUCTURED_ONLY', 56, 'BUNDLE_CHD_CORE',
 'EVENT_SCAN', false, true, false, NULL),

-- HF_POST_DISCHARGE_30D: follow-up within 30d of HF hospitalization
('HF_POST_DISCHARGE_30D', 'HF出院30天随访', 'PROCESS', 'HF', 'EVENT_TRIGGERED',
 '{"triggerEvent":"HF_DISCHARGE","eventFilter":{"visit_type":["inpatient"],"icd_prefix":["I50"]},"lookback_days":365,"delay_days":30,"interval_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"HF"}]',
 '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"hf_discharge_followup","within_days":30}]}',
 '{}', 1.5, true, 1,
 'CORE', 'STRUCTURED_OR_VERIFIED_DOC', 30, 'BUNDLE_HF_CORE',
 'EVENT_SCAN', false, true, false, NULL),

-- AF_POST_EVENT_FOLLOWUP: follow-up within 14d of AF acute event
('AF_POST_EVENT_FOLLOWUP', 'AF急性事件后随访', 'PROCESS', 'AF', 'EVENT_TRIGGERED',
 '{"triggerEvent":"AF_ACUTE_EVENT","eventFilter":{"visit_type":["emergency","inpatient"],"icd_prefix":["I48"]},"lookback_days":365,"delay_days":14,"interval_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"AF"}]',
 '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"af_event_followup","within_days":30}]}',
 '{}', 1.0, true, 1,
 'IMPORTANT', 'STRUCTURED_OR_VERIFIED_DOC', 30, 'BUNDLE_AF_CORE',
 'EVENT_SCAN', false, true, false, NULL),

-- CREATININE_ABNORMAL_REPEAT: repeat creatinine within 14d of abnormal result
('CREATININE_ABNORMAL_REPEAT', 'CKD肌酐异常复检', 'SCREENING', 'CKD', 'EVENT_TRIGGERED',
 '{"triggerEvent":"ABNORMAL_LAB","eventFilter":{"visit_type":["lab_result"],"icd_prefix":["R79.0"],"lab_threshold":{"field":"creatinine","op":"gt","value":1.5}},"lookback_days":90,"delay_days":14,"interval_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"CKD"}]',
 '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"creatinine","within_days":14}]}',
 '{}', 1.0, true, 1,
 'IMPORTANT', 'STRUCTURED_ONLY', 14, 'BUNDLE_CKD_CORE',
 'EVENT_SCAN', false, true, false, NULL),

-- HYPERKALEMIA_72H_ACTION: action within 72h of hyperkalemia
('HYPERKALEMIA_72H_ACTION', 'CKD高钾紧急处置', 'PROCESS', 'CKD', 'EVENT_TRIGGERED',
 '{"triggerEvent":"CRITICAL_LAB","eventFilter":{"visit_type":["lab_result"],"icd_prefix":["E87.5"],"lab_threshold":{"field":"potassium","op":"gt","value":5.5}},"lookback_days":30,"delay_days":3,"interval_days":3}',
 '[{"field":"diagnosis","op":"contains","value":"CKD"}]',
 '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"hyperkalemia_action_record","within_days":3}]}',
 '{}', 1.5, true, 1,
 'CORE', 'STRUCTURED_ONLY', 3, 'BUNDLE_CKD_CORE',
 'EVENT_SCAN', false, true, false, NULL),

-- COPD_POST_EXAC_FOLLOWUP: follow-up within 14d of COPD exacerbation
('COPD_POST_EXAC_FOLLOWUP', 'COPD急性加重后随访', 'PROCESS', 'COPD', 'EVENT_TRIGGERED',
 '{"triggerEvent":"COPD_EXACERBATION","eventFilter":{"visit_type":["emergency","inpatient"],"icd_prefix":["J44"]},"lookback_days":365,"delay_days":14,"interval_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"COPD"}]',
 '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"copd_exac_followup","within_days":30}]}',
 '{}', 1.5, true, 1,
 'CORE', 'STRUCTURED_OR_VERIFIED_DOC', 30, 'BUNDLE_COPD_CORE',
 'EVENT_SCAN', false, true, false, NULL),

-- ASTHMA_POST_ED_FOLLOWUP: follow-up within 14d of asthma ER visit
('ASTHMA_POST_ED_FOLLOWUP', 'ASTHMA急诊后随访', 'PROCESS', 'ASTHMA', 'EVENT_TRIGGERED',
 '{"triggerEvent":"ASTHMA_ER","eventFilter":{"visit_type":["emergency"],"icd_prefix":["J45","J46"]},"lookback_days":365,"delay_days":14,"interval_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"ASTHMA"}]',
 '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"asthma_ed_followup","within_days":30}]}',
 '{}', 1.2, true, 1,
 'CORE', 'STRUCTURED_OR_VERIFIED_DOC', 30, 'BUNDLE_ASTHMA_CORE',
 'EVENT_SCAN', false, true, false, NULL);
