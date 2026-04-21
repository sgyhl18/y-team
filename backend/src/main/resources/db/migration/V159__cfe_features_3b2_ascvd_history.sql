-- =============================================================================
-- V159: Round 3b.2 · 心脑血管病史类 CFE feature 新增（3 条）
--
-- 芹芹 2026-04-19 拍板（3b.2 v1.0）：
--   MI_HISTORY        = 独立 CHRONIC_DISEASE_CHECK（I21.*/I22.*/I25.2，不含 I20/I25.1）
--   STROKE_HISTORY    = COMPOSITE_OR([CBVD_PRESENT])（alias，ICD 范围与 CBVD_PRESENT 重合）
--   PAD_PRESENT       = 独立 CHRONIC_DISEASE_CHECK（I70.2/I73.8/I73.9/E08.51–E13.51）
--
-- 拍板要点（b + CLINICAL_STATE）：
--   1. STROKE_HISTORY 不独立做新原子 ICD（避免与 V127 CBVD_PRESENT 的 I60-I69 范围完全重复
--      造成两条等价原子规则），采用 alias → canonical CBVD_PRESENT
--   2. semantic_role = CLINICAL_STATE（沿用 V149 PCI_CABG_HISTORY / CANCER_DIAGNOSIS_HISTORY
--      的既往事件/临床状态语义，不走 DISEASE_IDENTITY）
--   3. MI_HISTORY 的 ICD 范围（I21/I22/I25.2）是 CHD_PRESENT(I20-I25) 的严格子集，不能做
--      alias（CHD=TRUE 不蕴含 MI=TRUE，如 bf01_zhao 只有 I25 冠心病）
--   4. 不含 G45(TIA) / I65/I66(狭窄) / Z86.73(卒中个人史) —— v1 保守策略，避免 PW_STROKE
--      过入组事件重演
--   5. 不含 I73.0(Raynaud) / I73.1(Buerger) / I74.*(急性栓塞) —— 语义不是动脉粥样硬化性 PAD
--
-- 权威依据：芹芹 2026-04-19 拍板 · 3b.2 v1.0 规则草案（见当轮对话记录）
-- 参考规则文档：frontend/rules/19-tag-dictionary-3h-v1.md §2.3 心脑血管并发症
-- 参考先例：V149 PCI_CABG_HISTORY / CANCER_DIAGNOSIS_HISTORY（同模板）
--          V158 LIPID_PRESENT alias of DYSLIPIDEMIA_CONFIRMED（同 alias 模式）
--
-- 本轮不含 3b.3（DKD/EGFR/ACR）/ 3b.4（DIABETIC_FOOT/INSULIN/HYPOGLYCEMIA/ACUTE_CV）/
-- 3b.5（LAB_PRESENT 三条）/ 3b.6（PDC 分 domain 8 条），留待 LIS 数据流专项后续批次。
-- =============================================================================

-- ---------------------------------------------------------------------------
-- MI_HISTORY：心肌梗死病史（独立 CHRONIC_DISEASE_CHECK）
-- ICD 范围：I21.* 急性心梗 / I22.* 后续心梗 / I25.2 陈旧性心梗
-- 排除：I20(心绞痛) / I25.1(慢性冠心病)（归 CHD_PRESENT 职责）
-- 2+1 口径：12 个月内 ≥2 次门诊 OR ≥1 次住院
-- ---------------------------------------------------------------------------
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'MI_HISTORY',
    '心肌梗死病史（急性/后续/陈旧）',
    'ATOMIC',
    'CLINICAL_STATE',
    'BOOLEAN',
    '{"type":"CHRONIC_DISEASE_CHECK","params":{"icdPrefixes":["I21","I22","I25.2"],"confidence":"HIGH"}}',
    NULL,
    365
);

-- ---------------------------------------------------------------------------
-- STROKE_HISTORY：脑卒中病史（alias → CBVD_PRESENT）
--
-- 草案 ICD 范围 I60/I61/I62/I63/I64/I69 与 V127 CBVD_PRESENT 完全一致。
-- 采用 alias 避免重复原子规则，保留 STROKE_HISTORY 作下游 tag/pathway 的 canonical 引用，
-- 未来如需窄化（如排除 I69 后遗症、或纳入 G45 TIA）可改本条 evaluation_json。
--
-- DAG 依赖：CBVD_PRESENT 必须先完成计算（拓扑顺序保证，参考 V149 ASCVD_CONFIRMED 模式）
-- ---------------------------------------------------------------------------
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'STROKE_HISTORY',
    '脑卒中病史（alias of CBVD_PRESENT）',
    'COMPOSITE',
    'CLINICAL_STATE',
    'BOOLEAN',
    '{"type":"COMPOSITE_OR","params":{"features":["CBVD_PRESENT"],"confidence":"HIGH"}}',
    '["CBVD_PRESENT"]',
    365
);

-- ---------------------------------------------------------------------------
-- PAD_PRESENT：外周动脉疾病（独立 CHRONIC_DISEASE_CHECK）
-- ICD 范围：
--   I70.2  四肢动脉粥样硬化
--   I73.8  其他特指外周血管病
--   I73.9  未特指外周血管病
--   E08.51/E09.51/E10.51/E11.51/E13.51  糖尿病伴外周循环并发症（5 类糖尿病）
-- 排除：I73.0(Raynaud) / I73.1(Buerger) / I74.*(急性栓塞/血栓) —— v1 保守不混入动脉粥样硬化性 PAD
-- ---------------------------------------------------------------------------
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'PAD_PRESENT',
    '外周动脉疾病（动脉粥样硬化性）',
    'ATOMIC',
    'CLINICAL_STATE',
    'BOOLEAN',
    '{"type":"CHRONIC_DISEASE_CHECK","params":{"icdPrefixes":["I70.2","I73.8","I73.9","E08.51","E09.51","E10.51","E11.51","E13.51"],"confidence":"HIGH"}}',
    NULL,
    365
);
