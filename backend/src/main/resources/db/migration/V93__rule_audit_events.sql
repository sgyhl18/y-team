CREATE TABLE rule_audit_event (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    trace_id BIGINT NULL,
    batch_id BIGINT NULL,
    batch_item_id BIGINT NULL,
    event_type VARCHAR(64) NOT NULL,
    target_key VARCHAR(64) NULL,
    entity_type VARCHAR(64) NULL,
    entity_id BIGINT NULL,
    clinical_context_key VARCHAR(128) NULL,
    disease_code VARCHAR(64) NULL,
    care_gap_code VARCHAR(64) NULL,
    pathway_code VARCHAR(64) NULL,
    rule_version VARCHAR(32) NULL,
    scope_type VARCHAR(32) NULL,
    scope_key VARCHAR(64) NULL,
    status VARCHAR(32) NOT NULL,
    detail_json TEXT NULL,
    created_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_rule_audit_event_trace_id ON rule_audit_event(trace_id);
CREATE INDEX idx_rule_audit_event_target_key ON rule_audit_event(target_key);
CREATE INDEX idx_rule_audit_event_batch_id ON rule_audit_event(batch_id);
CREATE INDEX idx_rule_audit_event_event_type ON rule_audit_event(event_type);
CREATE INDEX idx_rule_audit_event_created_at ON rule_audit_event(created_at);
