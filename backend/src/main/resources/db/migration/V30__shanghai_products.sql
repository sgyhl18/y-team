-- V30__shanghai_products.sql
-- 上海项目：扩展保险产品表，导入8款真实商业保险产品（数据来源：【上海】产品模块清单-0304）

-- ── 1. 扩展 insurance_products 表（7列）──────────────────────────────────────

ALTER TABLE insurance_products
  ADD COLUMN insurance_company TEXT COMMENT '承保公司';

ALTER TABLE insurance_products
  ADD COLUMN age_range VARCHAR(50) COMMENT '投保年龄';

ALTER TABLE insurance_products
  ADD COLUMN coverage_period VARCHAR(20) DEFAULT '1年期' COMMENT '保障期限';

ALTER TABLE insurance_products
  ADD COLUMN health_mgmt_services TEXT COMMENT '健管服务';

ALTER TABLE insurance_products
  ADD COLUMN rate_table_json TEXT COMMENT '费率表JSON';

ALTER TABLE insurance_products
  ADD COLUMN drug_catalog_name VARCHAR(100) COMMENT '药品目录名';

ALTER TABLE insurance_products
  ADD COLUMN product_type VARCHAR(30) DEFAULT 'SH_COMMERCIAL' COMMENT '产品类型(LEGACY/SH_COMMERCIAL)';

-- ── 2. 扩展 product_coverages 表（2列）──────────────────────────────────────

ALTER TABLE product_coverages
  ADD COLUMN deductible VARCHAR(300) COMMENT '免赔额';

ALTER TABLE product_coverages
  ADD COLUMN coverage_notes TEXT COMMENT '特别说明';

-- ── 3. 将现有6条旧产品标记为 LEGACY ─────────────────────────────────────────

UPDATE insurance_products
SET product_type = 'LEGACY'
WHERE product_code IN ('A1', 'A2', 'A3', 'A4', 'hudongbao', 'xintuanxian');

-- ── 4. 插入8条上海商业保险产品 ───────────────────────────────────────────────

INSERT INTO insurance_products
  (product_code, name, badge, theme_color, price_label, price_min, tagline, description,
   enabled, sort_order, insurance_company, age_range, coverage_period,
   health_mgmt_services, rate_table_json, drug_catalog_name, product_type)
VALUES
  ('SH_HUIMINBAO', '沪惠保', '惠民保', 'blue', '¥129/年', 129,
   '上海城市定制型普惠补充医疗险',
   '上海城市定制型普惠补充医疗险，覆盖特定住院自费、高额药品、质子重离子、海外特殊药品及CAR-T治疗，无需健康告知。',
   1, 10,
   '中国太保寿险、中国人寿、新华人寿、人保健康、平安健康、太平财险、建信人寿、交银人寿、工银安盛人寿',
   '不限', '1年',
   '9折购药、三甲图文问诊、9折原研药购买',
   '{"type":"fixed","rate":"129元"}',
   '沪惠保药品目录', 'SH_COMMERCIAL'),

  ('SH_ERBAO', '沪儿保', '少儿惠民保', 'sky', '¥550起/年', 550,
   '上海市民专享可用医保个账支付的少儿惠民医疗保障',
   '上海市民专享可用医保个账支付的少儿惠民医疗保障，覆盖门急诊住院、特定疾病、恶性肿瘤特定药品及质子重离子治疗。',
   1, 20,
   '平安健康险', '28天-17周岁', '1年',
   '门诊协助、国内第二诊疗（18种重疾）、暖心陪诊、康复随访',
   '{"type":"age_bands","bands":[{"label":"0-5岁","rate":"880元"},{"label":"6-12岁","rate":"650元"},{"label":"13-17岁","rate":"550元"}]}',
   '沪儿保药品目录', 'SH_COMMERCIAL'),

  ('SH_DONGBAO', '沪动保', '运动健康险', 'emerald', '¥255/年', 255,
   '杨浦区运动健康惠民保障',
   '杨浦区运动健康惠民保障，覆盖三高严重并发症住院、出院门诊药品、运动意外身故及运动意外医疗，完成运动任务可提升保额。',
   1, 30,
   '平安健康险', '18-75周岁', '1年',
   '活力go、线上优惠购药',
   '{"type":"fixed","rate":"255元"}',
   NULL, 'SH_COMMERCIAL'),

  ('SH_HUYANIBAO', '护眼保', '少儿专病险', 'violet', '¥358起/年', 358,
   '可用医保个账支付的儿童近视防治保险',
   '可用医保个账支付的儿童近视防治保险，分普惠/标准/尊享三版本，覆盖近视诊疗、近视进展及眼部意外医疗。',
   1, 40,
   '平安健康险', '3-18周岁', '1年',
   '线上近视防控管理、眼科医生线上咨询、阿托品配药指导咨询、近视防控科普宣教、配镜优惠权益',
   '{"type":"multi_tier","tiers":[{"tierName":"普惠版","bands":[{"label":"3-5岁","insured":"368元","uninsured":"387元"},{"label":"6-12岁","insured":"378元","uninsured":"398元"},{"label":"13-18岁","insured":"358元","uninsured":"377元"}]},{"tierName":"标准版","bands":[{"label":"3-5岁","insured":"768元","uninsured":"808元"},{"label":"6-12岁","insured":"798元","uninsured":"840元"},{"label":"13-18岁","insured":"758元","uninsured":"798元"}]},{"tierName":"尊享版","bands":[{"label":"3-5岁","insured":"3280元","uninsured":"3453元"},{"label":"6-12岁","insured":"3480元","uninsured":"3663元"},{"label":"13-18岁","insured":"3180元","uninsured":"3347元"}]}]}',
   NULL, 'SH_COMMERCIAL'),

  ('SH_XINBAO', '沪新保', '新团险', 'blue', '¥881起/年', 881,
   '政府指导，行业共识示范性团体企补产品',
   '政府指导、行业共识示范性团体企补产品，覆盖门诊急诊住院、特定药械及特定疾病康复医疗，支持企业团单投保。',
   1, 50,
   '平安健康险', '28天-65周岁', '1年',
   '企业健康报告、慢病管理、个人健康档案、线上家医、活力go、门诊协助、住院协助、就医陪诊、肿瘤MDT、远程康复',
   '{"type":"age_bands","bands":[{"label":"0-5岁","rate":"1853元"},{"label":"6-10岁","rate":"1641元"},{"label":"11-15岁","rate":"1281元"},{"label":"16-20岁","rate":"881元"},{"label":"21-25岁","rate":"1149元"},{"label":"26-30岁","rate":"1682元"},{"label":"31-35岁","rate":"1857元"},{"label":"36-40岁","rate":"2244元"},{"label":"41-45岁","rate":"2730元"},{"label":"46-50岁","rate":"3036元"},{"label":"51-55岁","rate":"3514元"},{"label":"56-60岁","rate":"4160元"},{"label":"61-65岁","rate":"4565元"}]}',
   '沪新保药品目录', 'SH_COMMERCIAL'),

  ('SH_YINBAO', '沪银保', '专病防治险', 'orange', '待定', NULL,
   '覆盖中老年核心疾病的专病防治保险',
   '覆盖中老年核心疾病的专病防治保险，含特定疾病住院、康复医疗、门急诊住院及特定药械，完成年度任务可提升保额。',
   1, 60,
   '平安健康险', '40-85周岁', '1年',
   '活力go、线上家医、门诊协助、住院协助、就医陪诊、购药权益',
   '{"type":"pending"}',
   NULL, 'SH_COMMERCIAL'),

  ('SH_HIGH_END', '高端医疗险（上海版）', '高端医疗险', 'violet', '待定', NULL,
   '覆盖好医好药的高端医疗险',
   '覆盖好医好药的高端医疗险，含普通部门诊住院、特需国疗门诊住院手术、创新药/特药/原研药/高值耗材及可选慢病医疗账户。',
   1, 70,
   '平安健康险', '28天-70周岁', '1年',
   '门诊协助、住院协助、就医陪诊、住院陪护',
   '{"type":"pending"}',
   NULL, 'SH_COMMERCIAL'),

  ('SH_ULTRA', '超高端医疗险（上海版）', '高端医疗险', 'violet', '待定', NULL,
   '含瑞金医院私董保健医服务的超高端医疗险',
   '含瑞金医院私董保健医服务的超高端医疗险，覆盖特需住院体检、全系门急诊住院、特定药品及质子重离子治疗。',
   1, 80,
   '平安健康险', '28天-70周岁', '1年',
   '专属健康档案管理、保健专家首访评估、保健方案定制、保健医生随访、就医VIP（指定医院）、专家点诊、臻享高级陪诊、住院照护、海外就医协助、康复门诊住院协助、上门护理',
   '{"type":"pending"}',
   NULL, 'SH_COMMERCIAL');

-- ── 5. 插入保障责任 ──────────────────────────────────────────────────────────

-- 沪惠保（5条）
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '特定住院自费医疗费用保险金', '100万', '非既往症70%；既往症50%', 1, 1,
  '基础1.2万/年；2年无理赔1.1万/年；3年无理赔1万/年',
  '社保结算后自费部分方可申请'
FROM insurance_products WHERE product_code = 'SH_HUIMINBAO';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '国内特定高额药品费用保险金', '100万', '非既往症70%；既往症30%', 1, 2,
  '0元', '以沪惠保药品目录为准'
FROM insurance_products WHERE product_code = 'SH_HUIMINBAO';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '质子、重离子医疗保险金', '30万', '非既往症70%；既往症30%', 0, 3,
  '0元', '须在指定质子重离子医院治疗'
FROM insurance_products WHERE product_code = 'SH_HUIMINBAO';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '海外特殊药品费用保险金', '30万', '非既往症70%；既往症30%', 0, 4,
  '0元', '须为国内尚未上市的特定药品'
FROM insurance_products WHERE product_code = 'SH_HUIMINBAO';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, 'CAR-T治疗药品费用保险金', '50万', '100%', 0, 5,
  '0元', '既往症人群同样100%赔付'
FROM insurance_products WHERE product_code = 'SH_HUIMINBAO';

-- 沪儿保（4条）
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '门急诊及住院医疗保险金', '200万', '非既往症100%；既往症100%', 1, 1,
  '非既往症：扣除账单20%+1000元年免赔（基层300元）；既往症：扣除20%+医保内外各2万',
  '非既往症实际承担累计达7000元后扣除医保已赔付部分按100%赔付'
FROM insurance_products WHERE product_code = 'SH_ERBAO';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '特定疾病门急诊及住院医疗保险金', '200万（与门急诊共用）', '非既往症100%', 1, 2,
  '与门急诊及住院医疗保险金共用免赔额',
  '仅适用于非既往症人群'
FROM insurance_products WHERE product_code = 'SH_ERBAO';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '恶性肿瘤特定药品费用保险金', '200万', '100%', 0, 3,
  '0元', '以沪儿保药品目录为准'
FROM insurance_products WHERE product_code = 'SH_ERBAO';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '质子、重离子治疗保险金', '200万', '100%', 0, 4,
  '0元', '须在指定质子重离子医院治疗'
FROM insurance_products WHERE product_code = 'SH_ERBAO';

-- 沪动保（4条）
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '三高严重并发症住院医疗金', '1万元', '医保内70%；医保外0%', 1, 1,
  '0元', '须为高血压/高血糖/高血脂严重并发症所致住院'
FROM insurance_products WHERE product_code = 'SH_DONGBAO';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '三高严重并发症出院后15天内门诊药品费保险金', '1万元（与住院医疗金共用）', '医保内70%；医保外0%', 0, 2,
  '0元', '出院后15天内就诊发生的门诊药品费用'
FROM insurance_products WHERE product_code = 'SH_DONGBAO';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '运动意外身故保险金', '基础7万元（最高10万元）', '100%', 1, 3,
  '0元', '运动达标每季度增加1万元保额，最高可达10万元'
FROM insurance_products WHERE product_code = 'SH_DONGBAO';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '运动意外医疗金', '5000元', '80%', 0, 4,
  '100元/次', '每次运动意外发生的医疗费用'
FROM insurance_products WHERE product_code = 'SH_DONGBAO';

-- 护眼保（3条）
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '近视诊疗保险金', '普惠版400元/标准版800元/尊享版2400元', '普惠版50%；标准版100%；尊享版100%', 1, 1,
  '0元',
  '赔付次数：普惠版2次，标准版2次，尊享版4次；单次限额：普惠版200元，标准版400元，尊享版600元'
FROM insurance_products WHERE product_code = 'SH_HUYANIBAO';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '近视进展保险金', '普惠版400元/标准版1000元/尊享版4000元', '100%', 1, 2,
  '0元',
  '赔付次数：1次；申请时两次检查时间间隔须>3个月且≤12个月'
FROM insurance_products WHERE product_code = 'SH_HUYANIBAO';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '眼部意外医疗保险金', '10万元（单次限5万）', '100%', 0, 3,
  '2000元/年', '因意外事故导致的眼部损伤医疗费用'
FROM insurance_products WHERE product_code = 'SH_HUYANIBAO';

-- 沪新保（3条）
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '门诊急诊及住院医疗保险金', '200万元', '80%（自费/自付累计达3.5万后100%）', 1, 1,
  '指定基层医疗机构300元；二级及以上公立医院普通部1000元',
  '自费及自付医疗费用累计达3.5万后赔付比例提升至100%'
FROM insurance_products WHERE product_code = 'SH_XINBAO';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '特定药械医疗保险金', '200万元', '100%', 1, 2,
  '0元', '特定药品及医疗器械目录以沪新保药品目录为准'
FROM insurance_products WHERE product_code = 'SH_XINBAO';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '特定疾病康复医疗保险金', '5万元', '80%', 0, 3,
  '0元', '须为特定疾病（肿瘤/心脑血管等）治疗后的康复医疗费用'
FROM insurance_products WHERE product_code = 'SH_XINBAO';

-- 沪银保（4条）
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '特定疾病住院治疗保险金', '50万元起（最高100万）', '80%', 1, 1,
  '0元',
  '年度健康任务达标增加10万元保额；特定疾病含急性心梗脑梗、ADPD、恶性肿瘤及原位癌'
FROM insurance_products WHERE product_code = 'SH_YINBAO';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '特定疾病康复医疗保险金', '5万元', '80%', 0, 2,
  '0元',
  '含较重急性心肌梗死、冠脉搭桥、心脏瓣膜手术、严重冠心病、运动神经元病等9种特定疾病'
FROM insurance_products WHERE product_code = 'SH_YINBAO';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '门诊急诊及住院医疗保险金', '100万元', '100%', 0, 3,
  '10万元', '高免赔额设计，适用于重大疾病大额医疗支出'
FROM insurance_products WHERE product_code = 'SH_YINBAO';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '特定药械医疗保险金（升级）', '100万元', '100%', 0, 4,
  '0元', '完成年度任务达标后次年保单新增此责任'
FROM insurance_products WHERE product_code = 'SH_YINBAO';

-- 高端医疗险（上海版）（9条）
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '普通部门诊医疗保险金', '5万元', '80%', 0, 1,
  '1000元/年', '普通门诊费用'
FROM insurance_products WHERE product_code = 'SH_HIGH_END';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '普通部住院医疗保险金', '100万元', '100%', 1, 2,
  '1万元/年', '二级及以上公立医院普通部住院费用'
FROM insurance_products WHERE product_code = 'SH_HIGH_END';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '特需国疗门诊保险金（特定疾病）', '10万元', '核心目录80%；围治疗基础目录70%；服务溢价60%', 1, 3,
  '0元',
  '特定疾病含肿瘤、心血管、脑血管、骨科高额手术、器官移植、阿尔茨海默病轻度等'
FROM insurance_products WHERE product_code = 'SH_HIGH_END';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '特需国疗住院保险金（特定疾病）', '100万元', '核心目录80%；围治疗基础目录70%；服务溢价60%', 1, 4,
  '0元', '特需、国际部住院费用'
FROM insurance_products WHERE product_code = 'SH_HIGH_END';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '特需国疗手术保险金（特定疾病）', '20万元', '核心目录80%；围治疗基础目录70%；服务溢价60%', 0, 5,
  '0元', '特需、国际部手术费用'
FROM insurance_products WHERE product_code = 'SH_HIGH_END';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '创新药/特药保险金（升级）', '100万元', '80%', 0, 6,
  '0元', '国内已上市的创新药及特定药品'
FROM insurance_products WHERE product_code = 'SH_HIGH_END';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '原研药保险金（升级）', '50万元', '80%', 0, 7,
  '0元', '原研进口药品费用'
FROM insurance_products WHERE product_code = 'SH_HIGH_END';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '高值耗材保险金（升级）', '50万元', '80%', 0, 8,
  '0元', '医保目录外高值医疗耗材费用'
FROM insurance_products WHERE product_code = 'SH_HIGH_END';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '慢病医疗账户（可选）', '1万元', '100%', 0, 9,
  '0元', '可选责任，用于慢病门诊医疗费用'
FROM insurance_products WHERE product_code = 'SH_HIGH_END';

-- 超高端医疗险（上海版）（4条）
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '特需住院体检套餐', '待定', '100%', 0, 1,
  '0元', '每年可享受指定医院高端体检套餐'
FROM insurance_products WHERE product_code = 'SH_ULTRA';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '门急诊及住院医疗保险金（含特需、VIP、国疗）', '400万元', '100%', 1, 2,
  '1万元', '覆盖特需、VIP、国际部全部门急诊及住院费用'
FROM insurance_products WHERE product_code = 'SH_ULTRA';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '特定药品费用保险金', '100万元', '100%', 1, 3,
  '0元', '含靶向药、免疫治疗药等特定高价药品'
FROM insurance_products WHERE product_code = 'SH_ULTRA';

INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order, deductible, coverage_notes)
SELECT id, '质子重离子医疗保险金', '100万元', '100%', 0, 4,
  '0元', '含全球顶级质子重离子治疗中心'
FROM insurance_products WHERE product_code = 'SH_ULTRA';

-- ── 6. 插入健康任务 ──────────────────────────────────────────────────────────

-- 沪动保（2条）
INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order)
SELECT id, '每周3天完成运动目标（线下场馆/步行/心率达标）', '每周', '兑换活力go奖励', 1
FROM insurance_products WHERE product_code = 'SH_DONGBAO';

INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order)
SELECT id, '季度内完成10周运动任务达标', '每季度', '尚体场馆季度券；运动意外身故保额增加1万元', 2
FROM insurance_products WHERE product_code = 'SH_DONGBAO';

-- 沪新保（1条）
INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order)
SELECT id, '每周3天完成运动目标（线下场馆/步行/心率达标）', '每周', '指定场馆运动周卡', 1
FROM insurance_products WHERE product_code = 'SH_XINBAO';

-- 沪银保（5条）
INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order)
SELECT id, '90天运动步数达标任务', '每季度', '活力go', 1
FROM insurance_products WHERE product_code = 'SH_YINBAO';

INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order)
SELECT id, '完成上传体检报告任务', '每年', '线上家医', 2
FROM insurance_products WHERE product_code = 'SH_YINBAO';

INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order)
SELECT id, '完成定期指标复检任务', '每月', '门诊协助、住院协助、就医陪诊', 3
FROM insurance_products WHERE product_code = 'SH_YINBAO';

INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order)
SELECT id, '用药依从性达标', '每季度', '线上商城购药折扣', 4
FROM insurance_products WHERE product_code = 'SH_YINBAO';

INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order)
SELECT id, '年度内全部任务达标', '每年', '次年保单增加特定药械医疗保险金责任；特定疾病住院治疗保险金保额增加10万元', 5
FROM insurance_products WHERE product_code = 'SH_YINBAO';

-- 高端医疗险（上海版）（3条）
INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order)
SELECT id, '90天运动步数达标任务', '每季度', '活力go', 1
FROM insurance_products WHERE product_code = 'SH_HIGH_END';

INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order)
SELECT id, '完成上传体检报告任务', '每年', '健康随访', 2
FROM insurance_products WHERE product_code = 'SH_HIGH_END';

INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order)
SELECT id, '异常指标复检任务', '每年', '专家点诊', 3
FROM insurance_products WHERE product_code = 'SH_HIGH_END';

-- ── 7. 插入常见问题 ──────────────────────────────────────────────────────────

-- 沪惠保
INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '投保时间是什么时候？',
  '2025年度"沪惠保"购买期为发布之日起至2025年7月31日，现已停售。2026年度敬请期待。', 1
FROM insurance_products WHERE product_code = 'SH_HUIMINBAO';

INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '能否为家人购买沪惠保？',
  '只要您自己和家人（包括父母、配偶、子女、兄弟姐妹、祖父母、外祖父母、孙子女、外孙子女）符合沪惠保投保条件，您就可以为自己和直系亲属购买沪惠保。', 2
FROM insurance_products WHERE product_code = 'SH_HUIMINBAO';

-- 沪儿保
INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '哪些属于既往症？',
  '恶性肿瘤(含轻度)、急性心肌梗死(含轻度)、脑中风后遗症(含轻度)、重大器官移植术、冠状动脉搭桥术、慢性肾脏病III期及以上、颅脑肿瘤或占位、肝功能不全或衰竭、深度昏迷、双耳失聪、双目失明、瘫痪、心脏瓣膜疾病、严重脑损伤、III度烧伤、再生障碍性贫血、慢性呼吸衰竭、先天性疾病、系统性红斑狼疮、生长激素缺乏症、重症肌无力、中枢性性早熟、脑瘫、脑积水、I型糖尿病、脱髓鞘疾病、心肌病等36种。', 1
FROM insurance_products WHERE product_code = 'SH_ERBAO';

INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '其他商业保险赔付是否可以抵扣免赔额？',
  '商业保险可以抵扣免赔额，其他社保类型不可以抵扣免赔额。', 2
FROM insurance_products WHERE product_code = 'SH_ERBAO';

-- 沪动保
INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '哪些人可以参加沪动保？',
  '18-75周岁，参加杨浦区社区运动健康师项目并具有对应的杨浦区医疗机构开具的运动处方可以参保。', 1
FROM insurance_products WHERE product_code = 'SH_DONGBAO';

INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '哪些三高严重并发症可以赔？',
  '较重急性心肌梗死、严重脑中风后遗症、重大器官移植术、严重慢性肾衰竭、深度昏迷、双目失明、瘫痪、心脏瓣膜手术、语言能力丧失、主动脉手术、严重的1型糖尿病。', 2
FROM insurance_products WHERE product_code = 'SH_DONGBAO';

-- 护眼保
INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '申请近视进展保险金理赔时，对检查时间间隔有要求么？',
  '有要求。在申请近视进展保险金理赔时，要求指定医疗机构两次检查的时间间隔需要大于3个月（含），小于12个月（含）。如果投保后的第2次检查较第1次检查时间间隔小于3个月或大于12个月，则不能申请近视进展保险金理赔。', 1
FROM insurance_products WHERE product_code = 'SH_HUYANIBAO';

INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '佩戴离焦框架眼镜、离焦软镜、角膜塑形镜的赔付标准是否相同？',
  '不相同。佩戴离焦框架眼镜、离焦软镜的赔付标准是需要等效球镜度增长幅度和眼轴增长幅度同时满足理赔标准。而佩戴角膜塑形镜则只要求眼轴增长幅度满足理赔标准即可。详见条款的赔付标准。', 2
FROM insurance_products WHERE product_code = 'SH_HUYANIBAO';

-- 沪新保
INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '沪新保投保方式是什么？',
  '支持企业团单投保（公费、及公费+个账混合支持）。', 1
FROM insurance_products WHERE product_code = 'SH_XINBAO';

INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '沪新保报价方式是什么？',
  '投保方式为团单模式，报价为平均年龄报价。', 2
FROM insurance_products WHERE product_code = 'SH_XINBAO';

-- 沪银保
INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '特定疾病住院治疗保险金包含哪些特定疾病？',
  '急性心梗脑梗、ADPD（阿尔茨海默病/帕金森病）、恶性肿瘤及原位癌。', 1
FROM insurance_products WHERE product_code = 'SH_YINBAO';

INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '特定疾病康复医疗保险金包含哪些特定疾病？',
  '较重急性心肌梗死、冠状动脉搭桥术、心脏瓣膜手术、严重冠心病、运动神经元病、脑肿瘤、脑中风、脑损伤、中度帕金森病。', 2
FROM insurance_products WHERE product_code = 'SH_YINBAO';

-- 高端医疗险（上海版）
INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '哪些属于特需疾病范围？',
  '肿瘤、心血管/结构性心脏病、脑血管/神经外科复杂手术、骨科高额手术、泌尿/妇科机器人适应症、器官移植及移植后管理、阿尔茨海默病轻度阶段。', 1
FROM insurance_products WHERE product_code = 'SH_HIGH_END';

-- 超高端医疗险（上海版）
INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '门诊住院费用是否都能报销？',
  '可以，在指定医疗机构发生的合理医疗费用可以报销。', 1
FROM insurance_products WHERE product_code = 'SH_ULTRA';

INSERT INTO product_faqs (product_id, question, answer, sort_order)
SELECT id, '特需国疗是否可以报销？',
  '可以，在指定医疗机构的VIP、特需、国疗部发生的合理医疗费用可以报销。', 2
FROM insurance_products WHERE product_code = 'SH_ULTRA';
