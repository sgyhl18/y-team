-- =============================================================================
-- V160: Round 3b.3 + 3b.5 · LIS/CFE 数据流专项 · 6 条 CFE feature + 6 条 LIS seed
--
-- 芹芹 2026-04-19 拍板（B 方案 + option-3 + (ii) 正向 DKD 样本）：
--   1) evaluator 范围：B（LAB_PRESENT + LAB_VALUE 两个新 evaluator，已在 JAR 侧 V159 后增）
--   2) DKD 建模路线：d1（新增中间 feature DKD_LAB_RISK，零 evaluator 改动，走现有 DERIVED_AND）
--   3) seed 数值口径：option-3 + (ii)
--      - 只给 li_father / li_mother 两人补完整 LIS seed（其他 6 persona 本轮不填 → UNKNOWN 不断言）
--      - li_mother uacr = 45 mg/g（异常,触发 ALBUMINURIA_PRESENT=TRUE → DKD_LAB_RISK=TRUE → DKD_PRESENT=TRUE 正向闭环）
--      - li_father 三项全达标/健康中值，走正常/存在路径
--
-- ⚠️ 本轮 LIS seed **仅供 E2E 验证 DKD 正向路径**，不代表正式临床回填策略。
--    真实 LIS 接入（申康 36 家三甲 / 医保局 HIS）后，seed 将逐步被真实数据替换。
--
-- 业务阈值拍板明细（#36 硬禁区 ①）：
--   HBA1C_RECENT_90D.windowDays   = 90  天
--   LDL_RECENT_180D.windowDays    = 180 天
--   ALBUMINURIA_PRESENT:    uacr ≥ 30 mg/g  @ windowDays=365   （KDIGO 2024 CKD 风险分层）
--   EGFR_LOW:               egfr < 60 mL/min/1.73m²  @ windowDays=365
--   metric_code canonical: hba1c / ldl / uacr / egfr（未来 LIS 接入走 LOINC → canonical 映射）
--   review_days 按 windowDays 锚定（语义自洽：窗口过期即重评）
--
-- DKD 建模 d1：
--   DKD_LAB_RISK = COMPOSITE_OR([ALBUMINURIA_PRESENT, EGFR_LOW, CKD_PRESENT])
--   DKD_PRESENT  = DERIVED_AND(requireFeatures=[DM_PRESENT, DKD_LAB_RISK], condition=ALWAYS_TRUE)
--
-- 参考先例：V127 CHRONIC_DISEASE_CHECK 模板 / V149 ATOMIC feature 模板 / V158 COMPOSITE_OR alias 模板
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Step 1：LIS seed（li_father 3 条 + li_mother 3 条，共 6 条）
--
-- 测量时间用 DATE_ADD(CURRENT_DATE, INTERVAL -N DAY)，让 seed 相对 migration 应用时刻
-- 动态落在窗口内，避免固定日期随时间推移出窗造成 E2E 漂移。
-- ---------------------------------------------------------------------------

-- li_father（脑卒中+高血压，非 DM 非 CKD）—— 健康体检型样本，全达标
INSERT INTO lab_results (person_key, metric_code, metric_name, loinc_code, result_value, result_unit,
                          measured_at, abnormal_flag, source_type) VALUES
('li_father', 'hba1c', '糖化血红蛋白',       '4548-4', 5.600,  '%',              DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -30 DAY), 'N', 'SEED'),
('li_father', 'uacr',  '尿白蛋白/肌酐比值',  '9318-7', 15.000, 'mg/g',           DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -60 DAY), 'N', 'SEED'),
('li_father', 'egfr',  '估算肾小球滤过率',   '62238-1', 78.000, 'mL/min/1.73m2', DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -60 DAY), 'N', 'SEED');

-- li_mother（DM+HTN）—— 故意 uacr=45 触发 ALBUMINURIA_PRESENT=TRUE → DKD 正向路径
--   ldl=2.4  mmol/L   达标（DM 无 ASCVD 目标 <2.6）
--   uacr=45 mg/g      异常（≥30 触发 ALBUMINURIA_PRESENT=TRUE）
--   egfr=82 mL/min/1.73m2  正常（无 CKD）
-- 期望链路：ALBUMINURIA_PRESENT=TRUE → DKD_LAB_RISK=TRUE → DKD_PRESENT=TRUE（因 DM_PRESENT 已 TRUE）
INSERT INTO lab_results (person_key, metric_code, metric_name, loinc_code, result_value, result_unit,
                          measured_at, abnormal_flag, source_type) VALUES
('li_mother', 'ldl',   '低密度脂蛋白胆固醇', '2089-1',  2.400, 'mmol/L',         DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -60 DAY), 'N', 'SEED'),
('li_mother', 'uacr',  '尿白蛋白/肌酐比值',  '9318-7',  45.000, 'mg/g',          DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -45 DAY), 'H', 'SEED'),
('li_mother', 'egfr',  '估算肾小球滤过率',   '62238-1', 82.000, 'mL/min/1.73m2', DATE_ADD(CURRENT_TIMESTAMP, INTERVAL -45 DAY), 'N', 'SEED');

-- ---------------------------------------------------------------------------
-- Step 2：CFE feature defs（6 条，按 DAG 依赖顺序）
--
-- Layer A（ATOMIC，LAB_*）：
--   HBA1C_RECENT_90D / LDL_RECENT_180D      → LAB_PRESENT
--   ALBUMINURIA_PRESENT / EGFR_LOW          → LAB_VALUE
-- Layer B（COMPOSITE）：
--   DKD_LAB_RISK = COMPOSITE_OR([ALBUMINURIA_PRESENT, EGFR_LOW, CKD_PRESENT])
-- Layer C（DERIVED）：
--   DKD_PRESENT = DERIVED_AND([DM_PRESENT, DKD_LAB_RISK], condition=ALWAYS_TRUE)
-- ---------------------------------------------------------------------------

-- HBA1C_RECENT_90D：最近 90 天有 HbA1c 记录
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'HBA1C_RECENT_90D',
    'HbA1c 近 90 天有记录',
    'ATOMIC',
    'CLINICAL_STATE',
    'BOOLEAN',
    '{"type":"LAB_PRESENT","params":{"metric":"hba1c","windowDays":90,"confidence":"HIGH"}}',
    NULL,
    90
);

-- LDL_RECENT_180D：最近 180 天有 LDL 记录
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'LDL_RECENT_180D',
    'LDL 近 180 天有记录',
    'ATOMIC',
    'CLINICAL_STATE',
    'BOOLEAN',
    '{"type":"LAB_PRESENT","params":{"metric":"ldl","windowDays":180,"confidence":"HIGH"}}',
    NULL,
    180
);

-- ALBUMINURIA_PRESENT：最近 365 天 UACR ≥ 30 mg/g（KDIGO 2024 显著白蛋白尿口径）
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'ALBUMINURIA_PRESENT',
    '白蛋白尿存在（UACR ≥ 30 mg/g）',
    'ATOMIC',
    'CLINICAL_STATE',
    'BOOLEAN',
    '{"type":"LAB_VALUE","params":{"metric":"uacr","operator":">=","threshold":30,"windowDays":365,"confidence":"HIGH"}}',
    NULL,
    365
);

-- EGFR_LOW：最近 365 天 eGFR < 60 mL/min/1.73m²（KDIGO 2024 CKD 阈值）
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'EGFR_LOW',
    'eGFR 降低（< 60 mL/min/1.73m²）',
    'ATOMIC',
    'CLINICAL_STATE',
    'BOOLEAN',
    '{"type":"LAB_VALUE","params":{"metric":"egfr","operator":"<","threshold":60,"windowDays":365,"confidence":"HIGH"}}',
    NULL,
    365
);

-- DKD_LAB_RISK：肾脏风险信号合成（d1 路线中间件）
-- 语义：UACR 异常 OR eGFR 降低 OR CKD 已确诊 —— 任一为 TRUE 即视作存在肾损伤证据
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'DKD_LAB_RISK',
    '肾脏损伤风险信号（ALBUMINURIA OR EGFR_LOW OR CKD）',
    'COMPOSITE',
    'CLINICAL_STATE',
    'BOOLEAN',
    '{"type":"COMPOSITE_OR","params":{"features":["ALBUMINURIA_PRESENT","EGFR_LOW","CKD_PRESENT"],"confidence":"HIGH"}}',
    '["ALBUMINURIA_PRESENT","EGFR_LOW","CKD_PRESENT"]',
    365
);

-- DKD_PRESENT：糖尿病肾病（d1 建模 — DM_PRESENT AND DKD_LAB_RISK）
-- DERIVED_AND 逻辑：requireFeatures 两者都 TRUE → condition ALWAYS_TRUE → confirmed
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, depends_on_feature_codes_json, review_days)
VALUES (
    'DKD_PRESENT',
    '糖尿病肾病（DM + 肾损伤证据）',
    'DERIVED',
    'DISEASE_IDENTITY',
    'BOOLEAN',
    '{"type":"DERIVED_AND","params":{"requireFeatures":["DM_PRESENT","DKD_LAB_RISK"],"condition":{"type":"ALWAYS_TRUE","params":{}},"confidence":"HIGH"}}',
    '["DM_PRESENT","DKD_LAB_RISK"]',
    365
);
