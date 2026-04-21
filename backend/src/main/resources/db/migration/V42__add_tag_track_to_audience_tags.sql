-- ============================================================
-- V42: 五轨架构 — 为 audience_tags 添加 tag_track 分类列
-- tag_track 将 34 条标签归入五轨：
--   main_layer      主层级（L0~L5，互斥仲裁）
--   audience         受众标签（人口学特征）
--   disease_program  专病项目标签
--   episode          急性事件标记（时间窗口 Phase 2 落地）
--   special_access   特殊通道标记
-- ============================================================

-- 1. 加列（无默认值，新增规则必须显式赋值）
ALTER TABLE audience_tags ADD COLUMN tag_track VARCHAR(30);

-- 2. 显式回填：主层级 (6)
UPDATE audience_tags SET tag_track = 'main_layer' WHERE value IN
  ('L0_healthy','L1_high_risk','L2_chronic_stable','L3_chronic_unstable',
   'L4_major_disease','L5_rehab_ltc');

-- 受众标签 (2)
UPDATE audience_tags SET tag_track = 'audience' WHERE value IN ('child','DEM_SCREEN_65P');

-- 专病项目标签 (18 — 含 L1_cancer_risk, L1_metabolic_risk, N03_dementia_risk)
UPDATE audience_tags SET tag_track = 'disease_program' WHERE value IN
  ('L1_cancer_risk','L1_metabolic_risk',
   'V01_hypertension','V02_diabetes','V06_af','I01_ra','C05_cancer_remission',
   'V03_hypertension_dm_complex','V07_heart_failure','K01_ckd_early',
   'R01_copd','R02_severe_asthma','I02_ibd',
   'K02_ckd_dialysis_prep','K03_dialysis',
   'N02_fall_risk','N03_dementia_risk','N04_ltc_threshold','disability');

-- 急性事件标记 (7)
UPDATE audience_tags SET tag_track = 'episode' WHERE value IN
  ('C02_cancer_diagnosis','C03_cancer_surgery','C04_cancer_advanced','C06_palliative',
   'V04_post_mi','V05_stroke_rehab','N01_fracture_rehab');

-- 特殊通道标记 (1) — 保留 layer_code='S' 作为 legacy
UPDATE audience_tags SET tag_track = 'special_access' WHERE value = 'S_rare_disease';

-- 3. 加 NOT NULL 约束
ALTER TABLE audience_tags MODIFY COLUMN tag_track VARCHAR(30) NOT NULL;

-- 4. Bug #2 修复：R01_copd 住院阈值 >=2 → >=1（GOLD 2025 指南）
UPDATE audience_tags
SET identification_rules = REPLACE(identification_rules, '"inpt_12m_gte":2', '"inpt_12m_gte":1')
WHERE value = 'R01_copd' AND identification_rules LIKE '%inpt_12m_gte%';
