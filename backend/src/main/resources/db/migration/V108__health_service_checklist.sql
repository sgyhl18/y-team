CREATE TABLE health_service_checklist (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(64) NOT NULL,
    item_id VARCHAR(64) NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_health_service_checklist_persona_item (persona_key, item_id),
    INDEX idx_health_service_checklist_persona (persona_key)
);
