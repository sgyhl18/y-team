-- V8: Followup tasks and home visit records for doctor/caregiver portals

-- ─── Followup Rules ───────────────────────────────────────────────────────────
CREATE TABLE followup_rules (
  id               BIGINT AUTO_INCREMENT PRIMARY KEY,
  disease_icd      VARCHAR(20)  NOT NULL,
  disease_name     VARCHAR(100) NOT NULL,
  frequency_days   INT          NOT NULL DEFAULT 90,
  visit_type       VARCHAR(30)  NOT NULL DEFAULT 'phone',
  checklist_json   TEXT,
  enabled          BOOLEAN      DEFAULT TRUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ─── Followup Tasks ───────────────────────────────────────────────────────────
CREATE TABLE followup_tasks (
  id               BIGINT AUTO_INCREMENT PRIMARY KEY,
  patient_key      VARCHAR(50)  NOT NULL,
  doctor_key       VARCHAR(50)  NOT NULL DEFAULT 'doc_main',
  disease_name     VARCHAR(100),
  due_date         DATE         NOT NULL,
  status           VARCHAR(20)  NOT NULL DEFAULT 'pending',
  call_note        VARCHAR(500),
  last_visit_date  DATE,
  created_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_ft_doctor (doctor_key),
  INDEX idx_ft_status (status),
  INDEX idx_ft_due (due_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ─── Care Plans ───────────────────────────────────────────────────────────────
CREATE TABLE care_plans (
  id               BIGINT AUTO_INCREMENT PRIMARY KEY,
  patient_key      VARCHAR(50)  NOT NULL,
  ltc_level        VARCHAR(10),
  service_type     VARCHAR(100),
  frequency        VARCHAR(50),
  caregiver_key    VARCHAR(50)  DEFAULT 'cg_main',
  status           VARCHAR(20)  NOT NULL DEFAULT 'active',
  start_date       DATE,
  created_at       DATETIME     DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_cp_patient (patient_key),
  INDEX idx_cp_caregiver (caregiver_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ─── Care Plan Actions ────────────────────────────────────────────────────────
CREATE TABLE care_plan_actions (
  id               BIGINT AUTO_INCREMENT PRIMARY KEY,
  care_plan_id     BIGINT       NOT NULL,
  action_name      VARCHAR(100) NOT NULL,
  description      VARCHAR(300),
  sequence_no      INT          DEFAULT 0,
  INDEX idx_cpa_plan (care_plan_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ─── Home Visit Records ───────────────────────────────────────────────────────
CREATE TABLE home_visit_records (
  id                   BIGINT AUTO_INCREMENT PRIMARY KEY,
  care_plan_id         BIGINT       NOT NULL,
  patient_key          VARCHAR(50)  NOT NULL,
  caregiver_key        VARCHAR(50)  NOT NULL DEFAULT 'cg_main',
  visit_date           DATE         NOT NULL,
  scheduled_time       VARCHAR(10),
  status               VARCHAR(20)  NOT NULL DEFAULT 'scheduled',
  execution_json       TEXT,
  caregiver_note       VARCHAR(500),
  patient_confirmed    BOOLEAN      DEFAULT FALSE,
  patient_confirm_time DATETIME,
  created_at           DATETIME     DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_hvr_patient (patient_key),
  INDEX idx_hvr_caregiver (caregiver_key),
  INDEX idx_hvr_date (visit_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ─── Seed: Followup Rules ─────────────────────────────────────────────────────
INSERT INTO followup_rules (disease_icd, disease_name, frequency_days, visit_type, checklist_json) VALUES
('I10',  '原发性高血压',      90, 'phone', '["测量近期血压记录","确认降压药依从性","询问头晕/心悸症状"]'),
('E11',  '2型糖尿病',         90, 'phone', '["查阅血糖日记","确认胰岛素/口服药使用","了解饮食控制情况"]'),
('I63',  '脑卒中后遗症',      60, 'phone', '["评估肢体功能变化","确认抗凝药服用","询问言语/认知变化"]'),
('J44',  '慢性阻塞性肺疾病', 90, 'phone', '["询问气促/咳嗽变化","确认吸入药使用","监测SpO2"]');

-- ─── Seed: Care Plan (li_father) ──────────────────────────────────────────────
INSERT INTO care_plans (patient_key, ltc_level, service_type, frequency, caregiver_key, start_date) VALUES
('li_father', 'L5', '上门助浴+皮肤护理', '每周7次居家护理', 'cg_main', '2025-01-01');

-- ─── Seed: Care Plan Actions ──────────────────────────────────────────────────
INSERT INTO care_plan_actions (care_plan_id, action_name, description, sequence_no) VALUES
(1, '协助洗漱',       '帮助患者完成面部清洁与口腔护理',               1),
(1, '全身擦浴',       '用温热毛巾擦拭全身，重点关注皮肤皱褶处',       2),
(1, '压疮检查与预防', '检查骶尾部/脚踝等受压部位，涂抹保湿乳',       3),
(1, '翻身拍背',       '协助翻身，轻拍背部促进排痰',                   4),
(1, '生命体征记录',   '测量血压、心率、体温并记录',                   5);

-- ─── Seed: Home Visit Records ─────────────────────────────────────────────────
INSERT INTO home_visit_records (care_plan_id, patient_key, caregiver_key, visit_date, scheduled_time, status) VALUES
(1, 'li_father', 'cg_main', '2026-04-12', '10:00', 'scheduled'),
(1, 'li_father', 'cg_main', '2026-04-11', '10:00', 'patient_confirmed');

-- ─── Seed: Followup Tasks ─────────────────────────────────────────────────────
INSERT INTO followup_tasks (patient_key, doctor_key, disease_name, due_date, status, last_visit_date) VALUES
('li_mother', 'doc_main', '2型糖尿病',    '2026-04-12', 'pending', '2024-11-15'),
('li_mother', 'doc_main', '原发性高血压', '2026-04-12', 'pending', '2024-11-15'),
('li_father', 'doc_main', '脑卒中后遗症', '2026-04-17', 'pending', '2024-12-20');
