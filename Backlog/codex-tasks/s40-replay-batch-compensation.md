# S40: Rule Execution P5 — 批量补偿 / Replay 队列 / 补偿状态跟踪

> **日期**: 2026-04-12 | **状态**: 待执行  
> **类型**: 后端运行治理（高风险，涉及批量 replay 和补偿编排）  
> **前置**: S39 完成  
> **目标**: 让规则执行从“单条 replay 可用”推进到“批量补偿可控、可跟踪、可停止”，形成最小运营级补偿能力。  
> **核心原则**: S40 不是做自动大规模重算平台，而是做一个受控的补偿队列骨架，先支持批量、再支持自动化。

---

## Context

### S39 后现状

系统已经具备：

- `RuleExecutionFacade`
- `rule_execution_trace / step`
- release / rollback
- replay / compensation
- 请求级幂等
- 业务副作用级幂等
- snapshot / replayDataMode
- 单 trace / 单 persona replay

但当前补偿能力仍然只适合人工单条处理：

1. **只能一条条重跑**
- `replayByPersona`
- `replayByTraceId`

2. **没有补偿批次概念**
- 无法回答：
  - 这次补偿涉及多少人
  - 成功多少
  - 失败多少
  - 还剩多少

3. **没有可停止/可重试的队列**
- 失败只能人工逐条再点
- 没有批量状态管理

4. **没有运营级进度视图**
- 现在有 trace，但没有 batch 视角

---

## 本期要解决的问题

1. **定义补偿批次**
- 一次批量 replay 要有 batch id
- 能查到批次状态和统计

2. **引入最小 replay 队列**
- 不需要 MQ
- 先用 DB 表 + 后台 worker

3. **支持两类批量入口**
- 按 persona 列表补偿
- 按失败 trace 列表补偿

4. **补齐运营状态**
- `PENDING / RUNNING / SUCCESS / FAILED / SKIPPED / CANCELLED`

5. **允许停止未执行项**
- 批量任务不能只能冲到底

---

## 芹芹审阅约束

1. **S40 不做自动全量补偿扫描**
- 不做“每天自动扫描所有失败 trace 并补偿”
- 先做手动发起的批量补偿

2. **S40 不引入外部消息队列**
- 第一版只用 DB 队列 + 定时 worker
- 保持可控

3. **批量补偿只支持 `RUN_FULL`**
- 不扩到全部 executionType

4. **补偿批次必须可停止**
- 即使不能终止已运行项，也要能阻止未开始项继续执行

5. **补偿执行继续复用 S36/S37/S39 的幂等和 snapshot 语义**
- 不另起一套执行逻辑

6. **任务必须绑定“临床问题/疾病”**
- batch item explain 必须至少返回：
  - `clinicalContextKey`
  - `diseaseCode`
  - `careGapCode`
  - `pathwayCode`
- 不允许只返回“补了哪个人”

7. **补偿必须有规则边界**
- `PERSONA_BATCH` 只能走当前 active version
- `TRACE_BATCH` 默认继承 source trace 的 version 和 replay data mode
- 第一版不开放任意 version override

8. **批量必须有限流**
- 一次 batch 最多 100 条
- worker 串行执行
- 同时只允许一个 `RUNNING` batch
- 同一 batch 内不允许重复 `targetKey`

---

## 核心设计

### Batch 层次

#### 1. `rule_replay_batch`
描述一次补偿批次

#### 2. `rule_replay_batch_item`
描述批次中的每一条 replay 项

#### 3. worker
定时捞取 `PENDING` item 串行执行

---

## 执行计划

### S40-A: Flyway V91 — Replay Batch 表

**新文件**:  
`backend/src/main/resources/db/migration/V91__rule_replay_batches.sql`

**新增表 1**
`rule_replay_batch`

建议字段：

```sql
id
batch_code               VARCHAR(64) NOT NULL
batch_type               VARCHAR(32) NOT NULL   -- PERSONA_BATCH / TRACE_BATCH
execution_type           VARCHAR(32) NOT NULL   -- RUN_FULL
replay_mode              VARCHAR(32) NOT NULL   -- MANUAL_REPLAY / TRACE_REPLAY / COMPENSATION_RETRY
replay_data_mode         VARCHAR(32) NOT NULL   -- CURRENT_DATA / SNAPSHOT
status                   VARCHAR(16) NOT NULL   -- PENDING / RUNNING / PARTIAL / SUCCESS / FAILED / CANCELLED
reason                   VARCHAR(300) NOT NULL
created_by               VARCHAR(64) NOT NULL
total_count              INT NOT NULL DEFAULT 0
success_count            INT NOT NULL DEFAULT 0
failed_count             INT NOT NULL DEFAULT 0
skipped_count            INT NOT NULL DEFAULT 0
cancelled_count          INT NOT NULL DEFAULT 0
created_at               DATETIME NOT NULL
started_at               DATETIME NULL
finished_at              DATETIME NULL
```

**新增表 2**
`rule_replay_batch_item`

```sql
id
batch_id                 BIGINT NOT NULL
target_key               VARCHAR(64) NOT NULL
source_trace_id          BIGINT NULL
execution_type           VARCHAR(32) NOT NULL   -- RUN_FULL
status                   VARCHAR(16) NOT NULL   -- PENDING / RUNNING / SUCCESS / FAILED / SKIPPED / CANCELLED
idempotency_key          VARCHAR(128) NOT NULL
rule_version_effective   VARCHAR(32) NULL
replay_data_mode         VARCHAR(32) NOT NULL
clinical_context_key     VARCHAR(64) NULL
disease_code             VARCHAR(32) NULL
care_gap_code            VARCHAR(64) NULL
pathway_code             VARCHAR(64) NULL
result_trace_id          BIGINT NULL
error_code               VARCHAR(64) NULL
error_message            VARCHAR(500) NULL
started_at               DATETIME NULL
finished_at              DATETIME NULL
created_at               DATETIME NOT NULL
```

**约束**
- `UNIQUE(batch_code)`
- `INDEX(batch_id, status)`
- `INDEX(source_trace_id)`
- `INDEX(target_key)`

---

### S40-B: Batch 实体 + Repository

**新目录**
`backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/batch/`

**新文件**
- `RuleReplayBatch.java`
- `RuleReplayBatchItem.java`
- `RuleReplayBatchRepository.java`
- `RuleReplayBatchItemRepository.java`

**最小查询能力**
- 按 batchId 查 items
- 查 `PENDING` item
- 查 `RUNNING` batch
- 查最近 batch 列表

---

### S40-C: 新建 BatchService

**新文件**
- `RuleReplayBatchService.java`

**职责**
- 创建 batch
- 初始化 items
- 更新 batch 汇总状态
- 取消 batch

**最小接口**

```java
public RuleReplayBatch createPersonaBatch(...)
public RuleReplayBatch createTraceBatch(...)
public void markBatchRunning(Long batchId)
public void markItemSuccess(...)
public void markItemFailed(...)
public void markItemSkipped(...)
public void cancelBatch(Long batchId)
public Map<String, Object> summarizeBatch(Long batchId)
```

---

### S40-D: Batch Worker

**新文件**
- `RuleReplayBatchWorker.java`

**方式**
- `@Scheduled(fixedDelay = ...)`
- 每次拉取有限数量 `PENDING` item
- 顺序执行，避免并发补偿把幂等链压爆

### 第一版规则
1. 批次 `CANCELLED`
- 不再执行未开始 item

2. item 执行前
- `PENDING -> RUNNING`

3. item 执行后
- 成功：`SUCCESS`
- 幂等跳过：`SKIPPED`
- 失败：`FAILED`

4. batch 汇总状态
- 全成功/跳过：`SUCCESS`
- 有失败但有成功：`PARTIAL`
- 全失败：`FAILED`

---

### S40-E: Replay 结果映射到 Batch Item

**改文件**
- `RuleReplayService.java`
- `RuleExecutionFacade.java`
- 或 `RuleReplayBatchWorker.java`

**目标**
让单条 replay 结果能回写到 `rule_replay_batch_item`

### 需要记录
- `resultTraceId`
- `ruleVersionEffective`
- `errorCode`
- `errorMessage`

---

### S40-F: Admin API — 创建批量补偿

**新文件**
- `RuleReplayBatchAdminController.java`

**新增接口**

#### 1. 按 persona 列表创建 batch
```http
POST /admin/rule-execution/replay-batches/personas
```

请求体：
```json
{
  "personaKeys": ["li_father", "li_mother"],
  "reason": "batch compensation after rule-engine recovery",
  "replayDataMode": "CURRENT_DATA"
}
```

#### 2. 按 trace 列表创建 batch
```http
POST /admin/rule-execution/replay-batches/traces
```

请求体：
```json
{
  "traceIds": [1, 2, 3],
  "reason": "retry failed traces"
}
```

#### 3. 取消 batch
```http
POST /admin/rule-execution/replay-batches/{batchId}/cancel
```

#### 4. 查询 batch 列表
```http
GET /admin/rule-execution/replay-batches
```

#### 5. 查询 batch detail
```http
GET /admin/rule-execution/replay-batches/{batchId}
```

---

### S40-G: Batch Detail Explain

**目标**
批次详情至少返回：

- batch 基本信息
- 汇总计数
- items 明细
- 每条 item 的：
  - `targetKey`
  - `sourceTraceId`
  - `status`
  - `resultTraceId`
  - `errorCode`
  - `replayDataMode`
  - `ruleVersionEffective`
  - `clinicalContextKey`
  - `diseaseCode`
  - `careGapCode`
  - `pathwayCode`

---

### S40-H: 安全边界

**第一版限制**
- 一次 batch 最多 100 条
- 只允许 `RUN_FULL`
- 只允许 admin 发起
- 不允许普通业务接口调用 batch replay

### 失败保护
- 同一时刻只跑一个 batch
- 避免高并发压垮 replay 链

---

## 本期明确不做

| 项 | 原因 |
|---|---|
| 自动全量失败扫描 | 风险过高 |
| 外部 MQ / 异步中间件 | 本期不需要 |
| executionType 全覆盖 | 先只做 `RUN_FULL` |
| 批量 KPI 重算 | 单独 Sprint |
| 批量 snapshot 真执行 | 当前引擎仍不支持 |
| 前端正式页面 | 先做 admin API |

---

## 文件改动清单

| # | 任务 | 文件 | 新/改 |
|---|---|---|---|
| 1 | S40-A | `V91__rule_replay_batches.sql` | 新建 |
| 2 | S40-B | `RuleReplayBatch.java` | 新建 |
| 3 | S40-B | `RuleReplayBatchItem.java` | 新建 |
| 4 | S40-B | `RuleReplayBatchRepository.java` | 新建 |
| 5 | S40-B | `RuleReplayBatchItemRepository.java` | 新建 |
| 6 | S40-C | `RuleReplayBatchService.java` | 新建 |
| 7 | S40-D | `RuleReplayBatchWorker.java` | 新建 |
| 8 | S40-E | `RuleReplayService.java` / 相关执行链 | 改 |
| 9 | S40-F | `RuleReplayBatchAdminController.java` | 新建 |

---

## 执行依赖关系

```text
S40-A ──→ S40-B
S40-B ──→ S40-C
S40-C ──→ S40-D
S40-C + S40-D ──→ S40-F
S40-E 依赖 S40-C + 现有 replay 链
S40-G 跟随 S40-F
```

**建议顺序**
1. `S40-A + S40-B`
2. `S40-C`
3. `S40-D`
4. `S40-E`
5. `S40-F + S40-G`
6. `S40-H` 收边界

---

## 预期效果

| 项 | S39 后 | S40 后 |
|---|---|---|
| replay | 单条可重跑 | **批量补偿可重跑** |
| 补偿状态 | 只能看单 trace | **可看 batch 维度** |
| 停止能力 | 无 | **可取消未执行项** |
| 运营视角 | trace explain | **batch explain + 进度统计** |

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

# 4. 创建 persona batch
curl -s -X POST \
  http://127.0.0.1:8080/api/v1/admin/rule-execution/replay-batches/personas \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "personaKeys":["li_father","li_mother"],
    "reason":"batch compensation test",
    "replayDataMode":"CURRENT_DATA"
  }' | jq .

# 5. 查询 batch detail
curl -s \
  http://127.0.0.1:8080/api/v1/admin/rule-execution/replay-batches/1 \
  -H "Authorization: Bearer $TOKEN" | jq .

# 6. 取消 batch
curl -s -X POST \
  http://127.0.0.1:8080/api/v1/admin/rule-execution/replay-batches/1/cancel \
  -H "Authorization: Bearer $TOKEN" | jq .
```

---

## Walk-through

| # | 检查项 | 预期 |
|---|---|---|
| 1 | 创建 persona batch | 返回 batchId / totalCount |
| 2 | worker 消费 item | item 状态从 `PENDING -> RUNNING -> SUCCESS/FAILED/SKIPPED` |
| 3 | batch 汇总 | 成功/失败/跳过计数正确 |
| 4 | 取消 batch | 未执行项变 `CANCELLED` |
| 5 | batch detail | 每条 item 有 `resultTraceId`、错误信息、临床问题字段 |
| 6 | compile/test | 全绿 |
