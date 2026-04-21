-- ============================================================
-- V45: CARE GAP Waiver Mechanism
-- ============================================================

-- 1. care_gap_defs: which rules allow waiver
ALTER TABLE care_gap_defs ADD COLUMN waiver_allowed BOOLEAN DEFAULT FALSE;

UPDATE care_gap_defs SET waiver_allowed = TRUE WHERE gap_code IN (
  'HTN_LIFESTYLE', 'HTN_DIET_ASSESS', 'DM_EXERCISE', 'DM_FOOT_EXAM',
  'DM_EYE_EXAM', 'DM_EDU');

-- 2. care_gap_instances: waiver tracking
ALTER TABLE care_gap_instances ADD COLUMN waiver_type VARCHAR(40);
ALTER TABLE care_gap_instances ADD COLUMN waiver_expiry_date DATE;
ALTER TABLE care_gap_instances ADD COLUMN waiver_reason VARCHAR(255);
ALTER TABLE care_gap_instances ADD COLUMN waiver_by VARCHAR(64);
