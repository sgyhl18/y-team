CREATE TABLE visit_action_execution (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  visit_id BIGINT NOT NULL,
  action_id BIGINT NOT NULL,
  service_code VARCHAR(20),
  action_name VARCHAR(100) NOT NULL,
  structured_type VARCHAR(30),
  status VARCHAR(20) NOT NULL DEFAULT 'started',
  started_at DATETIME,
  completed_at DATETIME,
  actual_duration_sec INT,
  structured_data TEXT,
  evidence_json TEXT,
  caregiver_note VARCHAR(500),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE INDEX uk_visit_action (visit_id, action_id),
  INDEX idx_vae_visit (visit_id)
);
