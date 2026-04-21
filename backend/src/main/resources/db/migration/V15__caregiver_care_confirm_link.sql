-- V15: Caregiver → patient care confirmation linkage + questionnaire answer storage

-- 1. Make followup_task_id nullable (caregiver-initiated completions have no followup task)
ALTER TABLE service_completions
  MODIFY COLUMN followup_task_id BIGINT DEFAULT NULL;

-- 2. Add home_visit_id to track which home visit triggered this completion record
ALTER TABLE service_completions
  ADD COLUMN home_visit_id BIGINT DEFAULT NULL;

-- 3. Add questionnaire answer storage to followup_tasks
ALTER TABLE followup_tasks
  ADD COLUMN answer_json TEXT DEFAULT NULL;

-- 4. Work-order types: report_upload and insurance_consult are Java enum additions — no SQL needed
