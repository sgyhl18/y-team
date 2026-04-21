ALTER TABLE referrals ADD COLUMN lane VARCHAR(20) DEFAULT NULL;
ALTER TABLE referrals ADD COLUMN target_department VARCHAR(100) DEFAULT NULL;
ALTER TABLE referrals ADD COLUMN target_service_id BIGINT DEFAULT NULL;
ALTER TABLE referrals ADD COLUMN suggested_specialist_name VARCHAR(100) DEFAULT NULL;
ALTER TABLE referrals ADD COLUMN assigned_specialist_name VARCHAR(100) DEFAULT NULL;
ALTER TABLE referrals ADD COLUMN coordinator_id BIGINT DEFAULT NULL;
ALTER TABLE referrals ADD COLUMN coordinator_note TEXT DEFAULT NULL;
ALTER TABLE referrals ADD COLUMN triage_result VARCHAR(30) DEFAULT NULL;
ALTER TABLE referrals ADD COLUMN appointment_time DATETIME DEFAULT NULL;
ALTER TABLE referrals ADD COLUMN appointment_location VARCHAR(200) DEFAULT NULL;
ALTER TABLE referrals ADD COLUMN advice_request_text TEXT DEFAULT NULL;
ALTER TABLE referrals ADD COLUMN advice_response_text TEXT DEFAULT NULL;
ALTER TABLE referrals ADD COLUMN advice_auto_converted BOOLEAN DEFAULT FALSE;
ALTER TABLE referrals ADD COLUMN specialist_report_json TEXT DEFAULT NULL;
ALTER TABLE referrals ADD COLUMN specialist_report_received_at DATETIME DEFAULT NULL;
ALTER TABLE referrals ADD COLUMN gp_followup_scheduled BOOLEAN DEFAULT FALSE;
ALTER TABLE referrals ADD COLUMN referral_back_date DATE DEFAULT NULL;
ALTER TABLE referrals ADD COLUMN referral_back_note TEXT DEFAULT NULL;
ALTER TABLE referrals ADD COLUMN patient_notified BOOLEAN DEFAULT FALSE;
ALTER TABLE referrals ADD COLUMN next_step_acknowledged BOOLEAN DEFAULT FALSE;
ALTER TABLE referrals ADD COLUMN closed_at DATETIME DEFAULT NULL;

CREATE INDEX idx_referrals_status_created ON referrals (status, created_at);
CREATE INDEX idx_referrals_lane_status ON referrals (lane, status);
CREATE INDEX idx_referrals_service_status ON referrals (target_service_id, status);
CREATE INDEX idx_referrals_coordinator_status ON referrals (coordinator_id, status);
CREATE INDEX idx_referrals_closed_at ON referrals (closed_at);

INSERT INTO service_directory (
  service_code,
  service_name,
  department,
  hospital_name,
  hospital_level,
  inclusion_criteria,
  prerequisite_exams,
  report_sla_hours,
  supports_referral_back,
  return_to_primary_required,
  max_daily_slots,
  specialist_pool_json,
  schedule_json,
  acceptance_rules_version,
  slot_release_rule,
  capacity_breach_policy
) VALUES
(
  'CARDIO_CLINIC',
  '心内专病门诊',
  '心内科',
  '市第一人民医院',
  '三甲',
  '疑似冠心病、心律失常、心衰、高血压难治性',
  '心电图、心脏超声（3个月内）',
  48,
  TRUE,
  TRUE,
  8,
  '[{"name":"李主任","title":"主任医师","specialties":["冠心病","心律失常"]},{"name":"陈副主任","title":"副主任医师","specialties":["心衰","高血压"]}]',
  '{"weekday":["周一上午","周三上午","周五下午"]}',
  'v1',
  '{"release":"T-7","ratio":"60%"}',
  '{"fallback":["ENDO_CLINIC","ORTHO_CLINIC"]}'
),
(
  'ENDO_CLINIC',
  '内分泌专病门诊',
  '内分泌科',
  '市第一人民医院',
  '三甲',
  '糖尿病血糖控制不佳（HbA1c>9%）、甲状腺疾病、骨质疏松',
  'HbA1c、甲功五项（3个月内）',
  48,
  TRUE,
  TRUE,
  10,
  '[{"name":"赵主任","title":"主任医师","specialties":["糖尿病","甲状腺"]},{"name":"孙副主任","title":"副主任医师","specialties":["骨质疏松","代谢综合征"]}]',
  '{"weekday":["周二上午","周四上午"]}',
  'v1',
  '{"release":"T-5","ratio":"70%"}',
  '{"fallback":["CARDIO_CLINIC","EYE_SCREENING"]}'
),
(
  'ORTHO_CLINIC',
  '骨科门诊',
  '骨科',
  '市第一人民医院',
  '三甲',
  '骨折术后评估、关节置换评估、脊柱疾病',
  'X线/CT（1个月内）',
  72,
  TRUE,
  TRUE,
  6,
  '[{"name":"周主任","title":"主任医师","specialties":["关节","脊柱"]},{"name":"吴副主任","title":"副主任医师","specialties":["骨折","运动损伤"]}]',
  '{"weekday":["周一下午","周四下午"]}',
  'v1',
  '{"release":"T-3","ratio":"50%"}',
  '{"fallback":["CARDIO_CLINIC"]}'
),
(
  'EYE_SCREENING',
  '眼科筛查门诊',
  '眼科',
  '市第一人民医院',
  '三甲',
  '糖尿病视网膜病变筛查、青光眼疑似、白内障评估',
  '视力检查（社区级）',
  24,
  TRUE,
  FALSE,
  15,
  '[{"name":"郑主任","title":"主任医师","specialties":["视网膜病变","青光眼"]},{"name":"何副主任","title":"副主任医师","specialties":["白内障","眼底病"]}]',
  '{"weekday":["周一至周五全天"]}',
  'v1',
  '{"release":"T-2","ratio":"80%"}',
  '{"fallback":["ENDO_CLINIC"]}'
);
