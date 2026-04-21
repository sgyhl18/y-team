-- V14: Admin portal — approval fields on service_completions + doctor_profiles table

-- 1. service_completions: add admin approval tracking
ALTER TABLE service_completions
  ADD COLUMN approval_status VARCHAR(20) NOT NULL DEFAULT 'pending';

ALTER TABLE service_completions
  ADD COLUMN approved_at     DATETIME    DEFAULT NULL;

ALTER TABLE service_completions
  ADD COLUMN approved_by     VARCHAR(50) DEFAULT NULL;

-- 2. doctor_profiles: doctor identity table for future multi-doctor support
CREATE TABLE IF NOT EXISTS doctor_profiles (
  id          BIGINT       AUTO_INCREMENT PRIMARY KEY,
  doctor_key  VARCHAR(50)  NOT NULL UNIQUE,
  name        VARCHAR(50)  NOT NULL,
  phone       VARCHAR(20)  DEFAULT NULL,
  department  VARCHAR(50)  DEFAULT NULL,
  title       VARCHAR(50)  DEFAULT NULL,
  created_at  DATETIME     DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_dp_key (doctor_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Seed doc_main profile
INSERT IGNORE INTO doctor_profiles (doctor_key, name, phone, department, title)
VALUES ('doc_main', '张建国', '13700137000', '全科医学科', '主治医师');
