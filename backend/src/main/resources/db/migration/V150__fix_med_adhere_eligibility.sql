-- =============================================================================
-- V150: 修复 HTN_ANTIHYP_ADHERE / DM_MED_ADHERE 的 eligibility_json 格式
-- 旧格式 [{field/op/value}] 不被 CareGapEvaluationEngine.isEligible() 识别（fail-closed）
-- 新格式 {"requireFeatures":[...]} 与引擎兼容
-- =============================================================================

UPDATE care_gap_defs
SET eligibility_json = '{"requireFeatures":["HTN_PRESENT"]}'
WHERE gap_code = 'HTN_ANTIHYP_ADHERE';

UPDATE care_gap_defs
SET eligibility_json = '{"requireFeatures":["DM_PRESENT"]}'
WHERE gap_code = 'DM_MED_ADHERE';
