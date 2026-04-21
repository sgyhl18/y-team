CREATE TABLE IF NOT EXISTS caregiver_profiles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    caregiver_key VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(50) NOT NULL,
    phone VARCHAR(20),
    institution VARCHAR(100),
    cert_level VARCHAR(50),
    tags VARCHAR(200),
    bio VARCHAR(500),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
