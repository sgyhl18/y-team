-- V131__tianjin_seed_users.sql
-- 天津专属种子数据：6 角色账号 + 2 个机构
-- 密码统一 ltc123 的 bcrypt hash（cost=10）

INSERT INTO ltc_institution (id, org_key, org_type, source_type, name, contact_phone) VALUES
(10001, 'ASSESS-120-001', 'ASSESS_ORG', 'INTERNAL', '天津市第一评估中心', '022-12345001'),
(10002, 'CARE-120-001',   'CARE_ORG',   'INTERNAL', '天津市康馨护理服务中心', '022-12345002');

INSERT INTO users (id, phone, password_hash, role, user_key, user_type, org_type, org_key, name, active) VALUES
(10001, '02200010001', '$2a$10$u.lZYkp6NoVx51WzXAG2luwBmh5.iVrkBQMoNIFD3x4g4PvC53iGu',
 'ROLE_LTC_SYS_ADMIN', 'ltc_admin_01', 'ltc_admin', NULL, NULL, '系统管理员（天津）', TRUE),
(10002, '02200010002', '$2a$10$u.lZYkp6NoVx51WzXAG2luwBmh5.iVrkBQMoNIFD3x4g4PvC53iGu',
 'ROLE_LTC_SUPERVISOR', 'ltc_supervisor_01', 'ltc_supervisor', NULL, NULL, '李管理岗', TRUE),
(10003, '02200010003', '$2a$10$u.lZYkp6NoVx51WzXAG2luwBmh5.iVrkBQMoNIFD3x4g4PvC53iGu',
 'ROLE_LTC_SPECIALIST', 'ltc_specialist_01', 'ltc_specialist', NULL, NULL, '张专员', TRUE),
(10004, '02200010004', '$2a$10$u.lZYkp6NoVx51WzXAG2luwBmh5.iVrkBQMoNIFD3x4g4PvC53iGu',
 'ROLE_LTC_ASSESS_ORG', 'assess_org_01', 'ltc_assess_org', 'ASSESS_ORG', 'ASSESS-120-001', '评估中心经办人', TRUE),
(10005, '02200010005', '$2a$10$u.lZYkp6NoVx51WzXAG2luwBmh5.iVrkBQMoNIFD3x4g4PvC53iGu',
 'ROLE_LTC_CARE_ORG', 'care_org_01', 'ltc_care_org', 'CARE_ORG', 'CARE-120-001', '护理中心经办人', TRUE),
(10006, '02200010006', '$2a$10$u.lZYkp6NoVx51WzXAG2luwBmh5.iVrkBQMoNIFD3x4g4PvC53iGu',
 'ROLE_LTC_ASSESSOR', 'ltc_assessor_01', 'ltc_assessor', NULL, NULL, '王评估师', TRUE);
