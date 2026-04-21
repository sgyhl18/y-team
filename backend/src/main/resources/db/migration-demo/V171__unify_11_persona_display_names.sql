-- =============================================================================
-- V171: 11 人双关名统一(SEED 数据统一迁移 · S53 波 1)
--
-- 背景:
--   admin 各模块(参保人档案 / 家医服务 / 转诊中心)与参保人端展示的
--   persona 名字分散在多批次 seed(V2 李家 5 人 / V140 bf01 3 人 / V126-V129
--   画像 3 人),加之冗余 patient_name/persona_name 字段在 10+ 张表里硬编码,
--   E2E 调试时辨识成本高。
--
-- 芹芹拍板 (2026-04-20):
--   · 11 人核心故事主角改双关名 · 内部辨识为主
--   · 李家健康三口(李健/张安康/李小康 — 康字家族)
--   · 李家老人(李长护/王双控)
--   · BF01 单病三人(周压控/吴糖控/赵冠心)
--   · 画像多病三人(刘三高/陈一脂/赵四病)
--   · persona_key 不动,只改 display_name / name / patient_name / persona_name
--
-- 范围:11 张表统一 UPDATE(health_profiles 权威 + 10 张冗余字段)
--   1. health_profiles.name
--   2. appointments.patient_name (V3)
--   3. med_contracts.patient_name (V21)
--   4. care_gap_instances.patient_name (V21/V24/V40)
--   5. ltc_applications.patient_name (V22)
--   6. ltc_assessments.patient_name (V22)
--   7. ltc_benefit_enrollments.patient_name (V22)
--   8. ltc_care_plan_items.patient_name (V22)
--   9. ltc_dispatch_orders.patient_name (V22)
--   10. ltc_review_cases.patient_name (V22)
--   11. benefit_grants.persona_name (V28)
--   + ltc_archive/ltc_supervision 冗余字段 (V132/V133)
--
-- 放 db/migration-demo/:只跑一次幂等 UPDATE,不累积 (feedback #41)
-- =============================================================================

-- ── 新名字对照 ────────────────────────────────────────────────────────────────
-- persona_key    旧名        新双关名    病种/角色记忆
-- li_main        李先生      李健        45 健康男主(姓谐音健康)
-- li_wife        张女士      张安康      42 健康女主
-- li_child       孩子        李小康      10 儿童
-- li_father      李大爷      李长护      76 R3 长护在服+卒中后遗
-- li_mother      王大妈      王双控      73 R2 糖尿+高压双控
-- bf01_zhou      周大爷      周压控      61 单高血压
-- bf01_wu        吴阿姨      吴糖控      57 单糖尿病
-- bf01_zhao      赵师傅      赵冠心      54 单冠心病
-- liu_h3         刘三高      刘三高      多病 H3(保持)
-- chen_lipid     陈一脂      陈一脂      血脂单病(保持)
-- zhao_ascvd     赵四病      赵四病      ASCVD 四病(保持)
-- =============================================================================

-- ── 1. health_profiles.name(权威字段)──
UPDATE health_profiles SET name = '李健'     WHERE persona_key = 'li_main';
UPDATE health_profiles SET name = '张安康'   WHERE persona_key = 'li_wife';
UPDATE health_profiles SET name = '李小康'   WHERE persona_key = 'li_child';
UPDATE health_profiles SET name = '李长护'   WHERE persona_key = 'li_father';
UPDATE health_profiles SET name = '王双控'   WHERE persona_key = 'li_mother';
UPDATE health_profiles SET name = '周压控'   WHERE persona_key = 'bf01_zhou';
UPDATE health_profiles SET name = '吴糖控'   WHERE persona_key = 'bf01_wu';
UPDATE health_profiles SET name = '赵冠心'   WHERE persona_key = 'bf01_zhao';
UPDATE health_profiles SET name = '刘三高'   WHERE persona_key = 'liu_h3';
UPDATE health_profiles SET name = '陈一脂'   WHERE persona_key = 'chen_lipid';
UPDATE health_profiles SET name = '赵四病'   WHERE persona_key = 'zhao_ascvd';

-- ── 2. appointments.patient_name ──
UPDATE appointments SET patient_name = '李健'   WHERE persona_key = 'li_main';
UPDATE appointments SET patient_name = '张安康' WHERE persona_key = 'li_wife';
UPDATE appointments SET patient_name = '李小康' WHERE persona_key = 'li_child';
UPDATE appointments SET patient_name = '李长护' WHERE persona_key = 'li_father';
UPDATE appointments SET patient_name = '王双控' WHERE persona_key = 'li_mother';
UPDATE appointments SET patient_name = '周压控' WHERE persona_key = 'bf01_zhou';
UPDATE appointments SET patient_name = '吴糖控' WHERE persona_key = 'bf01_wu';
UPDATE appointments SET patient_name = '赵冠心' WHERE persona_key = 'bf01_zhao';
UPDATE appointments SET patient_name = '刘三高' WHERE persona_key = 'liu_h3';
UPDATE appointments SET patient_name = '陈一脂' WHERE persona_key = 'chen_lipid';
UPDATE appointments SET patient_name = '赵四病' WHERE persona_key = 'zhao_ascvd';

-- ── 3. med_contracts.patient_name ──
UPDATE med_contracts SET patient_name = '李健'   WHERE persona_key = 'li_main';
UPDATE med_contracts SET patient_name = '张安康' WHERE persona_key = 'li_wife';
UPDATE med_contracts SET patient_name = '李小康' WHERE persona_key = 'li_child';
UPDATE med_contracts SET patient_name = '李长护' WHERE persona_key = 'li_father';
UPDATE med_contracts SET patient_name = '王双控' WHERE persona_key = 'li_mother';
UPDATE med_contracts SET patient_name = '周压控' WHERE persona_key = 'bf01_zhou';
UPDATE med_contracts SET patient_name = '吴糖控' WHERE persona_key = 'bf01_wu';
UPDATE med_contracts SET patient_name = '赵冠心' WHERE persona_key = 'bf01_zhao';
UPDATE med_contracts SET patient_name = '刘三高' WHERE persona_key = 'liu_h3';
UPDATE med_contracts SET patient_name = '陈一脂' WHERE persona_key = 'chen_lipid';
UPDATE med_contracts SET patient_name = '赵四病' WHERE persona_key = 'zhao_ascvd';

-- ── 4. care_gap_instances.patient_name ──
UPDATE care_gap_instances SET patient_name = '李健'   WHERE persona_key = 'li_main';
UPDATE care_gap_instances SET patient_name = '张安康' WHERE persona_key = 'li_wife';
UPDATE care_gap_instances SET patient_name = '李小康' WHERE persona_key = 'li_child';
UPDATE care_gap_instances SET patient_name = '李长护' WHERE persona_key = 'li_father';
UPDATE care_gap_instances SET patient_name = '王双控' WHERE persona_key = 'li_mother';
UPDATE care_gap_instances SET patient_name = '周压控' WHERE persona_key = 'bf01_zhou';
UPDATE care_gap_instances SET patient_name = '吴糖控' WHERE persona_key = 'bf01_wu';
UPDATE care_gap_instances SET patient_name = '赵冠心' WHERE persona_key = 'bf01_zhao';
UPDATE care_gap_instances SET patient_name = '刘三高' WHERE persona_key = 'liu_h3';
UPDATE care_gap_instances SET patient_name = '陈一脂' WHERE persona_key = 'chen_lipid';
UPDATE care_gap_instances SET patient_name = '赵四病' WHERE persona_key = 'zhao_ascvd';

-- ── 5-10. LTC center tables 6 张 · patient_name ──
UPDATE ltc_applications SET patient_name = '李健'   WHERE persona_key = 'li_main';
UPDATE ltc_applications SET patient_name = '张安康' WHERE persona_key = 'li_wife';
UPDATE ltc_applications SET patient_name = '李小康' WHERE persona_key = 'li_child';
UPDATE ltc_applications SET patient_name = '李长护' WHERE persona_key = 'li_father';
UPDATE ltc_applications SET patient_name = '王双控' WHERE persona_key = 'li_mother';
UPDATE ltc_applications SET patient_name = '周压控' WHERE persona_key = 'bf01_zhou';
UPDATE ltc_applications SET patient_name = '吴糖控' WHERE persona_key = 'bf01_wu';
UPDATE ltc_applications SET patient_name = '赵冠心' WHERE persona_key = 'bf01_zhao';
UPDATE ltc_applications SET patient_name = '刘三高' WHERE persona_key = 'liu_h3';
UPDATE ltc_applications SET patient_name = '陈一脂' WHERE persona_key = 'chen_lipid';
UPDATE ltc_applications SET patient_name = '赵四病' WHERE persona_key = 'zhao_ascvd';

UPDATE ltc_assessments SET patient_name = '李健'   WHERE persona_key = 'li_main';
UPDATE ltc_assessments SET patient_name = '张安康' WHERE persona_key = 'li_wife';
UPDATE ltc_assessments SET patient_name = '李小康' WHERE persona_key = 'li_child';
UPDATE ltc_assessments SET patient_name = '李长护' WHERE persona_key = 'li_father';
UPDATE ltc_assessments SET patient_name = '王双控' WHERE persona_key = 'li_mother';
UPDATE ltc_assessments SET patient_name = '周压控' WHERE persona_key = 'bf01_zhou';
UPDATE ltc_assessments SET patient_name = '吴糖控' WHERE persona_key = 'bf01_wu';
UPDATE ltc_assessments SET patient_name = '赵冠心' WHERE persona_key = 'bf01_zhao';
UPDATE ltc_assessments SET patient_name = '刘三高' WHERE persona_key = 'liu_h3';
UPDATE ltc_assessments SET patient_name = '陈一脂' WHERE persona_key = 'chen_lipid';
UPDATE ltc_assessments SET patient_name = '赵四病' WHERE persona_key = 'zhao_ascvd';

UPDATE ltc_benefit_enrollments SET patient_name = '李健'   WHERE persona_key = 'li_main';
UPDATE ltc_benefit_enrollments SET patient_name = '张安康' WHERE persona_key = 'li_wife';
UPDATE ltc_benefit_enrollments SET patient_name = '李小康' WHERE persona_key = 'li_child';
UPDATE ltc_benefit_enrollments SET patient_name = '李长护' WHERE persona_key = 'li_father';
UPDATE ltc_benefit_enrollments SET patient_name = '王双控' WHERE persona_key = 'li_mother';
UPDATE ltc_benefit_enrollments SET patient_name = '周压控' WHERE persona_key = 'bf01_zhou';
UPDATE ltc_benefit_enrollments SET patient_name = '吴糖控' WHERE persona_key = 'bf01_wu';
UPDATE ltc_benefit_enrollments SET patient_name = '赵冠心' WHERE persona_key = 'bf01_zhao';
UPDATE ltc_benefit_enrollments SET patient_name = '刘三高' WHERE persona_key = 'liu_h3';
UPDATE ltc_benefit_enrollments SET patient_name = '陈一脂' WHERE persona_key = 'chen_lipid';
UPDATE ltc_benefit_enrollments SET patient_name = '赵四病' WHERE persona_key = 'zhao_ascvd';

UPDATE ltc_care_plan_items SET patient_name = '李健'   WHERE persona_key = 'li_main';
UPDATE ltc_care_plan_items SET patient_name = '张安康' WHERE persona_key = 'li_wife';
UPDATE ltc_care_plan_items SET patient_name = '李小康' WHERE persona_key = 'li_child';
UPDATE ltc_care_plan_items SET patient_name = '李长护' WHERE persona_key = 'li_father';
UPDATE ltc_care_plan_items SET patient_name = '王双控' WHERE persona_key = 'li_mother';
UPDATE ltc_care_plan_items SET patient_name = '周压控' WHERE persona_key = 'bf01_zhou';
UPDATE ltc_care_plan_items SET patient_name = '吴糖控' WHERE persona_key = 'bf01_wu';
UPDATE ltc_care_plan_items SET patient_name = '赵冠心' WHERE persona_key = 'bf01_zhao';
UPDATE ltc_care_plan_items SET patient_name = '刘三高' WHERE persona_key = 'liu_h3';
UPDATE ltc_care_plan_items SET patient_name = '陈一脂' WHERE persona_key = 'chen_lipid';
UPDATE ltc_care_plan_items SET patient_name = '赵四病' WHERE persona_key = 'zhao_ascvd';

UPDATE ltc_dispatch_orders SET patient_name = '李健'   WHERE persona_key = 'li_main';
UPDATE ltc_dispatch_orders SET patient_name = '张安康' WHERE persona_key = 'li_wife';
UPDATE ltc_dispatch_orders SET patient_name = '李小康' WHERE persona_key = 'li_child';
UPDATE ltc_dispatch_orders SET patient_name = '李长护' WHERE persona_key = 'li_father';
UPDATE ltc_dispatch_orders SET patient_name = '王双控' WHERE persona_key = 'li_mother';
UPDATE ltc_dispatch_orders SET patient_name = '周压控' WHERE persona_key = 'bf01_zhou';
UPDATE ltc_dispatch_orders SET patient_name = '吴糖控' WHERE persona_key = 'bf01_wu';
UPDATE ltc_dispatch_orders SET patient_name = '赵冠心' WHERE persona_key = 'bf01_zhao';
UPDATE ltc_dispatch_orders SET patient_name = '刘三高' WHERE persona_key = 'liu_h3';
UPDATE ltc_dispatch_orders SET patient_name = '陈一脂' WHERE persona_key = 'chen_lipid';
UPDATE ltc_dispatch_orders SET patient_name = '赵四病' WHERE persona_key = 'zhao_ascvd';

UPDATE ltc_review_cases SET patient_name = '李健'   WHERE persona_key = 'li_main';
UPDATE ltc_review_cases SET patient_name = '张安康' WHERE persona_key = 'li_wife';
UPDATE ltc_review_cases SET patient_name = '李小康' WHERE persona_key = 'li_child';
UPDATE ltc_review_cases SET patient_name = '李长护' WHERE persona_key = 'li_father';
UPDATE ltc_review_cases SET patient_name = '王双控' WHERE persona_key = 'li_mother';
UPDATE ltc_review_cases SET patient_name = '周压控' WHERE persona_key = 'bf01_zhou';
UPDATE ltc_review_cases SET patient_name = '吴糖控' WHERE persona_key = 'bf01_wu';
UPDATE ltc_review_cases SET patient_name = '赵冠心' WHERE persona_key = 'bf01_zhao';
UPDATE ltc_review_cases SET patient_name = '刘三高' WHERE persona_key = 'liu_h3';
UPDATE ltc_review_cases SET patient_name = '陈一脂' WHERE persona_key = 'chen_lipid';
UPDATE ltc_review_cases SET patient_name = '赵四病' WHERE persona_key = 'zhao_ascvd';

-- ── 11. benefit_grants.persona_name ──
UPDATE benefit_grants SET persona_name = '李健'   WHERE persona_key = 'li_main';
UPDATE benefit_grants SET persona_name = '张安康' WHERE persona_key = 'li_wife';
UPDATE benefit_grants SET persona_name = '李小康' WHERE persona_key = 'li_child';
UPDATE benefit_grants SET persona_name = '李长护' WHERE persona_key = 'li_father';
UPDATE benefit_grants SET persona_name = '王双控' WHERE persona_key = 'li_mother';
UPDATE benefit_grants SET persona_name = '周压控' WHERE persona_key = 'bf01_zhou';
UPDATE benefit_grants SET persona_name = '吴糖控' WHERE persona_key = 'bf01_wu';
UPDATE benefit_grants SET persona_name = '赵冠心' WHERE persona_key = 'bf01_zhao';
UPDATE benefit_grants SET persona_name = '刘三高' WHERE persona_key = 'liu_h3';
UPDATE benefit_grants SET persona_name = '陈一脂' WHERE persona_key = 'chen_lipid';
UPDATE benefit_grants SET persona_name = '赵四病' WHERE persona_key = 'zhao_ascvd';

-- ── 12-13. ltc_archive / ltc_supervision_task 的 patient_name ──
UPDATE ltc_archive SET patient_name = '李健'   WHERE persona_key = 'li_main';
UPDATE ltc_archive SET patient_name = '张安康' WHERE persona_key = 'li_wife';
UPDATE ltc_archive SET patient_name = '李小康' WHERE persona_key = 'li_child';
UPDATE ltc_archive SET patient_name = '李长护' WHERE persona_key = 'li_father';
UPDATE ltc_archive SET patient_name = '王双控' WHERE persona_key = 'li_mother';
UPDATE ltc_archive SET patient_name = '周压控' WHERE persona_key = 'bf01_zhou';
UPDATE ltc_archive SET patient_name = '吴糖控' WHERE persona_key = 'bf01_wu';
UPDATE ltc_archive SET patient_name = '赵冠心' WHERE persona_key = 'bf01_zhao';
UPDATE ltc_archive SET patient_name = '刘三高' WHERE persona_key = 'liu_h3';
UPDATE ltc_archive SET patient_name = '陈一脂' WHERE persona_key = 'chen_lipid';
UPDATE ltc_archive SET patient_name = '赵四病' WHERE persona_key = 'zhao_ascvd';

UPDATE ltc_supervision_task SET patient_name = '李健'   WHERE persona_key = 'li_main';
UPDATE ltc_supervision_task SET patient_name = '张安康' WHERE persona_key = 'li_wife';
UPDATE ltc_supervision_task SET patient_name = '李小康' WHERE persona_key = 'li_child';
UPDATE ltc_supervision_task SET patient_name = '李长护' WHERE persona_key = 'li_father';
UPDATE ltc_supervision_task SET patient_name = '王双控' WHERE persona_key = 'li_mother';
UPDATE ltc_supervision_task SET patient_name = '周压控' WHERE persona_key = 'bf01_zhou';
UPDATE ltc_supervision_task SET patient_name = '吴糖控' WHERE persona_key = 'bf01_wu';
UPDATE ltc_supervision_task SET patient_name = '赵冠心' WHERE persona_key = 'bf01_zhao';
UPDATE ltc_supervision_task SET patient_name = '刘三高' WHERE persona_key = 'liu_h3';
UPDATE ltc_supervision_task SET patient_name = '陈一脂' WHERE persona_key = 'chen_lipid';
UPDATE ltc_supervision_task SET patient_name = '赵四病' WHERE persona_key = 'zhao_ascvd';
