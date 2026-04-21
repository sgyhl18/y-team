-- V106: 修正 V102 ltc_risk_assessments 表的 6 处业务规则错误
-- 对照原文: frontend/rules/11-ltc-risk-plan.md
--
-- 错误 1: social_score → bh_score（行为/认知维度，非"社会"维度）
-- 错误 2-5: ht2-ht5 列名与临床定义不符
-- 错误 6: 缺少硬触发有效期列（14/14/30/7/30 天）
-- 追加 Q4: 人工覆盖字段（第五节）

-- ─── 1. 维度名修正 ────────────────────────────────────────────────────────────
ALTER TABLE ltc_risk_assessments RENAME COLUMN social_score TO bh_score;

-- ─── 2. 硬触发列名修正（对照第二节原文）─────────────────────────────────────
-- ht1_recent_fall 正确，保留
ALTER TABLE ltc_risk_assessments RENAME COLUMN ht2_heavy_care          TO ht2_aspiration_pneumonia;
ALTER TABLE ltc_risk_assessments RENAME COLUMN ht3_feeding_tube         TO ht3_pressure_sore;
ALTER TABLE ltc_risk_assessments RENAME COLUMN ht4_cognitive_severe     TO ht4_vital_unstable;
ALTER TABLE ltc_risk_assessments RENAME COLUMN ht5_aggressive_behavior  TO ht5_solo_adl_severe;

-- ─── 3. 硬触发有效期列（触发时间 + 到期时间）────────────────────────────────
-- ht1: 14天  ht2: 14天  ht3: 30天  ht4: 7天  ht5: 30天
-- NULL = 当次未触发；有值 = 触发中，expires_at 内禁止自动降级
ALTER TABLE ltc_risk_assessments ADD COLUMN ht1_triggered_at DATETIME(6) NULL;
ALTER TABLE ltc_risk_assessments ADD COLUMN ht1_expires_at DATETIME(6) NULL;
ALTER TABLE ltc_risk_assessments ADD COLUMN ht2_triggered_at DATETIME(6) NULL;
ALTER TABLE ltc_risk_assessments ADD COLUMN ht2_expires_at DATETIME(6) NULL;
ALTER TABLE ltc_risk_assessments ADD COLUMN ht3_triggered_at DATETIME(6) NULL;
ALTER TABLE ltc_risk_assessments ADD COLUMN ht3_expires_at DATETIME(6) NULL;
ALTER TABLE ltc_risk_assessments ADD COLUMN ht4_triggered_at DATETIME(6) NULL;
ALTER TABLE ltc_risk_assessments ADD COLUMN ht4_expires_at DATETIME(6) NULL;
ALTER TABLE ltc_risk_assessments ADD COLUMN ht5_triggered_at DATETIME(6) NULL;
ALTER TABLE ltc_risk_assessments ADD COLUMN ht5_expires_at DATETIME(6) NULL;

-- ─── 4. 人工覆盖字段（第五节，Q4）──────────────────────────────────────────
-- 约束：不允许 RED → BLUE（跨两级降级），只允许升级
-- original_color = 系统评估颜色；override_color = 人工设定颜色
ALTER TABLE ltc_risk_assessments ADD COLUMN original_color VARCHAR(8) NULL;
ALTER TABLE ltc_risk_assessments ADD COLUMN override_color VARCHAR(8) NULL;
ALTER TABLE ltc_risk_assessments ADD COLUMN override_expiry_datetime DATETIME(6) NULL;
ALTER TABLE ltc_risk_assessments ADD COLUMN override_reason_code VARCHAR(32) NULL;
ALTER TABLE ltc_risk_assessments ADD COLUMN override_by VARCHAR(64) NULL;
ALTER TABLE ltc_risk_assessments ADD COLUMN override_at DATETIME(6) NULL;
