-- V151: PDC 差异化阈值（芹芹 2026-04-17 拍板）
--
-- 1. MED_ADHERENCE_LOW 阈值从 0.8 回滚到 0.6（V146 误升）
--    芹芹决策：< 0.6 才触发"低依从性"告警，0.6-0.79 不告警
-- 2. MED_ADHERENCE_GOOD 加 thresholdOverrides：DM(E10/E11) ≥ 0.7，其余 ≥ 0.8
--    原因：二甲双胍胃肠副作用导致 DM 依从性普遍偏低，临床接受更宽松阈值

-- MED_ADHERENCE_LOW: any-below at < 0.6（回滚 V146 的 0.8）
UPDATE cfe_feature_def
SET evaluation_json = '{"type":"PDC_CHECK","params":{"icdPrefixes":["E10","E11","I10","I20","I25","J44","I50","E78"],"operator":"<","threshold":0.6,"perIcd":true}}'
WHERE feature_code = 'MED_ADHERENCE_LOW';

-- MED_ADHERENCE_GOOD: all-above default >=0.8, DM(E10/E11) >=0.7
UPDATE cfe_feature_def
SET evaluation_json = '{"type":"PDC_CHECK","params":{"icdPrefixes":["E10","E11","I10","I20","I25","J44","I50","E78"],"operator":">=","threshold":0.8,"perIcd":true,"thresholdOverrides":{"E10":0.7,"E11":0.7}}}'
WHERE feature_code = 'MED_ADHERENCE_GOOD';
