-- =============================================================================
-- V162: Round 3b.4 · 急性事件类 CFE feature 新增（3 条）
--
-- 芹芹 2026-04-19 拍板（3b.4 v1.0）：
--   1) evaluator：新 JAR 侧 EVENT_DIAGNOSIS_WITHIN_DAYS（见 gryby-engine CfeRuleEvaluator）
--      —— 独立于 CHRONIC_DISEASE_CHECK 的"2+1"确诊口径，只看"窗口内是否发生过"
--   2) 建模：3 条全独立,不 AND DM_PRESENT（ICD 本身已 encode 临床含义，如 E11.621 / E11.641 / I21）
--   3) visit_type 过滤：默认 null 不过滤（任何就诊类型有该 ICD 都算）
--   4) 正向 seed：opt-1 不额外补糖尿病足/低血糖 seed。本轮 TRUE 路径由 li_father 的
--      ACUTE_CV_EVENT_180D 验证（V129 I63 就诊记录在 180 天窗口内自动命中）
--   5) 本轮不做 INSULIN_STARTED_90D（待结构化 medication 明细表含启用日期）
--
-- 业务阈值拍板明细（#36 硬禁区 ①）：
--   DIABETIC_FOOT_PRESENT.windowDays  = 365（和 HYPOGLYCEMIA/ACUTE_CV 不对齐：
--                                           糖尿病足是"一年内确诊记录"视作存在，不是"急性发作窗口"）
--   HYPOGLYCEMIA_EVENT_180D.windowDays = 180（feature_code 自带）
--   ACUTE_CV_EVENT_180D.windowDays     = 180（feature_code 自带）
--   review_days:
--     DIABETIC_FOOT_PRESENT = 365（病史身份，一旦诊断不消失）
--     HYPOGLYCEMIA_EVENT_180D = 180（=windowDays 过窗口重评）
--     ACUTE_CV_EVENT_180D = 180（同）
--
-- ICD 范围拍板明细（#36 硬禁区 ①）：
--   DIABETIC_FOOT_PRESENT: E08.621 / E09.621 / E10.621 / E11.621 / E13.621
--     （5 类糖尿病 .621 糖尿病足溃疡；不纳入 L97.* —— 需 encounter-level 关联，未来再做）
--   HYPOGLYCEMIA_EVENT_180D: E16.2 / E08.64 / E09.64 / E10.64 / E11.64 / E13.64
--     （E16.2 未特指低血糖 + 5 类糖尿病伴低血糖。
--      草案原含 E16.A 但那是 ICD-10-CM 美版独有，中国 ICD-10 GB/T 14396-2016 不认，已删）
--   ACUTE_CV_EVENT_180D: I21 / I22 / I20.0 / I24 / I60 / I61 / I62 / I63 / I64 / G45
--     （I21/I22 急性心梗 + I20.0 不稳定型心绞痛 + I24 其他急性缺血性心脏病
--      + I60-I64 急性脑卒中 + G45 TIA；
--      含 G45 与 STROKE_HISTORY 不冲突 —— STROKE_HISTORY 不含 G45，
--      此处含 = 事件窗口才纳入 TIA 作为"近期急性事件"信号）
--
-- 权威依据：芹芹 2026-04-19 拍板 · 3b.4 v1.0 规则草案
-- 参考：frontend/rules/19-tag-dictionary-3h-v1.md §2.5 糖尿病足与高风险
-- =============================================================================

-- ---------------------------------------------------------------------------
-- DIABETIC_FOOT_PRESENT：糖尿病足（近 365 天有 E*.621 就诊记录）
-- ---------------------------------------------------------------------------
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'DIABETIC_FOOT_PRESENT',
    '糖尿病足（近 365 天有 E*.621 记录）',
    'ATOMIC',
    'CLINICAL_STATE',
    'BOOLEAN',
    '{"type":"EVENT_DIAGNOSIS_WITHIN_DAYS","params":{"icdPrefixes":["E08.621","E09.621","E10.621","E11.621","E13.621"],"windowDays":365,"confidence":"HIGH"}}',
    NULL,
    365
);

-- ---------------------------------------------------------------------------
-- HYPOGLYCEMIA_EVENT_180D：低血糖事件（近 180 天有 E16.2 / E*.64 就诊记录）
-- ---------------------------------------------------------------------------
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'HYPOGLYCEMIA_EVENT_180D',
    '低血糖事件（近 180 天有 E16.2 / E*.64 记录）',
    'ATOMIC',
    'CLINICAL_STATE',
    'BOOLEAN',
    '{"type":"EVENT_DIAGNOSIS_WITHIN_DAYS","params":{"icdPrefixes":["E16.2","E08.64","E09.64","E10.64","E11.64","E13.64"],"windowDays":180,"confidence":"HIGH"}}',
    NULL,
    180
);

-- ---------------------------------------------------------------------------
-- ACUTE_CV_EVENT_180D：急性心脑血管事件（近 180 天有 I21/I22/I20.0/I24/I60-I64/G45 记录）
-- ---------------------------------------------------------------------------
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'ACUTE_CV_EVENT_180D',
    '急性心脑血管事件（近 180 天 I21/I22/I20.0/I24/I60-I64/G45）',
    'ATOMIC',
    'CLINICAL_STATE',
    'BOOLEAN',
    '{"type":"EVENT_DIAGNOSIS_WITHIN_DAYS","params":{"icdPrefixes":["I21","I22","I20.0","I24","I60","I61","I62","I63","I64","G45"],"windowDays":180,"confidence":"HIGH"}}',
    NULL,
    180
);
