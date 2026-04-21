ALTER TABLE profile_tasks
    ADD COLUMN display_fields_json TEXT NULL;

CREATE TABLE peer_rank_snapshots (
    bucket_code VARCHAR(16) NOT NULL PRIMARY KEY,
    sample_size INT NOT NULL,
    hgi_p10 INT NOT NULL,
    hgi_p25 INT NOT NULL,
    hgi_p50 INT NOT NULL,
    hgi_p75 INT NOT NULL,
    hgi_p90 INT NOT NULL,
    hgi_distribution_json TEXT NOT NULL,
    updated_at DATETIME(6) NOT NULL
);

CREATE TABLE care_gap_dashboard_snapshot (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    disease_category VARCHAR(32) NOT NULL,
    gap_type VARCHAR(32) NOT NULL,
    color_status VARCHAR(8) NOT NULL,
    instance_count INT NOT NULL,
    unique_users INT NOT NULL,
    avg_age_days INT NOT NULL,
    snapshot_at DATETIME(6) NOT NULL,
    UNIQUE KEY uk_cgds (disease_category, gap_type, color_status, snapshot_at),
    INDEX idx_cgds_time (snapshot_at)
);

CREATE TABLE unlocked_benefits (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    benefit_id BIGINT NOT NULL,
    unlocked_at DATETIME(6) NOT NULL,
    trigger_source VARCHAR(32) NOT NULL,
    trigger_payload_json TEXT NULL,
    expires_at DATETIME(6) NULL,
    used_at DATETIME(6) NULL,
    used_order_id BIGINT NULL,
    status VARCHAR(16) NOT NULL,
    CONSTRAINT fk_ub_benefit FOREIGN KEY (benefit_id) REFERENCES benefit_items(id),
    INDEX idx_ub_user_status (user_id, status),
    INDEX idx_ub_user_unlock (user_id, unlocked_at),
    INDEX idx_ub_expires (expires_at)
);
