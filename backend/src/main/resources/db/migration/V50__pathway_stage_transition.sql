-- ============================================================
-- V50: Pathway Stage Transition Engine
--   1. 10 CLINICAL_STATE CFE feature definitions
--   2. Activate 13 PLACEHOLDER stages → ACTIVE
--   3. 8 bf04_* test personas for stage transition verification
-- ============================================================

-- ── 0. Create medication_records if not exists (H2 auto-creates via ddl-auto) ─
CREATE TABLE IF NOT EXISTS medication_records (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL,
    icd_code VARCHAR(20) NOT NULL,
    disease_name VARCHAR(100),
    drug_name VARCHAR(200),
    start_date DATE,
    end_date DATE,
    days_supply INT,
    days_covered INT,
    pdc_ratio DOUBLE NOT NULL DEFAULT 0.0,
    is_mandatory BOOLEAN NOT NULL DEFAULT FALSE
);

-- ── 1. CLINICAL_STATE CFE Feature Definitions ───────────────────────────
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, cfe_rule_ref, consumer_scope_json, review_trigger_policy, review_days, enabled) VALUES
('HTN_CONTROLLED', '高血压控制达标', 'DERIVED', 'CLINICAL_STATE', 'BOOLEAN',
    '{"type":"BP_THRESHOLD","metric":"blood_pressure","systolic_lt":140,"diastolic_lt":90,"lookback_days":90}',
    'CF-012', '["PATHWAY"]', 'ON_DATA_CHANGE', 30, true),
('HTN_UNCONTROLLED', '高血压未控制', 'DERIVED', 'CLINICAL_STATE', 'BOOLEAN',
    '{"type":"BP_THRESHOLD","metric":"blood_pressure","systolic_gte":140,"diastolic_gte":90,"operator":"OR","lookback_days":90}',
    'CF-012', '["PATHWAY"]', 'ON_DATA_CHANGE', 30, true),
('DM_CONTROLLED', '糖尿病控制达标', 'DERIVED', 'CLINICAL_STATE', 'BOOLEAN',
    '{"type":"GLUCOSE_PDC_COMPOSITE","metric":"blood_glucose","glucose_lt":7.0,"pdc_gte":0.80,"pdc_icd_prefix":"E1","lookback_days":90}',
    'CF-014', '["PATHWAY"]', 'ON_DATA_CHANGE', 30, true),
('DM_UNCONTROLLED', '糖尿病未控制', 'DERIVED', 'CLINICAL_STATE', 'BOOLEAN',
    '{"type":"GLUCOSE_PDC_COMPOSITE","metric":"blood_glucose","glucose_gte":7.0,"pdc_lt":0.80,"pdc_icd_prefix":"E1","operator":"OR","lookback_days":90}',
    'CF-014', '["PATHWAY"]', 'ON_DATA_CHANGE', 30, true),
('CHD_SECONDARY_PREVENTION', '冠心病二级预防达标', 'DERIVED', 'CLINICAL_STATE', 'BOOLEAN',
    '{"type":"MED_PDC_VISIT","pdc_gte":0.80,"pdc_icd_prefix":"I2","exclude_visit_icd":["I21","I22"],"exclude_visit_types":["inpatient"],"lookback_months":12}',
    'CF-017', '["PATHWAY"]', 'ON_DATA_CHANGE', 90, true),
('CKD_ON_DIALYSIS', '慢性肾脏病透析中', 'DERIVED', 'CLINICAL_STATE', 'BOOLEAN',
    '{"type":"ICD_PREFIX","icd_prefixes":["N18.5","N18.6","Z49"]}',
    'CF-020', '["PATHWAY"]', 'SCHEDULE_ONLY', 365, true),
('COPD_STABLE', 'COPD稳定期', 'DERIVED', 'CLINICAL_STATE', 'BOOLEAN',
    '{"type":"VISIT_PATTERN_PDC","visit_icd_prefix":"J44","visit_types":["emergency","inpatient"],"max_visits":0,"pdc_gte":0.50,"pdc_icd_prefix":"J44","lookback_months":12}',
    'CF-022', '["PATHWAY"]', 'ON_DATA_CHANGE', 90, true),
('COPD_FREQUENT_EXAC', 'COPD频繁急性加重', 'DERIVED', 'CLINICAL_STATE', 'BOOLEAN',
    '{"type":"VISIT_PATTERN_PDC","visit_icd_prefix":"J44","visit_types":["emergency","inpatient"],"min_er":2,"min_inpatient":1,"operator":"OR","lookback_months":12}',
    'CF-022', '["PATHWAY"]', 'ON_DATA_CHANGE', 30, true),
('HF_STABLE', '心衰稳定期', 'DERIVED', 'CLINICAL_STATE', 'BOOLEAN',
    '{"type":"VISIT_PATTERN_PDC","visit_icd_prefix":"I50","visit_types":["emergency","inpatient"],"max_visits":0,"pdc_gte":0.50,"pdc_icd_prefix":"I50","lookback_months":6}',
    'CF-018', '["PATHWAY"]', 'ON_DATA_CHANGE', 30, true),
('HF_UNSTABLE', '心衰不稳定', 'DERIVED', 'CLINICAL_STATE', 'BOOLEAN',
    '{"type":"VISIT_PATTERN_PDC","visit_icd_prefix":"I50","visit_types":["emergency","inpatient"],"min_er":1,"min_inpatient":1,"operator":"OR","lookback_months":6}',
    'CF-018', '["PATHWAY"]', 'ON_DATA_CHANGE', 30, true);

-- ── 2. Activate 13 PLACEHOLDER stages → ACTIVE ─────────────────────────
-- CFE-based (10)
UPDATE pathway_stage_def SET transition_mode = 'ACTIVE' WHERE stage_code IN (
    'PW_HTN_STABLE', 'PW_HTN_INTENSIFIED',
    'PW_DM_STABLE', 'PW_DM_INTENSIFIED',
    'PW_CHD_SECONDARY_PREVENTION',
    'PW_CKD_RRT',
    'PW_COPD_STABLE', 'PW_COPD_INTENSIFIED',
    'PW_HF_STABLE', 'PW_HF_INTENSIFIED'
);
-- Strat-tag-based (3)
UPDATE pathway_stage_def SET transition_mode = 'ACTIVE' WHERE stage_code IN (
    'PW_CANCER_SURVEILLANCE', 'PW_CANCER_PALLIATIVE',
    'PW_STROKE_LTC'
);

-- ── 3. bf04_* Test Personas ─────────────────────────────────────────────

-- 3A: health_profiles
INSERT INTO health_profiles (persona_key, name, birth_date, gender, insurance_type, insurance_id, phone, relation, is_ltc_eligible, ltc_level, is_chronic_disease) VALUES
('bf04_htn_ctrl',    '高控达标', '1965-06-15', '男', '职工医保', 'SH310196506150401', '13800040001', 'self', false, null, true),
('bf04_htn_unctrl',  '高控未达', '1962-03-20', '女', '职工医保', 'SH310196203200402', '13800040002', 'self', false, null, true),
('bf04_dm_ctrl',     '糖控达标', '1970-09-10', '男', '居民医保', 'SH390197009100403', '13800040003', 'self', false, null, true),
('bf04_dm_unctrl',   '糖控未达', '1958-12-05', '女', '职工医保', 'SH310195812050404', '13800040004', 'self', false, null, true),
('bf04_chd_stable',  '冠稳二防', '1966-04-25', '男', '职工医保', 'SH310196604250405', '13800040005', 'self', false, null, true),
('bf04_copd_exac',   'COPD急加', '1960-08-18', '男', '职工医保', 'SH310196008180406', '13800040006', 'self', false, null, true),
('bf04_copd_stable', 'COPD稳定', '1968-11-30', '女', '居民医保', 'SH390196811300407', '13800040007', 'self', false, null, true),
('bf04_hf_unstable', '心衰不稳', '1955-02-14', '男', '职工医保', 'SH310195502140408', '13800040008', 'self', false, null, true);

-- 3B: chronic_diseases
INSERT INTO chronic_diseases (persona_key, disease_name, icd_code, severity, description, system_category) VALUES
('bf04_htn_ctrl',    '高血压', 'I10', 'mild', '高血压1级,控制良好', '循环系统'),
('bf04_htn_unctrl',  '高血压', 'I10', 'moderate', '高血压2级,控制不佳', '循环系统'),
('bf04_dm_ctrl',     '2型糖尿病', 'E11', 'mild', '2型糖尿病,血糖控制达标', '内分泌系统'),
('bf04_dm_unctrl',   '2型糖尿病', 'E11', 'moderate', '2型糖尿病,血糖控制不佳', '内分泌系统'),
('bf04_chd_stable',  '冠心病', 'I25', 'moderate', '冠心病稳定型心绞痛', '循环系统'),
('bf04_copd_exac',   'COPD', 'J44', 'severe', 'COPD频繁急性加重', '呼吸系统'),
('bf04_copd_stable', 'COPD', 'J44', 'mild', 'COPD稳定期', '呼吸系统'),
('bf04_hf_unstable', '心力衰竭', 'I50', 'severe', '心力衰竭,近期住院', '循环系统');

-- 3C: vital_measurements (BP for HTN, glucose for DM)
INSERT INTO vital_measurements (persona_key, metric_type, value1, value2, unit, source, measured_at) VALUES
-- bf04_htn_ctrl: controlled BP (128/82)
('bf04_htn_ctrl', 'blood_pressure', 128, 82, 'mmHg', '社区卫生中心', '2026-03-20 09:00:00'),
('bf04_htn_ctrl', 'blood_pressure', 132, 84, 'mmHg', '用户自测', '2026-03-15 08:30:00'),
('bf04_htn_ctrl', 'blood_pressure', 126, 80, 'mmHg', '用户自测', '2026-03-10 08:45:00'),
-- bf04_htn_unctrl: uncontrolled BP (158/98)
('bf04_htn_unctrl', 'blood_pressure', 158, 98, 'mmHg', '社区卫生中心', '2026-03-20 09:30:00'),
('bf04_htn_unctrl', 'blood_pressure', 162, 100, 'mmHg', '用户自测', '2026-03-15 09:00:00'),
('bf04_htn_unctrl', 'blood_pressure', 155, 96, 'mmHg', '用户自测', '2026-03-10 09:15:00'),
-- bf04_dm_ctrl: controlled glucose (5.8)
('bf04_dm_ctrl', 'blood_glucose', 5.8, null, 'mmol/L', '社区卫生中心', '2026-03-18 07:00:00'),
('bf04_dm_ctrl', 'blood_glucose', 6.1, null, 'mmol/L', '用户自测', '2026-03-12 07:15:00'),
-- bf04_dm_unctrl: uncontrolled glucose (9.2)
('bf04_dm_unctrl', 'blood_glucose', 9.2, null, 'mmol/L', '社区卫生中心', '2026-03-18 07:30:00'),
('bf04_dm_unctrl', 'blood_glucose', 8.8, null, 'mmol/L', '用户自测', '2026-03-12 07:45:00');

-- 3D: medication_records (PDC)
INSERT INTO medication_records (persona_key, icd_code, disease_name, pdc_ratio, is_mandatory) VALUES
('bf04_htn_ctrl',    'I10', '高血压', 0.90, true),
('bf04_htn_unctrl',  'I10', '高血压', 0.40, true),
('bf04_dm_ctrl',     'E11', '糖尿病', 0.85, true),
('bf04_dm_unctrl',   'E11', '糖尿病', 0.30, true),
('bf04_chd_stable',  'I25', '冠心病', 0.90, true),
('bf04_copd_exac',   'J44', 'COPD', 0.0, true),
('bf04_copd_stable', 'J44', 'COPD', 0.85, true),
('bf04_hf_unstable', 'I50', '心力衰竭', 0.30, true);

-- 3E: medical_visit_records (for visit-pattern-based features)
-- bf04_copd_exac: 2 ER visits with J44
INSERT INTO medical_visit_records (persona_key, visit_date, hospital_name, visit_type, icd_code, total_cost, pool_paid, account_paid, cash_paid) VALUES
('bf04_copd_exac', '2026-02-10', '上海胸科医院', 'emergency', 'J44', 2800.00, 1800.00, 500.00, 500.00),
('bf04_copd_exac', '2026-01-05', '上海胸科医院', 'emergency', 'J44', 3200.00, 2100.00, 600.00, 500.00);
-- bf04_hf_unstable: 1 inpatient with I50 in past 6 months
INSERT INTO medical_visit_records (persona_key, visit_date, hospital_name, visit_type, icd_code, total_cost, pool_paid, account_paid, cash_paid) VALUES
('bf04_hf_unstable', '2026-02-20', '上海仁济医院', 'inpatient', 'I50', 25000.00, 16000.00, 4000.00, 5000.00);
