ALTER TABLE rule_execution_trace
    ADD COLUMN replay_source_trace_id BIGINT NULL;

ALTER TABLE rule_execution_trace
    ADD COLUMN replay_mode VARCHAR(32) NULL;

ALTER TABLE rule_execution_trace
    ADD COLUMN idempotency_key VARCHAR(128) NULL;

CREATE INDEX idx_rule_execution_trace_replay_source
    ON rule_execution_trace(replay_source_trace_id);

CREATE INDEX idx_rule_execution_trace_idempotency_key
    ON rule_execution_trace(idempotency_key);

CREATE TABLE rule_execution_idempotency_lock (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    idempotency_key VARCHAR(128) NOT NULL,
    replay_mode VARCHAR(32) NOT NULL,
    target_key VARCHAR(64) NOT NULL,
    request_id VARCHAR(64) NOT NULL,
    trace_id BIGINT,
    status VARCHAR(16) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_rule_execution_idempotency_lock UNIQUE (idempotency_key, replay_mode, target_key)
);

CREATE INDEX idx_rule_execution_idempotency_lock_trace
    ON rule_execution_idempotency_lock(trace_id);
