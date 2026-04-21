-- V122: 转诊中心 V2.2 — 11 条规则 + 5 BLOCKER 落地
-- 参见 Backlog/codex-tasks/s52-referral-rules-v22.md (2026-04-15 芹芹拍板)
-- 风险：低 — 全部是 ADD COLUMN 和新 seed，不删改现有数据

-- ── 规则 9 + B2：紧急度三档 + 红旗独立 ────────────────────────────
ALTER TABLE referrals
  ADD COLUMN urgency_level VARCHAR(20) NOT NULL DEFAULT 'ROUTINE'
  COMMENT 'V2.2 规则9: ROUTINE / URGENT / CRITICAL，与 is_red_flag 独立（B2: CRITICAL 自动升级红通）';

ALTER TABLE referrals
  ADD COLUMN is_red_flag BOOLEAN NOT NULL DEFAULT FALSE
  COMMENT 'V2.2 规则9: 临床高风险标记，独立于 urgency_level';

-- 把 S51 的 urgency 字段（normal/urgent/routine）迁移到新 enum
UPDATE referrals SET urgency_level = 'URGENT'  WHERE urgency = 'urgent';
UPDATE referrals SET urgency_level = 'ROUTINE' WHERE urgency IN ('normal', 'routine');

-- ── B3：SLA 响应时长字段（SLA 起点仍为 created_at）───────────────
ALTER TABLE referrals
  ADD COLUMN first_action_at DATETIME DEFAULT NULL
  COMMENT 'V2.2 B3: 首次协调员接单/处理时间，用于响应时长 KPI';

-- ── 规则 3 + B5：改科室双轨留痕 ──────────────────────────────────
ALTER TABLE referrals
  ADD COLUMN department_modified BOOLEAN NOT NULL DEFAULT FALSE
  COMMENT 'V2.2 规则3: 协调员是否修改了家医建议科室';

ALTER TABLE referrals
  ADD COLUMN department_modified_reason_code VARCHAR(30) DEFAULT NULL
  COMMENT 'V2.2 B5: SERVICE_MISMATCH/CAPACITY_FULL/BETTER_SPECIALTY/PATIENT_REQUEST/OTHER';

ALTER TABLE referrals
  ADD COLUMN department_modified_reason_text TEXT DEFAULT NULL
  COMMENT 'V2.2 B5: 改科室补充说明（必填，与 reason_code 双轨）';

ALTER TABLE referrals
  ADD COLUMN department_modified_at DATETIME DEFAULT NULL
  COMMENT 'V2.2 规则3: 改科室时间戳';

ALTER TABLE referrals
  ADD COLUMN department_modified_by BIGINT DEFAULT NULL
  COMMENT 'V2.2 规则3: 改科室的协调员 user_id';

-- ── 规则 5 + B4：consult_mode 三选一（禁 HYBRID）────────────────
ALTER TABLE referrals
  ADD COLUMN consult_mode VARCHAR(20) NOT NULL DEFAULT 'OFFLINE'
  COMMENT 'V2.2 规则5+B4: OFFLINE / REMOTE / ADVICE，禁止 HYBRID（DTO+Service 双层守卫）';

ALTER TABLE referrals
  ADD COLUMN consult_sla_hours INT DEFAULT NULL
  COMMENT 'V2.2 规则5: REMOTE=24, ADVICE=48, OFFLINE=NULL（按车道算）';

-- ── 规则 11：家医接续派单条件 ────────────────────────────────────
ALTER TABLE referrals
  ADD COLUMN followup_required BOOLEAN NOT NULL DEFAULT FALSE
  COMMENT 'V2.2 规则11: 是否需要基层接续（由 service.return_to_primary_required 或家医手工设置）';

ALTER TABLE referrals
  ADD COLUMN followup_task_id BIGINT DEFAULT NULL
  COMMENT 'V2.2 规则11: 自动派单生成的 followup_tasks.id';

-- ── 规则 10：fast-track 服务目录字段 ──────────────────────────────
ALTER TABLE service_directory
  ADD COLUMN is_fast_track BOOLEAN NOT NULL DEFAULT FALSE
  COMMENT 'V2.2 规则10: 是否为红通 fast-track 服务线';

ALTER TABLE service_directory
  ADD COLUMN fast_track_priority INT NOT NULL DEFAULT 100
  COMMENT 'V2.2 规则10: fast-track 排序，越小越优先';

-- ── 索引 ─────────────────────────────────────────────────────────
CREATE INDEX idx_referrals_urgency_redflag ON referrals (urgency_level, is_red_flag);
CREATE INDEX idx_referrals_consult_mode    ON referrals (consult_mode);
CREATE INDEX idx_referrals_first_action    ON referrals (first_action_at);
CREATE INDEX idx_service_dir_fast_track    ON service_directory (is_fast_track, fast_track_priority);

-- ── Seed：2 条 fast-track 服务线（规则 10 的测试对象）────────────
INSERT INTO service_directory (
  service_code, service_name, department, hospital_name, hospital_level,
  inclusion_criteria, prerequisite_exams, min_booking_days,
  report_sla_hours, supports_referral_back, return_to_primary_required,
  max_daily_slots, specialist_pool_json, schedule_json,
  acceptance_rules_version, slot_release_rule, capacity_breach_policy,
  is_fast_track, fast_track_priority
) VALUES
(
  'STROKE_GREEN',
  '卒中绿道',
  '神经内科',
  '市第一人民医院',
  '三甲',
  '急性脑卒中疑似（FAST 阳性）、突发一侧肢体乏力/言语障碍/意识改变、高危 TIA',
  '无需前置检查（到院即启动 CT 流程）',
  0,
  24,
  TRUE,
  TRUE,
  4,
  '[{"name":"卒中绿道值班医师","title":"主治及以上","specialties":["急性脑卒中","TIA","溶栓评估"]}]',
  '{"weekday":["24小时值守"]}',
  'v1',
  '{"release":"即时","ratio":"100%"}',
  '{"fallback":["CARDIAC_EMERGENCY"]}',
  TRUE,
  10
),
(
  'CARDIAC_EMERGENCY',
  '胸痛中心',
  '心内科',
  '市第一人民医院',
  '三甲',
  '急性胸痛疑似 ACS、疑似主动脉夹层、严重心律失常伴血流动力学不稳',
  '无需前置检查（到院即启动 ECG/cTn 流程）',
  0,
  24,
  TRUE,
  TRUE,
  4,
  '[{"name":"胸痛中心值班医师","title":"主治及以上","specialties":["ACS","溶栓/PCI 评估","心律失常急救"]}]',
  '{"weekday":["24小时值守"]}',
  'v1',
  '{"release":"即时","ratio":"100%"}',
  '{"fallback":["STROKE_GREEN"]}',
  TRUE,
  20
);
