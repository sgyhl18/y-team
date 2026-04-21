CREATE TABLE hgi_score_history (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL,
    snapshot_month VARCHAR(7) NOT NULL,
    h_score DECIMAL(5,2) NULL,
    p_score DECIMAL(5,2) NULL,
    r_tier VARCHAR(5) NULL,
    hgi_total DECIMAL(5,2) NULL,
    layer_code VARCHAR(5) NULL,
    h_dimensions_json TEXT NULL,
    p_breakdown_json TEXT NULL,
    calculated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_persona_month (persona_key, snapshot_month),
    INDEX idx_score_history_month (snapshot_month)
);
