-- ============================================================
-- V48: CFE Foundation — Clinical Feature Engine shared layer
--
-- 3 tables: cfe_feature_def, cfe_feature_result, cfe_feature_result_history
-- 8 DISEASE_IDENTITY features (*_PRESENT)
-- Designed as multi-engine shared foundation (BF-02/03/Pathway/Workflow/KPI/H-score)
-- ============================================================

-- ── 1. Feature Definition ──────────────────────────────────────────────────

CREATE TABLE cfe_feature_def (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    feature_code VARCHAR(60) NOT NULL UNIQUE,
    feature_name VARCHAR(100) NOT NULL,
    feature_tier VARCHAR(20) NOT NULL DEFAULT 'DERIVED',
    semantic_role VARCHAR(30) NOT NULL,
    value_type VARCHAR(20) NOT NULL DEFAULT 'BOOLEAN',
    logic_description TEXT,
    evaluation_json TEXT,
    cfe_rule_ref VARCHAR(10),
    confidence VARCHAR(10) DEFAULT 'HIGH',
    depends_on_feature_codes_json TEXT,
    exclusion_feature_codes_json TEXT,
    consumer_scope_json TEXT,
    review_trigger_policy VARCHAR(30) DEFAULT 'SCHEDULE_ONLY',
    review_days INT DEFAULT 365,
    enabled BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ── 2. Feature Result (current cache per persona) ──────────────────────────

CREATE TABLE cfe_feature_result (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL,
    feature_code VARCHAR(60) NOT NULL,
    truth_state VARCHAR(10) NOT NULL DEFAULT 'UNKNOWN',
    confidence VARCHAR(10),
    value_num DECIMAL(12,4),
    value_text VARCHAR(200),
    value_json TEXT,
    data_completeness VARCHAR(15) DEFAULT 'SUFFICIENT',
    evidence_summary TEXT,
    evidence_ids_json TEXT,
    clinical_event_at TIMESTAMP,
    source_arrived_at TIMESTAMP,
    evaluated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    review_at TIMESTAMP,
    valid_until TIMESTAMP,
    UNIQUE(persona_key, feature_code)
);
CREATE INDEX idx_cfr_persona ON cfe_feature_result(persona_key);
CREATE INDEX idx_cfr_feature ON cfe_feature_result(feature_code);
CREATE INDEX idx_cfr_valid ON cfe_feature_result(persona_key, valid_until);

-- ── 3. Feature Result History (audit trail + trajectory) ───────────────────

CREATE TABLE cfe_feature_result_history (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key VARCHAR(50) NOT NULL,
    feature_code VARCHAR(60) NOT NULL,
    truth_state VARCHAR(10) NOT NULL,
    confidence VARCHAR(10),
    value_num DECIMAL(12,4),
    value_text VARCHAR(200),
    value_json TEXT,
    data_completeness VARCHAR(15),
    evidence_summary TEXT,
    evidence_ids_json TEXT,
    clinical_event_at TIMESTAMP,
    source_arrived_at TIMESTAMP,
    evaluated_at TIMESTAMP NOT NULL,
    valid_until TIMESTAMP,
    change_reason VARCHAR(30),
    superseded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_cfrh_persona ON cfe_feature_result_history(persona_key, feature_code);
CREATE INDEX idx_cfrh_time ON cfe_feature_result_history(persona_key, evaluated_at);

-- ── 4. Seed 8 DISEASE_IDENTITY features ────────────────────────────────────

INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, cfe_rule_ref, depends_on_feature_codes_json, consumer_scope_json,
    review_trigger_policy) VALUES
('HTN_PRESENT', '高血压确诊', 'DERIVED', 'DISEASE_IDENTITY', 'BOOLEAN',
    '{"type":"ICD_PREFIX","icd_prefixes":["I10","I11","I12","I13","I14","I15"]}',
    'CF-011', NULL, '["ALL"]', 'SCHEDULE_ONLY'),
('DM_PRESENT', '糖尿病确诊', 'DERIVED', 'DISEASE_IDENTITY', 'BOOLEAN',
    '{"type":"ICD_PREFIX","icd_prefixes":["E10","E11","E12","E13","E14"]}',
    'CF-013', NULL, '["ALL"]', 'SCHEDULE_ONLY'),
('CHD_PRESENT', '冠心病/ASCVD确诊', 'DERIVED', 'DISEASE_IDENTITY', 'BOOLEAN',
    '{"type":"ICD_PREFIX","icd_prefixes":["I20","I21","I22","I23","I24","I25"]}',
    'CF-016', NULL, '["ALL"]', 'SCHEDULE_ONLY'),
('HF_PRESENT', '心力衰竭确诊', 'DERIVED', 'DISEASE_IDENTITY', 'BOOLEAN',
    '{"type":"ICD_PREFIX","icd_prefixes":["I50"]}',
    'CF-018', NULL, '["ALL"]', 'SCHEDULE_ONLY'),
('AF_PRESENT', '房颤确诊', 'DERIVED', 'DISEASE_IDENTITY', 'BOOLEAN',
    '{"type":"ICD_PREFIX","icd_prefixes":["I48"]}',
    NULL, NULL, '["ALL"]', 'SCHEDULE_ONLY'),
('CKD_PRESENT', '慢性肾脏病确诊', 'DERIVED', 'DISEASE_IDENTITY', 'BOOLEAN',
    '{"type":"ICD_PREFIX","icd_prefixes":["N18"]}',
    'CF-019', NULL, '["ALL"]', 'SCHEDULE_ONLY'),
('COPD_PRESENT', 'COPD确诊', 'DERIVED', 'DISEASE_IDENTITY', 'BOOLEAN',
    '{"type":"ICD_PREFIX","icd_prefixes":["J44"]}',
    'CF-021', NULL, '["ALL"]', 'SCHEDULE_ONLY'),
('ASTHMA_PRESENT', '哮喘确诊', 'DERIVED', 'DISEASE_IDENTITY', 'BOOLEAN',
    '{"type":"ICD_PREFIX","icd_prefixes":["J45","J46"]}',
    NULL, NULL, '["ALL"]', 'SCHEDULE_ONLY');
