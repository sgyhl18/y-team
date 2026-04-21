-- V155 followup_tasks 扩 4 字段支撑家医 KPI D 维（随访质量）
-- 规则依据：frontend/rules/18-doctor-kpi-rules.md D 维（15 分）
-- Round 2 处理：
--   D1 FollowupCompletion 使用 status='completed' 近似算（不读新字段，先跑起来）
--   D2 FollowupQuality 固定返 0（新字段全默认 false，待第二阶段填数据）
-- Round 3+：D1 切读 followup_completed 字段 / D2 用 followup_complete_fields+has_abnormal+abnormal_handled

ALTER TABLE followup_tasks
    ADD COLUMN followup_completed       BOOLEAN NOT NULL DEFAULT FALSE COMMENT '随访是否完成（结构化字段，与 status=completed 并存过渡）',
    ADD COLUMN followup_complete_fields BOOLEAN NOT NULL DEFAULT FALSE COMMENT '关键字段是否齐全',
    ADD COLUMN has_abnormal             BOOLEAN NOT NULL DEFAULT FALSE COMMENT '随访发现异常',
    ADD COLUMN abnormal_handled         BOOLEAN NOT NULL DEFAULT FALSE COMMENT '异常是否闭环处理';
