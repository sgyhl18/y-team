-- V35: Yiyang 100-resident schema — extend health_profiles + 4 new tables

-- ========== 1. Extend health_profiles ==========
ALTER TABLE health_profiles ADD COLUMN psn_no VARCHAR(20) DEFAULT NULL COMMENT '国家医保人员编号';
ALTER TABLE health_profiles ADD COLUMN team_name VARCHAR(100) DEFAULT NULL COMMENT '签约家庭医生团队';
ALTER TABLE health_profiles ADD COLUMN doctor_name VARCHAR(50) DEFAULT NULL COMMENT '签约医生姓名';
ALTER TABLE health_profiles ADD COLUMN address VARCHAR(200) DEFAULT NULL COMMENT '居住地址';
ALTER TABLE health_profiles ADD COLUMN grid_code VARCHAR(50) DEFAULT NULL COMMENT '居民网格编号';
ALTER TABLE health_profiles ADD COLUMN population_category VARCHAR(50) DEFAULT NULL COMMENT '人群分类';
ALTER TABLE health_profiles ADD COLUMN acct_balance DECIMAL(10,2) DEFAULT 0.00 COMMENT '个人账户余额';

-- ========== 2. resident_settlements ==========
CREATE TABLE IF NOT EXISTS resident_settlements (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL,
    mdtrt_id VARCHAR(30),
    setl_id VARCHAR(30),
    setl_time DATETIME,
    med_mdtrt_type VARCHAR(5) COMMENT '11=门诊 12=急诊 13=住院',
    med_type VARCHAR(10) COMMENT '11=普通门诊 14=门慢特 41=药店 9901=两病',
    fixmedins_name VARCHAR(100),
    hosp_lv VARCHAR(5),
    bgn_date DATE,
    end_date DATE,
    medfee_sumamt DECIMAL(10,2) DEFAULT 0,
    hifp_pay DECIMAL(10,2) DEFAULT 0,
    fund_pay_sum DECIMAL(10,2) DEFAULT 0,
    psn_part_lump_sum DECIMAL(10,2) DEFAULT 0,
    acct_pay DECIMAL(10,2) DEFAULT 0,
    cash_pay DECIMAL(10,2) DEFAULT 0,
    refd_setl_flag TINYINT DEFAULT 0,
    dise_codg VARCHAR(20),
    dise_name VARCHAR(100),
    UNIQUE KEY uk_setl_id (setl_id),
    INDEX idx_rs_persona_key (persona_key),
    INDEX idx_rs_setl_time (setl_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========== 3. resident_settlement_details ==========
CREATE TABLE IF NOT EXISTS resident_settlement_details (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    mdtrt_id VARCHAR(30),
    setl_id VARCHAR(30),
    feedetl_sn VARCHAR(40),
    fee_ocur_time DATETIME,
    hilist_code VARCHAR(30) COMMENT 'X前缀=西药 432300x=检验 432400x=康复',
    hilist_name VARCHAR(200),
    chgitm_type VARCHAR(5) COMMENT '10=药品 04=检查治疗',
    list_type VARCHAR(5),
    det_item_fee_sumamt DECIMAL(10,2) DEFAULT 0,
    prod_name VARCHAR(100),
    spec VARCHAR(50),
    bilg_dept_name VARCHAR(50),
    UNIQUE KEY uk_feedetl_sn (feedetl_sn),
    INDEX idx_rsd_mdtrt_id (mdtrt_id),
    INDEX idx_rsd_hilist_code (hilist_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========== 4. resident_diagnoses ==========
CREATE TABLE IF NOT EXISTS resident_diagnoses (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL,
    mdtrt_id VARCHAR(30),
    setl_id VARCHAR(30),
    maindiag_flag TINYINT DEFAULT 1 COMMENT '1=主诊断 2=其他',
    diag_code VARCHAR(20) COMMENT 'ICD-10编码',
    diag_name VARCHAR(200),
    dise_codg VARCHAR(20),
    dise_name VARCHAR(100),
    INDEX idx_rd_persona_key (persona_key),
    INDEX idx_rd_diag_code (diag_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========== 5. resident_ltc_details ==========
CREATE TABLE IF NOT EXISTS resident_ltc_details (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL,
    ltc_level VARCHAR(10) COMMENT '三级/四级',
    emergency_name VARCHAR(50),
    emergency_phone VARCHAR(20),
    emergency_relation VARCHAR(20),
    risk_tags VARCHAR(200) COMMENT '逗号分隔',
    care_plan_items VARCHAR(500),
    UNIQUE KEY uk_rld_persona_key (persona_key),
    INDEX idx_rld_persona_key (persona_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
