CREATE TABLE appointments (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key   VARCHAR(50)  NOT NULL,
    appointment_no VARCHAR(30) NOT NULL UNIQUE,
    hospital_name VARCHAR(100) NOT NULL,
    department    VARCHAR(50)  NOT NULL,
    appointment_date DATE       NOT NULL,
    appointment_time VARCHAR(10) NOT NULL,
    patient_name  VARCHAR(50)  NOT NULL,
    status        VARCHAR(20)  NOT NULL DEFAULT 'confirmed',
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_appointments_persona (persona_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
