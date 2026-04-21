CREATE TABLE inbody_results (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL,
    measured_at DATETIME NOT NULL,
    weight DECIMAL(5,1) NOT NULL,
    bmi DECIMAL(4,1) NOT NULL,
    body_fat DECIMAL(4,1) NOT NULL,
    muscle_mass DECIMAL(5,1) NOT NULL,
    visceral_fat INT NOT NULL,
    bmr INT NOT NULL,
    device VARCHAR(50) DEFAULT 'InBody570',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_inbody_persona ON inbody_results(persona_key, measured_at DESC);
