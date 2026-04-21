-- =============================================================================
-- V170: action_bundle_def 加 target_plan_code 字段(Plan B A1 拍板)
--
-- 芹芹 2026-04-19 S2 开工前拍板 A=A1:
--   每个 bundle 显式声明挂到哪个 Plan Template,零歧义,便于新增 bundle 时维护。
--   PlanDecisionService 读此字段决定 "bundle 应挂到哪个 care_plan_def"。
--
-- 同时更新 3 条现有 bundle_def 记录:
--   HTN_INTENSIVE      → CHRONIC_DUAL_CONTROL_PLAN
--   DM_INTENSIVE       → CHRONIC_DUAL_CONTROL_PLAN
--   POST_DISCHARGE_7D  → POST_ACUTE_TRANSITION_PLAN
-- =============================================================================

ALTER TABLE action_bundle_def
    ADD COLUMN target_plan_code VARCHAR(60) NULL
    COMMENT 'A1 拍板: 本 bundle 应挂到的 Plan Template 代码,FK care_plan_def.plan_code';

UPDATE action_bundle_def SET target_plan_code = 'CHRONIC_DUAL_CONTROL_PLAN'  WHERE bundle_code = 'HTN_INTENSIVE';
UPDATE action_bundle_def SET target_plan_code = 'CHRONIC_DUAL_CONTROL_PLAN'  WHERE bundle_code = 'DM_INTENSIVE';
UPDATE action_bundle_def SET target_plan_code = 'POST_ACUTE_TRANSITION_PLAN' WHERE bundle_code = 'POST_DISCHARGE_7D';
