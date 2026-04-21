-- V66: add institution field for doctor profiles
ALTER TABLE doctor_profiles
  ADD COLUMN institution VARCHAR(100) DEFAULT '社区卫生服务中心';

UPDATE doctor_profiles
SET institution = '社区卫生服务中心'
WHERE institution IS NULL OR institution = '';
