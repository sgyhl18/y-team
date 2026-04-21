CREATE TABLE feature_snapshots (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL,
    snapshot_month VARCHAR(7) NOT NULL,
    snapshot_at TIMESTAMP NULL,
    feature_domain VARCHAR(30) NOT NULL,
    features_json TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_persona_month_domain (persona_key, snapshot_month, feature_domain),
    INDEX idx_feature_month (snapshot_month)
);

CREATE TABLE decision_feedback (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    decision_type VARCHAR(30) NOT NULL,
    decision_id VARCHAR(50) NOT NULL,
    persona_key VARCHAR(50) NULL,
    actor_key VARCHAR(50) NOT NULL,
    actor_role VARCHAR(20) NOT NULL,
    strategy_code VARCHAR(50) NULL,
    agent_suggestion VARCHAR(200) NULL,
    actual_decision VARCHAR(200) NOT NULL,
    accepted BOOLEAN NULL,
    rejection_reason VARCHAR(200) NULL,
    decided_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_feedback_type (decision_type),
    INDEX idx_feedback_actor (actor_key),
    INDEX idx_feedback_strategy (strategy_code),
    INDEX idx_feedback_decided (decided_at)
);
