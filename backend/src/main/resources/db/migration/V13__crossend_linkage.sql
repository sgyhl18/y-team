-- V13: Cross-end linkage — new fields + new tables for doctor↔patient data bridge

-- 1. followup_tasks: add new fields for doctor-app task enrichment
ALTER TABLE followup_tasks
  ADD COLUMN task_no         VARCHAR(30)   DEFAULT NULL;

ALTER TABLE followup_tasks
  ADD COLUMN task_type       VARCHAR(5)    DEFAULT '黄';

ALTER TABLE followup_tasks
  ADD COLUMN reason          TEXT          DEFAULT NULL;

ALTER TABLE followup_tasks
  ADD COLUMN trigger_source  VARCHAR(50)   DEFAULT '系统规则';

ALTER TABLE followup_tasks
  ADD COLUMN visit_type      VARCHAR(20)   DEFAULT NULL;

ALTER TABLE followup_tasks
  ADD COLUMN template_name   VARCHAR(100)  DEFAULT NULL;

ALTER TABLE followup_tasks
  ADD COLUMN push_to_patient BOOLEAN       DEFAULT FALSE;

ALTER TABLE followup_tasks
  ADD COLUMN patient_task_id BIGINT        DEFAULT NULL;

-- 2. profile_tasks: add source tracking + deadline + dispatching doctor
ALTER TABLE profile_tasks
  ADD COLUMN source_type   VARCHAR(30)   DEFAULT 'system';

ALTER TABLE profile_tasks
  ADD COLUMN source_id     BIGINT        DEFAULT NULL;

ALTER TABLE profile_tasks
  ADD COLUMN deadline_time DATETIME      DEFAULT NULL;

ALTER TABLE profile_tasks
  ADD COLUMN doctor_key    VARCHAR(50)   DEFAULT NULL;

-- 3. home_visit_records: make care_plan_id nullable for ad-hoc visits
ALTER TABLE home_visit_records
  MODIFY COLUMN care_plan_id BIGINT DEFAULT NULL;

-- 4. referrals: new table for doctor-initiated referral / escalation / delegation
CREATE TABLE IF NOT EXISTS referrals (
  id                 BIGINT        AUTO_INCREMENT PRIMARY KEY,
  referral_no        VARCHAR(30)   NOT NULL,
  patient_key        VARCHAR(50)   NOT NULL,
  doctor_key         VARCHAR(50)   NOT NULL DEFAULT 'doc_main',
  mode               VARCHAR(20)   NOT NULL,
  target_member_id   VARCHAR(50)   DEFAULT NULL,
  target_name        VARCHAR(50)   DEFAULT NULL,
  target_role        VARCHAR(50)   DEFAULT NULL,
  target_institution VARCHAR(100)  DEFAULT NULL,
  urgency            VARCHAR(20)   NOT NULL DEFAULT 'normal',
  reason             TEXT          DEFAULT NULL,
  attach_json        TEXT          DEFAULT NULL,
  status             VARCHAR(30)   NOT NULL DEFAULT 'pending',
  response_note      TEXT          DEFAULT NULL,
  patient_task_id    BIGINT        DEFAULT NULL,
  created_at         DATETIME      DEFAULT CURRENT_TIMESTAMP,
  updated_at         DATETIME      DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_referral_no UNIQUE (referral_no),
  INDEX idx_ref_patient (patient_key),
  INDEX idx_ref_status  (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. service_completions: records a doctor's service delivery, triggers patient confirmation
CREATE TABLE IF NOT EXISTS service_completions (
  id                    BIGINT       AUTO_INCREMENT PRIMARY KEY,
  followup_task_id      BIGINT       NOT NULL,
  patient_key           VARCHAR(50)  NOT NULL,
  doctor_key            VARCHAR(50)  NOT NULL DEFAULT 'doc_main',
  service_summary       TEXT         DEFAULT NULL,
  verification_method   VARCHAR(20)  DEFAULT NULL,
  evidence_json         TEXT         DEFAULT NULL,
  location_json         TEXT         DEFAULT NULL,
  patient_task_id       BIGINT       DEFAULT NULL,
  patient_confirmed     BOOLEAN      DEFAULT FALSE,
  patient_confirm_time  DATETIME     DEFAULT NULL,
  status                VARCHAR(30)  NOT NULL DEFAULT 'pending_patient_confirmation',
  created_at            DATETIME     DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sc_patient  (patient_key),
  INDEX idx_sc_task     (followup_task_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
