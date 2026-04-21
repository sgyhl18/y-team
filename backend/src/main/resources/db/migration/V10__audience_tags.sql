CREATE TABLE audience_tags (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  value      VARCHAR(50)  NOT NULL UNIQUE,
  label      VARCHAR(100) NOT NULL,
  category   VARCHAR(100),
  sort_order INT          DEFAULT 0,
  created_at DATETIME     DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO audience_tags (value, label, category, sort_order) VALUES
('healthy',              '健康人群',     '健康状态', 1),
('sub_healthy',          '亚健康',       '健康状态', 2),
('chronic_stable',       '慢病稳定期',   '慢性病',   3),
('chronic_complication', '慢病并发症',   '慢性病',   4),
('hypertension',         '高血压',       '慢性病',   5),
('diabetes',             '糖尿病',       '慢性病',   6),
('chronic',              '慢病患者',     '慢性病',   7),
('major_disease',        '重大疾病',     '重症',     8),
('cancer',               '肿瘤/癌症',    '重症',     9),
('cardiovascular',       '心脑血管疾病', '重症',    10),
('rehabilitation',       '康复期',       '特殊状态',11),
('disability',           '失能期',       '特殊状态',12),
('ltc',                  '长护险',       '特殊状态',13),
('child',                '儿童',         '年龄段',  14);
