CREATE TABLE IF NOT EXISTS health_profiles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(20) NOT NULL,
    birth_date DATE,
    gender VARCHAR(5),
    insurance_type VARCHAR(20),
    insurance_id VARCHAR(30),
    phone VARCHAR(20),
    relation VARCHAR(10),
    is_ltc_eligible BOOLEAN DEFAULT FALSE,
    ltc_level VARCHAR(5),
    is_chronic_disease BOOLEAN DEFAULT FALSE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS hgi_scores (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL,
    h_score INT,
    p_score INT,
    total_score INT,
    score_label VARCHAR(20),
    dim_disease_burden INT,
    dim_recent_stability INT,
    dim_medication_adherence INT,
    dim_followup_completion INT,
    dim_active_management INT,
    cash_paid_6m INT,
    account_paid_6m INT,
    risk_level VARCHAR(10),
    drug_gap BOOLEAN DEFAULT FALSE,
    risk_desc VARCHAR(500),
    calculated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_hgi_persona_key (persona_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS chronic_diseases (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL,
    disease_name VARCHAR(100) NOT NULL,
    icd_code VARCHAR(20),
    severity VARCHAR(20),
    description VARCHAR(500),
    system_category VARCHAR(50),
    INDEX idx_chronic_persona_key (persona_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS vital_measurements (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL,
    metric_type VARCHAR(30) NOT NULL,
    value1 DECIMAL(10,2),
    value2 DECIMAL(10,2),
    unit VARCHAR(20),
    source VARCHAR(50),
    measured_at DATETIME,
    INDEX idx_vital_persona_metric (persona_key, metric_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS medical_visit_records (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL,
    visit_date DATE,
    hospital_name VARCHAR(100),
    department VARCHAR(50),
    visit_type VARCHAR(20),
    diagnosis VARCHAR(200),
    total_cost DECIMAL(10,2),
    pool_paid DECIMAL(10,2),
    account_paid DECIMAL(10,2),
    cash_paid DECIMAL(10,2),
    INDEX idx_medical_persona_key (persona_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ltc_service_records (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL,
    service_date DATE,
    service_type VARCHAR(50),
    caregiver_name VARCHAR(30),
    duration_hours INT,
    fund_paid DECIMAL(10,2),
    personal_paid DECIMAL(10,2),
    status VARCHAR(20),
    INDEX idx_ltc_service_persona_key (persona_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ltc_monthly_quotas (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL,
    `year_month` VARCHAR(7),
    total_sessions INT,
    used_sessions INT,
    personal_paid_total DECIMAL(10,2),
    INDEX idx_ltc_quota_persona_month (persona_key, `year_month`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS physical_exam_reports (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL,
    exam_date DATE,
    source VARCHAR(50),
    summary VARCHAR(200),
    abnormal_count INT DEFAULT 0,
    INDEX idx_exam_persona_key (persona_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS profile_tasks (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL,
    title VARCHAR(100) NOT NULL,
    description VARCHAR(300),
    hgi_boost INT DEFAULT 2,
    priority VARCHAR(20) DEFAULT 'normal',
    action_type VARCHAR(30),
    action_label VARCHAR(30),
    completed BOOLEAN DEFAULT FALSE,
    INDEX idx_task_persona_key (persona_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
