-- V144: MED_ADHERENCE_GOOD/LOW 切换到 per-ICD 分桶语义（芹芹 2026-04-17 拍板）
--
-- 背景（E2E 批 2 发现）：
--   V127 定义的 PDC_CHECK 用 icdPrefixes 多病合并取 average，导致：
--     liu_h3（HTN=0.70 + DM=0.66 + LIPID=0.59）平均 0.65 → 既不 >=0.8 也不 <0.6
--     → MED_ADHERENCE_GOOD=false, MED_ADHERENCE_LOW=false
--   芹芹原话："HTN好 + LIPID差 → 平均 → 假正常"
--
-- 修正：加 perIcd:true 切 CMS/PQA 分桶语义（CfeRuleEvaluator 已支持）
--   MED_ADHERENCE_LOW  (op="<"):  ANY_BELOW — 任一桶 <0.6 即触发（fail-any）
--   MED_ADHERENCE_GOOD (op=">="): ALL_ABOVE — 所有桶都 ≥0.8 才触发（pass-all）
--
-- 同时补 E78（高脂血症）到 icdPrefixes，V143 刚接通 LIPID 药物时不遗漏。

-- MED_ADHERENCE_GOOD: pass-all at >=0.8
UPDATE cfe_feature_def
SET evaluation_json = '{"type":"PDC_CHECK","params":{"icdPrefixes":["E10","E11","I10","I20","I25","J44","I50","E78"],"operator":">=","threshold":0.8,"perIcd":true}}'
WHERE feature_code = 'MED_ADHERENCE_GOOD';

-- MED_ADHERENCE_LOW: fail-any at <0.6
UPDATE cfe_feature_def
SET evaluation_json = '{"type":"PDC_CHECK","params":{"icdPrefixes":["E10","E11","I10","I20","I25","J44","I50","E78"],"operator":"<","threshold":0.6,"perIcd":true}}'
WHERE feature_code = 'MED_ADHERENCE_LOW';
