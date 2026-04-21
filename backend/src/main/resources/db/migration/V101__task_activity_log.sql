CREATE TABLE task_activity_log (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    task_id BIGINT NOT NULL,
    user_id VARCHAR(64) NOT NULL,
    user_name VARCHAR(64) NOT NULL,
    user_role VARCHAR(16) NOT NULL,
    action_type VARCHAR(32) NOT NULL,
    note TEXT NULL,
    mention_users_json TEXT NULL,
    attachment_urls_json TEXT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_tal_task FOREIGN KEY (task_id) REFERENCES profile_tasks(id),
    INDEX idx_tal_task_created (task_id, created_at)
);

