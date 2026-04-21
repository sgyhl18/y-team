-- =============================================================================
-- V166: Workflow/Plan/Bundle 运行时层(4 表)
-- Sprint S1 交付 2/4:schema 运行时层
--
-- Plan B 核心:
--   personal_action_plan 是独立生命周期主实体,非聚合视图
--   plan_bundle_link 是正式关系表,替代 primary_bundle_instance_id + secondary_json 轻挂法
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 5) personal_action_plan · Plan 运行时主实体(Plan B 核心)
-- ---------------------------------------------------------------------------
CREATE TABLE personal_action_plan (
    plan_id                  BIGINT        PRIMARY KEY AUTO_INCREMENT,
    persona_key              VARCHAR(50)   NOT NULL,
    plan_code                VARCHAR(60)   NOT NULL COMMENT 'FK care_plan_def.plan_code',
    plan_name                VARCHAR(100),
    status                   VARCHAR(20)   NOT NULL
                             COMMENT 'DRAFT/ACTIVE/ON_HOLD/REVISED/COMPLETED/CANCELLED/TERMINATED',
    current_phase            VARCHAR(30)
                             COMMENT 'ASSESSMENT/INTENSIVE/MAINTENANCE/TRANSITION/CLOSURE',
    goal_summary             TEXT,
    owner_role               VARCHAR(30),
    owner_assignment_json    TEXT,
    priority_score           INT,
    start_at                 DATETIME,
    effective_at             DATETIME,
    review_due_at            DATETIME,
    next_recalc_at           DATETIME,
    completed_at             DATETIME,
    closed_at                DATETIME,
    close_reason_code        VARCHAR(30),
    close_reason_text        VARCHAR(500),
    approval_status          VARCHAR(20)   DEFAULT 'NOT_REQUIRED'
                             COMMENT 'NOT_REQUIRED/PENDING/APPROVED/REJECTED',
    approved_by              VARCHAR(50),
    approved_at              DATETIME,
    source_object_refs_json  TEXT          COMMENT 'A-1: 业务对象关联,演进: 后期拆 plan_source_ref 关联表',
    evidence_refs_json       TEXT          COMMENT 'A-1: 纯证据溯源,演进: 后期拆 plan_evidence_ref 关联表',
    rule_version             VARCHAR(20)   COMMENT '创建时冻结,规则包升级不影响历史 plan',
    created_by               VARCHAR(50),
    created_at               DATETIME      DEFAULT CURRENT_TIMESTAMP,
    updated_at               DATETIME      DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_persona_status (persona_key, status),
    INDEX idx_plan_code      (plan_code),
    INDEX idx_review_due     (review_due_at)
);

-- ---------------------------------------------------------------------------
-- 6) action_bundle_instance · Bundle 运行时实例
-- ---------------------------------------------------------------------------
CREATE TABLE action_bundle_instance (
    bundle_instance_id           BIGINT        PRIMARY KEY AUTO_INCREMENT,
    bundle_code                  VARCHAR(60)   NOT NULL,
    persona_key                  VARCHAR(50)   NOT NULL,
    parent_plan_id               BIGINT        NULL COMMENT '冗余索引;权威关系走 plan_bundle_link',
    status                       VARCHAR(20)   NOT NULL
                                 COMMENT 'PROPOSED/ACTIVE/COMPLETED/SUPPRESSED/CANCELLED/EXPIRED',
    priority_score               INT           COMMENT 'B 合并时取 max;决策3: primary 选 priority_score 最高',
    created_at                   DATETIME      DEFAULT CURRENT_TIMESTAMP
                                 COMMENT 'B 合并时取 earliest',
    complete_due_at              DATETIME      COMMENT 'sla_days 推算(决策1: 仅 WARNING)',
    completion_progress_pct      INT           DEFAULT 0,
    suppressed_by_bundle_id      BIGINT        NULL COMMENT 'B-3: SUPPRESSED 保留审计链',
    suppressed_reason            VARCHAR(100)  NULL,
    suppressed_at                DATETIME      NULL,
    source_workflow_proposal_id  VARCHAR(60),
    source_object_refs_json      TEXT,
    evidence_refs_json           TEXT,
    rule_version                 VARCHAR(20),
    owner_assignment_json        TEXT,
    INDEX idx_persona_status (persona_key, status),
    INDEX idx_parent_plan    (parent_plan_id, status),
    INDEX idx_suppressed_by  (suppressed_by_bundle_id)
);

-- ---------------------------------------------------------------------------
-- 7) plan_bundle_link · Plan↔Bundle 正式关系表(Plan B 关键表)
-- ---------------------------------------------------------------------------
CREATE TABLE plan_bundle_link (
    plan_bundle_link_id   BIGINT        PRIMARY KEY AUTO_INCREMENT,
    plan_id               BIGINT        NOT NULL,
    bundle_instance_id    BIGINT        NOT NULL,
    relation_role         VARCHAR(20)   NOT NULL
                          COMMENT 'PRIMARY/SUPPORTING/CONDITIONAL/ATTACHED',
    link_status           VARCHAR(20)   NOT NULL DEFAULT 'ACTIVE'
                          COMMENT 'ACTIVE/REMOVED/REPLACED',
    join_reason_code      VARCHAR(30)
                          COMMENT 'INITIAL_ENROLL/EVENT_ATTACH/PHASE_CHANGE/MANUAL_ADD',
    join_reason_text      VARCHAR(500),
    joined_at             DATETIME      DEFAULT CURRENT_TIMESTAMP,
    left_at               DATETIME,
    created_by            VARCHAR(50),
    UNIQUE KEY uk_plan_bundle (plan_id, bundle_instance_id),
    INDEX idx_plan_role (plan_id, relation_role, link_status),
    INDEX idx_bundle    (bundle_instance_id)
);

-- ---------------------------------------------------------------------------
-- 8) action_bundle_step_instance · Step 运行时实例
-- ---------------------------------------------------------------------------
CREATE TABLE action_bundle_step_instance (
    step_instance_id          BIGINT        PRIMARY KEY AUTO_INCREMENT,
    bundle_instance_id        BIGINT        NOT NULL,
    plan_id                   BIGINT        NULL COMMENT '冗余,便于按 plan 查步骤',
    step_code                 VARCHAR(60)   NOT NULL,
    status                    VARCHAR(20)   NOT NULL
                              COMMENT 'TODO/IN_PROGRESS/DONE/SKIPPED/ESCALATED/BLOCKED/CANCELLED',
    due_at                    DATETIME,
    started_at                DATETIME,
    finished_at               DATETIME,
    skipped_at                DATETIME,
    skipped_reason            VARCHAR(255),
    escalated_at              DATETIME      COMMENT 'C-4: CLINICAL_CRITICAL 超期走这路',
    escalated_to_role         VARCHAR(30),
    evidence_refs_json        TEXT,
    owner_assignment_json     TEXT,
    channel_suggestions_json  TEXT,
    INDEX idx_bundle_status (bundle_instance_id, status),
    INDEX idx_plan_status   (plan_id, status)
);
