-- =============================================================================
-- V23: 长护配置管理数据表
-- =============================================================================

-- 服务项目库
CREATE TABLE ltc_service_items (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    code          VARCHAR(20)  NOT NULL UNIQUE,
    name          VARCHAR(100) NOT NULL,
    category      VARCHAR(20)  NOT NULL,
    roles_json    TEXT,
    min_duration  INT          NOT NULL DEFAULT 30,
    payer         VARCHAR(20)  NOT NULL DEFAULT 'fund',
    need_order    BOOLEAN      NOT NULL DEFAULT FALSE,
    need_consent  BOOLEAN      NOT NULL DEFAULT FALSE,
    version       VARCHAR(10)  NOT NULL DEFAULT 'v1',
    status        VARCHAR(10)  NOT NULL DEFAULT 'published',
    created_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- SOP模板
CREATE TABLE ltc_sop_templates (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    code        VARCHAR(20)  NOT NULL UNIQUE,
    name        VARCHAR(100) NOT NULL,
    role        VARCHAR(20)  NOT NULL,
    version     VARCHAR(10)  NOT NULL DEFAULT 'v1.0',
    steps_json  TEXT,
    updated_at  DATE,
    created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- 风险规则：硬触发
CREATE TABLE ltc_risk_hard_triggers (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    condition_text VARCHAR(300) NOT NULL,
    trigger_color  VARCHAR(10)  NOT NULL DEFAULT 'RED',
    validity_days  INT          NOT NULL DEFAULT 14,
    enabled        BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- 风险规则：评分域
CREATE TABLE ltc_risk_score_domains (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    label        VARCHAR(50)  NOT NULL,
    domain_key   VARCHAR(30)  NOT NULL UNIQUE,
    max_score    INT          NOT NULL DEFAULT 6,
    factors_json TEXT,
    created_at   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- 风险评分阈值（单行配置）
CREATE TABLE ltc_risk_threshold_config (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    red_min     INT NOT NULL DEFAULT 12,
    yellow_min  INT NOT NULL DEFAULT 6,
    yellow_max  INT NOT NULL DEFAULT 11,
    updated_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 护理计划基础模板
CREATE TABLE ltc_plan_base_templates (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    code              VARCHAR(30)  NOT NULL UNIQUE,
    name              VARCHAR(100) NOT NULL,
    level_badge       VARCHAR(10)  NOT NULL,
    mode_badge        VARCHAR(10)  NOT NULL,
    cognitive_tag     VARCHAR(50),
    min_freq          VARCHAR(20),
    default_duration  VARCHAR(20),
    mandatory_modules TEXT,
    notes             VARCHAR(300),
    version           VARCHAR(10)  NOT NULL DEFAULT 'v2.1',
    active            BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at        TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- 护理计划 ADD-ON 规则
CREATE TABLE ltc_plan_addon_rules (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    code         VARCHAR(30)  NOT NULL UNIQUE,
    name         VARCHAR(100) NOT NULL,
    trigger_expr VARCHAR(100) NOT NULL,
    evidence     VARCHAR(200),
    adds_json    TEXT,
    configs_json TEXT,
    active       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- KPI规则（BASE/DEDUCTION/BONUS 合并）
CREATE TABLE ltc_kpi_rules (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    rule_type   VARCHAR(20)  NOT NULL,
    name        VARCHAR(100) NOT NULL,
    score       INT          NOT NULL DEFAULT 0,
    delta       INT          NOT NULL DEFAULT 0,
    description VARCHAR(300),
    enabled     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- KPI抽检策略
CREATE TABLE ltc_kpi_sampling_policies (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    color             VARCHAR(10)  NOT NULL UNIQUE,
    rate              INT          NOT NULL DEFAULT 10,
    by_credit_enabled BOOLEAN      NOT NULL DEFAULT FALSE,
    by_payer_enabled  BOOLEAN      NOT NULL DEFAULT FALSE
);

-- ─── 演示数据 ─────────────────────────────────────────────────────────────

INSERT INTO ltc_service_items (code, name, category, roles_json, min_duration, payer, need_order, need_consent, version, status) VALUES
('S001','Morning care','daily_care','["CARE"]',30,'fund',FALSE,FALSE,'v2','published'),
('S002','Assist feeding','daily_care','["CARE"]',20,'fund',FALSE,FALSE,'v2','published'),
('S003','Assist dressing','daily_care','["CARE"]',15,'fund',FALSE,FALSE,'v1','published'),
('S004','Assist bathing','daily_care','["CARE"]',30,'fund',FALSE,TRUE,'v2','published'),
('S005','Oral care','daily_care','["CARE","NURSE"]',15,'fund',FALSE,FALSE,'v1','published'),
('S011','Pressure ulcer prevention','clinical','["NURSE"]',30,'fund',TRUE,FALSE,'v2','published'),
('S012','Wound dressing','clinical','["NURSE"]',20,'fund',TRUE,FALSE,'v2','published'),
('S013','Vital signs monitoring','clinical','["NURSE"]',15,'fund',FALSE,FALSE,'v1','published'),
('S021','Joint mobility training','rehab','["PT"]',45,'fund',FALSE,FALSE,'v2','published'),
('S022','Balance training','rehab','["PT","OT"]',45,'fund',FALSE,FALSE,'v1','published');

INSERT INTO ltc_sop_templates (code, name, role, version, steps_json, updated_at) VALUES
('SOP-001','Morning Care SOP','caregiver','v2.1',
 '[{"stepNo":1,"description":"Verify identity and consent","mandatory":true,"evidenceType":"GPS+signature","riskHint":""},{"stepNo":2,"description":"Prepare supplies","mandatory":true,"evidenceType":"none","riskHint":""},{"stepNo":3,"description":"Perform morning care","mandatory":true,"evidenceType":"photo","riskHint":"Fall risk"},{"stepNo":4,"description":"Record and sign off","mandatory":true,"evidenceType":"GPS+signature","riskHint":""}]',
 '2026-01-15'),
('SOP-002','Pressure Ulcer Prevention SOP','nurse','v2.0',
 '[{"stepNo":1,"description":"Assess skin condition","mandatory":true,"evidenceType":"photo","riskHint":"Infection risk"},{"stepNo":2,"description":"Clean and apply dressing","mandatory":true,"evidenceType":"photo","riskHint":""},{"stepNo":3,"description":"Reposition patient","mandatory":true,"evidenceType":"none","riskHint":"Fall risk"},{"stepNo":4,"description":"Document findings","mandatory":true,"evidenceType":"audio","riskHint":""}]',
 '2026-01-20'),
('SOP-003','Joint Mobility Training SOP','physio','v1.5',
 '[{"stepNo":1,"description":"Review care plan and contraindications","mandatory":true,"evidenceType":"none","riskHint":""},{"stepNo":2,"description":"Warm-up exercises","mandatory":true,"evidenceType":"none","riskHint":"Injury risk"},{"stepNo":3,"description":"Perform joint mobility sequence","mandatory":true,"evidenceType":"photo","riskHint":""},{"stepNo":4,"description":"Cool-down and record","mandatory":true,"evidenceType":"GPS+signature","riskHint":""}]',
 '2025-12-10');

INSERT INTO ltc_risk_hard_triggers (condition_text, trigger_color, validity_days, enabled) VALUES
('New pressure ulcer Stage 3 or above','RED',14,TRUE),
('Fall with fracture confirmed','RED',30,TRUE),
('Aspiration pneumonia hospitalization','RED',14,TRUE),
('Sudden consciousness loss','RED',7,TRUE),
('Caregiver refusal after 3 alerts','RED',7,TRUE);

INSERT INTO ltc_risk_score_domains (label, domain_key, max_score, factors_json) VALUES
('Fall Risk','fall_score',6,
 '[{"name":"Balance impairment","weight":2,"description":"Unable to stand independently"},{"name":"History of falls","weight":2,"description":"Fall in past 3 months"},{"name":"Environmental hazard","weight":2,"description":"Wet floor, poor lighting"}]'),
('Aspiration Risk','asp_score',6,
 '[{"name":"Dysphagia severity","weight":3,"description":"Cannot swallow safely"},{"name":"Consciousness level","weight":2,"description":"GCS less than 14"},{"name":"Positioning compliance","weight":1,"description":"Refuses upright positioning"}]'),
('Pressure Injury','pu_score',4,
 '[{"name":"Braden score","weight":2,"description":"Score 12 or below is high risk"},{"name":"Moisture exposure","weight":2,"description":"Incontinence or wound drainage"}]');

INSERT INTO ltc_risk_threshold_config (red_min, yellow_min, yellow_max) VALUES (12, 6, 11);

INSERT INTO ltc_plan_base_templates (code, name, level_badge, mode_badge, cognitive_tag, min_freq, default_duration, mandatory_modules, notes, version) VALUES
('BASE_HOME_L23','L2/L3 Home Base Plan','L2/L3','Home',NULL,'3x/week','60min/session','["F01","F03","F04","F05"]',NULL,'v2.1'),
('BASE_HOME_L4','L4 Home Base Plan','L4','Home',NULL,'5x/week','90min/session','["F01","F03","F04","F05","F07","F08"]',NULL,'v2.1'),
('BASE_HOME_L56','L5/L6 Home Base Plan','L5/L6','Home',NULL,'7x/week','180min/session','["F01","F03","F04","F05","F07","F08","F09","F10"]',NULL,'v2.1');

INSERT INTO ltc_plan_addon_rules (code, name, trigger_expr, evidence, adds_json, configs_json) VALUES
('ADDON_FALL_RED','Fall Risk RED Add-on','fall_score = RED',
 'National LTC Standard 4.2',
 '["Anti-fall mat","Side rail check","PT assessment"]',
 '[{"label":"PT frequency","type":"select","value":"2x/week","options":["1x/week","2x/week","daily"]}]'),
('ADDON_PI_RED','Pressure Injury RED Add-on','pu_score = RED',
 'NPUAP/EPUAP Guidelines 2024',
 '["Stage assessment","Dressing change protocol","Repositioning schedule"]',
 '[{"label":"Reposition interval","type":"select","value":"2h","options":["1h","2h","4h"]}]'),
('ADDON_DEMENTIA','Dementia Care Add-on','cognitive_tag IN (mci,dementia)',
 'Internal protocol v1.3',
 '["Reality orientation","Cognitive exercises","Family education"]',
 '[{"label":"Session type","type":"select","value":"group","options":["individual","group"]}]');

INSERT INTO ltc_kpi_rules (rule_type, name, score, delta, description, enabled) VALUES
('BASE','Service completion rate',60,0,'Score based on planned services completed on time',TRUE),
('BASE','Evidence compliance',20,0,'Score based on GPS/photo/audio submission rate',TRUE),
('BASE','User satisfaction',10,0,'Score from client/family satisfaction survey',TRUE),
('BASE','Punctuality rate',10,0,'Score based on on-time arrival rate',TRUE),
('DEDUCTION','Late arrival over 30min',0,-10,'Each occurrence deducts 10 points',TRUE),
('DEDUCTION','Missing evidence',0,-15,'Each missing mandatory evidence deducts 15 points',TRUE),
('DEDUCTION','Complaint substantiated',0,-20,'Each substantiated complaint deducts 20 points',TRUE),
('DEDUCTION','Unauthorized absence',0,-30,'Deducts 30 points per incident',TRUE),
('BONUS','Perfect attendance',0,5,'Full month without absence earns bonus 5 points',TRUE),
('BONUS','Top satisfaction score',0,3,'Rating 4.9 or above earns bonus 3 points',TRUE);

INSERT INTO ltc_kpi_sampling_policies (color, rate, by_credit_enabled, by_payer_enabled) VALUES
('BLUE',10,FALSE,FALSE),
('YELLOW',20,TRUE,FALSE),
('RED',30,TRUE,TRUE);
