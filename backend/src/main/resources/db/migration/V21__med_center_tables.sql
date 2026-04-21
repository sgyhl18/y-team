-- =============================================================================
-- V21: 医疗服务管理中心数据表
-- =============================================================================

-- 家医签约台账
CREATE TABLE med_contracts (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key       VARCHAR(50)  NOT NULL,
    patient_name      VARCHAR(100) NOT NULL,
    doctor_name       VARCHAR(100) NOT NULL,
    team_name         VARCHAR(100) NOT NULL,
    insurance_type    VARCHAR(50)  NOT NULL,
    contract_date     DATE         NOT NULL,
    contract_end_date DATE,
    status            VARCHAR(20)  NOT NULL DEFAULT 'active',
    last_followup_date DATE,
    next_followup_date DATE,
    chronic_tags      VARCHAR(200),
    created_at        TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Care Gap 实例
CREATE TABLE care_gap_instances (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    gap_code      VARCHAR(50)  NOT NULL,
    gap_name      VARCHAR(200) NOT NULL,
    persona_key   VARCHAR(50)  NOT NULL,
    patient_name  VARCHAR(100) NOT NULL,
    due_date      DATE         NOT NULL,
    status        VARCHAR(20)  NOT NULL DEFAULT 'normal',
    risk_level    VARCHAR(5)   NOT NULL DEFAULT 'R2',
    work_order_id VARCHAR(50),
    created_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 医疗规则配置
CREATE TABLE med_rules (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    rule_code       VARCHAR(50)  NOT NULL UNIQUE,
    category        VARCHAR(20)  NOT NULL,
    name            VARCHAR(200) NOT NULL,
    description     TEXT,
    active          BOOLEAN      NOT NULL DEFAULT TRUE,
    parameters_json TEXT,
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 团队 KPI 统计
CREATE TABLE med_team_kpi (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    team_name     VARCHAR(100) NOT NULL,
    period        VARCHAR(20)  NOT NULL,
    metric_key    VARCHAR(50)  NOT NULL,
    metric_label  VARCHAR(100) NOT NULL,
    metric_value  DOUBLE       NOT NULL,
    target_value  DOUBLE       NOT NULL,
    unit          VARCHAR(20)  NOT NULL DEFAULT '%',
    created_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- ─── 演示数据 ───────────────────────────────────────────────────────────────

INSERT INTO med_contracts (persona_key, patient_name, doctor_name, team_name, insurance_type,
    contract_date, contract_end_date, status, last_followup_date, next_followup_date, chronic_tags) VALUES
('li_mother', '王秀英', '张医生', '社区家医A组', '城镇居民医保',
    '2025-01-15', '2026-01-14', 'active', '2026-02-10', '2026-03-10', '高血压,糖尿病'),
('li_father', '李建国', '张医生', '社区家医A组', '城镇职工医保',
    '2024-06-01', '2025-05-31', 'expired', '2025-11-20', NULL, '失能,高血压'),
('li_main',   '李明',   '李医生', '社区家医B组', '城镇职工医保',
    '2025-03-01', '2026-02-28', 'active', '2026-01-05', '2026-04-05', ''),
('li_child',  '李小悦', '王医生', '儿科家医组',  '城镇居民医保',
    '2025-09-01', '2026-08-31', 'active', '2026-01-20', '2026-04-20', ''),
('li_wife',   '李欣',   '李医生', '社区家医B组', '城镇职工医保',
    '2025-03-01', '2026-02-28', 'active', '2026-02-01', '2026-05-01', '');

INSERT INTO care_gap_instances (gap_code, gap_name, persona_key, patient_name, due_date, status, risk_level, work_order_id) VALUES
('CG-HTN-01', '高血压季度随访逾期', 'li_mother', '王秀英', '2026-02-28', 'overdue', 'R3', 'WO-2026-001'),
('CG-DM-01',  '糖化血红蛋白检测缺失', 'li_mother', '王秀英', '2026-03-15', 'warning', 'R3', NULL),
('CG-HTN-02', '血压自测记录不足', 'li_main', '李明', '2026-03-20', 'warning', 'R2', NULL),
('CG-MED-01', '用药依从性低于阈值', 'li_mother', '王秀英', '2026-03-01', 'overdue', 'R3', 'WO-2026-002'),
('CG-FU-01',  '随访完成率低于目标', 'li_father', '李建国', '2026-02-15', 'overdue', 'R4', NULL),
('CG-HTN-03', '血压达标评估待完成', 'li_wife', '李欣', '2026-04-01', 'normal', 'R2', NULL);

INSERT INTO med_rules (rule_code, category, name, description, active, parameters_json) VALUES
('RULE-CG-001', 'CARE_GAP', '高血压季度随访规则',
    '高血压患者每季度至少完成1次随访，逾期触发Care Gap预警',
    TRUE, '{"intervalDays":90,"warningAdvanceDays":14,"targetRate":0.85}'),
('RULE-CG-002', 'CARE_GAP', '糖化血红蛋白检测规则',
    'DM患者每6个月至少完成1次HbA1c检测',
    TRUE, '{"intervalDays":180,"warningAdvanceDays":21,"targetRate":0.80}'),
('RULE-CG-003', 'CARE_GAP', '用药依从性监控规则',
    '慢病患者用药依从率低于70%时触发工单',
    TRUE, '{"threshold":0.70,"evaluationDays":30}'),
('RULE-KPI-001', 'KPI', '随访覆盖率KPI',
    '每月签约患者随访覆盖率目标：≥85%',
    TRUE, '{"targetRate":0.85,"period":"monthly"}'),
('RULE-KPI-002', 'KPI', '签约续约率KPI',
    '年度签约续约率目标：≥90%',
    TRUE, '{"targetRate":0.90,"period":"yearly"}'),
('RULE-SOP-001', 'SOP', '高血压患者管理SOP',
    '基层首诊→随访→用药→监测→转诊标准流程',
    TRUE, '{"version":"2.1","effectiveDate":"2026-01-01"}'),
('RULE-SOP-002', 'SOP', '糖尿病患者管理SOP',
    '血糖监测→饮食指导→用药调整→并发症筛查标准流程',
    TRUE, '{"version":"1.8","effectiveDate":"2025-07-01"}');

INSERT INTO med_team_kpi (team_name, period, metric_key, metric_label, metric_value, target_value, unit) VALUES
('社区家医A组', '2026-02', 'followup_rate',    '随访覆盖率',   88.5, 85.0, '%'),
('社区家医A组', '2026-02', 'contract_renewal', '签约续约率',   91.2, 90.0, '%'),
('社区家医A组', '2026-02', 'caregap_close',    'CareGap关闭率', 72.3, 75.0, '%'),
('社区家医A组', '2026-02', 'satisfaction',     '满意度评分',    4.7,  4.5,  '分'),
('社区家医A组', '2026-02', 'service_complete', '服务完成率',    89.6, 85.0, '%'),
('社区家医B组', '2026-02', 'followup_rate',    '随访覆盖率',   82.1, 85.0, '%'),
('社区家医B组', '2026-02', 'contract_renewal', '签约续约率',   87.5, 90.0, '%'),
('社区家医B组', '2026-02', 'caregap_close',    'CareGap关闭率', 68.0, 75.0, '%'),
('社区家医B组', '2026-02', 'satisfaction',     '满意度评分',    4.5,  4.5,  '分'),
('社区家医B组', '2026-02', 'service_complete', '服务完成率',    83.2, 85.0, '%'),
('儿科家医组',  '2026-02', 'followup_rate',    '随访覆盖率',   93.0, 85.0, '%'),
('儿科家医组',  '2026-02', 'contract_renewal', '签约续约率',   95.8, 90.0, '%'),
('儿科家医组',  '2026-02', 'caregap_close',    'CareGap关闭率', 80.5, 75.0, '%'),
('儿科家医组',  '2026-02', 'satisfaction',     '满意度评分',    4.9,  4.5,  '分'),
('儿科家医组',  '2026-02', 'service_complete', '服务完成率',    95.1, 85.0, '%');
