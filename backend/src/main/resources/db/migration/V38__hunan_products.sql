-- V38__hunan_products.sql
-- 益阳项目：插入4款湖南本地 HN_COMMERCIAL 保险产品
-- 产品来源：frontend/shared/city-configs/yiyang.ts products 字段 + 益阳惠民健康守护计划

-- ── 1. 插入4款湖南商业保险产品 ─────────────────────────────────────────────────

INSERT INTO insurance_products
  (product_code, name, badge, theme_color, price_label, price_min, tagline, description,
   enabled, sort_order, insurance_company, age_range, coverage_period,
   health_mgmt_services, rate_table_json, drug_catalog_name, product_type)
VALUES
  ('HN_FENGDI', '年度风险兜底保险（湖南版）', '兜底保障', 'blue', '政府惠民', 0,
   '益阳参保居民年度灾难性医疗费用兜底险',
   '益阳惠民健康守护计划定制险种，覆盖年度个人灾难性自付费用（超过2万元起付后100%报销），无需健康告知，所有参保居民均可享。',
   1, 10,
   '湖南省医疗保障局指定承保', '不限', '1年',
   '慢病管理随访、在线家庭医生咨询',
   '{"type":"fixed","rate":"政府补贴0元自付"}',
   NULL, 'HN_COMMERCIAL'),

  ('HN_ZHUANBING', '专病防治险（湖南版）', '专病防治', 'emerald', '政府惠民', 0,
   '慢病及专病患者专项保障，含用药依从激励',
   '针对高血压、糖尿病、脑卒中等慢性病及专病人群，覆盖专病门诊自费、专病专药及并发症住院保障，完成年度健康管理任务可提升保额。',
   1, 20,
   '湖南省医疗保障局指定承保', '18周岁以上', '1年',
   '专病管理随访、用药提醒、指标监测、并发症预警',
   '{"type":"pending"}',
   NULL, 'HN_COMMERCIAL'),

  ('HN_XUEPING', '升级学平险（湖南版）', '学平险', 'sky', '¥59/年', 59,
   '益阳在校学生专项医疗及意外保障',
   '覆盖在校学生门急诊、住院医疗及校内外意外伤害，含家长临时看护补贴，保费低廉，可用医保个人账户支付。',
   1, 30,
   '湖南省人寿保险公司', '3-22周岁', '1年',
   '青少年健康档案、视力管理、家长健康课堂',
   '{"type":"fixed","rate":"59元/年"}',
   NULL, 'HN_COMMERCIAL'),

  ('HN_HIGH_END', '高端医疗险（湖南版）', '高端医疗险', 'violet', '待定', NULL,
   '覆盖好医好药的湖南本地高端医疗保障',
   '覆盖特需门诊住院、原研药及创新药、高值耗材，含益阳市中心医院等三甲特需部及湖南省级三甲医院，可选慢病医疗账户。',
   1, 40,
   '平安健康险（湖南分公司）', '28天-70周岁', '1年',
   '专属健康档案、三甲门诊协助、住院陪诊、慢病随访',
   '{"type":"pending"}',
   NULL, 'HN_COMMERCIAL');

-- ── 2. 插入保障责任 ────────────────────────────────────────────────────────────

-- 年度风险兜底保险（3条）
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '年度灾难性自付医疗费用保险金', '不限额', '100%', 1, 1,
  '年度自付超过2万元起付',
  '超起付线后无上限100%报销，含医保目录内外合理费用'
FROM insurance_products WHERE product_code = 'HN_FENGDI';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '住院医疗费用保险金', '50万元', '80%', 1, 2,
  '1000元/年',
  '覆盖益阳市内二级及以上公立医院住院自费费用'
FROM insurance_products WHERE product_code = 'HN_FENGDI';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '特定大病医疗保险金', '50万元', '100%', 0, 3,
  '0元',
  '含恶性肿瘤、重大器官移植等12类重大疾病'
FROM insurance_products WHERE product_code = 'HN_FENGDI';

-- 专病防治险（4条）
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '专病门诊自费保险金', '2万元', '80%', 1, 1,
  '500元/年',
  '覆盖高血压、糖尿病、脑卒中等专病门诊自费药品及检查费用'
FROM insurance_products WHERE product_code = 'HN_ZHUANBING';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '专病专药费用保险金', '10万元', '100%', 1, 2,
  '0元',
  '慢病管理指定药品，含降压药、降糖药、抗凝药等目录内品种'
FROM insurance_products WHERE product_code = 'HN_ZHUANBING';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '并发症住院医疗保险金', '50万元', '80%', 1, 3,
  '0元',
  '因专病直接导致的并发症住院费用，年度任务达标后保额增加10万元'
FROM insurance_products WHERE product_code = 'HN_ZHUANBING';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '长护服务补充保险金', '2万元', '100%', 0, 4,
  '0元',
  '长护险给付范围外自费照护项目补偿，适用已通过失能评估人群'
FROM insurance_products WHERE product_code = 'HN_ZHUANBING';

-- 升级学平险（3条）
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '校内外意外伤害医疗保险金', '10万元', '100%', 1, 1,
  '100元/次',
  '含上下学途中、课外活动等场景意外伤害医疗费用'
FROM insurance_products WHERE product_code = 'HN_XUEPING';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '住院及门急诊医疗保险金', '20万元', '80%', 1, 2,
  '300元/年',
  '在校学生住院、门急诊合理医疗费用，可用医保个账支付保费'
FROM insurance_products WHERE product_code = 'HN_XUEPING';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '家长临时看护补贴', '200元/天', '100%', 0, 3,
  '住院3天起',
  '子女住院期间家长误工补贴，最高赔付30天'
FROM insurance_products WHERE product_code = 'HN_XUEPING';

-- 高端医疗险（湖南版）（4条）
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '三甲特需门诊及住院保险金', '100万元', '100%', 1, 1,
  '1万元/年',
  '覆盖益阳市中心医院、湖南省人民医院等三甲特需部门诊及住院费用'
FROM insurance_products WHERE product_code = 'HN_HIGH_END';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '原研药及创新药保险金', '50万元', '80%', 1, 2,
  '0元',
  '含国内已上市原研进口药品及创新靶向药'
FROM insurance_products WHERE product_code = 'HN_HIGH_END';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '高值耗材保险金', '20万元', '80%', 0, 3,
  '0元',
  '医保目录外高值医疗耗材费用'
FROM insurance_products WHERE product_code = 'HN_HIGH_END';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '慢病医疗账户（可选）', '1万元', '100%', 0, 4,
  '0元',
  '可选责任，专项用于慢病门诊管理费用'
FROM insurance_products WHERE product_code = 'HN_HIGH_END';

-- ── 3. 插入健康任务 ────────────────────────────────────────────────────────────

-- 专病防治险（3条）
INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order)
SELECT id, '完成季度慢病随访（医生确认）', '每季度', '专病门诊保险金免赔额降低至0元', 1
FROM insurance_products WHERE product_code = 'HN_ZHUANBING';

INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order)
SELECT id, '用药依从性达标（PDC≥80%）', '每季度', '专病专药额度提升20%', 2
FROM insurance_products WHERE product_code = 'HN_ZHUANBING';

INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order)
SELECT id, '年度指标全部达标（血压/血糖/HbA1c）', '每年', '次年并发症住院保额增加10万元', 3
FROM insurance_products WHERE product_code = 'HN_ZHUANBING';

-- 年度风险兜底险（1条）
INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order)
SELECT id, '完成年度基础体检并上传报告', '每年', '次年起付线降低至1.5万元', 1
FROM insurance_products WHERE product_code = 'HN_FENGDI';

-- ── 4. 插入常见问题 ────────────────────────────────────────────────────────────

INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '益阳所有参保居民都可以享受吗？',
  '是的，只要是参加益阳市医疗保障的在职或退休居民，均可免费享受年度风险兜底保险，无需另行投保。', 1
FROM insurance_products WHERE product_code = 'HN_FENGDI';

INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '专病防治险需要健康告知吗？',
  '本产品针对已确诊慢病人群，无需健康告知，高血压、糖尿病、脑卒中等已确诊的既往症均可全额赔付。', 1
FROM insurance_products WHERE product_code = 'HN_ZHUANBING';

INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '升级学平险和基础学平险有什么区别？',
  '升级学平险在基础学平险基础上新增了家长临时看护补贴，同时将住院医疗保额从10万元提升至20万元，并包含门急诊医疗保障。', 1
FROM insurance_products WHERE product_code = 'HN_XUEPING';
