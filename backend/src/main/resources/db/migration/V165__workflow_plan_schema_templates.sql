-- =============================================================================
-- V165: Workflow/Plan/Bundle 模板层(4 表)
--
-- Plan B 方案(2026-04-19 芹芹拍板,Plan 独立生命周期实体非聚合视图)
-- Sprint S1 交付 1/4:schema 模板层
--
-- 参考:
--   HGI-RuleEngine/2.五大引擎/ 5.1 action_bundle_def 动作包模板表、步骤表、触发映射表
--   Plan B 修订稿 v1.0(care_plan_def 新增)
--
-- 本轮 3 bundle 最小集(E-1):HTN_INTENSIVE / DM_INTENSIVE / POST_DISCHARGE_7D
-- 本轮 2 plan 模板:CHRONIC_DUAL_CONTROL_PLAN / POST_ACUTE_TRANSITION_PLAN
-- 本轮 6 trigger(F=6 覆盖 3 bundle 主要入口)
-- 具体 seed 见 db/migration-demo/V169__workflow_plan_seed_initial.sql
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1) care_plan_def · Plan 模板表(Plan B 新增)
-- ---------------------------------------------------------------------------
CREATE TABLE care_plan_def (
    plan_code             VARCHAR(60)   PRIMARY KEY,
    plan_name             VARCHAR(100)  NOT NULL,
    plan_type             VARCHAR(30)   NOT NULL COMMENT 'CHRONIC/TRANSITION/EPISODE/MIXED',
    clinical_domain       VARCHAR(30)   NOT NULL,
    goal_template         TEXT,
    phase_flow_json       TEXT          COMMENT '默认 5 phase: ASSESSMENT/INTENSIVE/MAINTENANCE/TRANSITION/CLOSURE',
    review_cycle_days     INT           NOT NULL DEFAULT 90,
    auto_activation_flag  BOOLEAN       NOT NULL DEFAULT FALSE COMMENT 'false=须人工审批激活',
    default_owner_role    VARCHAR(30),
    entry_criteria_expr   TEXT,
    exit_criteria_expr    TEXT,
    rule_version          VARCHAR(20),
    source_ref            VARCHAR(60)   COMMENT 'A-1: 规则文档溯源如 5.2_§1',
    enabled               BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at            DATETIME      DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------------
-- 2) action_bundle_def · Bundle 模板表
-- ---------------------------------------------------------------------------
CREATE TABLE action_bundle_def (
    bundle_code          VARCHAR(60)   PRIMARY KEY,
    bundle_name          VARCHAR(100)  NOT NULL,
    bundle_type          VARCHAR(30)   NOT NULL COMMENT 'SINGLE_DOMAIN/MULTI_DOMAIN/EPISODE',
    clinical_domain      VARCHAR(20)   NOT NULL,
    priority_score       INT           NOT NULL DEFAULT 500 COMMENT '100-999,B 合并时取 max',
    sla_days             INT           NOT NULL COMMENT '决策1: 仅 WARNING 不自动 EXPIRED',
    completion_mode      VARCHAR(15)   NOT NULL DEFAULT 'ALL_MANDATORY',
    can_merge_flag       BOOLEAN       NOT NULL DEFAULT FALSE,
    merge_key_rule       VARCHAR(100),
    suppression_rule     VARCHAR(100),
    source_ref           VARCHAR(60),
    owner_domain         VARCHAR(20)   NOT NULL COMMENT 'CARDIO_METAB/RENAL/TRANSITION/...',
    rule_version         VARCHAR(20)   NOT NULL,
    enabled              BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at           DATETIME      DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------------
-- 3) action_bundle_step_def · Step 模板表
-- ---------------------------------------------------------------------------
CREATE TABLE action_bundle_step_def (
    step_code                      VARCHAR(60)   PRIMARY KEY,
    bundle_code                    VARCHAR(60)   NOT NULL,
    sequence_no                    INT           NOT NULL,
    step_name                      VARCHAR(100)  NOT NULL,
    step_class                     VARCHAR(25)   NOT NULL
                                   COMMENT 'C-4: CLINICAL_CRITICAL/CLINICAL_GENERAL/ADMIN/ENGAGEMENT',
    step_type                      VARCHAR(20)   NOT NULL COMMENT 'CALL/VISIT/LAB/EDUCATION/REVIEW/REFERRAL',
    mandatory_flag                 BOOLEAN       NOT NULL DEFAULT FALSE,
    skip_allowed_flag              BOOLEAN       NOT NULL DEFAULT TRUE,
    due_offset_iso                 VARCHAR(20)   COMMENT 'ISO-8601 如 P7D/P30D',
    completion_rule                VARCHAR(100),
    completion_evidence_types_json TEXT,
    owner_role                     VARCHAR(30),
    escalation_role                VARCHAR(30)   COMMENT 'C-4 CLINICAL_CRITICAL 超期转派',
    source_ref                     VARCHAR(60),
    INDEX idx_bundle_seq (bundle_code, sequence_no)
);

-- ---------------------------------------------------------------------------
-- 4) action_bundle_trigger_map · 触发映射表
-- ---------------------------------------------------------------------------
CREATE TABLE action_bundle_trigger_map (
    trigger_map_id    BIGINT        PRIMARY KEY AUTO_INCREMENT,
    trigger_expr      TEXT          NOT NULL,
    bundle_code       VARCHAR(60)   NOT NULL,
    priority          INT           NOT NULL DEFAULT 500,
    domain            VARCHAR(20)   NOT NULL COMMENT 'CHRONIC_CONTROL/TRANSITION_CARE/ACUTE_EVENT',
    coexist_policy    VARCHAR(30)   NOT NULL DEFAULT 'EXCLUSIVE_WITHIN_DOMAIN'
                      COMMENT '决策2: 全触发,由此字段解冲突 EXCLUSIVE_WITHIN_DOMAIN/PARALLEL/ATTACH/MERGEABLE',
    auto_create_flag  BOOLEAN       NOT NULL DEFAULT TRUE,
    source_ref        VARCHAR(60),
    enabled           BOOLEAN       NOT NULL DEFAULT TRUE,
    INDEX idx_bundle (bundle_code),
    INDEX idx_priority (priority DESC)
);
