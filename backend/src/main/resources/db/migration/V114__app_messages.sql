CREATE TABLE app_messages (
    id              VARCHAR(36) PRIMARY KEY,
    recipient_key   VARCHAR(100) NOT NULL,
    sender          VARCHAR(100) NOT NULL,
    topic           VARCHAR(100) NOT NULL,
    dedup_date      DATE NOT NULL,
    body            TEXT NOT NULL,
    created_at      DATETIME NOT NULL,
    expires_at      DATETIME NOT NULL,
    read_at         DATETIME NULL,
    CONSTRAINT uk_app_messages_dedup UNIQUE (recipient_key, sender, topic, dedup_date)
);

CREATE INDEX idx_app_messages_recipient ON app_messages (recipient_key, expires_at);
CREATE INDEX idx_app_messages_created_at ON app_messages (created_at);
