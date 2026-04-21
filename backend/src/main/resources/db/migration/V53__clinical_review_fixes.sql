-- ═══════════════════════════════════════════════════════════════════════
-- V53: Clinical review feedback fixes
-- Activates stroke rehab stages, adds evidence_source column,
-- adds CBVD_SEQUELAE feature def, activates CHD secondary prevention.
-- ═══════════════════════════════════════════════════════════════════════

-- ═══ 1. Stroke rehab stages: PLACEHOLDER → ACTIVE ═══
UPDATE pathway_stage_def SET transition_mode = 'ACTIVE'
WHERE stage_code IN (
    'PW_STROKE_EARLY_REHAB',
    'PW_STROKE_CONTINUED_REHAB',
    'PW_STROKE_MAINTENANCE'
);

-- Unified criteria: CBVD_PRESENT (initial stage chosen by resolveStrokeInitialStage)
UPDATE pathway_stage_def
SET entry_criteria_json = '{"requires_cfe":["CBVD_PRESENT"]}'
WHERE stage_code IN (
    'PW_STROKE_EARLY_REHAB',
    'PW_STROKE_CONTINUED_REHAB',
    'PW_STROKE_MAINTENANCE'
);

-- ═══ 2. CHD secondary prevention: PLACEHOLDER → ACTIVE, gate on CHD_PRESENT (not PDC) ═══
UPDATE pathway_stage_def SET transition_mode = 'ACTIVE',
    entry_criteria_json = '{"requires_cfe":["CHD_PRESENT"]}'
WHERE stage_code = 'PW_CHD_SECONDARY_PREVENTION';

-- ═══ 3. cfe_feature_result: add evidence_source column ═══
ALTER TABLE cfe_feature_result ADD COLUMN
    evidence_source VARCHAR(30) DEFAULT 'STRUCTURED_ICD';

-- ═══ 4. CBVD_SEQUELAE feature definition (auxiliary, not primary logic) ═══
INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier,
    semantic_role, value_type, evaluation_json, confidence, enabled) VALUES
('CBVD_SEQUELAE', '脑血管病后遗症期', 'DERIVED', 'CLINICAL_STATE', 'BOOLEAN',
 '{"type":"ICD_PREFIX","icd_prefixes":["I69"]}', 'MEDIUM', true);
