CREATE TABLE clinical_checks (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL,
    disease_path VARCHAR(30) NOT NULL,
    check_code VARCHAR(30) NOT NULL,
    check_name VARCHAR(100) NULL,
    is_completed TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_clinical_checks_persona ON clinical_checks(persona_key);

CREATE TABLE screening_records (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL,
    item_code VARCHAR(20) NOT NULL,
    item_name VARCHAR(100) NULL,
    is_completed TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_screening_records_persona ON screening_records(persona_key);
