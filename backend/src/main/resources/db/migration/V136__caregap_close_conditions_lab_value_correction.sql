-- V136: V135 的 close_conditions UPDATE 纠错
--
-- 问题：V135 里 UPDATE gap_code='DM_HBA1C_STANDARD' 和 'DM_HBA1C_ELDERLY' 实际是**空打**——
-- 这俩 code 不在 care_gap_defs 表，而是 care_gap_threshold_profiles 表里的 profile_code。
-- 真实存在的 gap_code 是 DM_HBA1C_CTRL（V25 seed）。
-- 另外 DM_HBA1C_CTRL 原 close_conditions_json 是 array 格式且用未支持的 THRESHOLD_MET 类型：
--   '[{"type":"THRESHOLD_MET","field":"last_hba1c","threshold_profile":"DM_HBA1C_STANDARD"},{"type":"MANUAL_CLOSE"}]'
-- 今天简化：改成 LAB_VALUE(hba1c<7.0)默认档位，让王大妈 HbA1c 6.8 能 auto-close。
-- 老年放宽（<7.5）等下轮接入 threshold_profile 后再精细化。
--
-- V135 的 ASCVD_LDL_CONTROL UPDATE 是命中的（V46 里有此 gap_code），保持生效。
-- 本 V136 只纠正 HbA1c 这条。

UPDATE care_gap_defs
SET close_conditions_json = '{"conditions":[{"type":"LAB_VALUE","metric":"hba1c","op":"<","value":7.0,"within_days":90}]}'
WHERE gap_code = 'DM_HBA1C_CTRL';
