-- =============================================================================
-- V168: Workflow 开工前置 · 2 条 CFE feature
--
-- 芹芹 2026-04-19 S0 拍板(规则 1=B / 规则 2=c):
--   规则 1: DM_UNCONTROLLED 采用 COMPOSITE_OR alias(canonical 命名,和
--           HTN_UNCONTROLLED 对齐,复用 V158 LIPID_PRESENT → DYSLIPIDEMIA_CONFIRMED
--           的 alias 模式),零 evaluator 改动
--   规则 2: EP_POST_DISCHARGE_30D 复用现有 DISCHARGE_WINDOW evaluator
--           (V127 里 CKD_ON_DIALYSIS 等已用过此 evaluator),零新 evaluator 改动
--
-- 用途:trigger_map 首批 6 条(V169 seed)中 F-2 / F-3 / F-5 / F-6 依赖这 2 条 feature。
-- =============================================================================

-- ---------------------------------------------------------------------------
-- DM_UNCONTROLLED · 糖尿病控制不佳(alias of FPG_UNCONTROLLED)
-- 芹芹 2026-04-19 S0 规则1 拍板 B 方案:canonical 命名对齐 HTN_UNCONTROLLED
-- 未来如需严格定义(DM_PRESENT AND HbA1c≥7 AND ...),改本条 evaluation_json
-- ---------------------------------------------------------------------------
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'DM_UNCONTROLLED',
    '糖尿病控制不佳(alias of FPG_UNCONTROLLED)',
    'COMPOSITE',
    'CLINICAL_STATE',
    'BOOLEAN',
    '{"type":"COMPOSITE_OR","params":{"features":["FPG_UNCONTROLLED"],"confidence":"HIGH"}}',
    '["FPG_UNCONTROLLED"]',
    14
);

-- ---------------------------------------------------------------------------
-- EP_POST_DISCHARGE_30D · 近 30 天有住院出院记录
-- 芹芹 2026-04-19 S0 规则2 拍板 c 方案:复用 DISCHARGE_WINDOW evaluator
-- Epoch flag 类 feature,用于 POST_DISCHARGE_7D bundle 触发
-- ---------------------------------------------------------------------------
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'EP_POST_DISCHARGE_30D',
    '近 30 天有住院出院记录',
    'ATOMIC',
    'CLINICAL_STATE',
    'BOOLEAN',
    '{"type":"DISCHARGE_WINDOW","params":{"windowDays":30,"confidence":"HIGH"}}',
    NULL,
    30
);
