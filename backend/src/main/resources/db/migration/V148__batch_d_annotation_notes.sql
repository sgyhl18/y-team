-- =============================================================================
-- V148: Batch D 注解列 — 业务约束/V1过渡说明/使用边界，不改任何执行逻辑
-- 仅新增 logic_note / profile_note 列并填入文字，规则引擎不读这两列。
-- =============================================================================

-- task_type 颜色字段说明（V13 ADD COLUMN 定义的 '黄'/'红'/'绿' 默认值）：
-- '红'/'黄'/'绿' 是展示/调度属性（前端标色、排序优先级），不得被规则引擎当判定条件读取。
-- 若规则需要"紧急程度"语义，应从 caregap gap_tier CORE/IMPORTANT 或 riskLevel R2/R3 取值。

-- ── Section 1: cfe_feature_def 注解列 ──────────────────────────────────────────

ALTER TABLE cfe_feature_def
    ADD COLUMN logic_note VARCHAR(500) NULL
    COMMENT 'Batch D 治理注解：临床/工程约束说明，规则引擎不读此列';

-- HTN 阈值注解
UPDATE cfe_feature_def
SET logic_note = 'V1 收缩压代理阈值（SBP < 140 mmHg，windowDays=90 全程在范围内）。DBP 暂缺；下轮补 DBP 分支后改为 140/90 复合条件。不得直接用于高血压控制达标临床认定。'
WHERE feature_code = 'HTN_CONTROLLED';

UPDATE cfe_feature_def
SET logic_note = 'V1 系统 severe escalation 阈值（SBP ≥ 160 mmHg）。该值为安全升级触发信号，非高血压分级诊断定义（诊断分级由医生执行，不由系统自动判定）。'
WHERE feature_code = 'HTN_SEVERELY_UNCONTROLLED';

-- CHD 二级预防注解
UPDATE cfe_feature_def
SET logic_note = 'V1 二级预防 PDC ≥ 0.8 达标标准（ICD 前缀 I20-I25）。当前仅覆盖 CHD_PRESENT 前提；CBVD 二级预防 PDC 阈值待单独配置。'
WHERE feature_code = 'CHD_SECONDARY_PREVENTION';

-- 利用率阈值注解（V1 运营阈值，非临床硬标准）
UPDATE cfe_feature_def
SET logic_note = 'V1 运营阈值：急诊频繁定义为 90 天内 ≥2 次急诊。基于文献估算，上线后以真实数据校准（目标人群实际分布）。'
WHERE feature_code = 'HIGH_ED_UTILIZATION_90D';

UPDATE cfe_feature_def
SET logic_note = 'V1 运营阈值：重复住院定义为 180 天内 ≥2 次住院。基于文献估算，上线后以真实数据校准。'
WHERE feature_code = 'REPEATED_HOSPITALIZATION_180D';

UPDATE cfe_feature_def
SET logic_note = 'V1 运营阈值：出院后 30 天高风险窗口。30 天为行业通用再住院质控窗口（Medicare 标准），本项目直接采用，后续视数据可调整为 14D/60D。'
WHERE feature_code = 'POST_DISCHARGE_WINDOW_30D';

UPDATE cfe_feature_def
SET logic_note = 'V1 多病共存定义：≥2 种慢病确认（8 个慢病标志位 OR）。minCount=2 是保守最低标准；高复杂度人群路径建议增设 minCount=3 变体。'
WHERE feature_code = 'MULTIMORBIDITY_HIGH';

-- ── Section 2: care_gap_threshold_profiles 注解列 ──────────────────────────────

ALTER TABLE care_gap_threshold_profiles
    ADD COLUMN profile_note VARCHAR(500) NULL
    COMMENT 'Batch D 注解：适用场景与限制说明';

UPDATE care_gap_threshold_profiles
SET profile_note = '仅适用于老年且合并复杂/脆弱因素的糖尿病患者（如预期寿命有限、认知障碍、低血糖高风险）。不覆盖所有老年糖友 —— 普通老年患者仍适用 DM_HBA1C_STANDARD (7.0%)。分配决策由家医在 CareGap 评估时按 patient_complexity_flag 选取，不可自动套用年龄条件。'
WHERE profile_code = 'DM_HBA1C_ELDERLY';
