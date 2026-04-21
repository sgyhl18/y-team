-- =============================================================================
-- V163: Round 3b.5 · BP_RECENT_30D 血压近期记录 CFE feature 新增（1 条）
--
-- 芹芹 2026-04-19 逐项拍板（3b.5 v1.0）：
--   A. windowDays = 30（feature_code 自带,和 HBA1C_RECENT_90D / LDL_RECENT_180D 命名一致）
--   B. review_days = 30（=windowDays,避免"窗口 30 天但 60 天后才重评"的不一致）
--   C. metric = blood_pressure 单一 metric（不拆 systolic/diastolic;现有数据模型单条 BP
--      记录同时有 value1 收缩 + value2 舒张,vitalsOfType("blood_pressure",...) 已就绪;
--      lab_results 的 systolic_bp 已被 CfeDataAdapter.bridgeLabToVital 桥成 blood_pressure
--      vital,此处统一消费该 metric）
--   D. evaluator = 新 JAR 侧 VITAL_PRESENT（见 gryby-engine CfeRuleEvaluator 15→16 eval type）
--      参数 schema: {"metric":"blood_pressure","windowDays":30,"confidence":"HIGH"}
--      无数据 → FALSE（不是 UNKNOWN）—— 芹芹原话：
--        "这是一个'是否存在近期记录'的 feature,不是检验值缺失导致无法计算,
--         而是非常明确：有记录=TRUE / 没记录=FALSE。
--         如果这里给 UNKNOWN,后面 KPI、Pathway、Gap 都会更难解释。"
--   E. 建模 = 独立 ATOMIC + CLINICAL_STATE,不 AND HTN_PRESENT
--      芹芹原话："'有没有血压记录'是事实,'谁应该有血压记录'是业务规则。两者不要混。
--                后续如需限制 HTN 人群,再在 pathway/gap 层叠加条件。"
--   F. 正向 seed = opt-1 不补
--      现状 8 persona 天然分布:5 TRUE(li_father/li_mother/bf01_zhou/liu_h3/zhao_ascvd
--      都在 30 天内有 BP 数据,后 3 人经 bridgeLabToVital 从 lab_results.systolic_bp 桥接)
--      + 3 FALSE(bf01_wu/bf01_zhao/chen_lipid 无 BP 数据)
--      自然 5:3 分布足够验证 TRUE 路径 + FALSE 路径,无需补 seed 堆砌画像
-- =============================================================================

INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'BP_RECENT_30D',
    '血压近 30 天有记录',
    'ATOMIC',
    'CLINICAL_STATE',
    'BOOLEAN',
    '{"type":"VITAL_PRESENT","params":{"metric":"blood_pressure","windowDays":30,"confidence":"HIGH"}}',
    NULL,
    30
);
