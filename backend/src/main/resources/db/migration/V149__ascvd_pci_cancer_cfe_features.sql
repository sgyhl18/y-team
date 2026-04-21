-- =============================================================================
-- V149: 新增 3 个 CFE feature — ASCVD_CONFIRMED / PCI_CABG_HISTORY / CANCER_DIAGNOSIS_HISTORY
-- F-route 规则库缺口补全（zhao_ascvd persona 矩阵 PASS 依赖）
-- =============================================================================

-- ASCVD_CONFIRMED: 冠心病 OR 脑血管病 任一确诊即为 ASCVD
-- 是 COMPOSITE_OR，依赖 CHD_PRESENT / CBVD_PRESENT 先完成计算（DAG 拓扑顺序保证）
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'ASCVD_CONFIRMED',
    'ASCVD确诊（冠心病或脑血管病）',
    'COMPOSITE',
    'CLINICAL_STATE',
    'BOOLEAN',
    '{"type":"COMPOSITE_OR","params":{"features":["CHD_PRESENT","CBVD_PRESENT"],"confidence":"HIGH"}}',
    '["CHD_PRESENT","CBVD_PRESENT"]',
    180
);

-- PCI_CABG_HISTORY: 通过 Z95.1（CABG旁路移植史）/ Z95.5（冠状动脉支架植入史）ICD 记录判断
-- 2+1 口径：chronic_diseases 表有 Z95.x 且至少 1 次住院记录（原始介入手术住院）
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'PCI_CABG_HISTORY',
    'PCI/CABG手术史（冠状动脉介入或旁路移植）',
    'ATOMIC',
    'CLINICAL_STATE',
    'BOOLEAN',
    '{"type":"CHRONIC_DISEASE_CHECK","params":{"icdPrefixes":["Z95.1","Z95.5"],"confidence":"HIGH"}}',
    NULL,
    365
);

-- CANCER_DIAGNOSIS_HISTORY: C* 前缀涵盖 ICD-10 全类恶性肿瘤
-- 用于 LIPID_LDL_PRIMARY_PREVENTION 的 excludeFeatures 并非此条，
-- 但 CANCER_ACTIVE_TREATMENT 等 CareGap exclude 场景需要此 feature
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'CANCER_DIAGNOSIS_HISTORY',
    '恶性肿瘤诊断史（ICD-10 C* 编码）',
    'ATOMIC',
    'CLINICAL_STATE',
    'BOOLEAN',
    '{"type":"CHRONIC_DISEASE_CHECK","params":{"icdPrefixes":["C"],"confidence":"HIGH"}}',
    NULL,
    365
);
