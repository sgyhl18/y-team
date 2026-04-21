-- ── V5: member held commercial insurance policies ────────────────────────────
-- Stores which commercial products each member actually holds (self-reported)
-- Used to compute actual net OOP gap for P-score and coverage analysis

CREATE TABLE member_policies (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key   VARCHAR(50)  NOT NULL,
    product_code  VARCHAR(50)  NOT NULL COMMENT '关联 commercial_products.product_code',
    policy_no     VARCHAR(100) NULL     COMMENT '可选保单号（用户自填）',
    insurer_name  VARCHAR(100) NULL     COMMENT '承保公司（可选）',
    active        TINYINT(1)   DEFAULT 1,
    created_at    DATETIME     DEFAULT CURRENT_TIMESTAMP,

    UNIQUE KEY uk_persona_product (persona_key, product_code),
    INDEX idx_mp_persona (persona_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='成员自报持有的商业保险保单';
