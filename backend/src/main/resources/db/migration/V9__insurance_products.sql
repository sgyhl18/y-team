CREATE TABLE insurance_products (
  id           BIGINT AUTO_INCREMENT PRIMARY KEY,
  product_code VARCHAR(50)  NOT NULL UNIQUE,
  name         VARCHAR(200) NOT NULL,
  badge        VARCHAR(50),
  theme_color  VARCHAR(20)  DEFAULT 'blue',
  price_label  VARCHAR(100),
  price_min    DECIMAL(10,2),
  tagline      VARCHAR(500),
  description  TEXT,
  enabled      BOOLEAN      DEFAULT TRUE,
  sort_order   INT          DEFAULT 0,
  created_at   DATETIME     DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE product_coverages (
  id           BIGINT AUTO_INCREMENT PRIMARY KEY,
  product_id   BIGINT       NOT NULL,
  name         VARCHAR(300) NOT NULL,
  amount       VARCHAR(50),
  pct          VARCHAR(100),
  is_highlight BOOLEAN      DEFAULT FALSE,
  sort_order   INT          DEFAULT 0,
  INDEX idx_pcov_product (product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE product_health_tasks (
  id              BIGINT AUTO_INCREMENT PRIMARY KEY,
  product_id      BIGINT       NOT NULL,
  task_name       VARCHAR(300) NOT NULL,
  frequency       VARCHAR(100),
  unlocks_benefit VARCHAR(300),
  sort_order      INT          DEFAULT 0,
  INDEX idx_pht_product (product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE product_rewards (
  id          BIGINT AUTO_INCREMENT PRIMARY KEY,
  product_id  BIGINT       NOT NULL,
  reward_name VARCHAR(200) NOT NULL,
  description VARCHAR(500),
  sort_order  INT          DEFAULT 0,
  INDEX idx_pr_product (product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE product_upgrades (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  product_id    BIGINT       NOT NULL,
  upgrade_label VARCHAR(100) NOT NULL,
  from_desc     VARCHAR(300),
  to_desc       VARCHAR(300),
  sort_order    INT          DEFAULT 0,
  INDEX idx_pu_product (product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE product_faqs (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  product_id BIGINT       NOT NULL,
  question   VARCHAR(500) NOT NULL,
  answer     TEXT         NOT NULL,
  sort_order INT          DEFAULT 0,
  INDEX idx_pf_product (product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE audience_rules (
  id              BIGINT AUTO_INCREMENT PRIMARY KEY,
  rule_name       VARCHAR(200) NOT NULL,
  description     VARCHAR(500),
  conditions_json TEXT,
  product_codes   VARCHAR(500),
  priority        INT          DEFAULT 0,
  enabled         BOOLEAN      DEFAULT TRUE,
  created_at      DATETIME     DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================
-- Seed: insurance_products
-- =============================================
INSERT INTO insurance_products (product_code, name, badge, theme_color, price_label, price_min, tagline, description, enabled, sort_order) VALUES
('A1',          '沪儿保·少儿升级学平险',   '0-18岁在校生',     'sky',     '¥79/年起',   79.00,  '学平险升级，视力/口腔健康管理+住院保额100万起',              '适合0-18岁居民医保参保儿童，在学平险基础上升级保额和健康管理服务', TRUE, 1),
('A2',          '专病防治险',               '慢病核心保障',     'emerald', '¥399/年起',  399.00, '急性心梗/脑梗住院100%兜底，特定疾病住院80%+康复5万',        '45-85岁三高/慢病人群专属',                                       TRUE, 2),
('A3',          '补充长护险',               '失能保障',         'orange',  '¥220/月起',  220.00, '居家照护服务政策外增值，医护上门+康复训练',                 '长护险受益人专属照护服务包',                                      TRUE, 3),
('A4',          '高端医疗险',               '健康人群',         'violet',  '咨询报价',   NULL,   '全球住院500万+特需门诊0免赔，续保无等待期',                 '无重大慢病健康人群',                                              TRUE, 4),
('hudongbao',   '沪动保',                   '运动健康险',       'emerald', '¥199/年起',  199.00, '三高并发症住院100%兜底，运动达标奖励+购药5折',              '18-75岁三高及超重人群，须持有运动处方',                           TRUE, 5),
('xintuanxian', '新团险·职工补充保障',      '在职职工团体参保', 'blue',    '¥199/年起',  199.00, '职工医保差额80%再补偿，单位团体费率更优',                   '在职职工通过单位集体参保',                                        TRUE, 6);

-- =============================================
-- Seed: product_coverages
-- =============================================
-- A1 (product_id=1)
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order) VALUES
(1, '年度自付超6万后住院',   '100%', '报销·保额100万', TRUE,  1),
(1, '门急诊医保外补充报销', '不限次', '全额补充',       FALSE, 2),
(1, '意外身故/伤残',         '10万', '全额赔付',        FALSE, 3);

-- A2 (product_id=2)
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order) VALUES
(2, '急性心梗/脑梗住院',      '100%', '报销·保额100万', TRUE,  1),
(2, '特定疾病住院',           '50万', '80%报销·0免赔',  FALSE, 2),
(2, '特药含肿瘤/ADPD',        '50万', '100%报销',       FALSE, 3),
(2, '9类疾病康复医疗',         '5万', '80%报销',         FALSE, 4);

-- A3 (product_id=3)
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order) VALUES
(3, '居家照护服务增值', '政策外',   '医护增值全覆盖', TRUE,  1),
(3, '护士上门查体康复', '每月1次',  '额外赠送',       FALSE, 2),
(3, '辅具租赁补贴',     '每月补贴', '护理床/轮椅',    FALSE, 3);

-- A4 (product_id=4)
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order) VALUES
(4, '全球住院医疗',           '500万', '100%报销', TRUE,  1),
(4, '特需/国际门诊',          '不限次', '0免赔额',  FALSE, 2),
(4, '癌症/心血管专项筛查',    '100%',  '报销覆盖',  FALSE, 3);

-- hudongbao (product_id=5)
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order) VALUES
(5, '三高严重并发症住院', '10万', '100%报销',    TRUE,  1),
(5, '运动意外身故',       '10万', '全额赔付',    FALSE, 2),
(5, '线上优惠购药',       '5折',  '年上限2000元', FALSE, 3);

-- xintuanxian (product_id=6)
INSERT INTO product_coverages (product_id, name, amount, pct, is_highlight, sort_order) VALUES
(6, '住院医保后差额再补偿',          '80%',  '最高30万/年',  TRUE,  1),
(6, '特定大病(肿瘤/心脑血管)',       '100%', '报销·保额50万', FALSE, 2),
(6, '门诊及急诊补充报销',            '60%',  '年上限1万元',   FALSE, 3);

-- =============================================
-- Seed: product_health_tasks
-- =============================================
-- A1 (product_id=1)
INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order) VALUES
(1, '视力检查并上传结果',           '每学期1次', '视力档案+年度激励', 1),
(1, '口腔检查/涂氟完成打卡',        '每半年1次', '口腔健康档案归档',  2),
(1, '户外活动达标(≥2小时/日)',      '每周',      '活力GO积分+陪诊',   3);

-- A2 (product_id=2)
INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order) VALUES
(2, '三高指标定期检测并上传', '每季度', '活力GO积分+药品折扣', 1),
(2, '用药依从性续方记录',     '每月',   '互联网医院购药5折',   2),
(2, '运动达标(活力GO步数)',   '每周',   '门诊绿通+陪诊',       3);

-- A3 (product_id=3)
INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order) VALUES
(3, '上门服务确认签收',       '每次服务后', '照护服务质量保证',   1),
(3, '康复治疗记录上传',       '每月',       '康复激励额外补贴',   2),
(3, '脑梗用药依从性记录',     '每月',       '家庭医生随访加强',   3);

-- A4 (product_id=4)
INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order) VALUES
(4, '癌症/心血管专项筛查上传', '每年1次', '续保无等待期保证',   1),
(4, '年度体检完整报告上传',    '每年1次', '专属健康顾问服务',   2),
(4, '日均步数达标(≥6000步)',   '每周',    '活力GO积分',         3);

-- hudongbao (product_id=5)
INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order) VALUES
(5, '三高指标检测并上传', '每季度', '活力GO积分+药品折扣', 1),
(5, '用药依从性续方记录', '每月',   '互联网医院购药5折',   2),
(5, '运动达标(活力GO步数)', '每周', '门诊绿通+陪诊',       3);

-- xintuanxian (product_id=6)
INSERT INTO product_health_tasks (product_id, task_name, frequency, unlocks_benefit, sort_order) VALUES
(6, '年度体检并上传报告',         '每年1次',  '专家绿通不限次',   1),
(6, '异常指标30天内复查',         '有异常时触发', '就医陪诊年2次', 2),
(6, '周运动达标(≥7000步/日)',     '每周',     '活力GO积分奖励',   3);

-- =============================================
-- Seed: product_faqs
-- =============================================
-- A1 (product_id=1)
INSERT INTO product_faqs (product_id, question, answer, sort_order) VALUES
(1, '哪些孩子可以参保沪儿保？',   '0-18岁参加上海市居民医保的在校学生或儿童。',                         1),
(1, '视力/口腔任务如何完成？',    '家长在指定社区医疗机构完成检查后，拍照上传检查单即可。',             2);

-- A2 (product_id=2)
INSERT INTO product_faqs (product_id, question, answer, sort_order) VALUES
(2, '哪些疾病属于"特定疾病"？',  '包括急性心肌梗死、脑卒中后遗症、恶性肿瘤等9种特定疾病。',           1),
(2, '购药折扣在哪里使用？',       '参保后在合作互联网医院专区购买常用慢病药品享受折扣。',               2);

-- A3 (product_id=3)
INSERT INTO product_faqs (product_id, question, answer, sort_order) VALUES
(3, '长护服务包和医保长护险有什么区别？', '医保长护险按政策比例结算，补充长护险在政策报销后额外提供医护增值服务。', 1),
(3, '辅具租赁包含哪些？',               '覆盖护理床、轮椅、助行器等，含配送和安装。',                         2);

-- A4 (product_id=4)
INSERT INTO product_faqs (product_id, question, answer, sort_order) VALUES
(4, '高端医疗险需要健康告知吗？', '标准核保需健康告知，通过后参保，满1年达标可无等待期续保。',           1),
(4, '全球住院如何申请理赔？',     '出院后提交账单原件及诊断证明，支持境外医院直付。',                   2);

-- hudongbao (product_id=5)
INSERT INTO product_faqs (product_id, question, answer, sort_order) VALUES
(5, '哪些人可以参加沪动保？',     '18-75岁，须在社区卫生服务中心持有运动处方的参保人。',               1),
(5, '三高并发症包含哪些？',       '主要包括由糖尿病/高血压引起的严重心肌梗死、严重脑中风等并发症住院。', 2);

-- xintuanxian (product_id=6)
INSERT INTO product_faqs (product_id, question, answer, sort_order) VALUES
(6, '新团险和个人商保有什么区别？', '新团险通过单位集体参保，费率更低，且无需健康告知。',               1),
(6, '离职后保障如何处理？',         '离职后自动失效，可在30天内转换为个人商保。',                       2);

-- =============================================
-- Seed: audience_rules
-- =============================================
INSERT INTO audience_rules (rule_name, description, conditions_json, product_codes, priority, enabled) VALUES
('少儿人群规则',     '0-18岁居民医保参保儿童',        '{"ageMax":18,"tags":["child"]}',                              'A1',               10, TRUE),
('慢病老年人群规则', '45-85岁三高/慢病人群',           '{"ageMin":45,"ageMax":85,"tags":["chronic"]}',               'A2,hudongbao',     20, TRUE),
('失能长护人群规则', '长护险受益人',                   '{"tags":["ltc"]}',                                            'A3,A2',            30, TRUE),
('在职职工规则',     '18-60岁在职职工参保人',          '{"ageMin":18,"ageMax":60,"insuranceType":"职工医保"}',        'xintuanxian',      40, TRUE),
('健康中青年规则',   '无慢病健康人群，30-60岁',         '{"ageMin":30,"ageMax":60,"tags":["healthy"]}',               'A4',               50, TRUE);
