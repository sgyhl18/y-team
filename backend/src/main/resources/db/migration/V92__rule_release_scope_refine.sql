ALTER TABLE rule_release_record
    ADD COLUMN scope_priority INT NOT NULL DEFAULT 0;

ALTER TABLE rule_release_record
    ADD COLUMN scope_note VARCHAR(200) NULL;

ALTER TABLE rule_active_release
    ADD COLUMN scope_priority INT NOT NULL DEFAULT 0;

ALTER TABLE rule_execution_trace
    ADD COLUMN scope_type VARCHAR(32) NULL;

ALTER TABLE rule_execution_trace
    ADD COLUMN scope_key VARCHAR(64) NULL;

ALTER TABLE rule_execution_trace
    ADD COLUMN scope_fallback_used BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE rule_replay_batch
    ADD COLUMN scope_mode VARCHAR(32) NOT NULL DEFAULT 'CURRENT_SCOPE';

ALTER TABLE rule_replay_batch_item
    ADD COLUMN scope_type VARCHAR(32) NULL;

ALTER TABLE rule_replay_batch_item
    ADD COLUMN scope_key VARCHAR(64) NULL;

ALTER TABLE rule_replay_batch_item
    ADD COLUMN scope_fallback_used BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX idx_rule_active_release_scope_priority
    ON rule_active_release(package_id, environment, scope_priority, scope_type, scope_key);
