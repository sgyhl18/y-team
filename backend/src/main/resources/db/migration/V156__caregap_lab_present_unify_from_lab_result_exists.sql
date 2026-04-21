-- V156: 统一 close_conditions_json 里 LAB 类存在性检查口径
--
-- 背景（芹芹 2026-04-19 拍板）：
--   历史 seed（V25/V44/V46/V47）用 `{"type":"LAB_RESULT_EXISTS","field":"xxx"}`
--   新 seed（V128）用 `{"type":"LAB_PRESENT","metric":"xxx"}`
--   两者语义相同（最近 within_days 天内该检验有 ACTIVE 记录），字段名不一致导致
--   dispatcher 默认路径走 Unsupported 分支，gap 永不自动关闭。
--
-- 本迁移：
--   (1) 把 type `LAB_RESULT_EXISTS` → `LAB_PRESENT`
--   (2) 把紧跟 LAB_PRESENT 后的 field 键 → metric 键
--
-- 安全性（关键）：
--   FORM_FIELD_PRESENT / MED_RECORD_EXISTS 也用 `field` 键，不能全局 REPLACE。
--   pattern `"LAB_PRESENT","field":` 只匹配 type 紧跟 field 的 LAB_PRESENT block，
--   不会误伤 FORM_FIELD_PRESENT 或 MED_RECORD_EXISTS 的 field 键。
--   所有历史 seed JSON 均为紧凑单行格式（无空格/换行），pattern 安全。
--
-- Dispatcher 侧已在代码层兼容 LAB_RESULT_EXISTS type 与 field 键回退，本迁移是
-- seed 口径一致化，非行为改动。MED_RECORD_EXISTS / WORK_ORDER_DONE / DOC_UPLOADED /
-- THRESHOLD_MET / PDC_THRESHOLD_MET 本轮不动（需独立业务决策 + 基础设施）。

-- Step 1: type 统一
UPDATE care_gap_defs
SET close_conditions_json = REPLACE(
    close_conditions_json,
    '"type":"LAB_RESULT_EXISTS"',
    '"type":"LAB_PRESENT"'
)
WHERE close_conditions_json LIKE '%LAB_RESULT_EXISTS%';

-- Step 2: 字段键统一（仅对 LAB_PRESENT 后紧跟的 field 生效）
UPDATE care_gap_defs
SET close_conditions_json = REPLACE(
    close_conditions_json,
    '"LAB_PRESENT","field":',
    '"LAB_PRESENT","metric":'
)
WHERE close_conditions_json LIKE '%"LAB_PRESENT","field":%';
