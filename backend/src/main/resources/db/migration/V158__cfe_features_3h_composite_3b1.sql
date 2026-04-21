-- =============================================================================
-- V158: Round 3b.1 · v1.0 三高组合/身份类 CFE feature 新增
--
-- 芹芹 2026-04-19 拍板（v1.0 §2.1 / §2.2 + Phase 3b.1）：
--   A + D + F 方案：LIPID_PRESENT 做 DYSLIPIDEMIA_CONFIRMED 别名 +
--   MULTI_CHRONIC_PRESENT 做 MULTIMORBIDITY_HIGH 别名（transitional）+
--   H 系列组合依赖 canonical LIPID_PRESENT。
--
-- 权威依据：frontend/rules/19-tag-dictionary-3h-v1.md §2.1 §2.2
--
-- 本轮只含 4 个组合/身份 CFE，无 ICD / 实验室阈值 / 药物数据源等新业务决策。
-- Phase 3b.2-3b.6（MI/STROKE/PAD/DKD/EGFR_LOW/PDC 分 domain 等 ≥16 个 CFE）
-- 留下轮按批拍板落地。
-- =============================================================================

-- ---------------------------------------------------------------------------
-- LIPID_PRESENT：v1.0 canonical 血脂异常身份 CFE
-- 本轮做 DYSLIPIDEMIA_CONFIRMED 的 COMPOSITE_OR 代理，保留 legacy 兼容，
-- 后续 pathway/workflow/tag 字典引用统一 LIPID_PRESENT。
-- ---------------------------------------------------------------------------
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'LIPID_PRESENT',
    '血脂异常存在（v1.0 canonical，alias of DYSLIPIDEMIA_CONFIRMED）',
    'COMPOSITE',
    'DISEASE_IDENTITY',
    'BOOLEAN',
    '{"type":"COMPOSITE_OR","params":{"features":["DYSLIPIDEMIA_CONFIRMED"],"confidence":"HIGH"}}',
    '["DYSLIPIDEMIA_CONFIRMED"]',
    365
);

-- ---------------------------------------------------------------------------
-- H2_3H_PRESENT：三高中任意 2 病合并
-- 依赖 canonical LIPID_PRESENT（不是 DYSLIPIDEMIA_CONFIRMED）—— 芹芹 Q-3-3 = F
-- ---------------------------------------------------------------------------
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'H2_3H_PRESENT',
    '三高中任意两病合并（HTN + DM + LIPID 取 ≥2）',
    'COMPOSITE',
    'CLINICAL_STATE',
    'BOOLEAN',
    '{"type":"COMPOSITE_COUNT","params":{"features":["HTN_PRESENT","DM_PRESENT","LIPID_PRESENT"],"minCount":2,"confidence":"HIGH"}}',
    '["HTN_PRESENT","DM_PRESENT","LIPID_PRESENT"]',
    365
);

-- ---------------------------------------------------------------------------
-- H3_PRESENT：三高齐全
-- ---------------------------------------------------------------------------
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'H3_PRESENT',
    '三高齐全（HTN + DM + LIPID 全部 TRUE）',
    'COMPOSITE',
    'CLINICAL_STATE',
    'BOOLEAN',
    '{"type":"COMPOSITE_COUNT","params":{"features":["HTN_PRESENT","DM_PRESENT","LIPID_PRESENT"],"minCount":3,"confidence":"HIGH"}}',
    '["HTN_PRESENT","DM_PRESENT","LIPID_PRESENT"]',
    365
);

-- ---------------------------------------------------------------------------
-- MULTI_CHRONIC_PRESENT：多慢病
--
-- Round 3b.1 transitional alias:
-- MULTI_CHRONIC_PRESENT currently proxies MULTIMORBIDITY_HIGH.
-- May be narrowed in future to 3H-related multimorbidity definition
-- （三高+并发症专属版本）—— 芹芹 2026-04-19 备注。
-- 当前两者 TRUE 条件完全等价（COMPOSITE_OR，单特征代理）。
-- ---------------------------------------------------------------------------
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'MULTI_CHRONIC_PRESENT',
    '多慢病存在（v1.0 canonical，transitional alias of MULTIMORBIDITY_HIGH）',
    'COMPOSITE',
    'CLINICAL_STATE',
    'BOOLEAN',
    '{"type":"COMPOSITE_OR","params":{"features":["MULTIMORBIDITY_HIGH"],"confidence":"HIGH"}}',
    '["MULTIMORBIDITY_HIGH"]',
    365
);
