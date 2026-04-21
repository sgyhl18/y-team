# S36: Rule Execution P2 — Replay / Compensation / 幂等防重（修订版）

> **日期**: 2026-04-11 | **状态**: 待执行
> **类型**: 后端运行治理（中高风险，涉及重跑入口、补偿语义、幂等）
> **前置**: S35 完成（正式 version / release / rollback 已落地）
> **目标**: 让规则执行从“有版本、有发布、有回滚”推进到“可重跑、可补偿、可防重”，形成生产可运维的最小闭环。
> **核心原则**: replay 不是“再跑一次”，而是“按明确版本和请求语义重新执行，并保证不重复写脏结果”。

---

## Context

### S35 后的现状

系统已经具备：

- `RuleExecutionFacade`
- `RuleExecutionTraceService`
- `RuleExecutionRequest`
- `rule_execution_trace / step`
- `rule_package / version / active_release / release_record`
- `RuleVersionResolver`
- release / rollback API
- `runFull` 已能带正式 `ruleVersion` 留痕

但仍然缺 4 个关键生产能力：

1. **失败后无法补偿**
- trace 能看到失败
- 但不能从系统里直接补跑

2. **数据补录后无法重算**
- 患者补了数据、版本切了新规则
- 目前没有“重跑入口”

3. **没有防重语义**
- 同一请求、同一人、同一版本重复执行
- 可能重复派单、重复 gap 动作、重复任务生成

4. **没有 replay 审计链**
- 目前只能看“原始执行”
- 看不到“这是一次 replay/compensation 触发”

---

## 芹芹审阅修订（必须落实）

1. **第一版 replay 只支持 `RUN_FULL`**
- 不覆盖 `CFE_EVAL / CAREGAP_EVAL / PATHWAY_ASSIGN`

2. **Replay 触发源必须留痕**
- `MANUAL_REPLAY`
- `TRACE_REPLAY`
- `COMPENSATION_RETRY`

3. **`TRACE_REPLAY` 第一版只继承原 version，不继承原始数据快照**
- replay 仍使用当前数据库实时数据执行
- 不保证重现历史结果

4. **`RUNNING` 状态必须成为正式语义**
- `RUNNING / SUCCESS / PARTIAL / FAILED`

5. **幂等主锚点是 `idempotencyKey`**
- `requestId` 只做链路追踪，不做主防重锚点

6. **Replay 不是普通业务入口**
- `reason` 必填
- 普通业务路径不允许显式绕过 active version

---

## 核心设计

### 设计原则

1. **Replay 必须带来源**
- 从 persona 重跑
- 从 trace 重放
- 从 admin 手动补偿

2. **Replay 必须带版本**
- `MANUAL_REPLAY` 默认使用当前 active version
- `TRACE_REPLAY` 默认沿用原 trace version
- `COMPENSATION_RETRY` 默认沿用失败 trace version

3. **先做运行级防重**
- 先保证 replay 请求不会重复执行
- 不在本期覆盖全部业务副作用唯一性

4. **第一版只做 `RUN_FULL`**
- 范围收紧，避免把 replay 做成“全动作模糊入口”

---

## 执行计划

---

### S36-A: Flyway V74 — Replay / 幂等元数据

**新文件**:  
`backend/src/main/resources/db/migration/V74__rule_execution_replay.sql`

**扩展 `rule_execution_trace`**

新增字段：

```sql
replay_source_trace_id BIGINT NULL
replay_mode            VARCHAR(32) NULL
idempotency_key        VARCHAR(128) NULL
```

新增索引：
- `idx_rule_execution_trace_replay_source`
- `idx_rule_execution_trace_idempotency_key`

**新增幂等锁表**

`rule_execution_idempotency_lock`

字段：

```sql
id
idempotency_key
replay_mode
target_key
request_id
trace_id
status
created_at
updated_at
```

**约束**

```sql
UNIQUE(idempotency_key, replay_mode, target_key)
```

> 第一版不对 `trace` 主表直接做唯一键，而是通过 lock 表提升防重强度，避免竞态导致双 replay。

---

### S36-B: Replay 请求模型

**新文件**:  
`backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleReplayRequest.java`

字段建议：

```java
String targetKey;
String replayMode;           // MANUAL_REPLAY / TRACE_REPLAY / COMPENSATION_RETRY
Long sourceTraceId;          // 可为空
String ruleVersionOverride;  // 可为空，仅 debug/admin 可用
String operator;
String reason;               // 必填
String requestId;
String idempotencyKey;       // 主幂等锚点，必填
int timeoutMs;               // 预留字段，第一版可不完全生效
```

---

### S36-C: Trace / Lock 实体与 Repository

**新文件**
- `RuleExecutionIdempotencyLock.java`
- `RuleExecutionIdempotencyLockRepository.java`

**改文件**
- `RuleExecutionTrace.java`
- `RuleExecutionTraceRepository.java`
- `RuleExecutionTraceService.java`

**新增能力**
- `startReplay(...)`
- `findTopByRequestIdOrderByStartedAtDesc(...)`
- `findTopByIdempotencyKeyOrderByStartedAtDesc(...)`
- `findByReplaySourceTraceIdOrderByStartedAtDesc(...)`

---

### S36-D: Trace 查询增强（提前做，便于调试）

**改文件**:  
`backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionAdminController.java`

增强项：
- trace detail 返回：
  - `replaySourceTraceId`
  - `replayMode`
  - `idempotencyKey`

新增接口：

```http
GET /admin/rule-execution/traces/{id}/replays
```

返回：
- `sourceTrace`
- `replayCount`
- `replays`

---

### S36-E: RuleExecutionFacade 增加 `replayRunFull`

**改文件**:  
`backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionFacade.java`

新增方法：

```java
public Map<String, Object> replayRunFull(RuleReplayRequest request)
```

**约束**
- 第一版只支持 `RUN_FULL`
- replay trace 必须带：
  - `replayMode`
  - `sourceTraceId`
  - `idempotencyKey`

**幂等规则（修订版）**

### 主锚点：`idempotencyKey`

同 `(idempotencyKey, replayMode, targetKey)`：
- `RUNNING / SUCCESS / PARTIAL` → 拒绝
- `FAILED` → 允许重试

### `requestId`
- 只做链路追踪
- 不作为主幂等锚点

---

### S36-F: RuleReplayService

**新文件**:  
`backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleReplayService.java`

职责：
- 从 persona 构造 replay 请求
- 从历史 trace 构造 replay 请求
- 获取并维护幂等锁
- 执行 replay 后更新锁状态

最小接口：

```java
public Map<String, Object> replayByPersona(String targetKey, String operator, String reason, String idempotencyKey)
public Map<String, Object> replayByTraceId(Long traceId, String operator, String reason, String idempotencyKey)
```

### 明确语义

#### `replayByPersona`
- `replayMode = MANUAL_REPLAY`
- 默认使用当前 active version

#### `replayByTraceId`
- `replayMode = TRACE_REPLAY`
- 默认继承原 `trace.ruleVersion`
- **仍使用当前数据库实时数据，不使用历史快照**

---

### S36-G: Admin API — Replay / Compensation

**新文件**:  
`backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleReplayAdminController.java`

新增接口：

#### 1. 单 persona replay
```http
POST /admin/rule-execution/personas/{personaKey}/replay
```

#### 2. 指定 trace replay
```http
POST /admin/rule-execution/traces/{traceId}/replay
```

**请求要求**
- `reason` 必填
- `idempotencyKey` 必填

**冲突语义**
- 幂等冲突返回 `409`
- 错误码：`RULE_EXECUTION_DUPLICATE_REQUEST`

---

## 本期明确不做

| 项 | 原因 |
|---|---|
| 全业务副作用幂等（gap/task/dispatch 全域唯一） | 本期先做运行级防重 |
| KPI 周期重跑纳入统一 replay | KPI 聚合特性较强，后续单独接 |
| 自动补偿队列 | 本期先做手动 replay / compensation |
| 治理台 replay UI | 先做 admin API |
| snapshot 全量持久化 | 后续单独设计 snapshot 表或引用机制 |

---

## 文件改动清单

| # | 任务 | 文件 | 新/改 |
|---|---|---|---|
| 1 | S36-A | `V74__rule_execution_replay.sql` | 新建 |
| 2 | S36-B | `RuleReplayRequest.java` | 新建 |
| 3 | S36-C | `RuleExecutionIdempotencyLock.java` | 新建 |
| 4 | S36-C | `RuleExecutionIdempotencyLockRepository.java` | 新建 |
| 5 | S36-C | `RuleExecutionTrace.java` | 改 |
| 6 | S36-C | `RuleExecutionTraceRepository.java` | 改 |
| 7 | S36-C | `RuleExecutionTraceService.java` | 改 |
| 8 | S36-D | `RuleExecutionAdminController.java` | 改 |
| 9 | S36-E | `RuleExecutionFacade.java` | 改 |
| 10 | S36-F | `RuleReplayService.java` | 新建 |
| 11 | S36-G | `RuleReplayAdminController.java` | 新建 |

---

## 执行依赖关系

```text
S36-A (migration) ──→ S36-C (trace/lock 实体与 repository)
S36-B ──→ S36-E (facade replay)
S36-C ──→ S36-D (trace 查询增强)
S36-C + S36-D ──→ S36-F (replay service)
S36-E + S36-F ──→ S36-G (admin replay API)
```

**建议顺序**
1. `S36-A`
2. `S36-B + S36-C`
3. `S36-D`
4. `S36-E`
5. `S36-F`
6. `S36-G`

---

## 预期效果

| 项 | S35 后 | S36 后 |
|---|---|---|
| 规则执行 | 有版本、有发布、有回滚 | **可 replay / compensation** |
| trace | 能看原始执行 | **能看 replay 链** |
| 幂等 | 无 | **有运行级防重 + lock 表** |
| 补偿 | 手工改库/手工重触发 | **有正式 admin API** |

---

## 验证

```bash
# 1. 编译
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q

# 2. 测试
cd /Users/qq.huang/COPY-practice/backend && mvn test -q

# 3. 启动 H2
cd /Users/qq.huang/COPY-practice/backend
mvn spring-boot:run -Dspring-boot.run.profiles=h2 &
sleep 8

# 4. 登录管理员
ADMIN_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | jq -r '.data.accessToken')

# 5. 单人 replay
curl -s -X POST \
  "http://localhost:8080/api/v1/admin/rule-execution/personas/li_father/replay" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"reason":"manual retry","idempotencyKey":"replay-li_father-001"}' | jq .

# 6. trace replay
curl -s -X POST \
  "http://localhost:8080/api/v1/admin/rule-execution/traces/1/replay" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"reason":"retry failed trace","idempotencyKey":"trace-replay-001"}' | jq .

# 7. 查询 replay 链
curl -s \
  "http://localhost:8080/api/v1/admin/rule-execution/traces/1/replays" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq .
```

---

## Walk-through

| # | 检查项 | 预期 |
|---|---|---|
| 1 | persona replay 可调用 | 返回新 trace / replayMode |
| 2 | trace replay 可调用 | 新 trace 继承原 version |
| 3 | replay trace | `replaySourceTraceId` 正确 |
| 4 | 同 `idempotencyKey` 重复请求 | 返回 `409` |
| 5 | `FAILED` trace 可重放 | PASS |
| 6 | trace detail | 能看 replay 元数据 |
| 7 | replay 查询 | 返回 source trace + replayCount + replays |
| 8 | compile/test | 全绿 |
