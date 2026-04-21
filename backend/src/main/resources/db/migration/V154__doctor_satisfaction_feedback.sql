-- V154 家医居民满意度反馈表（Round 2 占位，第二阶段短信抽样接入时填充）
-- 规则依据：frontend/rules/18-doctor-kpi-rules.md E 维满意度（10 分）
-- Round 2 状态：e_satisfaction 子项固定返 0，不参与评分（但表结构提前备好）

CREATE TABLE doctor_satisfaction_feedback (
    id                BIGINT       NOT NULL AUTO_INCREMENT,
    resident_id       VARCHAR(64)  NOT NULL COMMENT '被服务居民 personaKey / residentId',
    doctor_id         VARCHAR(64)  NOT NULL COMMENT '被评家医 doctorKey',
    score             TINYINT      NOT NULL COMMENT '1=满意, 2=一般, 3=不满意（对应短信回复）',
    complaint_level   VARCHAR(20)  NULL     COMMENT '投诉等级：GENERAL(一般-1) / SERIOUS(严重-3) / VERIFIED(核实-5~-10) / NULL=非投诉',
    complaint_deduct  DECIMAL(4,1) NULL     COMMENT '投诉扣分（结合 complaint_level 由业务层写入）',
    source            VARCHAR(20)  NOT NULL DEFAULT 'SMS' COMMENT 'SMS / APP / OTHER',
    created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    INDEX idx_dsf_doctor_period (doctor_id, created_at),
    INDEX idx_dsf_resident (resident_id)
);
