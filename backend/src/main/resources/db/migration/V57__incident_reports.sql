CREATE TABLE incident_reports (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    caregiver_key VARCHAR(50) NOT NULL,
    client_name   VARCHAR(50) NOT NULL,
    incident_type VARCHAR(50) NOT NULL,
    severity      VARCHAR(20) NOT NULL,
    incident_time DATETIME NOT NULL,
    description   TEXT,
    actions_taken TEXT,
    need_support  BOOLEAN NOT NULL DEFAULT FALSE,
    created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
);
