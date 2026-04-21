-- V157: 把 6 个 99-matrix 扩展 persona 绑定到 doc_main
--
-- 背景（芹芹 2026-04-19 拍板）：
--   bf01_wu / bf01_zhao / bf01_zhou / chen_lipid / liu_h3 / zhao_ascvd 这 6 个 persona
--   为 99-matrix 扩展测试数据，初建时只写了 health_profiles 基础字段，从未进入任何签约。
--   家医工作流全链路测试（CareGap / Pathway / KPI / 任务派发）需要 doctor_key 归属，
--   否则 /doctor/tasks、/doctor/care-gaps 等端点按 doctorKey filter 查不出来。
--
-- 本迁移：
--   把 6 人的 health_profiles.doctor_key 统一设为 'doc_main'（张建国，杨浦区殷行社区）
--   doc_main 现有签约 39 → 45，demo 场景容量可接受。
--
-- ⚠️ DEMO-ONLY assignment ⚠️
--   本绑定仅为 demo 单家医主视角跑通做的归属口径，不代表生产环境签约分配策略。
--   生产环境的签约应按区域/专科/家医容量/参保人意愿等维度分诊，并需写入
--   med_contracts 正式合同记录（含 contract_date、team_name、insurance_type、有效期等）。
--
-- 本轮也不补 med_contracts：避免引入 contract_date / team_name / insurance_type /
-- 有效期 / 续签状态等一堆业务字段决策，目的只是打通引擎归属和家医工作台视角。

UPDATE health_profiles
SET doctor_key = 'doc_main'
WHERE persona_key IN ('bf01_wu', 'bf01_zhao', 'bf01_zhou', 'chen_lipid', 'liu_h3', 'zhao_ascvd')
  AND (doctor_key IS NULL OR doctor_key = '');
