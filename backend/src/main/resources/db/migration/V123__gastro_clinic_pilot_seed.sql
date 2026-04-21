-- V123: Pilot 6 科室 — 补消化内科专病门诊 seed
-- 参见 docs/转诊员操作手册-V2.2.md 第 18 节 Pilot 科室清单（2026-04-15 芹芹确认）
-- 覆盖现有 V119 seed（心内/内分泌/骨科/眼科）+ V122 seed（卒中绿道/胸痛中心）+ 本次（消化）= 共 7 条，对应 6 个 Pilot 科室
-- 风险：低 — 纯 INSERT，无 schema 改动

INSERT INTO service_directory (
  service_code,
  service_name,
  department,
  hospital_name,
  hospital_level,
  inclusion_criteria,
  prerequisite_exams,
  min_booking_days,
  report_sla_hours,
  supports_referral_back,
  return_to_primary_required,
  max_daily_slots,
  specialist_pool_json,
  schedule_json,
  acceptance_rules_version,
  slot_release_rule,
  capacity_breach_policy,
  is_fast_track,
  fast_track_priority
) VALUES
(
  'GASTRO_CLINIC',
  '消化内科专病门诊',
  '消化内科',
  '市第一人民医院',
  '三甲',
  '慢性胃炎、功能性消化不良、胃肠镜检查后随访、炎症性肠病（IBD）随访、幽门螺旋杆菌根除后复查、肝胆慢病',
  '建议 6 个月内胃镜或肠镜报告（首诊可不强制）；IBD 需基线炎症指标',
  3,
  48,
  TRUE,
  TRUE,
  8,
  '[{"name":"王主任","title":"主任医师","specialties":["胃肠镜","胃癌筛查","IBD"]},{"name":"林副主任","title":"副主任医师","specialties":["功能性胃肠病","幽门螺旋杆菌"]}]',
  '{"weekday":["周一上午","周三全天","周五上午"]}',
  'v1',
  '{"release":"T-5","ratio":"65%"}',
  '{"fallback":["CARDIO_CLINIC","ENDO_CLINIC"]}',
  FALSE,
  100
);
