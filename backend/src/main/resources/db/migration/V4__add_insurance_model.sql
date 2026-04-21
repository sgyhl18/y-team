-- ── V4: OOP insurance model + commercial products ─────────────────────────────
-- Align data model with Shanghai HGI simulation Excel (22-column schema)
-- Add oop_above_pi tracking + commercial product coverage rules

-- 1. Extend hgi_scores with OOP decomposition and coverage simulation
ALTER TABLE hgi_scores
    ADD COLUMN oop_above_pi  INT  NULL COMMENT '超公共医保封顶线自付/目录外自费（元）';

ALTER TABLE hgi_scores
    ADD COLUMN oop_within_pi INT  NULL COMMENT '公共医保范围内自付（统筹内自付）（元）';

ALTER TABLE hgi_scores
    ADD COLUMN coverage_json TEXT NULL COMMENT '各商保产品覆盖模拟结果 JSON';

-- 2. Annual insurance statistics per person per year
--    Mirrors the 22-column Excel model columns
CREATE TABLE annual_insurance_stats (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key   VARCHAR(50)  NOT NULL,
    stat_year     INT          NOT NULL,

    -- Outpatient utilization
    op_visits     INT          DEFAULT 0  COMMENT '门诊就诊次数',
    op_total_cost INT          DEFAULT 0  COMMENT '门诊总费用（元）',

    -- Inpatient utilization
    admissions    INT          DEFAULT 0  COMMENT '住院次数',
    ip_total_cost INT          DEFAULT 0  COMMENT '住院总费用（元）',

    -- OOP breakdown (mirrors Excel columns)
    op_oop        INT          DEFAULT 0  COMMENT '门诊自付（元）',
    ip_oop        INT          DEFAULT 0  COMMENT '住院自付（元）',
    oy_oop        INT          DEFAULT 0  COMMENT '药店外购自付（元）',
    oop_total     INT          DEFAULT 0  COMMENT '全年总自付（元）',
    oop_within_pi INT          DEFAULT 0  COMMENT '医保统筹范围内自付（自付部分）',
    oop_above_pi  INT          DEFAULT 0  COMMENT '超医保封顶/目录外自费（自费部分）',

    -- Disease flags (mirrors Excel has_htn / has_dm / has_cad)
    has_htn       TINYINT(1)   DEFAULT 0  COMMENT '高血压',
    has_dm        TINYINT(1)   DEFAULT 0  COMMENT '糖尿病',
    has_cad       TINYINT(1)   DEFAULT 0  COMMENT '冠心病',

    created_at    DATETIME     DEFAULT CURRENT_TIMESTAMP,

    UNIQUE KEY uk_persona_year (persona_key, stat_year),
    INDEX idx_ais_persona (persona_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Commercial product rules table
--    Each row represents one commercially-available insurance product
CREATE TABLE commercial_products (
    id                BIGINT        AUTO_INCREMENT PRIMARY KEY,
    product_code      VARCHAR(50)   NOT NULL UNIQUE COMMENT '产品标识符',
    product_name      VARCHAR(100)  NOT NULL        COMMENT '产品名称',
    product_type      VARCHAR(50)   NOT NULL        COMMENT 'hospitalization_million/huimin/enterprise_new/enterprise_sup',

    -- Benefit structure
    deductible        INT           DEFAULT 0      COMMENT '起付线（元）',
    tier_threshold    INT           DEFAULT 0      COMMENT '分段赔付阈值（0=单段）',
    rate_within_tier  DECIMAL(5,4)  DEFAULT 0.0000 COMMENT '阈值以内报销比例（0–1）',
    rate_above_tier   DECIMAL(5,4)  DEFAULT 0.0000 COMMENT '阈值以上报销比例（0–1）',
    max_coverage      INT           NULL            COMMENT '最高赔付限额（元，NULL=无上限）',

    -- Premium (mirrors Excel _Q columns)
    annual_premium    DECIMAL(8,2)  NOT NULL        COMMENT '年保费（元）',

    -- Coverage scope flags
    covers_zizhi      TINYINT(1)    DEFAULT 1       COMMENT '覆盖自付（统筹内）',
    covers_zifei      TINYINT(1)    DEFAULT 0       COMMENT '覆盖自费（目录外）',
    covers_extra_drug TINYINT(1)    DEFAULT 0       COMMENT '覆盖药店外购',

    description       VARCHAR(500)  NULL,
    active            TINYINT(1)    DEFAULT 1,
    created_at        DATETIME      DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Seed: 4 typical Shanghai commercial products
INSERT INTO commercial_products
    (product_code, product_name, product_type, deductible, tier_threshold,
     rate_within_tier, rate_above_tier, max_coverage, annual_premium,
     covers_zizhi, covers_zifei, covers_extra_drug, description)
VALUES
-- 百万医疗（住院医疗险）: 1万免赔，100%报销，覆盖自付+自费+院外药
('baiwanyiliao', '百万医疗险', 'hospitalization_million',
 10000, 0, 0.0000, 1.0000, NULL, 69.38,
 1, 1, 1,
 '住院医疗险，1万元免赔额，超出部分100%报销，覆盖医保自付、目录外自费及部分院外药'),

-- 惠民保/沪惠保: 自费部分1.5万以上70%报销
('huimibao', '沪惠保', 'huimin',
 15000, 0, 0.0000, 0.7000, NULL, 31.88,
 0, 1, 0,
 '普惠型补充医疗险，对目录外自费超过1.5万元部分给予70%报销'),

-- 新团险/沪职保/沪新保: 300元起付，3.5万内80%，超额100%，覆盖自付+自费+院外药
('xintuanxian', '沪职保新团险', 'enterprise_new',
 300, 35000, 0.8000, 1.0000, NULL, 98.68,
 1, 1, 1,
 '职工补充团险，300元起付线，3.5万以内80%报销，超3.5万部分100%报销，覆盖自付、自费及院外药'),

-- 传统企补: 300元起付，最高1万，只保自付
('qibuchang', '传统企业补充险', 'enterprise_sup',
 300, 0, 1.0000, 0.0000, 10000, 57.32,
 1, 0, 0,
 '传统企业补充医疗险，300元起付，最高赔付1万元，仅覆盖医保自付部分');

-- 5. Seed: annual insurance stats for 5 demo members (year 2025)
--    Realistic Shanghai urban OOP patterns
INSERT INTO annual_insurance_stats
    (persona_key, stat_year,
     op_visits, op_total_cost, admissions, ip_total_cost,
     op_oop, ip_oop, oy_oop, oop_total, oop_within_pi, oop_above_pi,
     has_htn, has_dm, has_cad)
VALUES
-- li_main: 职工医保, HTN+DM, 门慢特就诊多，院外买药多，目录外自费较高
('li_main', 2025,
 12, 8500, 0, 0,
 1200, 0, 3500, 6800, 2200, 4600,
 1, 1, 0),

-- li_father: 职工医保+LTC, 冠心病+HTN，有住院，OOP最高
('li_father', 2025,
 18, 12000, 1, 35000,
 1800, 7000, 2000, 16500, 5200, 11300,
 1, 0, 1),

-- li_mother: 居民医保, 高血压中度，门诊为主，OOP中等
('li_mother', 2025,
 8, 4200, 0, 0,
 900, 0, 1200, 3500, 1800, 1700,
 1, 0, 0),

-- li_wife: 职工医保, 健康，仅小病就诊，OOP极低
('li_wife', 2025,
 3, 1500, 0, 0,
 200, 0, 300, 700, 500, 200,
 0, 0, 0),

-- li_child: 居民医保(学生), 基本无病，OOP微量
('li_child', 2025,
 2, 600, 0, 0,
 80, 0, 100, 300, 200, 100,
 0, 0, 0);
