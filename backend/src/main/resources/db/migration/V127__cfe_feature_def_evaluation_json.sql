-- V127: Populate evaluation_json for existing cfe_feature_def rows + add critical derived features
-- This enables the CFE engine to actually evaluate rules against resident clinical data.

-- ========================
-- Group A: Update existing DISEASE_IDENTITY features with evaluation logic
-- ========================

UPDATE cfe_feature_def SET feature_tier = 'ATOMIC', evaluation_json = '{"type":"CHRONIC_DISEASE_CHECK","params":{"icdPrefixes":["I10","I11","I12","I13","I15"],"confidence":"HIGH"}}', depends_on_feature_codes_json = NULL, review_days = 180 WHERE feature_code = 'HTN_PRESENT';

UPDATE cfe_feature_def SET feature_tier = 'ATOMIC', evaluation_json = '{"type":"CHRONIC_DISEASE_CHECK","params":{"icdPrefixes":["E10","E11","E12","E13","E14"],"confidence":"HIGH"}}', depends_on_feature_codes_json = NULL, review_days = 180 WHERE feature_code = 'DM_PRESENT';

UPDATE cfe_feature_def SET feature_tier = 'ATOMIC', evaluation_json = '{"type":"CHRONIC_DISEASE_CHECK","params":{"icdPrefixes":["I20","I21","I22","I23","I24","I25"],"confidence":"HIGH"}}', depends_on_feature_codes_json = NULL, review_days = 365 WHERE feature_code = 'CHD_PRESENT';

UPDATE cfe_feature_def SET feature_tier = 'ATOMIC', evaluation_json = '{"type":"CHRONIC_DISEASE_CHECK","params":{"icdPrefixes":["I50"],"confidence":"HIGH"}}', depends_on_feature_codes_json = NULL, review_days = 90 WHERE feature_code = 'HF_PRESENT';

UPDATE cfe_feature_def SET feature_tier = 'ATOMIC', evaluation_json = '{"type":"CHRONIC_DISEASE_CHECK","params":{"icdPrefixes":["I48"],"confidence":"HIGH"}}', depends_on_feature_codes_json = NULL, review_days = 365 WHERE feature_code = 'AF_PRESENT';

UPDATE cfe_feature_def SET feature_tier = 'ATOMIC', evaluation_json = '{"type":"CHRONIC_DISEASE_CHECK","params":{"icdPrefixes":["N18"],"confidence":"HIGH"}}', depends_on_feature_codes_json = NULL, review_days = 90 WHERE feature_code = 'CKD_PRESENT';

UPDATE cfe_feature_def SET feature_tier = 'ATOMIC', evaluation_json = '{"type":"CHRONIC_DISEASE_CHECK","params":{"icdPrefixes":["J44"],"confidence":"HIGH"}}', depends_on_feature_codes_json = NULL, review_days = 180 WHERE feature_code = 'COPD_PRESENT';

UPDATE cfe_feature_def SET feature_tier = 'ATOMIC', evaluation_json = '{"type":"CHRONIC_DISEASE_CHECK","params":{"icdPrefixes":["J45"],"confidence":"HIGH"}}', depends_on_feature_codes_json = NULL, review_days = 180 WHERE feature_code = 'ASTHMA_PRESENT';

UPDATE cfe_feature_def SET feature_tier = 'ATOMIC', evaluation_json = '{"type":"CHRONIC_DISEASE_CHECK","params":{"icdPrefixes":["I60","I61","I62","I63","I64","I69"],"confidence":"HIGH"}}', depends_on_feature_codes_json = NULL, review_days = 365 WHERE feature_code = 'CBVD_PRESENT';

-- ========================
-- Group B: Update existing CLINICAL_STATE features with evaluation logic
-- ========================

UPDATE cfe_feature_def SET feature_tier = 'DERIVED', evaluation_json = '{"type":"DERIVED_AND","params":{"requireFeatures":["HTN_PRESENT"],"condition":{"type":"VITAL_RANGE","metricType":"blood_pressure","field":"value1","lower":0,"upper":140,"windowDays":90,"allInRange":true,"confidence":"MEDIUM"}}}', depends_on_feature_codes_json = '["HTN_PRESENT"]', review_days = 90 WHERE feature_code = 'HTN_CONTROLLED';

UPDATE cfe_feature_def SET feature_tier = 'DERIVED', evaluation_json = '{"type":"DERIVED_AND","params":{"requireFeatures":["HTN_PRESENT"],"condition":{"type":"VITAL_THRESHOLD","metricType":"blood_pressure","field":"value1","operator":">=","threshold":140,"windowDays":90,"confidence":"MEDIUM"}}}', depends_on_feature_codes_json = '["HTN_PRESENT"]', review_days = 30 WHERE feature_code = 'HTN_UNCONTROLLED';

UPDATE cfe_feature_def SET feature_tier = 'DERIVED', evaluation_json = '{"type":"DERIVED_AND","params":{"requireFeatures":["DM_PRESENT"],"condition":{"type":"VITAL_RANGE","metricType":"blood_glucose","field":"value1","lower":0,"upper":7.0,"windowDays":90,"allInRange":true,"confidence":"MEDIUM"}}}', depends_on_feature_codes_json = '["DM_PRESENT"]', review_days = 90 WHERE feature_code = 'DM_CONTROLLED';

UPDATE cfe_feature_def SET feature_tier = 'DERIVED', evaluation_json = '{"type":"DERIVED_AND","params":{"requireFeatures":["DM_PRESENT"],"condition":{"type":"VITAL_THRESHOLD","metricType":"blood_glucose","field":"value1","operator":">=","threshold":7.0,"windowDays":90,"confidence":"MEDIUM"}}}', depends_on_feature_codes_json = '["DM_PRESENT"]', review_days = 14 WHERE feature_code = 'DM_UNCONTROLLED';

UPDATE cfe_feature_def SET feature_tier = 'DERIVED', evaluation_json = '{"type":"DERIVED_AND","params":{"requireFeatures":["CHD_PRESENT"],"condition":{"type":"PDC_CHECK","icdPrefixes":["I20","I21","I22","I23","I24","I25"],"operator":">=","threshold":0.8}}}', depends_on_feature_codes_json = '["CHD_PRESENT"]', review_days = 90 WHERE feature_code = 'CHD_SECONDARY_PREVENTION';

UPDATE cfe_feature_def SET feature_tier = 'DERIVED', evaluation_json = '{"type":"DERIVED_AND","params":{"requireFeatures":["CKD_PRESENT"],"condition":{"type":"ALWAYS_TRUE","params":{}}}}', depends_on_feature_codes_json = '["CKD_PRESENT"]', review_days = 30 WHERE feature_code = 'CKD_ON_DIALYSIS';

UPDATE cfe_feature_def SET feature_tier = 'DERIVED', evaluation_json = '{"type":"DERIVED_AND","params":{"requireFeatures":["COPD_PRESENT"],"condition":{"type":"PDC_CHECK","icdPrefixes":["J44"],"operator":">=","threshold":0.8}}}', depends_on_feature_codes_json = '["COPD_PRESENT"]', review_days = 90 WHERE feature_code = 'COPD_STABLE';

UPDATE cfe_feature_def SET feature_tier = 'DERIVED', evaluation_json = '{"type":"DERIVED_AND","params":{"requireFeatures":["COPD_PRESENT"],"condition":{"type":"VISIT_COUNT","visitType":"emergency","windowDays":365,"minCount":2}}}', depends_on_feature_codes_json = '["COPD_PRESENT"]', review_days = 30 WHERE feature_code = 'COPD_FREQUENT_EXAC';

UPDATE cfe_feature_def SET feature_tier = 'DERIVED', evaluation_json = '{"type":"DERIVED_AND","params":{"requireFeatures":["HF_PRESENT"],"condition":{"type":"PDC_CHECK","icdPrefixes":["I50"],"operator":">=","threshold":0.8}}}', depends_on_feature_codes_json = '["HF_PRESENT"]', review_days = 90 WHERE feature_code = 'HF_STABLE';

UPDATE cfe_feature_def SET feature_tier = 'DERIVED', evaluation_json = '{"type":"DERIVED_AND","params":{"requireFeatures":["HF_PRESENT"],"condition":{"type":"VISIT_COUNT","visitType":"emergency","windowDays":180,"minCount":1}}}', depends_on_feature_codes_json = '["HF_PRESENT"]', review_days = 30 WHERE feature_code = 'HF_UNSTABLE';

UPDATE cfe_feature_def SET feature_tier = 'DERIVED', evaluation_json = '{"type":"DERIVED_AND","params":{"requireFeatures":["CBVD_PRESENT"],"condition":{"type":"ALWAYS_TRUE","params":{}}}}', depends_on_feature_codes_json = '["CBVD_PRESENT"]', review_days = 365 WHERE feature_code = 'CBVD_SEQUELAE';

-- ========================
-- Group C: Insert new critical features for stratification
-- ========================

-- CF-043: HTN severely uncontrolled (SBP >= 160)
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type, evaluation_json, depends_on_feature_codes_json, review_days) VALUES
('HTN_SEVERELY_UNCONTROLLED', '高血压严重失控', 'DERIVED', 'CLINICAL_STATE', 'BOOLEAN', '{"type":"DERIVED_AND","params":{"requireFeatures":["HTN_PRESENT"],"condition":{"type":"VITAL_THRESHOLD","metricType":"blood_pressure","field":"value1","operator":">=","threshold":160,"windowDays":90,"confidence":"MEDIUM"}}}', '["HTN_PRESENT"]', 14);

-- CF-046: DM poor control (glucose >= 11.1)
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type, evaluation_json, depends_on_feature_codes_json, review_days) VALUES
('DM_POOR_CONTROL', '糖尿病控制不佳', 'DERIVED', 'CLINICAL_STATE', 'BOOLEAN', '{"type":"DERIVED_AND","params":{"requireFeatures":["DM_PRESENT"],"condition":{"type":"VITAL_THRESHOLD","metricType":"blood_glucose","field":"value1","operator":">=","threshold":11.1,"windowDays":90,"confidence":"MEDIUM"}}}', '["DM_PRESENT"]', 14);

-- CF-047: DM hypo risk (glucose <= 3.9)
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type, evaluation_json, depends_on_feature_codes_json, review_days) VALUES
('DM_HYPO_RISK_ACTIVE', '低血糖风险', 'DERIVED', 'CLINICAL_STATE', 'BOOLEAN', '{"type":"DERIVED_AND","params":{"requireFeatures":["DM_PRESENT"],"condition":{"type":"VITAL_THRESHOLD","metricType":"blood_glucose","field":"value1","operator":"<=","threshold":3.9,"windowDays":90,"confidence":"MEDIUM"}}}', '["DM_PRESENT"]', 14);

-- CF-061/063: Medication adherence
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type, evaluation_json, depends_on_feature_codes_json, review_days) VALUES
('MED_ADHERENCE_GOOD', '用药依从性良好(PDC>=80%)', 'DERIVED', 'CLINICAL_STATE', 'BOOLEAN', '{"type":"PDC_CHECK","params":{"icdPrefixes":["E10","E11","I10","I20","I25","J44","I50"],"operator":">=","threshold":0.8}}', NULL, 30),
('MED_ADHERENCE_LOW', '用药依从性差(PDC<60%)', 'DERIVED', 'CLINICAL_STATE', 'BOOLEAN', '{"type":"PDC_CHECK","params":{"icdPrefixes":["E10","E11","I10","I20","I25","J44","I50"],"operator":"<","threshold":0.6}}', NULL, 14);

-- CF-078/079: Hospitalization utilization
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type, evaluation_json, depends_on_feature_codes_json, review_days) VALUES
('HOSPITALIZATION_RECENT_180D', '近6月住院', 'DERIVED', 'EPISODE', 'BOOLEAN', '{"type":"VISIT_COUNT","params":{"visitType":"inpatient","windowDays":180,"minCount":1}}', NULL, 30),
('REPEATED_HOSPITALIZATION_180D', '近6月重复住院(>=2次)', 'DERIVED', 'EPISODE', 'BOOLEAN', '{"type":"VISIT_COUNT","params":{"visitType":"inpatient","windowDays":180,"minCount":2}}', NULL, 14),
('HIGH_ED_UTILIZATION_90D', '近3月急诊频繁(>=2次)', 'DERIVED', 'EPISODE', 'BOOLEAN', '{"type":"VISIT_COUNT","params":{"visitType":"emergency","windowDays":90,"minCount":2}}', NULL, 14);

-- CF-083: Post-discharge window
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type, evaluation_json, depends_on_feature_codes_json, review_days) VALUES
('POST_DISCHARGE_WINDOW_30D', '出院后30天窗口', 'DERIVED', 'EPISODE', 'BOOLEAN', '{"type":"DISCHARGE_WINDOW","params":{"windowDays":30}}', NULL, 30);

-- CF-030: LTC certified
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type, evaluation_json, depends_on_feature_codes_json, review_days) VALUES
('LTC_CERTIFIED', '长护认证', 'ATOMIC', 'CARE_NEED', 'BOOLEAN', '{"type":"LTC_CHECK","params":{}}', NULL, 90);

-- CF-098: Multimorbidity (2+ confirmed chronic diseases)
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type, evaluation_json, depends_on_feature_codes_json, review_days) VALUES
('MULTIMORBIDITY_HIGH', '多病共存(>=2种确认慢病)', 'COMPOSITE', 'CLINICAL_STATE', 'BOOLEAN', '{"type":"COMPOSITE_COUNT","params":{"features":["HTN_PRESENT","DM_PRESENT","CHD_PRESENT","HF_PRESENT","CKD_PRESENT","COPD_PRESENT","CBVD_PRESENT","AF_PRESENT"],"minCount":2,"confidence":"HIGH"}}', '["HTN_PRESENT","DM_PRESENT","CHD_PRESENT","HF_PRESENT","CKD_PRESENT","COPD_PRESENT","CBVD_PRESENT","AF_PRESENT"]', 90);

-- CF-100: Function care need any
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type, evaluation_json, depends_on_feature_codes_json, review_days) VALUES
('FUNCTION_CARE_NEED_ANY', '功能照护需求', 'COMPOSITE', 'CARE_NEED', 'BOOLEAN', '{"type":"COMPOSITE_OR","params":{"features":["LTC_CERTIFIED"],"confidence":"HIGH"}}', '["LTC_CERTIFIED"]', 30);

-- Data availability features (CF-001~006)
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type, evaluation_json, depends_on_feature_codes_json, review_days) VALUES
('AUTH_GRANTED', '已授权', 'ATOMIC', 'ACCESS', 'BOOLEAN', '{"type":"DATA_AVAILABILITY","params":{"check":"HAS_PROFILE"}}', NULL, 365),
('BASIC_MEDICAL_INSURED', '基本医保参保', 'ATOMIC', 'ACCESS', 'BOOLEAN', '{"type":"DATA_AVAILABILITY","params":{"check":"HAS_INSURANCE"}}', NULL, 30),
('CLAIMS_DATA_AVAILABLE_12M', '12月内有就诊数据', 'ATOMIC', 'ACCESS', 'BOOLEAN', '{"type":"DATA_AVAILABILITY","params":{"check":"HAS_VISITS_12M"}}', NULL, 30),
('PRIMARY_CARE_SIGNED', '已签约社区医生', 'ATOMIC', 'ACCESS', 'BOOLEAN', '{"type":"DATA_AVAILABILITY","params":{"check":"HAS_SIGNED_GP"}}', NULL, 30),
('SPECIAL_DISEASE_REGISTRY_ACTIVE', '特病登记有效', 'ATOMIC', 'ACCESS', 'BOOLEAN', '{"type":"DATA_AVAILABILITY","params":{"check":"HAS_CHRONIC_DISEASE"}}', NULL, 30);
