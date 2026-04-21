-- V135: 统一检验结果表 lab_results + BUG-10 auto-close 第一步
--
-- 背景（2026-04-17 波 3 第一轮）：
-- BUG-10 CareGap auto-close 状态机实现。芹芹 2026-04-17 拍板：
-- LAB_VALUE 类 close condition 不从现有零散表（medical_visit_records / physical_exam_reports）
-- 临时读取，统一新建 lab_results 表作为"唯一读取口径"。未来真实数据（HIS/LIS/医保/卫健/体检）
-- 都先转换落此表，规则层只读这一张。对齐 FHIR/openEHR 的 Observation 独立资源设计。
--
-- 最小字段范围按芹芹 + Claude 工程建议 7 项：
-- - metric_code 内部简称，预留 loinc_code（未来真实 LIS 对接填）
-- - result_value DECIMAL(10,3)（不用 Double 防浮点）
-- - measured_at（采血时间，主判断字段）+ reported_at（可空，LIS 接入时填报告出具时间）
-- - status VARCHAR(15) 三态：ACTIVE/SUPERSEDED/INVALID（今天 seed 只用 ACTIVE）
-- - abnormal_flag VARCHAR(4) LIS 标准：H/L/HH/LL/N
-- - source_type 枚举 6 值：SEED/HIS/LIS/PHYSICAL_EXAM/MEDICAL_INSURANCE/MANUAL
-- - 2 个索引保证"查最近一次指标值"性能

CREATE TABLE lab_results (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    person_key      VARCHAR(50)    NOT NULL,
    metric_code     VARCHAR(32)    NOT NULL COMMENT '内部简称：ldl/hba1c/tc/fbg...',
    metric_name     VARCHAR(64)    COMMENT '人读名称：低密度脂蛋白胆固醇',
    loinc_code      VARCHAR(20)    DEFAULT NULL COMMENT '预留 LOINC 国际标准编码',
    result_value    DECIMAL(10,3)  NOT NULL,
    result_unit     VARCHAR(20)    COMMENT 'mmol/L / % / g/L 等',
    measured_at     DATETIME       NOT NULL COMMENT '采血时间（临床判断主字段）',
    reported_at     DATETIME       DEFAULT NULL COMMENT '报告出具时间，未来 LIS 接入填',
    abnormal_flag   VARCHAR(4)     DEFAULT NULL COMMENT 'LIS 标准 H/L/HH/LL/N',
    status          VARCHAR(15)    NOT NULL DEFAULT 'ACTIVE' COMMENT 'ACTIVE/SUPERSEDED/INVALID',
    source_type     VARCHAR(20)    NOT NULL DEFAULT 'SEED' COMMENT 'SEED/HIS/LIS/PHYSICAL_EXAM/MEDICAL_INSURANCE/MANUAL',
    source_record_id VARCHAR(100)  DEFAULT NULL COMMENT '来源系统的记录 ID',
    raw_payload     TEXT           DEFAULT NULL COMMENT '原始 payload 备查',
    created_at      DATETIME       DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_lab_persona_metric_time ON lab_results(person_key, metric_code, measured_at DESC);
CREATE INDEX idx_lab_persona_time ON lab_results(person_key, measured_at DESC);

-- 最小演示数据：李大爷 LDL 达标 + 王大妈 HbA1c 达标
-- 目的：让 CBVD_LDL_CONTROL / DM_HBA1C_STANDARD(或 ELDERLY) auto-close 能演示关闭
INSERT INTO lab_results (person_key, metric_code, metric_name, loinc_code, result_value, result_unit,
                          measured_at, abnormal_flag, source_type) VALUES
('li_father', 'ldl',   '低密度脂蛋白胆固醇', '2089-1', 1.600, 'mmol/L', '2026-03-15 08:30:00', 'N', 'SEED'),
('li_mother', 'hba1c', '糖化血红蛋白',       '4548-4', 6.800, '%',      '2026-03-20 09:00:00', 'N', 'SEED');

-- 顺手修正 3 条老 gap 的 close_conditions_json（芹芹 2026-04-17 划定范围，只改"显然应该由检验值关闭"的）
UPDATE care_gap_defs
SET close_conditions_json = '{"conditions":[{"type":"LAB_VALUE","metric":"ldl","op":"<","value":1.8,"within_days":365}]}'
WHERE gap_code = 'ASCVD_LDL_CONTROL';

UPDATE care_gap_defs
SET close_conditions_json = '{"conditions":[{"type":"LAB_VALUE","metric":"hba1c","op":"<","value":7.0,"within_days":90}]}'
WHERE gap_code = 'DM_HBA1C_STANDARD';

UPDATE care_gap_defs
SET close_conditions_json = '{"conditions":[{"type":"LAB_VALUE","metric":"hba1c","op":"<","value":7.5,"within_days":90}]}'
WHERE gap_code = 'DM_HBA1C_ELDERLY';
