CREATE TABLE workorder_delegation_log (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    workorder_id BIGINT NOT NULL,
    from_assignee VARCHAR(64) NULL,
    to_assignee VARCHAR(64) NOT NULL,
    mode VARCHAR(32) NOT NULL,
    reason TEXT NULL,
    operator_id VARCHAR(64) NOT NULL,
    hop_number INT NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_wdl_workorder FOREIGN KEY (workorder_id) REFERENCES work_orders(id),
    INDEX idx_wdl_workorder_created (workorder_id, created_at),
    INDEX idx_wdl_to_assignee (to_assignee, created_at)
);

ALTER TABLE work_orders
    ADD COLUMN assignee_id VARCHAR(64) NULL;

ALTER TABLE work_orders
    ADD COLUMN current_hop_count INT NOT NULL DEFAULT 0;
