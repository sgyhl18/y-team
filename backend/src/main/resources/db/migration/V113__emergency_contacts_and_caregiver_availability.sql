ALTER TABLE health_profiles
    ADD COLUMN emergency_contacts TEXT NULL;

ALTER TABLE users
    ADD COLUMN availability_status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE';

ALTER TABLE users
    ADD COLUMN paused_until DATETIME NULL;

CREATE INDEX idx_users_availability ON users (availability_status);
CREATE INDEX idx_users_paused_until ON users (paused_until);
