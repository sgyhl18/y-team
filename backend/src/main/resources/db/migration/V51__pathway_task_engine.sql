-- ============================================================
-- V51: Pathway Task Generation Engine
--   1. Add 7 columns to profile_tasks for dynamic generation
--   2. Add condition_json to service_recommendation_rules
--   3. Add query method support for profile_tasks dedup
--   4. 8 bf05_* test personas
-- ============================================================

-- ── 1. profile_tasks: new columns for dynamic task generation ──────────
ALTER TABLE profile_tasks
  ADD COLUMN pathway_enrollment_id BIGINT       NULL COMMENT 'FK → pathway_enrollment.id';

ALTER TABLE profile_tasks
  ADD COLUMN task_template_id      BIGINT       NULL COMMENT 'FK → pathway_health_tasks.id';

ALTER TABLE profile_tasks
  ADD COLUMN care_gap_instance_id  BIGINT       NULL COMMENT 'FK → care_gap_instance.id (optional)';

ALTER TABLE profile_tasks
  ADD COLUMN stage_code            VARCHAR(50)  NULL COMMENT 'Pathway stage at generation time';

ALTER TABLE profile_tasks
  ADD COLUMN generation_source     VARCHAR(30)  NULL COMMENT 'PATHWAY/COMBO_PATHWAY/HEALTHY_BASE/MANUAL';

ALTER TABLE profile_tasks
  ADD COLUMN task_semantic_type    VARCHAR(30)  NULL COMMENT 'MONITORING/FOLLOWUP/EDUCATION/ADHERENCE/SCREENING/LAB/EXERCISE';

ALTER TABLE profile_tasks
  ADD COLUMN triggers_recalc       VARCHAR(20)  NOT NULL DEFAULT 'NONE' COMMENT 'NONE/FULL_H_RECALC';

-- ── 2. service_recommendation_rules: structured condition ──────────────
ALTER TABLE service_recommendation_rules
  ADD COLUMN condition_json TEXT NULL COMMENT 'Structured filter: requires_layer/requires_disease/excludes_layer/excludes_disease';

-- Backfill condition_json for layer/disease-relevant rules
-- 慢病复查 rules → require L2+
UPDATE service_recommendation_rules
  SET condition_json = '{"requires_layer":["L2","L3","L4","L5"]}'
  WHERE trigger_scenario = '慢病复查';

-- 长护评估 rules → require L5
UPDATE service_recommendation_rules
  SET condition_json = '{"requires_layer":["L5"]}'
  WHERE trigger_scenario = '长护评估';

-- 住院 rules → require L3+
UPDATE service_recommendation_rules
  SET condition_json = '{"requires_layer":["L3","L4","L5"]}'
  WHERE trigger_scenario = '住院';

-- 出院 rules → require L3+
UPDATE service_recommendation_rules
  SET condition_json = '{"requires_layer":["L3","L4","L5"]}'
  WHERE trigger_scenario = '出院';

-- 挂号预约, 报告异常, 体检异常 → null (global, shown to all)

-- ── 3. 8 bf05_* test personas ─────────────────────────────────────────

-- bf05_htn_stable: HTN L2, well-controlled → PW_HTN_STABLE
INSERT IGNORE INTO health_profiles (persona_key, name, gender, birth_date, phone, insurance_type, insurance_id)
  VALUES ('bf05_htn_stable', 'BF05高血压稳定', 'M', '1962-03-15', '13900050001', 'EMPLOYEE', 'YB050001');
INSERT INTO chronic_diseases (persona_key, disease_name, icd_code, severity, description, system_category) VALUES
  ('bf05_htn_stable', '高血压', 'I10', 'mild', 'BF05高血压稳定', '循环系统');
INSERT INTO vital_measurements (persona_key, metric_type, value1, value2, unit, measured_at) VALUES
  ('bf05_htn_stable', 'blood_pressure', 128, 82, 'mmHg', CURRENT_TIMESTAMP);
INSERT INTO medication_records (persona_key, drug_name, icd_code, start_date, end_date, days_supply, days_covered) VALUES
  ('bf05_htn_stable', '氨氯地平', 'I10', '2025-01-01', '2025-12-31', 365, 330);

-- bf05_dm_intensified: DM L3, poorly controlled → PW_DM_INTENSIFIED
INSERT IGNORE INTO health_profiles (persona_key, name, gender, birth_date, phone, insurance_type, insurance_id)
  VALUES ('bf05_dm_intensified', 'BF05糖尿病强化', 'F', '1958-07-22', '13900050002', 'RESIDENT', 'YB050002');
INSERT INTO chronic_diseases (persona_key, disease_name, icd_code, severity, description, system_category) VALUES
  ('bf05_dm_intensified', '2型糖尿病', 'E11', 'moderate', 'BF05糖尿病强化', '内分泌系统');
INSERT INTO vital_measurements (persona_key, metric_type, value1, value2, unit, measured_at) VALUES
  ('bf05_dm_intensified', 'blood_glucose', 9.2, NULL, 'mmol/L', CURRENT_TIMESTAMP);
INSERT INTO medication_records (persona_key, drug_name, icd_code, start_date, end_date, days_supply, days_covered) VALUES
  ('bf05_dm_intensified', '二甲双胍', 'E11', '2025-01-01', '2025-12-31', 365, 110);

-- bf05_combo: HTN+DM L3 → COMBO scenario
INSERT IGNORE INTO health_profiles (persona_key, name, gender, birth_date, phone, insurance_type, insurance_id)
  VALUES ('bf05_combo', 'BF05三高复合', 'M', '1960-11-05', '13900050003', 'EMPLOYEE', 'YB050003');
INSERT INTO chronic_diseases (persona_key, disease_name, icd_code, severity, description, system_category) VALUES
  ('bf05_combo', '高血压', 'I10', 'moderate', 'BF05三高复合-高血压', '循环系统'),
  ('bf05_combo', '2型糖尿病', 'E11', 'moderate', 'BF05三高复合-糖尿病', '内分泌系统');

-- bf05_healthy: healthy L0, no diseases
INSERT IGNORE INTO health_profiles (persona_key, name, gender, birth_date, phone, insurance_type, insurance_id)
  VALUES ('bf05_healthy', 'BF05健康人', 'F', '1990-05-20', '13900050004', 'EMPLOYEE', 'YB050004');

-- bf05_enrolled: HTN L2, just enrolled (no clinical data → stays ENROLLED)
INSERT IGNORE INTO health_profiles (persona_key, name, gender, birth_date, phone, insurance_type, insurance_id)
  VALUES ('bf05_enrolled', 'BF05刚入组', 'M', '1965-02-28', '13900050005', 'RESIDENT', 'YB050005');
INSERT INTO chronic_diseases (persona_key, disease_name, icd_code, severity, description, system_category) VALUES
  ('bf05_enrolled', '高血压', 'I10', 'mild', 'BF05刚入组', '循环系统');

-- bf05_complete: HTN L2, will have a task pre-completed for testing
INSERT IGNORE INTO health_profiles (persona_key, name, gender, birth_date, phone, insurance_type, insurance_id)
  VALUES ('bf05_complete', 'BF05已完成任务', 'F', '1968-04-10', '13900050006', 'EMPLOYEE', 'YB050006');
INSERT INTO chronic_diseases (persona_key, disease_name, icd_code, severity, description, system_category) VALUES
  ('bf05_complete', '高血压', 'I10', 'mild', 'BF05已完成任务', '循环系统');
INSERT INTO vital_measurements (persona_key, metric_type, value1, value2, unit, measured_at) VALUES
  ('bf05_complete', 'blood_pressure', 132, 84, 'mmHg', CURRENT_TIMESTAMP);
INSERT INTO medication_records (persona_key, drug_name, icd_code, start_date, end_date, days_supply, days_covered) VALUES
  ('bf05_complete', '缬沙坦', 'I10', '2025-01-01', '2025-12-31', 365, 328);

-- bf05_with_gap: HTN L3, has a DUE gap (education type → can be directly closed)
INSERT IGNORE INTO health_profiles (persona_key, name, gender, birth_date, phone, insurance_type, insurance_id)
  VALUES ('bf05_with_gap', 'BF05有缺口', 'M', '1955-09-18', '13900050007', 'RESIDENT', 'YB050007');
INSERT INTO chronic_diseases (persona_key, disease_name, icd_code, severity, description, system_category) VALUES
  ('bf05_with_gap', '高血压', 'I10', 'moderate', 'BF05有缺口', '循环系统');
INSERT INTO vital_measurements (persona_key, metric_type, value1, value2, unit, measured_at) VALUES
  ('bf05_with_gap', 'blood_pressure', 130, 85, 'mmHg', CURRENT_TIMESTAMP);
INSERT INTO medication_records (persona_key, drug_name, icd_code, start_date, end_date, days_supply, days_covered) VALUES
  ('bf05_with_gap', '氨氯地平', 'I10', '2025-01-01', '2025-12-31', 365, 310);

-- bf05_multi_path: HTN+COPD L3 → multi pathway
INSERT IGNORE INTO health_profiles (persona_key, name, gender, birth_date, phone, insurance_type, insurance_id)
  VALUES ('bf05_multi_path', 'BF05多路径', 'M', '1957-12-03', '13900050008', 'EMPLOYEE', 'YB050008');
INSERT INTO chronic_diseases (persona_key, disease_name, icd_code, severity, description, system_category) VALUES
  ('bf05_multi_path', '高血压', 'I10', 'moderate', 'BF05多路径-高血压', '循环系统'),
  ('bf05_multi_path', 'COPD', 'J44', 'moderate', 'BF05多路径-COPD', '呼吸系统');
INSERT INTO vital_measurements (persona_key, metric_type, value1, value2, unit, measured_at) VALUES
  ('bf05_multi_path', 'blood_pressure', 135, 88, 'mmHg', CURRENT_TIMESTAMP);
INSERT INTO medication_records (persona_key, drug_name, icd_code, start_date, end_date, days_supply, days_covered) VALUES
  ('bf05_multi_path', '氨氯地平', 'I10', '2025-01-01', '2025-12-31', 365, 300),
  ('bf05_multi_path', '噻托溴铵', 'J44', '2025-01-01', '2025-12-31', 365, 280);
