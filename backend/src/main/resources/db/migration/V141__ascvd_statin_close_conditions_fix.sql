-- V141: ASCVD_STATIN_THERAPY close_conditions 从 MED_RECORD_EXISTS → FORM_FIELD_PRESENT
--
-- 背景：V46 seed 使用未实现的 MED_RECORD_EXISTS 条件类型，导致 bf01_zhao（CHD persona）
-- 即便有 statin_therapy_record followup_task(completed) 也无法自动关闭 ASCVD_STATIN_THERAPY gap。
-- 与 V128 CBVD_STATIN_THERAPY 条件保持一致（同 template_name + within_days=365）。
--
-- 影响：bf01_zhao/zhao_ascvd 等 CHD persona 的他汀治疗 gap 可在 V140 seeded task 基础上自动闭环。

UPDATE care_gap_defs
SET close_conditions_json = '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"statin_therapy_record","within_days":365}]}'
WHERE gap_code = 'ASCVD_STATIN_THERAPY';
