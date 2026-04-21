-- V124: S53 专家摘要结构化字段（V2.2.1-rev 数据质量 KPI 用，不参与业务闭环）
-- 参见 Backlog/codex-tasks/s53-specialist-summary-iframe.md v1.1
-- 架构原则（V2.2.1-rev 核心修订）：
--   - 业务闭环（closeReferral 4 条件）保持 S52 原样不动
--   - 专家摘要作为独立的数据闭环 flag，进 KPI 仪表盘，不阻塞业务
-- 风险：低 — 全部 ADD COLUMN DEFAULT NULL + CREATE TABLE/INDEX，无破坏性操作

-- ── referrals: 专家摘要 9 字段 ──────────────────────────────────────

ALTER TABLE referrals
  ADD COLUMN specialist_summary_visit_type VARCHAR(30) DEFAULT NULL
  COMMENT 'V2.2.1-rev 数据质量 KPI: OUTPATIENT_INITIAL/OUTPATIENT_FOLLOWUP/EXAM_EVALUATION/PROCEDURE/REMOTE_CONSULT/OTHER';

ALTER TABLE referrals
  ADD COLUMN specialist_summary_key_findings TEXT DEFAULT NULL
  COMMENT 'V2.2.1-rev 关键结论多选 JSON 数组字符串: [CONFIRMED,RED_FLAG_RULED_OUT,NEEDS_FURTHER_EXAM,NEEDS_MEDICATION_ADJUST,NO_FINDING]';

ALTER TABLE referrals
  ADD COLUMN specialist_summary_followup_plan TEXT DEFAULT NULL
  COMMENT 'V2.2.1-rev 基层接续要点 JSON 对象字符串: {cycle,metrics[],medAdjust[],responsibility}';

ALTER TABLE referrals
  ADD COLUMN specialist_summary_note VARCHAR(500) DEFAULT NULL
  COMMENT 'V2.2.1-rev 补充说明 ≤500 字';

ALTER TABLE referrals
  ADD COLUMN specialist_summary_filled_at DATETIME DEFAULT NULL
  COMMENT 'V2.2.1-rev 摘要填写时间，用于 KPI 响应时长统计';

ALTER TABLE referrals
  ADD COLUMN specialist_summary_filled_by VARCHAR(100) DEFAULT NULL
  COMMENT 'V2.2.1-rev B2: HIS user id 字符串，不强连 users 表';

ALTER TABLE referrals
  ADD COLUMN specialist_summary_source VARCHAR(20) DEFAULT NULL
  COMMENT 'V2.2.1-rev HIS_IFRAME / GRYBY_WEB / PROXY_BY_COORDINATOR';

ALTER TABLE referrals
  ADD COLUMN specialist_summary_complete BOOLEAN NOT NULL DEFAULT FALSE
  COMMENT 'V2.2.1-rev 数据闭环 flag: 三字段齐全时 true，KPI 仪表盘统计用';

ALTER TABLE referrals
  ADD COLUMN specialist_summary_reminder_count INT NOT NULL DEFAULT 0
  COMMENT 'V2.2.1-rev 防重复告警计数，scheduler 分档升级用';

-- ── referrals 索引：scheduler 性能（高风险 3 修复）──────────────────
-- 复合索引支持查询: WHERE status = 'specialist_done' AND specialist_summary_filled_at IS NULL
CREATE INDEX idx_referrals_pending_summary
  ON referrals (status, specialist_summary_filled_at);

-- ── service_directory: pilot_summary_required 配置字段（B3 决策）───
ALTER TABLE service_directory
  ADD COLUMN pilot_summary_required BOOLEAN NOT NULL DEFAULT FALSE
  COMMENT 'V2.2.1-rev Pilot 摘要填写要求，可运营配置，不硬编码科室白名单';

-- 给 Pilot 6 科室对应的服务线标记（V119 seed 4 条 + V122 seed 2 条 + V123 seed 1 条 = 7 条）
UPDATE service_directory SET pilot_summary_required = TRUE
WHERE service_code IN (
  'CARDIO_CLINIC',       -- 心内科专病门诊
  'CARDIAC_EMERGENCY',   -- 胸痛中心 (fast-track)
  'ENDO_CLINIC',         -- 内分泌专病门诊
  'STROKE_GREEN',        -- 卒中绿道 (fast-track)
  'ORTHO_CLINIC',        -- 骨科门诊
  'EYE_SCREENING',       -- 眼科筛查门诊
  'GASTRO_CLINIC'        -- 消化内科专病门诊
);

-- ── specialist_summary_token: 一次性 token 表（高风险 2 修复）──────
CREATE TABLE specialist_summary_token (
  token            VARCHAR(64)  NOT NULL PRIMARY KEY,
  referral_id      BIGINT       NOT NULL,
  specialist_id    VARCHAR(100) NOT NULL,
  issued_at        DATETIME     NOT NULL,
  expires_at       DATETIME     NOT NULL,
  consumed_at      DATETIME     DEFAULT NULL,
  consumed_by_ip   VARCHAR(45)  DEFAULT NULL,
  consumed_by_ua   VARCHAR(500) DEFAULT NULL,
  issued_by_user   VARCHAR(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_token_referral ON specialist_summary_token (referral_id);
CREATE INDEX idx_token_expires ON specialist_summary_token (expires_at);
CREATE INDEX idx_token_consumed ON specialist_summary_token (consumed_at);
