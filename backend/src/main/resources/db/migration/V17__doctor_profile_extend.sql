-- V17: Extend doctor_profiles with specialty, service_area, bio, active flag

ALTER TABLE doctor_profiles
  ADD COLUMN specialty    VARCHAR(100) DEFAULT NULL;

ALTER TABLE doctor_profiles
  ADD COLUMN service_area VARCHAR(100) DEFAULT NULL;

ALTER TABLE doctor_profiles
  ADD COLUMN bio          VARCHAR(500) DEFAULT NULL;

ALTER TABLE doctor_profiles
  ADD COLUMN active       TINYINT(1)   NOT NULL DEFAULT 1;

-- Update the seed doctor with richer profile
UPDATE doctor_profiles
SET specialty    = '高血压,糖尿病,冠心病',
    service_area = '上海市杨浦区',
    bio          = '执业全科医师，从事社区慢病管理12年，擅长高血压、糖尿病综合管理',
    active       = 1
WHERE doctor_key = 'doc_main';
