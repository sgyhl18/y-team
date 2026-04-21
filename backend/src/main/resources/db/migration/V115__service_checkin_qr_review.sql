CREATE TABLE service_checkin_tokens (
    id           VARCHAR(36) PRIMARY KEY,
    visit_id      BIGINT NOT NULL,
    token        VARCHAR(64) NOT NULL,
    created_at   DATETIME NOT NULL,
    expires_at   DATETIME NOT NULL,
    used_at      DATETIME NULL,
    CONSTRAINT uk_service_checkin_tokens_token UNIQUE (token)
);

CREATE INDEX idx_service_checkin_tokens_visit ON service_checkin_tokens (visit_id);

CREATE TABLE service_checkin_reviews (
    id             VARCHAR(36) PRIMARY KEY,
    visit_id        BIGINT NOT NULL,
    caregiver_id   VARCHAR(64) NOT NULL,
    photo_url      VARCHAR(500) NOT NULL,
    status         VARCHAR(20) NOT NULL DEFAULT 'PENDING_REVIEW',
    submitted_at   DATETIME NOT NULL,
    reviewed_at    DATETIME NULL,
    reviewer_id    VARCHAR(64) NULL,
    review_note    VARCHAR(500) NULL
);

CREATE INDEX idx_service_checkin_reviews_visit ON service_checkin_reviews (visit_id);
CREATE INDEX idx_service_checkin_reviews_status ON service_checkin_reviews (status);

ALTER TABLE home_visit_records
    ADD COLUMN checked_in_at DATETIME NULL;

ALTER TABLE home_visit_records
    ADD COLUMN checkin_method VARCHAR(30) NULL;

ALTER TABLE home_visit_records
    ADD COLUMN checkin_review_id VARCHAR(36) NULL;
