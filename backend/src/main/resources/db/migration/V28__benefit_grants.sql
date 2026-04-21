-- V28: Benefits Delivery System (权益发放)
-- Tables: point_accounts, benefit_grants

CREATE TABLE IF NOT EXISTS point_accounts (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL UNIQUE COMMENT '参保人标识',
    balance INT NOT NULL DEFAULT 0 COMMENT '当前积分余额',
    total_earned INT NOT NULL DEFAULT 0 COMMENT '累计获得积分',
    total_redeemed INT NOT NULL DEFAULT 0 COMMENT '累计兑换积分',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) COMMENT='参保人积分账户';

CREATE TABLE IF NOT EXISTS benefit_grants (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    grant_no VARCHAR(50) NOT NULL UNIQUE COMMENT '发放流水号',
    persona_key VARCHAR(50) NOT NULL COMMENT '参保人标识',
    persona_name VARCHAR(100) COMMENT '参保人姓名',
    source_type VARCHAR(50) NOT NULL COMMENT '来源类型: MILESTONE/TASK/SIGNUP/MANUAL/CARE_GAP',
    source_ref VARCHAR(100) COMMENT '来源关联ID（如里程碑步骤ID）',
    grant_type VARCHAR(50) NOT NULL COMMENT '权益类型: POINTS/VOUCHER/CASH_BACK/PREMIUM_DISCOUNT',
    amount DECIMAL(10,2) NOT NULL COMMENT '金额（积分数或人民币）',
    description VARCHAR(500) COMMENT '权益说明',
    expires_at DATE COMMENT '过期日期',
    status VARCHAR(20) NOT NULL DEFAULT 'GRANTED' COMMENT '状态: GRANTED/REDEEMED/EXPIRED/CANCELLED',
    granted_at DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '发放时间',
    redeemed_at DATETIME COMMENT '兑换时间',
    admin_note VARCHAR(500) COMMENT '管理员备注',
    created_by VARCHAR(100) COMMENT '操作人'
) COMMENT='权益发放记录';

-- Seed 3 demo point accounts
INSERT INTO point_accounts (persona_key, balance, total_earned, total_redeemed) VALUES
('li_main', 320, 450, 130),
('li_father', 180, 180, 0),
('li_mother', 260, 310, 50);

-- Seed 6 sample benefit grants
INSERT INTO benefit_grants (grant_no, persona_key, persona_name, source_type, source_ref, grant_type, amount, description, expires_at, status, granted_at) VALUES
('BG20260301001', 'li_main', '李先生', 'SIGNUP', NULL, 'POINTS', 100, '完成家医签约，获赠100积分', '2026-12-31', 'GRANTED', '2026-03-01 10:00:00'),
('BG20260301002', 'li_main', '李先生', 'TASK', 'task_bp_monitor', 'POINTS', 50, '连续7天血压监测达标，获赠50积分', '2026-12-31', 'GRANTED', '2026-03-02 09:30:00'),
('BG20260301003', 'li_main', '李先生', 'TASK', 'task_steps', 'POINTS', 30, '本月步数挑战达标，获赠30积分', '2026-12-31', 'REDEEMED', '2026-02-28 08:00:00'),
('BG20260301004', 'li_father', '李父', 'MILESTONE', 'ms_htn_step1', 'POINTS', 80, '高血压管理第一阶段达标，获赠80积分', '2026-12-31', 'GRANTED', '2026-03-01 14:00:00'),
('BG20260301005', 'li_mother', '李母', 'CARE_GAP', 'gap_hba1c_check', 'POINTS', 60, '完成HbA1c检测Care Gap，获赠60积分', '2026-12-31', 'GRANTED', '2026-03-03 11:00:00'),
('BG20260301006', 'li_mother', '李母', 'MANUAL', NULL, 'VOUCHER', 50, '管理员手动发放：满意度调研奖励代金券', '2026-06-30', 'GRANTED', '2026-03-04 10:00:00');
