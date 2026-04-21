CREATE TABLE user_tag_change_log (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(64) NOT NULL,
    change_type VARCHAR(16) NOT NULL,
    tag_value VARCHAR(64) NOT NULL,
    trigger_source VARCHAR(32) NOT NULL,
    trigger_payload_json TEXT NULL,
    computed_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    INDEX idx_utcl_persona_time (persona_key, computed_at),
    INDEX idx_utcl_source (trigger_source, computed_at)
);

ALTER TABLE users
    ADD COLUMN tags_json TEXT NULL;
