-- =============================================================================
-- V167: Workflow/Plan/Bundle 审计层(2 表)
-- Sprint S1 交付 3/4:schema 审计层
--
-- 边界:
--   plan_change_log · Plan 级变更(阶段/目标/挂接/关闭等)
--   override_log · Bundle/Step 级人工覆写(Plan 级变更不进)
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 9) plan_change_log · Plan 级变更日志(Plan B 新增)
-- ---------------------------------------------------------------------------
CREATE TABLE plan_change_log (
    plan_change_id     BIGINT        PRIMARY KEY AUTO_INCREMENT,
    plan_id            BIGINT        NOT NULL,
    change_type        VARCHAR(30)   NOT NULL
                       COMMENT 'PLAN_CREATE/PHASE_CHANGE/GOAL_CHANGE/BUNDLE_ATTACH/BUNDLE_DETACH/PLAN_SUSPEND/PLAN_RESUME/PLAN_CLOSE/PLAN_REOPEN',
    before_state_json  TEXT,
    after_state_json   TEXT,
    operator_id        VARCHAR(50),
    operator_role      VARCHAR(30),
    reason_code        VARCHAR(30),
    reason_text        VARCHAR(500),
    trace_id           VARCHAR(50)   COMMENT '跨事件追溯',
    created_at         DATETIME      DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_plan_type (plan_id, change_type),
    INDEX idx_operator  (operator_id),
    INDEX idx_trace     (trace_id)
);

-- ---------------------------------------------------------------------------
-- 10) override_log · Bundle/Step 级人工覆写(Plan 变更不进此表)
-- ---------------------------------------------------------------------------
CREATE TABLE override_log (
    override_id           BIGINT        PRIMARY KEY AUTO_INCREMENT,
    bundle_instance_id    BIGINT        NULL,
    step_instance_id      BIGINT        NULL,
    override_type         VARCHAR(30)   NOT NULL
                          COMMENT 'BUNDLE_CANCEL/STEP_SKIP/STEP_FORCE_DONE/PRIORITY_CHANGE',
    target_status_after   VARCHAR(20)   NOT NULL
                          COMMENT '芹芹补字段: 便于审计筛查,如 SKIPPED/DONE/CANCELLED',
    rule_version          VARCHAR(20),
    before_state_json     TEXT,
    after_state_json      TEXT,
    operator_id           VARCHAR(50),
    operator_role         VARCHAR(30),
    reason_code           VARCHAR(30),
    reason_text           VARCHAR(500),
    trace_id              VARCHAR(50),
    created_at            DATETIME      DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_bundle   (bundle_instance_id),
    INDEX idx_step     (step_instance_id),
    INDEX idx_operator (operator_id),
    INDEX idx_trace    (trace_id)
);
