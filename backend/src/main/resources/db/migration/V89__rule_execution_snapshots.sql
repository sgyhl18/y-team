CREATE TABLE rule_execution_snapshot (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    trace_id BIGINT NOT NULL,
    execution_type VARCHAR(32) NOT NULL,
    target_key VARCHAR(64) NOT NULL,
    rule_version VARCHAR(32),
    snapshot_type VARCHAR(32) NOT NULL,
    snapshot_schema_version INT NOT NULL DEFAULT 1,
    payload_json TEXT NOT NULL,
    created_at DATETIME NOT NULL,
    CONSTRAINT uk_rule_execution_snapshot_trace UNIQUE (trace_id)
);

CREATE INDEX idx_rule_execution_snapshot_target_created
    ON rule_execution_snapshot (target_key, created_at);
