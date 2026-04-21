-- =============================================================================
-- V22: 长护服务管理中心数据表
-- =============================================================================

-- 长护申请单
CREATE TABLE ltc_applications (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key     VARCHAR(50)  NOT NULL,
    patient_name    VARCHAR(100) NOT NULL,
    apply_date      DATE         NOT NULL,
    status          VARCHAR(20)  NOT NULL DEFAULT '待受理',
    materials_ok    BOOLEAN      NOT NULL DEFAULT FALSE,
    assessor_name   VARCHAR(50),
    notes           VARCHAR(500),
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 评估任务
CREATE TABLE ltc_assessments (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    application_id   BIGINT       NOT NULL,
    persona_key      VARCHAR(50)  NOT NULL,
    patient_name     VARCHAR(100) NOT NULL,
    assessor_name    VARCHAR(50),
    scheduled_date   DATE,
    actual_date      DATE,
    ltc_level_result VARCHAR(5),
    status           VARCHAR(20)  NOT NULL DEFAULT '待派评',
    created_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 待遇登记
CREATE TABLE ltc_benefit_enrollments (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key      VARCHAR(50)  NOT NULL,
    patient_name     VARCHAR(100) NOT NULL,
    ltc_level        VARCHAR(5)   NOT NULL,
    benefit_standard INT          NOT NULL DEFAULT 0,
    status           VARCHAR(20)  NOT NULL DEFAULT '有效',
    effective_date   DATE,
    next_assess_date DATE,
    caregiver_name   VARCHAR(50),
    created_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 护理计划项目
CREATE TABLE ltc_care_plan_items (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key      VARCHAR(50)  NOT NULL,
    patient_name     VARCHAR(100) NOT NULL,
    service_code     VARCHAR(20)  NOT NULL,
    service_name     VARCHAR(100) NOT NULL,
    category         VARCHAR(20)  NOT NULL,
    frequency        VARCHAR(50),
    responsible_role VARCHAR(50),
    monthly_count    INT          NOT NULL DEFAULT 0,
    unit_cost        DECIMAL(8,2) NOT NULL DEFAULT 0,
    created_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- 派单订单
CREATE TABLE ltc_dispatch_orders (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key     VARCHAR(50)  NOT NULL,
    patient_name    VARCHAR(100) NOT NULL,
    service_type    VARCHAR(50)  NOT NULL,
    service_date    DATE         NOT NULL,
    caregiver_name  VARCHAR(50),
    status          VARCHAR(20)  NOT NULL DEFAULT '待派',
    notes           VARCHAR(300),
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 质控审核
CREATE TABLE ltc_review_cases (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_id       BIGINT       NOT NULL,
    persona_key    VARCHAR(50)  NOT NULL,
    patient_name   VARCHAR(100) NOT NULL,
    caregiver_name VARCHAR(50),
    reviewer_name  VARCHAR(50),
    evidence_type  VARCHAR(20)  NOT NULL,
    result         VARCHAR(20)  NOT NULL DEFAULT '待审',
    review_date    DATE,
    notes          VARCHAR(300),
    created_at     TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 照护师绩效
CREATE TABLE ltc_caregiver_kpi (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    caregiver_name VARCHAR(50)  NOT NULL,
    period         VARCHAR(7)   NOT NULL,
    service_count  INT          NOT NULL DEFAULT 0,
    score          DECIMAL(5,1) NOT NULL DEFAULT 0,
    payout_amount  DECIMAL(10,2) NOT NULL DEFAULT 0,
    status         VARCHAR(20)  NOT NULL DEFAULT '待结算',
    created_at     TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- ─── Demo Data ──────────────────────────────────────────────────────────────

INSERT INTO ltc_applications (persona_key, patient_name, apply_date, status, materials_ok, assessor_name, notes) VALUES
('li_father', 'Li Jianguo', '2025-05-10', 'approved', TRUE, 'Wang Assessor', 'Level 4 disability, complete materials'),
('li_mother', 'Wang Xiuying', '2026-01-20', 'assessing', TRUE, 'Zhang Assessor', 'Chronic disease with mild disability'),
('u_demo1',   'Zhao Grandpa', '2026-02-01', 'pending', FALSE, NULL, NULL),
('u_demo2',   'Qian Auntie', '2026-01-05', 'rejected', TRUE, 'Li Assessor', 'Does not meet criteria');

INSERT INTO ltc_assessments (application_id, persona_key, patient_name, assessor_name, scheduled_date, actual_date, ltc_level_result, status) VALUES
(1, 'li_father', 'Li Jianguo', 'Wang Assessor', '2025-05-20', '2025-05-22', 'L4', 'completed'),
(2, 'li_mother', 'Wang Xiuying', 'Zhang Assessor', '2026-02-10', NULL, NULL, 'in_progress');

INSERT INTO ltc_benefit_enrollments (persona_key, patient_name, ltc_level, benefit_standard, status, effective_date, next_assess_date, caregiver_name) VALUES
('li_father', 'Li Jianguo', 'L4', 3200, 'active',  '2025-06-01', '2026-06-01', 'Chen Caregiver'),
('li_mother', 'Wang Xiuying', 'L2', 1200, 'reassess_pending', '2025-08-01', '2026-02-28', 'Li Nurse');

INSERT INTO ltc_care_plan_items (persona_key, patient_name, service_code, service_name, category, frequency, responsible_role, monthly_count, unit_cost) VALUES
('li_father', 'Li Jianguo', 'S001', 'Morning care', 'daily_care', 'daily', 'caregiver', 28, 25.00),
('li_father', 'Li Jianguo', 'S002', 'Assist feeding', 'daily_care', '3x daily', 'caregiver', 84, 12.00),
('li_father', 'Li Jianguo', 'S011', 'Pressure ulcer prevention', 'clinical', 'daily', 'nurse', 28, 35.00),
('li_father', 'Li Jianguo', 'S021', 'Joint mobility training', 'rehab', 'every other day', 'physio', 14, 45.00),
('li_mother', 'Wang Xiuying', 'S001', 'Morning care', 'daily_care', 'daily', 'caregiver', 28, 25.00),
('li_mother', 'Wang Xiuying', 'S004', 'Assist bathing', 'daily_care', '2x weekly', 'caregiver', 8, 30.00);

INSERT INTO ltc_dispatch_orders (persona_key, patient_name, service_type, service_date, caregiver_name, status, notes) VALUES
('li_father', 'Li Jianguo', 'Morning care', '2026-03-01', 'Chen Caregiver', 'completed', NULL),
('li_father', 'Li Jianguo', 'Assist feeding', '2026-03-01', 'Chen Caregiver', 'completed', NULL),
('li_father', 'Li Jianguo', 'Pressure ulcer prevention', '2026-03-02', 'Wang Nurse', 'in_progress', NULL),
('li_father', 'Li Jianguo', 'Joint mobility training', '2026-03-03', NULL, 'pending', NULL),
('li_mother', 'Wang Xiuying', 'Morning care', '2026-03-01', 'Li Nurse', 'completed', NULL),
('li_mother', 'Wang Xiuying', 'Assist bathing', '2026-03-02', 'Li Nurse', 'pending', NULL);

INSERT INTO ltc_review_cases (order_id, persona_key, patient_name, caregiver_name, reviewer_name, evidence_type, result, review_date, notes) VALUES
(1, 'li_father', 'Li Jianguo', 'Chen Caregiver', 'QA Officer A', 'GPS', 'passed', '2026-03-01', NULL),
(2, 'li_father', 'Li Jianguo', 'Chen Caregiver', 'QA Officer A', 'photo', 'passed', '2026-03-01', NULL),
(5, 'li_mother', 'Wang Xiuying', 'Li Nurse', 'QA Officer B', 'GPS', 'pending', NULL, NULL),
(3, 'li_father', 'Li Jianguo', 'Wang Nurse', 'QA Officer A', 'audio', 'supplement_needed', NULL, 'Audio file missing');

INSERT INTO ltc_caregiver_kpi (caregiver_name, period, service_count, score, payout_amount, status) VALUES
('Chen Caregiver', '2026-02', 68, 92.5, 4250.00, 'settled'),
('Li Nurse', '2026-02', 45, 85.0, 2800.00, 'settled'),
('Wang Nurse', '2026-02', 52, 78.5, 3100.00, 'pending'),
('Zhang Nurse', '2026-02', 38, 88.0, 2400.00, 'pending');
