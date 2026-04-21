CREATE TABLE rule_replay_batch (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    batch_code VARCHAR(64) NOT NULL,
    batch_type VARCHAR(32) NOT NULL,
    execution_type VARCHAR(32) NOT NULL,
    replay_mode VARCHAR(32) NOT NULL,
    replay_data_mode VARCHAR(32) NOT NULL,
    status VARCHAR(16) NOT NULL,
    reason VARCHAR(300) NOT NULL,
    created_by VARCHAR(64) NOT NULL,
    total_count INT NOT NULL DEFAULT 0,
    success_count INT NOT NULL DEFAULT 0,
    failed_count INT NOT NULL DEFAULT 0,
    skipped_count INT NOT NULL DEFAULT 0,
    cancelled_count INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL,
    started_at DATETIME NULL,
    finished_at DATETIME NULL,
    CONSTRAINT uk_rule_replay_batch_code UNIQUE (batch_code)
);

CREATE TABLE rule_replay_batch_item (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    batch_id BIGINT NOT NULL,
    target_key VARCHAR(64) NOT NULL,
    source_trace_id BIGINT NULL,
    execution_type VARCHAR(32) NOT NULL,
    status VARCHAR(16) NOT NULL,
    idempotency_key VARCHAR(128) NOT NULL,
    rule_version_effective VARCHAR(32) NULL,
    replay_data_mode VARCHAR(32) NOT NULL,
    clinical_context_key VARCHAR(64) NULL,
    disease_code VARCHAR(32) NULL,
    care_gap_code VARCHAR(64) NULL,
    pathway_code VARCHAR(64) NULL,
    result_trace_id BIGINT NULL,
    error_code VARCHAR(64) NULL,
    error_message VARCHAR(500) NULL,
    started_at DATETIME NULL,
    finished_at DATETIME NULL,
    created_at DATETIME NOT NULL,
    CONSTRAINT fk_rule_replay_batch_item_batch FOREIGN KEY (batch_id) REFERENCES rule_replay_batch(id)
);

CREATE INDEX idx_rule_replay_batch_item_batch_status ON rule_replay_batch_item(batch_id, status);
CREATE INDEX idx_rule_replay_batch_item_source_trace ON rule_replay_batch_item(source_trace_id);
CREATE INDEX idx_rule_replay_batch_item_target_key ON rule_replay_batch_item(target_key);
