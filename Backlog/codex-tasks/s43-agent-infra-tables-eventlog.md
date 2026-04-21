# S43: Agent 基建预埋 — 4张表 + EventLogService 升级 + 10核心埋点

> **日期**: 2026-04-12 | **状态**: 待执行 | **修订**: v2（采纳评审反馈7条）
> **类型**: 后端基建（低风险，全部新增，不改已有逻辑）
> **前置**: S42 完成（V93 rule_audit_event 已存在）
> **对应台账**: D4-01 ~ D4-06
> **目标**: 预埋 Agent 训练所需的4张核心表 + 升级 health_event_log 为统一事件流 + 在10个稳定业务触发点写入事件
> **核心原则**: 空表零成本、事后加代价大；先建管道再填数据；不改现有业务逻辑，只在关键点"旁路"写事件

---

## v2 修订记录（基于评审反馈）

| # | 采纳 | 内容 | 变更位置 |
|---|---|---|---|
| 1 | ✅ | 新增 `event_category` 字段，防止万能表 | S43-A |
| 2 | ✅ | 新增 `HealthEventType` 枚举常量类，禁止手写字符串 | S43-E |
| 3 | ✅ | 15埋点→10核心+5条件，验收标准从12降到8 | S43-F + 验收 |
| 4 | ✅ | 10核心事件定义 context_json/result_json 固定结构 | S43-F 附录 |
| 5 | ✅ | `decision_feedback` 新增 `strategy_code` | S43-D |
| 6 | ✅ | `feature_snapshots` 新增 `snapshot_at` | S43-D |
| 7 | ✅ | 执行顺序调整：S43-E 提前到 S43-B 之后 | 步骤编号 |
| — | ❌ | claims DEMO 标记列 | data.sql vs migration 已是分离机制 |
| — | ❌ | event_source 字段 | actor_key + source_domain 已覆盖 |

---

## 现状盘点

| 资产 | 状态 | 位置 |
|---|---|---|
| `health_event_log` 表 | V32 已建，有5 persona种子数据，但缺 `actor_key/entity_type/entity_id/context_json/result_json/rule_version` 字段 | `domain/audit/` |
| `HealthEventLog` 实体 | 已有，缺 Agent 所需的6个字段 | `HealthEventLog.java` |
| `HealthEventLogService` | 已有 `logEvent()`，签名需扩展 | `HealthEventLogService.java` |
| `hgi_scores` 表 | V1+V37+V41 已建 | `domain/hgi/` |
| `claims` 表 | 不存在 | — |
| `hgi_score_history` 表 | 不存在 | — |
| `feature_snapshots` 表 | 不存在 | — |
| `decision_feedback` 表 | 不存在 | — |
| 最新 migration | V93 (rule_audit_event) | — |

---

## 执行计划（7步，调整后顺序：A → B-new → C → D → E → F → G）

### S43-A: V94 — `health_event_log` 升级（ALTER TABLE 加7列）

**为什么不建新表**：V32 已有 `health_event_log` + 种子数据 + 3个Java文件 + 前端消费。升级比重建成本低。

**v2 新增**：`event_category` 列，防止表职责混杂（BUSINESS_ACTIVITY / AGENT_SIGNAL / AUDIT_ENRICHED）。

```sql
-- V94__health_event_log_agent_columns.sql
ALTER TABLE health_event_log
  ADD COLUMN event_category VARCHAR(30) NULL COMMENT '事件分类：BUSINESS_ACTIVITY/AGENT_SIGNAL/AUDIT_ENRICHED' AFTER event_type,
  ADD COLUMN actor_key VARCHAR(50) NULL COMMENT '操作者（医生/管理员/SYSTEM）' AFTER persona_key,
  ADD COLUMN entity_type VARCHAR(50) NULL COMMENT '关联实体类型（care_gap_instance/followup_task/...）' AFTER source_id,
  ADD COLUMN entity_id VARCHAR(50) NULL COMMENT '关联实体ID' AFTER entity_type,
  ADD COLUMN context_json TEXT NULL COMMENT '事件上下文（Agent训练用输入特征快照）' AFTER event_data,
  ADD COLUMN result_json TEXT NULL COMMENT '事件结果（Agent训练用输出标签）' AFTER context_json,
  ADD COLUMN rule_version VARCHAR(20) NULL COMMENT '触发的规则版本（关联rule_release.version）' AFTER result_json;

-- 回填已有数据的 event_category（V32种子全部是业务事件）
UPDATE health_event_log SET event_category = 'BUSINESS_ACTIVITY' WHERE event_category IS NULL;

CREATE INDEX idx_health_event_category ON health_event_log(event_category);
CREATE INDEX idx_health_event_actor ON health_event_log(actor_key);
CREATE INDEX idx_health_event_entity ON health_event_log(entity_type, entity_id);
```

**验证**：H2 启动成功，现有种子数据 event_category = 'BUSINESS_ACTIVITY'，其余新列为 NULL（向后兼容）。

---

### S43-B: `HealthEventLog` 实体升级 + Service 签名扩展 + 枚举类

> **v2 调整**：从原 S43-E 提前到此，先把主线表的 Java 层打通再建其他表。

**改动文件**：

1. **`HealthEventLog.java`** — 加7个字段（eventCategory, actorKey, entityType, entityId, contextJson, resultJson, ruleVersion）
2. **`HealthEventLogService.java`** — 新增 `logAgentEvent()` 方法（全字段），保留原 `logEvent()` 不变（向后兼容）
3. **`HealthEventLogRepository.java`** — 新增查询方法：
   - `findByEntityTypeAndEntityId()`
   - `findByEventTypeAndCreatedAtBetween()`
   - `countByEventTypeAndCreatedAtAfter()`
   - `findByEventCategory()`
4. **新建 `HealthEventType.java`（枚举常量类）** — 禁止手写字符串

```java
// domain/audit/HealthEventType.java
public final class HealthEventType {
    private HealthEventType() {}

    // ── 10 核心事件（S43 必须接入）──
    public static final String CARE_GAP_OPENED = "CARE_GAP_OPENED";
    public static final String CARE_GAP_CLOSED = "CARE_GAP_CLOSED";
    public static final String TASK_COMPLETED = "TASK_COMPLETED";
    public static final String VISIT_RECORDED = "VISIT_RECORDED";
    public static final String MEDICATION_PRESCRIBED = "MEDICATION_PRESCRIBED";
    public static final String HGI_RECALCULATED = "HGI_RECALCULATED";
    public static final String PATHWAY_CHANGED = "PATHWAY_CHANGED";
    public static final String WORKORDER_CREATED = "WORKORDER_CREATED";
    public static final String WORKORDER_RESOLVED = "WORKORDER_RESOLVED";
    public static final String APPOINTMENT_CREATED = "APPOINTMENT_CREATED";

    // ── 5 条件事件（Service 存在且稳定时接入）──
    public static final String TASK_OVERDUE = "TASK_OVERDUE";
    public static final String SERVICE_APPROVED = "SERVICE_APPROVED";
    public static final String INCIDENT_REPORTED = "INCIDENT_REPORTED";
    public static final String LTC_SERVICE_DELIVERED = "LTC_SERVICE_DELIVERED";
    public static final String NOTIFICATION_SENT = "NOTIFICATION_SENT";

    // ── 事件分类 ──
    public static final String CAT_BUSINESS = "BUSINESS_ACTIVITY";
    public static final String CAT_AGENT = "AGENT_SIGNAL";
    public static final String CAT_AUDIT = "AUDIT_ENRICHED";
}
```

**关键约束**：
- 原有 `logEvent()` 签名不变，已有调用点零改动
- 新增 `logAgentEvent()` 用 Builder 模式或全参数，供埋点使用
- 所有埋点必须引用 `HealthEventType.XXX`，禁止手写字符串
- Append-Only 原则不变

**验证**：`mvn compile -pl backend -q` 通过。

---

### S43-C: V95 — `claims` 结算明细表（空表）

**Schema 来源**：`00-infrastructure-blueprint.md` §2.1

```sql
-- V95__claims.sql
CREATE TABLE claims (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    claim_id        VARCHAR(30) NOT NULL UNIQUE COMMENT '结算单号',
    persona_key     VARCHAR(50) NOT NULL COMMENT '参保人',
    provider_id     VARCHAR(20) NULL COMMENT '医疗机构编码',
    provider_name   VARCHAR(100) NULL COMMENT '医疗机构名称',
    department      VARCHAR(50) NULL COMMENT '科室',
    visit_record_id BIGINT NULL COMMENT '关联就诊记录',
    claim_date      DATE NOT NULL COMMENT '结算日期',
    claim_type      VARCHAR(20) NOT NULL COMMENT '门诊/住院/药店/特殊病种',
    drg_code        VARCHAR(20) NULL COMMENT 'DRG分组编码',
    dip_code        VARCHAR(20) NULL COMMENT 'DIP病种编码',
    primary_diag    VARCHAR(20) NULL COMMENT '主诊断ICD-10编码',
    total_amount    DECIMAL(12,2) NOT NULL COMMENT '总费用',
    drug_amount     DECIMAL(12,2) NULL COMMENT '药品费',
    test_amount     DECIMAL(12,2) NULL COMMENT '检查检验费',
    material_amount DECIMAL(12,2) NULL COMMENT '材料费',
    surgery_amount  DECIMAL(12,2) NULL COMMENT '手术费',
    bed_amount      DECIMAL(12,2) NULL COMMENT '床位费',
    other_amount    DECIMAL(12,2) NULL COMMENT '其他费用',
    insurance_paid  DECIMAL(12,2) NULL COMMENT '医保支付',
    self_paid       DECIMAL(12,2) NULL COMMENT '个人自付',
    deductible      DECIMAL(12,2) NULL COMMENT '起付线内金额',
    admit_date      DATE NULL COMMENT '入院日期',
    discharge_date  DATE NULL COMMENT '出院日期',
    los_days        INT NULL COMMENT '住院天数',
    anomaly_score   DECIMAL(5,4) NULL COMMENT '模型异常分0-1',
    audit_flag      VARCHAR(20) DEFAULT 'PENDING' COMMENT 'PENDING/AUTO_PASS/SUSPECTED/CONFIRMED',
    audit_rule_hits VARCHAR(500) NULL COMMENT '命中规则编码列表',
    audited_by      VARCHAR(50) NULL COMMENT '审核人',
    audited_at      TIMESTAMP NULL COMMENT '审核时间',
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_claims_persona (persona_key),
    INDEX idx_claims_provider (provider_id),
    INDEX idx_claims_date (claim_date),
    INDEX idx_claims_drg (drg_code),
    INDEX idx_claims_audit (audit_flag)
) COMMENT '医保结算明细 — 费用异常/预测/评估的核心数据源';
```

**Java 实体**：`domain/claims/Claim.java` + `ClaimRepository.java`（只建实体和Repository，不建Service/Controller，等数据对接时再加）

**验证**：`mvn compile -pl backend -q` 通过，H2 启动成功。

---

### S43-D: V96 — `hgi_score_history` 历史快照表（空表）

**Schema 来源**：`00-infrastructure-blueprint.md` §2.2

```sql
-- V96__hgi_score_history.sql
CREATE TABLE hgi_score_history (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key       VARCHAR(50) NOT NULL,
    snapshot_month    VARCHAR(7) NOT NULL COMMENT '快照月份 YYYY-MM',
    h_score           DECIMAL(5,2) NULL COMMENT 'H分',
    p_score           DECIMAL(5,2) NULL COMMENT 'P分',
    r_tier            VARCHAR(5) NULL COMMENT 'R分层 R0-R3',
    hgi_total         DECIMAL(5,2) NULL COMMENT 'HGI总分',
    layer_code        VARCHAR(5) NULL COMMENT '人群分层 L0-L5',
    h_dimensions_json TEXT NULL COMMENT 'H分各维度快照 JSON',
    p_breakdown_json  TEXT NULL COMMENT 'P分分解快照 JSON',
    calculated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_persona_month (persona_key, snapshot_month),
    INDEX idx_score_history_month (snapshot_month)
) COMMENT 'HGI分月度快照 — 纵向趋势分析和效果评估';
```

**Java 实体**：`domain/hgi/HgiScoreHistory.java` + `HgiScoreHistoryRepository.java`

**验证**：同上。

---

### S43-E: V97 — `feature_snapshots` + `decision_feedback`（两张空表）

**Schema 来源**：`00-infrastructure-blueprint.md` §2.3 + §2.4
**v2 变更**：feature_snapshots 新增 `snapshot_at`；decision_feedback 新增 `strategy_code`

```sql
-- V97__feature_snapshots_decision_feedback.sql

CREATE TABLE feature_snapshots (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key     VARCHAR(50) NOT NULL,
    snapshot_month  VARCHAR(7) NOT NULL COMMENT '快照月份',
    snapshot_at     TIMESTAMP NULL COMMENT '精确快照时间（支持非月度场景）',
    feature_domain  VARCHAR(30) NOT NULL COMMENT '特征域：clinical/cost/behavior/medication',
    features_json   TEXT NOT NULL COMMENT '该域所有特征的JSON快照',
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_persona_month_domain (persona_key, snapshot_month, feature_domain),
    INDEX idx_feature_month (snapshot_month)
) COMMENT '特征快照 — 预测类Agent训练时需要当时的特征值';

CREATE TABLE decision_feedback (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    decision_type    VARCHAR(30) NOT NULL COMMENT '决策类型：care_gap_action/pathway_change/workorder_assign/...',
    decision_id      VARCHAR(50) NOT NULL COMMENT '决策的业务ID',
    persona_key      VARCHAR(50) NULL COMMENT '相关患者',
    actor_key        VARCHAR(50) NOT NULL COMMENT '决策者key',
    actor_role       VARCHAR(20) NOT NULL COMMENT 'doctor/admin/caregiver',
    strategy_code    VARCHAR(50) NULL COMMENT '产生建议的策略/规则编码（支持A/B对比）',
    agent_suggestion VARCHAR(200) NULL COMMENT 'Agent/系统的推荐内容',
    actual_decision  VARCHAR(200) NOT NULL COMMENT '人实际的决策',
    accepted         BOOLEAN NULL COMMENT '是否采纳了Agent推荐',
    rejection_reason VARCHAR(200) NULL COMMENT '拒绝原因',
    decided_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_feedback_type (decision_type),
    INDEX idx_feedback_actor (actor_key),
    INDEX idx_feedback_strategy (strategy_code),
    INDEX idx_feedback_decided (decided_at)
) COMMENT '决策反馈 — 记录人对系统推荐的采纳/拒绝，用于强化学习';
```

**Java 实体**：
- `domain/agent/FeatureSnapshot.java` + `FeatureSnapshotRepository.java`（含 snapshotAt 字段）
- `domain/agent/DecisionFeedback.java` + `DecisionFeedbackRepository.java`（含 strategyCode 字段）

**验证**：同上。

---

### S43-F: 10核心 + 5条件业务触发点埋点

**原则**：只在现有 Service 方法的 **return 前** 加一行 `eventLogService.logAgentEvent(...)`，不改业务逻辑、不改返回值。事件写入失败不应影响业务。

**用 @Async 或 @TransactionalEventListener 解耦**：如果当前 Service 有 @Transactional，用 Spring Event 异步写入，避免事件写入拖慢业务接口。

**v2 变更**：所有 event_type 必须引用 `HealthEventType.XXX` 常量，禁止手写字符串。所有埋点 event_category 固定为 `HealthEventType.CAT_BUSINESS`。

#### 10 核心埋点（必须完成）

| # | event_type | 触发点 Service | 触发方法 | 说明 |
|---|---|---|---|---|
| 1 | `CARE_GAP_OPENED` | `AdminCareGapService` | `createCareGapInstance()` 或等价 | 新缺口创建时 |
| 2 | `CARE_GAP_CLOSED` | `AdminCareGapService` | `closeCareGap()` 或状态变更为CLOSED | 缺口关闭时 |
| 3 | `TASK_COMPLETED` | `FollowupTaskService` | 任务状态→COMPLETED | 随访任务完成 |
| 4 | `VISIT_RECORDED` | `MedicalVisitService` | `createVisit()` | 就诊记录写入 |
| 5 | `MEDICATION_PRESCRIBED` | `MedicationService` | `createPrescription()` | 处方开具 |
| 6 | `HGI_RECALCULATED` | `HgiScoreService` | `recalculate()` 或分数更新 | HGI分重算 |
| 7 | `PATHWAY_CHANGED` | `PathwayService` | 阶段变更 | 路径阶段变更 |
| 8 | `WORKORDER_CREATED` | `WorkOrderService` | `createWorkOrder()` | 工单创建 |
| 9 | `WORKORDER_RESOLVED` | `WorkOrderService` | 工单状态→RESOLVED | 工单结案 |
| 10 | `APPOINTMENT_CREATED` | `AppointmentService` | `createAppointment()` | 预约创建 |

#### 5 条件埋点（Service 方法存在且稳定时接入，否则标 TODO）

| # | event_type | 触发点 Service | 说明 |
|---|---|---|---|
| 11 | `TASK_OVERDUE` | `FollowupTaskService` 或定时检查 | 任务逾期（可能无独立触发点） |
| 12 | `SERVICE_APPROVED` | 审批相关 Service | 服务审批（触发点分散） |
| 13 | `INCIDENT_REPORTED` | `IncidentService` | 事件上报 |
| 14 | `LTC_SERVICE_DELIVERED` | LTC 相关 Service | 长护服务交付 |
| 15 | `NOTIFICATION_SENT` | `NotificationService` / `MessageService` | 通知发送（多入口） |

**执行方式**：逐个 Service 打开 → 找到目标方法 → 在 return 前加一行 → 编译验证。不要批量改完再编译。

**关键注意**：
- 先 grep 确认 Service 名称和方法名（上表的 Service 名可能不完全匹配实际类名）
- 所有 event_type 使用 `HealthEventType.XXX` 常量
- 每个埋点的 `context_json` 和 `result_json` 按下方附录的固定结构填写
- 如果某个 Service 不存在对应方法，注释 `// TODO: S43 - 待业务方法实现后补充埋点`，跳过不阻塞

**验证**：每接入3个点编译一次，全部完成后 `mvn test -q`。

#### 附录：10核心事件 context_json / result_json 固定结构

> **v2 新增**：防止 JSON 字段变成数据垃圾场，每个事件定义必填和可选字段。

```
CARE_GAP_OPENED:
  context: { gapId: Long, gapType: String, personaKey: String, triggerRule: String }
  result:  { status: "OPEN", gapCode: String }

CARE_GAP_CLOSED:
  context: { gapId: Long, gapType: String, closedBy: String }
  result:  { status: "CLOSED", daysOpen: Int }

TASK_COMPLETED:
  context: { taskId: Long, taskType: String, clinicalContextKey: String? }
  result:  { newStatus: "COMPLETED", completedAt: ISO8601 }

VISIT_RECORDED:
  context: { visitId: Long, visitType: String, department: String? }
  result:  { diagnosisCodes: String[]?, providerName: String? }

MEDICATION_PRESCRIBED:
  context: { prescriptionId: Long, drugCode: String?, personaKey: String }
  result:  { drugName: String, quantity: Int? }

HGI_RECALCULATED:
  context: { personaKey: String, triggerSource: String }
  result:  { oldScore: Decimal, newScore: Decimal, delta: Decimal, layerCode: String }

PATHWAY_CHANGED:
  context: { pathwayId: Long, pathwayCode: String }
  result:  { oldStage: String, newStage: String }

WORKORDER_CREATED:
  context: { workorderId: Long, category: String, priority: String? }
  result:  { assignedTo: String? }

WORKORDER_RESOLVED:
  context: { workorderId: Long }
  result:  { resolution: String, resolvedAt: ISO8601 }

APPOINTMENT_CREATED:
  context: { appointmentId: Long, appointmentType: String }
  result:  { scheduledAt: ISO8601, providerKey: String? }
```

---

### S43-G: claims 种子数据（5个 persona 共~15条）

**为什么需要**：空表在管理端/前端无法验证展示效果。种子数据用 data.sql 而非 migration（遵循 S34 已确立的种子分离原则）。

**数据来源**：参照 `00-infrastructure-blueprint.md` §2.1 的字段定义 + 5个 persona 的疾病背景：

| persona_key | 条数 | 类型 | 说明 |
|---|---|---|---|
| `li_father` | 5 | 门诊3+住院2 | 脑卒中复查+高血压门诊+住院康复 |
| `li_mother` | 4 | 门诊3+特殊病种1 | 糖尿病门诊+高血压+特殊病种 |
| `li_main` | 2 | 门诊2 | 年度体检+普通感冒 |
| `li_wife` | 2 | 门诊2 | 年度体检+妇科检查 |
| `li_child` | 2 | 门诊2 | 儿童体检+眼科 |

**写入位置**：`backend/src/main/resources/data.sql` 末尾追加

**验证**：H2 启动后 `SELECT count(*) FROM claims` 返回 15。

---

## 本期明确不做

| 不做 | 原因 | 留给哪个阶段 |
|---|---|---|
| HgiSnapshotScheduler（月度快照定时任务） | D4-07，属 P1，表先建好就行 | S44 或 S45 |
| FeatureSnapshotScheduler（特征提取定时任务） | D4-08，属 P1，依赖特征提取逻辑设计 | S44 或 S45 |
| decision_feedback 前端采集交互 | D4-13，属 P2，需各抽屉加按钮 | L4 运营化阶段 |
| audit_decisions / patient_satisfaction 表 | D4-09/10，属 P2 | 上线后 |
| EventLogService 监控看板 | S42 已有 RuleAuditEvent 监控，health_event_log 监控后续再加 | L4 运营化阶段 |
| claims Service/Controller/前端页面 | 等数据对接（D3-05~07）确认字段后再建 | 阶段3 |

---

## 产出物清单

| 类型 | 文件 | 数量 |
|---|---|---|
| Flyway migration | V94, V95, V96, V97 | 4 |
| Java Entity | Claim, HgiScoreHistory, FeatureSnapshot, DecisionFeedback | 4 |
| Java Repository | 对应4个 Repository | 4 |
| Java 新建 | HealthEventType（枚举常量类） | 1 |
| Java 修改 | HealthEventLog（+7字段）, HealthEventLogService（+logAgentEvent）, HealthEventLogRepository（+4查询） | 3 |
| Java 修改 | 10~15个 Service 各加1行埋点 | 10~15 |
| 种子数据 | data.sql 追加 claims INSERT | 1 |
| **合计** | | ~27-32 个文件变更 |

---

## 验证清单

```bash
# 1. 编译
mvn compile -pl backend -q

# 2. 测试
cd backend && mvn test -q

# 3. H2 启动
./start_sh.sh --skip-build
# 确认无 Flyway 报错

# 4. 表验证（H2 console 或 curl）
SELECT count(*) FROM health_event_log;      -- 应有 V32 种子 + 新列为 NULL
SELECT count(*) FROM claims;                -- 应有 ~15 条种子
SELECT count(*) FROM hgi_score_history;     -- 0（空表）
SELECT count(*) FROM feature_snapshots;     -- 0（空表）
SELECT count(*) FROM decision_feedback;     -- 0（空表）

# 5. 埋点验证
# 触发一个 CareGap 创建 → 查 health_event_log 最新一条 event_type = 'CARE_GAP_OPENED'
# 触发一个任务完成 → 查 health_event_log event_type = 'TASK_COMPLETED'
```

---

## 验收口径

### A档（必须完成，否则 Sprint 不关闭）

1. ✅ 4张新表（claims/hgi_score_history/feature_snapshots/decision_feedback）在 H2 中存在
2. ✅ health_event_log 新增7列（含 event_category），旧数据回填 BUSINESS_ACTIVITY
3. ✅ `HealthEventType` 枚举常量类存在，覆盖15个事件类型 + 3个分类常量
4. ✅ `logAgentEvent()` 可写入全字段事件
5. ✅ **10核心埋点中至少8个已接入**（允许2个因 Service 方法缺失标 TODO）
6. ✅ claims 种子数据 ~15 条
7. ✅ `mvn compile` + `mvn test` 全绿
8. ✅ H2 启动无 Flyway 报错

### B档（加分项）

9. ⬜ 核心埋点 = 10（全部接入）
10. ⬜ 条件埋点 >= 3
11. ⬜ feature_snapshots.snapshot_at 字段已映射到实体
12. ⬜ decision_feedback.strategy_code 字段已映射到实体
