CREATE TABLE reminder_delivery_log (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    task_id BIGINT NOT NULL,
    persona_key VARCHAR(100) NOT NULL,
    channel VARCHAR(20) NOT NULL,
    sent_at DATETIME NOT NULL,
    acknowledged_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_reminder_pending ON reminder_delivery_log (channel, sent_at, acknowledged_at);
CREATE INDEX idx_reminder_task_id ON reminder_delivery_log (task_id);

CREATE TABLE caregiver_order_rejections (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT NOT NULL,
    caregiver_key VARCHAR(50) NOT NULL,
    reason VARCHAR(32) NOT NULL,
    auto_timeout BOOLEAN NOT NULL DEFAULT FALSE,
    rejected_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_caregiver_order_rejections_caregiver_month
    ON caregiver_order_rejections (caregiver_key, rejected_at);
CREATE INDEX idx_caregiver_order_rejections_order ON caregiver_order_rejections (order_id);

CREATE TABLE caregiver_support_requests (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    visit_id BIGINT NOT NULL,
    requestor_key VARCHAR(50) NOT NULL,
    accepter_key VARCHAR(50) NULL,
    scenarios_json TEXT NOT NULL,
    requested_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    accepted_at DATETIME NULL,
    bonus_awarded BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_caregiver_support_requests_visit ON caregiver_support_requests (visit_id);
CREATE INDEX idx_caregiver_support_requests_requestor ON caregiver_support_requests (requestor_key, requested_at);

CREATE TABLE caregiver_incident_call_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    incident_id BIGINT NOT NULL,
    caregiver_key VARCHAR(50) NOT NULL,
    phone VARCHAR(40) NOT NULL,
    relation VARCHAR(40) NULL,
    called_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_caregiver_incident_call_logs_incident ON caregiver_incident_call_logs (incident_id);
