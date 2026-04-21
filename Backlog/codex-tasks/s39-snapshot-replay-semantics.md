# S39: Rule Execution P4 — Snapshot / Replay Semantics

> **日期**: 2026-04-12 | **状态**: 待执行
> **类型**: 后端运行治理（高风险，涉及 replay 语义收紧）
> **前置**: S38 完成
> **目标**: 让 replay 从“按当前库数据再跑一次”升级成“明确知道按什么输入重跑”，补齐 snapshot 语义、explain 语义和历史可追溯性。
> **核心原则**: S39 先做“最小可信快照”，不做全量临床数据镜像，不伪装成完整历史回放。

---

## Context

### S38 后现状

当前系统已经具备：

- `RuleExecutionFacade`
- `rule_execution_trace / step`
- release / rollback
- replay / compensation
- 请求级幂等
- 业务副作用级幂等
- lineage / `keyVersion` / 稳定 task key

但 replay 仍有一个关键缺口：

> `TRACE_REPLAY` 现在只继承原 `ruleVersion`，实际仍然使用**当前数据库实时数据**执行。

这意味着系统可以做到：

- 可重跑
- 可防重
- 可解释来源

但还做不到：

- 可解释“这次 replay 用的是哪一份输入”
- 可区分“当前数据重跑”和“历史快照重放”
- 可解释“这是哪个病 / 哪个问题 / 哪条规则产生的任务”

---

## 本期要解决的问题

1. **定义 replay 输入语义**
- 当前数据 replay
- 快照 replay
- 两者必须在 trace 上可区分

2. **保存最小输入快照**
- 不求全量病历镜像
- 先保存足够解释 replay 的核心输入摘要

3. **让 trace explain 可读**
- 能回答：
  - 原始执行时的版本
  - replay 时的版本
  - replay 使用的输入模式
  - 是否命中快照

4. **让任务来源可解释**
- snapshot 里必须明确：
  - 这是哪个病产生的任务
  - 是哪个问题 / 哪个 care gap 产生的任务
  - 是哪条规则 / 哪个 pathway 阶段产生的任务

5. **为 S40 批量补偿做基础**
- 没 snapshot 语义，批量 replay 风险过高

---

## 芹芹审阅约束

1. **S39 不做全量 clinical snapshot**
- 不复制整套病历、化验、随访、用药历史
- 只做最小解释型 snapshot

2. **快照只对 `RUN_FULL` 生效**
- 第一版不覆盖所有 execution type

3. **`TRACE_REPLAY` 必须显式区分模式**
- `CURRENT_DATA_REPLAY`
- `SNAPSHOT_REPLAY`

4. **不能伪装完整历史回放**
- 如果快照不完整，要在返回里明确标注是“最小快照 replay”

5. **普通业务执行不允许随意 override replay 模式**
- 只有 admin replay 入口允许显式指定

6. **任务来源字段是强制项，不是建议项**
- snapshot 里不能只说“有几个任务”
- 必须能回答“任务从哪个病 / 哪个问题 / 哪条规则来”

---

## 核心设计

### Replay 模式

第一版定义三类：

- `CURRENT_DATA_REPLAY`
  - 用当前数据库数据
- `SNAPSHOT_REPLAY`
  - 用 trace 对应的最小快照
- `COMPENSATION_RETRY`
  - 默认沿用原 trace 的 replay 模式
  - 若原 trace 无 snapshot，则退回 current data，并明确标记

### Snapshot 定位

S39 不是做“完整历史输入仓库”，而是做：

> **最小可解释输入快照**

用于回答：

- 这次执行针对谁
- 用的什么版本
- 在执行当时系统看到了哪些关键输入摘要
- 当时有哪些任务，它们分别来自什么病 / 什么问题 / 什么规则

---

## 执行计划

### S39-A: Flyway V89 — Rule Execution Snapshot 表

**新文件**:
`backend/src/main/resources/db/migration/V89__rule_execution_snapshots.sql`

**新增表**
`rule_execution_snapshot`

建议字段：

```sql
id
trace_id                 BIGINT NOT NULL
execution_type           VARCHAR(32) NOT NULL
target_key               VARCHAR(64) NOT NULL
rule_version             VARCHAR(32)
snapshot_type            VARCHAR(32) NOT NULL   -- RUN_FULL_MINIMAL
snapshot_schema_version  INT NOT NULL DEFAULT 1
payload_json             TEXT NOT NULL
created_at               DATETIME NOT NULL
```

**唯一约束**
```sql
UNIQUE(trace_id)
```

### 说明
- 一个 trace 对应一个最小快照
- 第一版只存 `RUN_FULL` 快照

---

### S39-B: Snapshot 实体 + Repository

**新目录**
`backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/`

**新文件**
- `RuleExecutionSnapshot.java`
- `RuleExecutionSnapshotRepository.java`

**查询能力**
- `findByTraceId(...)`
- `findTopByTargetKeyOrderByCreatedAtDesc(...)`

---

### S39-C: 定义最小快照 DTO

**新文件**
- `RuleExecutionSnapshotPayload.java`

建议字段：

```java
String targetKey;
String executionType;
String ruleVersion;
String triggerSource;
String operator;
Map<String, Object> profileSummary;
Map<String, Object> chronicSummary;
Map<String, Object> latestVitalsSummary;
Map<String, Object> careGapSummary;
Map<String, Object> taskSummary;
List<Map<String, Object>> taskOrigins;
Map<String, Object> pathwaySummary;
```

### 第一版只保留摘要
例如：
- `profileSummary`
  - age / gender / insuranceType / ltcLevel
- `chronicSummary`
  - disease codes list
- `latestVitalsSummary`
  - BP / glucose 最近值
- `careGapSummary`
  - active gap count + gap codes
- `taskSummary`
  - pending task count + task type summary
- `taskOrigins`
  - 每条任务来源摘要，至少包含：
    - `taskType`
    - `clinicalContextKey`
    - `diseaseCode`
    - `careGapCode`
    - `pathwayCode`
    - `pathwayStage`
    - `sourceRuleCode`
    - `dueDate`
- `pathwaySummary`
  - current pathway / current stage

### 强制解释规则
- 如果任务来自慢病路径：
  - 必须能看出是 `HTN` 还是 `DM`
- 如果任务来自 CareGap：
  - 必须能看出是哪一个 `gapCode`
- 如果任务来自规则：
  - 必须能看出 `sourceRuleCode`

---

### S39-D: 新建 SnapshotBuilder

**新文件**
- `RuleExecutionSnapshotBuilder.java`

**职责**
- 从现有仓库聚合最小输入摘要
- 构造 `RuleExecutionSnapshotPayload`

**数据来源**
- `HealthProfileRepository`
- `ChronicDiseaseRepository`
- `VitalMeasurementRepository`
- `CareGapInstanceRepository`
- `ProfileTaskRepository`
- `PathwayCaseRepository` 或现有 pathway 读口

### 关键约束
- 第一版只抓摘要，不抓明细列表全文
- 目标是 replay explain，不是取代业务表

---

### S39-E: RuleExecutionFacade 接入 snapshot 落库

**改文件**
- `RuleExecutionFacade.java`
- `RuleExecutionTraceService.java`

**行为**
- `RUN_FULL` 执行开始时：
  - 构造最小 snapshot
  - 保存到 `rule_execution_snapshot`
- 若 snapshot 构造失败：
  - 不阻断执行
  - trace 标记 warning / step note
  - replay 默认退回 current data

---

### S39-F: Replay 请求模型扩展 replayMode

**改文件**
- `RuleReplayRequest.java`
- `RuleReplayService.java`
- `RuleReplayAdminController.java`

**新增字段**
```java
String replayDataMode; // CURRENT_DATA / SNAPSHOT
```

### 规则
#### persona replay
- 默认：`CURRENT_DATA`

#### trace replay
- 默认：
  - 有 snapshot → `SNAPSHOT`
  - 无 snapshot → `CURRENT_DATA`

#### compensation retry
- 默认沿用原 trace 的 replay data mode

---

### S39-G: Replay 执行 explain 收紧

**改文件**
- `RuleExecutionFacade.java`
- `RuleExecutionAdminController.java`

**新增返回字段**
- `replayDataMode`
- `snapshotId`
- `snapshotSchemaVersion`
- `snapshotAvailable`
- `snapshotUsed`

### trace detail 预期
能直接看到：
- 这次 replay 用的是：
  - 当前数据
  - 还是 snapshot
- snapshot 是哪个 schema version

---

### S39-H: Admin Snapshot 查询接口

**新接口**
```http
GET /admin/rule-execution/traces/{id}/snapshot
```

返回：
- snapshot meta
- payload summary

### 目的
- 给调试 / 审计 / 运营看
- 不做前端正式页面

---

## 本期明确不做

| 项 | 原因 |
|---|---|
| 全量历史数据镜像 | 范围过大 |
| 临床明细级 replay | 当前不需要 |
| 所有 execution type 的 snapshot | 先只做 `RUN_FULL` |
| snapshot 加密归档治理 | 后续再做 |
| 批量 replay | 放到 S40 |
| KPI 周期重算 snapshot | 放到后续 |

---

## 文件改动清单

| # | 任务 | 文件 | 新/改 |
|---|---|---|---|
| 1 | S39-A | `V89__rule_execution_snapshots.sql` | 新建 |
| 2 | S39-B | `RuleExecutionSnapshot.java` | 新建 |
| 3 | S39-B | `RuleExecutionSnapshotRepository.java` | 新建 |
| 4 | S39-C | `RuleExecutionSnapshotPayload.java` | 新建 |
| 5 | S39-D | `RuleExecutionSnapshotBuilder.java` | 新建 |
| 6 | S39-E | `RuleExecutionFacade.java` | 改 |
| 7 | S39-E | `RuleExecutionTraceService.java` | 改 |
| 8 | S39-F | `RuleReplayRequest.java` | 改 |
| 9 | S39-F | `RuleReplayService.java` | 改 |
| 10 | S39-F | `RuleReplayAdminController.java` | 改 |
| 11 | S39-G | `RuleExecutionAdminController.java` | 改 |

---

## 执行依赖关系

```text
S39-A ──→ S39-B
S39-B ──→ S39-D
S39-C ──→ S39-D
S39-D ──→ S39-E
S39-E ──→ S39-F
S39-E ──→ S39-G
S39-B + S39-G ──→ S39-H
```

**建议顺序**
1. `S39-A + S39-B`
2. `S39-C + S39-D`
3. `S39-E`
4. `S39-F`
5. `S39-G + S39-H`

---

## 预期效果

| 项 | S38 后 | S39 后 |
|---|---|---|
| replay 输入 | 当前数据 + 原 version | **明确 current/snapshot 模式** |
| trace explain | 只能看 version/source | **能看 replay 使用的输入模式** |
| task explain | 只有 task summary | **能看任务来自哪个病/问题/规则** |
| history replay | 语义不完整 | **有最小快照支撑** |
| S40 批量补偿基础 | 不稳 | **可承接** |

---

## 验证

```bash
# 1. 编译
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q

# 2. 测试
cd /Users/qq.huang/COPY-practice/backend && mvn test -q

# 3. 启动 H2
cd /Users/qq.huang/COPY-practice/backend
mvn spring-boot:run -Dspring-boot.run.profiles=h2

# 4. 触发 runFull
TOKEN=$(curl -s -X POST http://127.0.0.1:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | jq -r '.data.accessToken')

curl -s -X POST \
  http://127.0.0.1:8080/api/v1/admin/pipeline/li_father/run-full \
  -H "Authorization: Bearer $TOKEN"

# 5. 查 trace
curl -s \
  "http://127.0.0.1:8080/api/v1/admin/rule-execution/traces?personaKey=li_father" \
  -H "Authorization: Bearer $TOKEN" | jq .

# 6. 查 snapshot
curl -s \
  "http://127.0.0.1:8080/api/v1/admin/rule-execution/traces/{traceId}/snapshot" \
  -H "Authorization: Bearer $TOKEN" | jq .

# 7. trace replay
curl -s -X POST \
  "http://127.0.0.1:8080/api/v1/admin/rule-execution/traces/{traceId}/replay" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"reason":"snapshot replay test","idempotencyKey":"snapshot-replay-001"}' | jq .
```

---

## Walk-through

| # | 检查项 | 预期 |
|---|---|---|
| 1 | `RUN_FULL` 后 snapshot 生成 | trace 对应一条 snapshot |
| 2 | trace detail | 有 `snapshotAvailable/snapshotId` |
| 3 | taskOrigins | 能看每条任务来自哪个病/问题/规则 |
| 4 | trace replay 默认 | 有 snapshot 时走 `SNAPSHOT` |
| 5 | persona replay 默认 | 走 `CURRENT_DATA` |
| 6 | snapshot 查询接口 | 返回最小输入摘要 |
| 7 | compile/test | 全绿 |

