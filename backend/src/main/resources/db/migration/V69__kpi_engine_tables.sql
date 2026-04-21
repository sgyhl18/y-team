-- S24-A: 五维 KPI 计算引擎表结构

CREATE TABLE kpi_metrics (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    metric_code VARCHAR(10) NOT NULL UNIQUE,
    metric_name VARCHAR(50) NOT NULL,
    weight INT NOT NULL,
    formula_type VARCHAR(30) NOT NULL,
    data_source VARCHAR(100),
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    version INT NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO kpi_metrics (metric_code, metric_name, weight, formula_type, data_source) VALUES
    ('b1', '服务执行率', 25, 'RATIO', 'followup_tasks: completed / total'),
    ('b2', '缺口关闭率', 30, 'RATIO', 'care_gap_instances: CLOSED / denominator gaps'),
    ('b3', '服务质量', 20, 'COMPOSITE', '证据链合规(12%) + 满意度(8% suspend)'),
    ('b4', '及时性', 15, 'RATIO', 'followup_tasks: on_time / completed'),
    ('b5', '临床结果', 10, 'COMPOSITE', '血压达标(4%) + HbA1c达标(3%) + 再入院率(3%)');

CREATE TABLE kpi_scores (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    doctor_key VARCHAR(50) NOT NULL,
    period_month VARCHAR(7) NOT NULL,
    total_score DECIMAL(5,1) NOT NULL DEFAULT 0,
    active_weight INT NOT NULL DEFAULT 100,
    raw_score DECIMAL(5,1) NOT NULL DEFAULT 0,
    score_tier VARCHAR(10),
    settlement_mode VARCHAR(10) NOT NULL DEFAULT 'SHADOW',
    calculated_at DATETIME NOT NULL,
    calculated_by VARCHAR(50) NOT NULL DEFAULT 'system',
    UNIQUE KEY uk_kpi_doctor_period (doctor_key, period_month)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE kpi_score_items (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    kpi_score_id BIGINT NOT NULL,
    metric_code VARCHAR(10) NOT NULL,
    raw_rate DECIMAL(5,2),
    weighted_score DECIMAL(5,1) NOT NULL,
    numerator INT,
    denominator INT,
    detail_json TEXT,
    CONSTRAINT fk_kpi_score_items_score FOREIGN KEY (kpi_score_id) REFERENCES kpi_scores(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE settlement_calculations (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    doctor_key VARCHAR(50) NOT NULL,
    period_month VARCHAR(7) NOT NULL,
    kpi_score_id BIGINT NOT NULL,
    kpi_total_score DECIMAL(5,1) NOT NULL,
    score_tier VARCHAR(5),
    rank_in_period INT,
    total_doctors INT,
    maturity_label VARCHAR(10) DEFAULT 'LOW',
    base_amount INT NOT NULL DEFAULT 0,
    performance_pool INT NOT NULL DEFAULT 0,
    performance_ratio DECIMAL(5,4) NOT NULL DEFAULT 0,
    settlement_amount INT NOT NULL DEFAULT 0,
    settlement_mode VARCHAR(10) NOT NULL DEFAULT 'SHADOW',
    calculated_at DATETIME NOT NULL,
    CONSTRAINT fk_settlement_calculations_score FOREIGN KEY (kpi_score_id) REFERENCES kpi_scores(id),
    UNIQUE KEY uk_settle_doctor_period (doctor_key, period_month)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
