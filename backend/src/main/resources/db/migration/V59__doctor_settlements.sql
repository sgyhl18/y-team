CREATE TABLE doctor_settlements (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    doctor_key VARCHAR(50) NOT NULL,
    task_no VARCHAR(50),
    settlement_type VARCHAR(30) NOT NULL,
    resident_desc VARCHAR(100),
    amount INT NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    settled_date DATE,
    completed_at DATETIME,
    service_time DATETIME,
    process_type VARCHAR(50),
    q_score INT,
    q_grade VARCHAR(5),
    audit_rate VARCHAR(10),
    audit_result VARCHAR(20),
    audit_at DATETIME,
    audit_by VARCHAR(50),
    reject_reason TEXT,
    evidence_gps BOOLEAN NOT NULL DEFAULT FALSE,
    evidence_photo INT NOT NULL DEFAULT 0,
    evidence_audio INT NOT NULL DEFAULT 0,
    evidence_audio_issue BOOLEAN NOT NULL DEFAULT FALSE,
    period_month VARCHAR(7) NOT NULL DEFAULT '2024-02',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_doctor_settlements_key ON doctor_settlements(doctor_key, period_month);

CREATE TABLE doctor_quality_scores (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    doctor_key VARCHAR(50) NOT NULL,
    period_month VARCHAR(7) NOT NULL,
    dimension VARCHAR(30) NOT NULL,
    dimension_name VARCHAR(50) NOT NULL,
    score INT NOT NULL,
    total INT NOT NULL,
    items_json TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_doctor_quality_key ON doctor_quality_scores(doctor_key, period_month);
