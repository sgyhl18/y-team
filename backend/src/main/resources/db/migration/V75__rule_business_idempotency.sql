CREATE TABLE rule_business_idempotency (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    domain_type VARCHAR(32) NOT NULL,
    business_key VARCHAR(255) NOT NULL,
    target_ref VARCHAR(64),
    source_trace_id BIGINT,
    source_rule_version VARCHAR(32),
    status VARCHAR(32) NOT NULL,
    entity_type VARCHAR(32),
    entity_id BIGINT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE rule_business_idempotency
    ADD CONSTRAINT uk_rule_business_idempotency UNIQUE (domain_type, business_key);

CREATE INDEX idx_rule_business_idempotency_target_ref
    ON rule_business_idempotency(target_ref);

CREATE INDEX idx_rule_business_idempotency_source_trace
    ON rule_business_idempotency(source_trace_id);
