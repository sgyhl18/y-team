-- V16: Annual payment parameter configuration table for per-capita fee calculation

CREATE TABLE IF NOT EXISTS annual_payment_params (
    id                      BIGINT AUTO_INCREMENT PRIMARY KEY,
    year                    INT NOT NULL,
    region_key              VARCHAR(50)    DEFAULT 'default',
    base_capitation_fee     DECIMAL(10,2)  NOT NULL DEFAULT 85.00,
    prepay_ratio            DECIMAL(5,4)   NOT NULL DEFAULT 0.9000,
    public_health_fee       DECIMAL(10,2)  NOT NULL DEFAULT 60.00,
    opd_reimburse_rate      DECIMAL(5,4)   NOT NULL DEFAULT 0.7000,
    special_reimburse_rate  DECIMAL(5,4)   NOT NULL DEFAULT 0.9000,
    created_at              DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_year_region (year, region_key)
);

-- Seed 2026 defaults
INSERT IGNORE INTO annual_payment_params
    (year, region_key, base_capitation_fee, prepay_ratio, public_health_fee, opd_reimburse_rate, special_reimburse_rate)
VALUES
    (2026, 'default', 85.00, 0.9000, 60.00, 0.7000, 0.9000);
