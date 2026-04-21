ALTER TABLE users
    ADD COLUMN activation_completed_at DATETIME NULL;

ALTER TABLE users
    ADD COLUMN population_layer VARCHAR(16) NULL;

CREATE INDEX idx_users_activation_completed_at ON users (activation_completed_at);
CREATE INDEX idx_users_population_layer ON users (population_layer);
