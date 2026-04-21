-- V146: Batch A 业务规则修正（2026-04-17 芹芹判决 13 项必改中的 SQL 部分）
--
-- 修正清单（来源：business-rule-self-authorization-2026-04-17.md 必改 13 条）：
--   1. ASCVD_STATIN_THERAPY  close → 双证据 OR（MED_RECORD_EXISTS 180d | FORM 365d）
--   2. CBVD_STATIN_THERAPY   close → 同上（V128 同等降级，同等修正）
--   3. ASCVD_LDL_CONTROL     within_days 365→180（二级预防 LDL 半年复查口径）
--   4. CBVD_LDL_CONTROL      within_days 365→180（同 3）
--   5. LIPID_LDL_PRIMARY_PREVENTION
--        eligibility_json → requireFeatures + excludeFeatures（排除二级预防人群）
--        gap_tier CORE→IMPORTANT，kpi_contribution 0.04→0.02，interval_days 180（不变）
--   6. LIPID_STATIN_PRIMARY  gap_tier CORE→IMPORTANT，kpi 0.03→0.02，interval 365→180
--   7. LIPID_ANNUAL          kpi 0.02→0.01（已 IMPORTANT，不改 interval）
--   8. LIPID_DIET_COUNSEL    kpi 0.02→0.01（已 IMPORTANT，不改 interval）
--   9. MED_ADHERENCE_LOW     threshold 0.6→0.8（芹芹 Q1 方案 1：<0.8 任一桶即 LOW）
--  10. ALTER data_completeness VARCHAR(15)→VARCHAR(32)（让 INSUFFICIENT_VISITS 17 字符能写入）
--  11. lab_results.result_value DROP NOT NULL + lipid_panel 行改 NULL（占位 0.000 语义错）

-- ───────────────────────────────────────────────────────────────────────────
-- 1 & 2. ASCVD/CBVD_STATIN_THERAPY 双证据 OR 结构
--
-- 业务语义（芹芹 2026-04-17 拍板）：
--   OR( MED_RECORD_EXISTS[他汀用药记录 within 180d],
--       FORM_FIELD_PRESENT[statin_therapy_record within 365d] )
--
-- 运行时说明：MED_RECORD_EXISTS 类型当前未在引擎实现，评估时 fail-closed。
-- 当前有效关闭路径为 FORM_FIELD_PRESENT。
-- MED_RECORD_EXISTS 接通后（下轮），规则自动升级为真正双证据 OR 行为，无需再改 SQL。
-- ───────────────────────────────────────────────────────────────────────────
UPDATE care_gap_defs
SET close_conditions_json = '{"conditions":[{"type":"MED_RECORD_EXISTS","field":"statin","within_days":180},{"type":"FORM_FIELD_PRESENT","field":"statin_therapy_record","within_days":365}]}'
WHERE gap_code = 'ASCVD_STATIN_THERAPY';

UPDATE care_gap_defs
SET close_conditions_json = '{"conditions":[{"type":"MED_RECORD_EXISTS","field":"statin","within_days":180},{"type":"FORM_FIELD_PRESENT","field":"statin_therapy_record","within_days":365}]}'
WHERE gap_code = 'CBVD_STATIN_THERAPY';

-- ───────────────────────────────────────────────────────────────────────────
-- 3 & 4. LDL 达标 gap within_days 365→180
--
-- 业务依据：二级预防 LDL 目标每半年复查一次（CBVD/CHD 指南口径，芹芹判决）
-- ───────────────────────────────────────────────────────────────────────────
UPDATE care_gap_defs
SET close_conditions_json = '{"conditions":[{"type":"LAB_VALUE","metric":"ldl","op":"<","value":1.8,"within_days":180}]}'
WHERE gap_code = 'ASCVD_LDL_CONTROL';

UPDATE care_gap_defs
SET close_conditions_json = '{"conditions":[{"type":"LAB_VALUE","metric":"ldl","op":"<","value":1.8,"within_days":180}]}'
WHERE gap_code = 'CBVD_LDL_CONTROL';

-- ───────────────────────────────────────────────────────────────────────────
-- 5. LIPID_LDL_PRIMARY_PREVENTION — eligibility 改 requireFeatures + excludeFeatures
--    + 降级 gap_tier CORE→IMPORTANT + kpi 0.04→0.02
--
-- 业务语义：纯一级预防 LDL gap，只针对 DYSLIPIDEMIA_CONFIRMED 且无二级预防疾病的人群。
-- 已有 CHD/CBVD/HTN/DM 诊断 → 走各自二级预防 gap（ASCVD_*/CBVD_*/HTN_*/DM_*）。
-- excludeFeatures 需 CareGapEvaluationEngine.isEligible 支持（Batch A Java 改动）。
-- ───────────────────────────────────────────────────────────────────────────
UPDATE care_gap_defs
SET eligibility_json     = '{"requireFeatures":["DYSLIPIDEMIA_CONFIRMED"],"excludeFeatures":["HTN_PRESENT","DM_PRESENT","CHD_PRESENT","CBVD_PRESENT"]}',
    gap_tier             = 'IMPORTANT',
    kpi_contribution     = 0.02
WHERE gap_code = 'LIPID_LDL_PRIMARY_PREVENTION';

-- ───────────────────────────────────────────────────────────────────────────
-- 6. LIPID_STATIN_PRIMARY — 降级 CORE→IMPORTANT + kpi 0.03→0.02 + interval 365→180
-- ───────────────────────────────────────────────────────────────────────────
UPDATE care_gap_defs
SET gap_tier         = 'IMPORTANT',
    kpi_contribution = 0.02,
    schedule_json    = '{"interval_days":180}'
WHERE gap_code = 'LIPID_STATIN_PRIMARY';

-- ───────────────────────────────────────────────────────────────────────────
-- 7 & 8. LIPID_ANNUAL / LIPID_DIET_COUNSEL — kpi 0.02→0.01
-- ───────────────────────────────────────────────────────────────────────────
UPDATE care_gap_defs SET kpi_contribution = 0.01 WHERE gap_code = 'LIPID_ANNUAL';
UPDATE care_gap_defs SET kpi_contribution = 0.01 WHERE gap_code = 'LIPID_DIET_COUNSEL';

-- ───────────────────────────────────────────────────────────────────────────
-- 9. MED_ADHERENCE_LOW threshold 0.6→0.8
--
-- 芹芹 Q1 方案 1：any_below 语义下，"任一桶 <0.8"即判 LOW。
-- 0.6 与 GOOD=0.8 之间有 0.6-0.79 语义空洞，导致 liu_h3 LIPID=0.59 被漏判。
-- ───────────────────────────────────────────────────────────────────────────
UPDATE cfe_feature_def
SET evaluation_json = '{"type":"PDC_CHECK","params":{"icdPrefixes":["E10","E11","I10","I20","I25","J44","I50","E78"],"operator":"<","threshold":0.8,"perIcd":true}}'
WHERE feature_code = 'MED_ADHERENCE_LOW';

-- ───────────────────────────────────────────────────────────────────────────
-- 10. ALTER data_completeness VARCHAR(15)→VARCHAR(32)
--     "INSUFFICIENT_VISITS" 是 17 字符，超出 VARCHAR(15) 会截断写入。
--     H2 语法：ALTER TABLE t ALTER COLUMN c VARCHAR(32)
-- ───────────────────────────────────────────────────────────────────────────
ALTER TABLE cfe_feature_result MODIFY COLUMN data_completeness VARCHAR(32) DEFAULT 'SUFFICIENT';
ALTER TABLE cfe_feature_result_history MODIFY COLUMN data_completeness VARCHAR(32);

-- ───────────────────────────────────────────────────────────────────────────
-- 11. lab_results.result_value DROP NOT NULL + lipid_panel 行改 NULL
--
-- lipid_panel 是"检测集合头记录"，没有单一数值，用 0.000 占位语义错误。
-- 改为 NULL 表达"集合记录，无单一 result_value"。
-- ───────────────────────────────────────────────────────────────────────────
ALTER TABLE lab_results MODIFY COLUMN result_value DECIMAL(10,3) NULL;
UPDATE lab_results SET result_value = NULL WHERE metric_code = 'lipid_panel';
