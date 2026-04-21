CREATE TABLE rule_execution_trace (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    request_id VARCHAR(64) NOT NULL,
    trace_id VARCHAR(64) NOT NULL,
    execution_type VARCHAR(32) NOT NULL,
    target_key VARCHAR(64) NOT NULL,
    rule_version VARCHAR(32),
    operator VARCHAR(64),
    trigger_source VARCHAR(32),
    request_payload_json TEXT,
    status VARCHAR(16) NOT NULL,
    started_at DATETIME NOT NULL,
    finished_at DATETIME,
    duration_ms BIGINT,
    error_code VARCHAR(64),
    error_message VARCHAR(500)
);

CREATE INDEX idx_rule_exec_target_started
    ON rule_execution_trace(target_key, started_at);

CREATE INDEX idx_rule_exec_request_id
    ON rule_execution_trace(request_id);

CREATE TABLE rule_execution_step (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    trace_id_ref BIGINT NOT NULL,
    step_code VARCHAR(32) NOT NULL,
    status VARCHAR(16) NOT NULL,
    input_json TEXT,
    output_json TEXT,
    error_message VARCHAR(500),
    created_at DATETIME NOT NULL,
    CONSTRAINT fk_rule_exec_step_trace
        FOREIGN KEY (trace_id_ref) REFERENCES rule_execution_trace(id)
);
