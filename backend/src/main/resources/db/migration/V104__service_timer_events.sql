CREATE TABLE service_timer_events (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    visit_id BIGINT NOT NULL,
    item_id BIGINT NULL,
    event_type VARCHAR(24) NOT NULL,
    accumulated_sec INT NOT NULL,
    actor_id VARCHAR(64) NOT NULL,
    actor_role VARCHAR(16) NOT NULL,
    device_id VARCHAR(128) NULL,
    geolocation VARCHAR(64) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_ste_visit FOREIGN KEY (visit_id) REFERENCES home_visit_records(id),
    INDEX idx_ste_visit_time (visit_id, created_at),
    INDEX idx_ste_event_time (event_type, created_at)
);

ALTER TABLE home_visit_records
    ADD COLUMN timer_state_json TEXT NULL;
