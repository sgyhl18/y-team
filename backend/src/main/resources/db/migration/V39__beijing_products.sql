-- V39__beijing_products.sql
-- 北京项目：插入6款北京本地 BJ_COMMERCIAL 保险产品
-- 产品来源：frontend/shared/city-configs/beijing.ts products 字段 + 北京惠民健康守护计划

-- ── 1. 插入6款北京商业保险产品 ─────────────────────────────────────────────────

INSERT INTO insurance_products
  (product_code, name, badge, theme_color, price_label, price_min, tagline, description,
   enabled, sort_order, insurance_company, age_range, coverage_period,
   health_mgmt_services, rate_table_json, drug_catalog_name, product_type)
VALUES
  ('BJ_FENGDI', '年度风险兜底保险（北京版）', '兜底保障', 'blue', '政府惠民', 0,
   '北京参保居民年度灾难性医疗费用兜底险',
   '北京惠民健康守护计划定制险种，覆盖年度个人灾难性自付费用（超过2.8万元起付后100%报销），保额高达100万元，无需健康告知。',
   1, 10,
   '北京市医疗保障局指定承保', '不限', '1年',
   '慢病管理随访、在线家庭医生咨询、健康档案管理',
   '{"type":"fixed","rate":"政府补贴0元自付"}',
   NULL, 'BJ_COMMERCIAL'),

  ('BJ_ZHUANBING', '专病防治险（北京版）', '专病防治', 'emerald', '政府惠民', 0,
   '慢病及专病患者专项保障，含用药依从激励与并发症住院',
   '针对高血压、糖尿病、脑卒中等慢性病及专病人群，覆盖专病门诊自费、专病专药及并发症住院保障，完成年度健康管理任务保额最高可达100万元。',
   1, 20,
   '北京市医疗保障局指定承保', '18周岁以上', '1年',
   '专病管理随访、用药提醒、指标监测、并发症预警、家庭医生签约',
   '{"type":"pending"}',
   NULL, 'BJ_COMMERCIAL'),

  ('BJ_XUEPING', '升级学平险（北京版）', '学平险', 'sky', '¥79/年', 79,
   '北京在校学生专项医疗及意外保障，保额100万元',
   '覆盖在校学生门急诊、住院医疗及校内外意外伤害，含家长临时看护补贴及心理援助服务，可用医保个人账户支付保费。',
   1, 30,
   '北京人寿保险公司', '3-22周岁', '1年',
   '青少年健康档案、视力管理、心理健康评估、家长健康课堂',
   '{"type":"fixed","rate":"79元/年"}',
   NULL, 'BJ_COMMERCIAL'),

  ('BJ_XINTUANXIAN', '新团险（北京版）', '新团险', 'blue', '¥1200起/年', 1200,
   '北京政府指导示范性团体企补产品，最高保额200万元',
   '北京市政府指导、行业共识示范性团体企补产品，覆盖门诊急诊住院、特定药械及特定疾病康复医疗，支持企业团单及个人投保，最高保额200万元。',
   1, 40,
   '平安健康险（北京分公司）', '28天-65周岁', '1年',
   '企业健康报告、慢病管理、个人健康档案、线上家医、活力go、门诊协助、住院协助、就医陪诊、肿瘤MDT、远程康复',
   '{"type":"age_bands","bands":[{"label":"0-5岁","rate":"2200元"},{"label":"6-10岁","rate":"1900元"},{"label":"11-15岁","rate":"1500元"},{"label":"16-20岁","rate":"1200元"},{"label":"21-25岁","rate":"1400元"},{"label":"26-30岁","rate":"2000元"},{"label":"31-35岁","rate":"2300元"},{"label":"36-40岁","rate":"2800元"},{"label":"41-45岁","rate":"3400元"},{"label":"46-50岁","rate":"3800元"},{"label":"51-55岁","rate":"4500元"},{"label":"56-60岁","rate":"5200元"},{"label":"61-65岁","rate":"5800元"}]}',
   '北京新团险药品目录', 'BJ_COMMERCIAL'),

  ('BJ_HIGH_END', '高端医疗险（北京版）', '高端医疗险', 'violet', '待定', NULL,
   '覆盖协和、北医三院等顶级三甲特需，保额200万元',
   '覆盖北京协和、北医三院、北京天坛等顶级三甲医院特需门诊住院，含原研药及创新药、高值耗材，可选慢病医疗账户，最高保额200万元。',
   1, 50,
   '平安健康险（北京分公司）', '28天-70周岁', '1年',
   '专属健康档案、三甲特需门诊协助、住院陪诊、远程专家会诊、慢病随访',
   '{"type":"pending"}',
   NULL, 'BJ_COMMERCIAL'),

  ('BJ_ULTRA', '超高端医疗险（北京版）', '超高端医疗险', 'indigo', '待定', NULL,
   '含协和VIP保健医服务的超高端医疗险，保额400万元',
   '含北京协和医院VIP保健医服务，覆盖特需VIP住院体检、全系门急诊住院、特定药品及质子重离子治疗，最高保额400万元。',
   1, 60,
   '平安健康险（北京分公司）', '28天-70周岁', '1年',
   '协和专属健康档案、保健专家首访评估、VIP就医通道、专家点诊、住院VIP照护、海外就医协助',
   '{"type":"pending"}',
   NULL, 'BJ_COMMERCIAL');

-- ── 2. 插入保障责任 ────────────────────────────────────────────────────────────

-- 年度风险兜底保险（3条）
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '年度灾难性自付医疗费用保险金', '100万元', '100%', 1, 1,
  '年度自付超过2.8万元起付',
  '超起付线后100%报销，含医保目录内外合理费用，北京保额高于其他城市版本'
FROM insurance_products WHERE product_code = 'BJ_FENGDI';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '住院医疗费用保险金', '100万元', '80%', 1, 2,
  '1000元/年',
  '覆盖北京市内三级及以上公立医院住院自费费用'
FROM insurance_products WHERE product_code = 'BJ_FENGDI';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '特定大病医疗保险金', '100万元', '100%', 0, 3,
  '0元',
  '含恶性肿瘤、重大器官移植、脑中风后遗症等15类重大疾病'
FROM insurance_products WHERE product_code = 'BJ_FENGDI';

-- 专病防治险（4条）
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '专病门诊自费保险金', '3万元', '80%', 1, 1,
  '500元/年',
  '覆盖高血压、糖尿病、脑卒中等专病门诊自费药品及检查费用'
FROM insurance_products WHERE product_code = 'BJ_ZHUANBING';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '专病专药费用保险金', '20万元', '100%', 1, 2,
  '0元',
  '慢病管理指定药品，含降压药、降糖药、抗凝药、脑卒中康复用药等目录内品种'
FROM insurance_products WHERE product_code = 'BJ_ZHUANBING';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '并发症住院医疗保险金', '100万元', '80%', 1, 3,
  '0元',
  '因专病直接导致的并发症住院费用，年度任务达标后保额再增加20万元'
FROM insurance_products WHERE product_code = 'BJ_ZHUANBING';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '长护服务补充保险金', '3万元', '100%', 0, 4,
  '0元',
  '长护险给付范围外自费照护项目补偿，适用已通过失能评估人群'
FROM insurance_products WHERE product_code = 'BJ_ZHUANBING';

-- 升级学平险（3条）
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '校内外意外伤害医疗保险金', '20万元', '100%', 1, 1,
  '100元/次',
  '含上下学途中、校外活动等场景意外伤害，含心理援助服务'
FROM insurance_products WHERE product_code = 'BJ_XUEPING';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '住院及门急诊医疗保险金', '100万元', '80%', 1, 2,
  '300元/年',
  '在校学生住院、门急诊合理医疗费用，可用医保个账支付保费'
FROM insurance_products WHERE product_code = 'BJ_XUEPING';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '家长临时看护补贴', '300元/天', '100%', 0, 3,
  '住院3天起',
  '子女住院期间家长误工补贴，最高赔付30天'
FROM insurance_products WHERE product_code = 'BJ_XUEPING';

-- 新团险（北京版）（3条）
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '门诊急诊及住院医疗保险金', '200万元', '80%（自费/自付累计达4万后100%）', 1, 1,
  '指定基层医疗机构300元；三级及以上公立医院1000元',
  '自费及自付医疗费用累计达4万后赔付比例提升至100%'
FROM insurance_products WHERE product_code = 'BJ_XINTUANXIAN';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '特定药械医疗保险金', '200万元', '100%', 1, 2,
  '0元',
  '特定药品及医疗器械目录以北京新团险药品目录为准'
FROM insurance_products WHERE product_code = 'BJ_XINTUANXIAN';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '特定疾病康复医疗保险金', '8万元', '80%', 0, 3,
  '0元',
  '须为特定疾病（肿瘤/心脑血管等）治疗后的康复医疗费用'
FROM insurance_products WHERE product_code = 'BJ_XINTUANXIAN';

-- 高端医疗险（北京版）（4条）
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '顶级三甲特需门诊及住院保险金', '200万元', '100%', 1, 1,
  '1万元/年',
  '覆盖北京协和、北医三院、北京天坛等顶级三甲医院特需部门诊及住院费用'
FROM insurance_products WHERE product_code = 'BJ_HIGH_END';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '原研药及创新药保险金', '100万元', '80%', 1, 2,
  '0元',
  '含国内已上市原研进口药品及创新靶向药、免疫治疗药'
FROM insurance_products WHERE product_code = 'BJ_HIGH_END';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '高值耗材保险金', '50万元', '80%', 0, 3,
  '0元',
  '医保目录外高值医疗耗材费用'
FROM insurance_products WHERE product_code = 'BJ_HIGH_END';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '慢病医疗账户（可选）', '2万元', '100%', 0, 4,
  '0元',
  '可选责任，专项用于慢病门诊管理及复诊费用'
FROM insurance_products WHERE product_code = 'BJ_HIGH_END';

-- 超高端医疗险（北京版）（4条）
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '协和VIP特需住院体检套餐', '待定', '100%', 0, 1,
  '0元',
  '每年可享受北京协和医院VIP高端体检套餐，含保健医首访评估'
FROM insurance_products WHERE product_code = 'BJ_ULTRA';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '门急诊及住院医疗保险金（含VIP特需国疗）', '400万元', '100%', 1, 2,
  '1万元',
  '覆盖VIP、特需、国际部全部门急诊及住院费用，含协和、北医等顶级三甲'
FROM insurance_products WHERE product_code = 'BJ_ULTRA';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '特定药品费用保险金', '200万元', '100%', 1, 3,
  '0元',
  '含靶向药、免疫治疗药、CAR-T等特定高价药品'
FROM insurance_products WHERE product_code = 'BJ_ULTRA';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '质子重离子医疗保险金', '200万元', '100%', 0, 4,
  '0元',
  '含国内及全球顶级质子重离子治疗中心'
FROM insurance_products WHERE product_code = 'BJ_ULTRA';

-- ── 3. 插入健康任务 ────────────────────────────────────────────────────────────

-- 专病防治险（3条）
INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order)
SELECT id, '完成季度慢病随访（医生确认）', '每季度', '专病门诊保险金免赔额降低至0元', 1
FROM insurance_products WHERE product_code = 'BJ_ZHUANBING';

INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order)
SELECT id, '用药依从性达标（PDC≥80%）', '每季度', '专病专药额度提升20%', 2
FROM insurance_products WHERE product_code = 'BJ_ZHUANBING';

INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order)
SELECT id, '年度指标全部达标（血压/血糖/HbA1c）', '每年', '次年并发症住院保额增加20万元', 3
FROM insurance_products WHERE product_code = 'BJ_ZHUANBING';

-- 新团险（北京版）（1条）
INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order)
SELECT id, '每周3天完成运动目标（线下场馆/步行/心率达标）', '每周', '指定场馆运动周卡', 1
FROM insurance_products WHERE product_code = 'BJ_XINTUANXIAN';

-- 年度风险兜底险（1条）
INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order)
SELECT id, '完成年度基础体检并上传报告', '每年', '次年起付线降低至2万元', 1
FROM insurance_products WHERE product_code = 'BJ_FENGDI';

-- ── 4. 插入常见问题 ────────────────────────────────────────────────────────────

INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '北京所有参保居民都可以享受吗？',
  '是的，只要是参加北京市医疗保障的在职或退休居民，均可免费享受年度风险兜底保险，无需另行投保，保额高达100万元。', 1
FROM insurance_products WHERE product_code = 'BJ_FENGDI';

INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '专病防治险需要健康告知吗？',
  '本产品针对已确诊慢病人群，无需健康告知，高血压、糖尿病、脑卒中等已确诊的既往症均可全额赔付，并发症住院保额最高100万元。', 1
FROM insurance_products WHERE product_code = 'BJ_ZHUANBING';

INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '升级学平险和普通学平险有什么区别？',
  '升级学平险在基础版基础上将住院医疗保额从20万元提升至100万元，新增心理援助服务，家长临时看护补贴提升至300元/天。', 1
FROM insurance_products WHERE product_code = 'BJ_XUEPING';

INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '新团险（北京版）支持个人投保吗？',
  '支持企业团单投保及灵活就业人员个人投保两种模式，个人投保按年龄段费率表计算保费。', 1
FROM insurance_products WHERE product_code = 'BJ_XINTUANXIAN';
