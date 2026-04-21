# S34: Rule Execution P0 — 统一执行门面 + Trace 骨架（修订版）

> **日期**: 2026-04-11 | **状态**: 待执行  
> **类型**: 后端架构收口（中高风险，涉及执行链路归口 + 新表）  
> **前置**: S33 完成  
> **目标**: 不先拆新仓，但先把散落在 `COPY-practice` 里的规则执行入口收口成统一执行边界，并补最小可追踪能力，为后续规则发布/回滚/重跑打基础。

---

## Context

### 当前现状

`COPY-practice` 内已经存在“局部执行能力”，但还不是正式的运行时规则执行层：

- `PipelineController.runFull()`
- `CfeAdminFacade`
- `PathwayAdminFacade.assignPathways()/generateTasks()`
- `CareGapActionService.reEvaluateGapAfterTaskCompletion()`
- `AdminCareGapService.evaluateAllViaRemote()`
- `RuleEngineClient`
- `RemoteRuleEngineClient`
- `RuleEngineRequestContextFactory`
- `RuleEngineResultApplier`

这些能力已经能跑，但还存在 4 个问题：

1. **执行入口分散**
- Controller / Facade / Service 各自直连 `ruleEngineClient`
- 没有统一执行门面

2. **没有统一 trace**
- 谁发起
- 跑了哪些步骤
- 哪一步失败
- 用了哪个 `ruleVersion`

3. **没有 replay / compensation 抓手**
- 后续想做“单人重跑”“补偿执行”，现在没有统一入口

4. **版本只是 request context 里的字符串**
- 还不是正式的运行时版本骨架

---

## 核心设计

### 设计原则

1. **先明确执行边界，不先拆独立服务**
- S34 不新建独立 `rule-execution-service` 仓库
- 先在 `COPY-practice` 内部形成逻辑独立层

2. **先收口 4 个核心动作**
- `RUN_FULL`
- `CFE_EVAL`
- `CAREGAP_EVAL`
- `PATHWAY_ASSIGN`

3. **先做 trace，不急着做完整发布链**
- S34 只解决“能统一执行、能留痕、能解释失败”
- 发布审批/灰度/回滚放到后续 Sprint

4. **先做统一执行请求规范**
- 不能继续只依赖弱 `context`
- 必须新增 `RuleExecutionRequest`

```java
public record RuleExecutionRequest(
    String targetKey,
    String ruleVersion,
    String operator,
    String triggerSource,
    String requestId,
    String traceId,
    int timeoutMs
) {}
```

5. **先定义 step failure policy**
- `CFE` / `STRAT` 失败 → **终止**
- `CAREGAP` / `PATHWAY` / `TASKS` 失败 → **允许继续，trace 标 PARTIAL**

6. **执行归口必须渐进推进**
- 第一版只归口 `PipelineController.runFull`
- 后续再迁 `CFE → CareGap → Pathway`

---

## 执行计划

---

### S34-A: 新建统一执行门面 `RuleExecutionFacade`

**新文件**:  
`backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionFacade.java`

**职责**:
- 统一封装 `RuleEngineClient + RuleEngineResultApplier`
- 统一管理 trace 生命周期
- 统一定义 step failure policy
- 第一版先支持：
  - `runFull(RuleExecutionRequest request)`

**第一版约束**:
- 只负责“执行 + 记录 trace + 应用结果”
- 不负责规则发布/回滚
- 不负责 KPI 计算

**关键行为**:
- 远端 `runFull` 成功后，按步骤处理：
  - `CFE`
  - `STRAT`
  - `CAREGAP`
  - `PATHWAY`
  - `TASKS`
- `CAREGAP/PATHWAY/TASKS` 使用 `RuleEngineResultApplier` 逐步落地
- 软失败允许继续并标记 `PARTIAL`

---

### S34-B: Flyway V72 — 执行轨迹表

**新文件**:  
`backend/src/main/resources/db/migration/V72__rule_execution_trace.sql`

**新增 2 张表**

#### 1. `rule_execution_trace`

```sql
CREATE TABLE rule_execution_trace (
    id                   BIGINT AUTO_INCREMENT PRIMARY KEY,
    request_id           VARCHAR(64) NOT NULL,
    trace_id             VARCHAR(64) NOT NULL,
    execution_type       VARCHAR(32) NOT NULL,
    target_key           VARCHAR(64) NOT NULL,
    rule_version         VARCHAR(32),
    operator             VARCHAR(64),
    trigger_source       VARCHAR(32),
    request_payload_json TEXT,
    status               VARCHAR(16) NOT NULL,
    started_at           DATETIME NOT NULL,
    finished_at          DATETIME,
    duration_ms          BIGINT,
    error_code           VARCHAR(64),
    error_message        VARCHAR(500),
    KEY idx_rule_exec_target_started (target_key, started_at),
    KEY idx_rule_exec_request_id (request_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

#### 2. `rule_execution_step`

```sql
CREATE TABLE rule_execution_step (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    trace_id_ref  BIGINT NOT NULL,
    step_code     VARCHAR(32) NOT NULL,
    status        VARCHAR(16) NOT NULL,
    input_json    TEXT,
    output_json   TEXT,
    error_message VARCHAR(500),
    created_at    DATETIME NOT NULL,
    FOREIGN KEY (trace_id_ref) REFERENCES rule_execution_trace(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

**说明**:
- `request_payload_json` 只保存“执行请求快照”，不保存完整临床输入快照
- 未来 replay 如需完整输入快照，后续单独引入 snapshot 机制

---

### S34-C: JPA 实体 + Repository

**新文件**（建议 8 个）：

`backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/`

| 文件 | 职责 |
|---|---|
| `RuleExecutionRequest.java` | 统一执行请求对象 |
| `RuleExecutionType.java` | 执行类型枚举 |
| `RuleExecutionStatus.java` | 状态枚举 |
| `RuleExecutionStepCode.java` | step 枚举 |
| `RuleExecutionTrace.java` | `rule_execution_trace` 实体 |
| `RuleExecutionTraceRepository.java` | trace 查询 |
| `RuleExecutionStep.java` | `rule_execution_step` 实体 |
| `RuleExecutionStepRepository.java` | step 查询 |

**最小查询能力**：
- `findByRequestId(...)`
- `findByTargetKeyOrderByStartedAtDesc(...)`
- `findByTraceIdRefOrderByIdAsc(...)`

---

### S34-D: 新建 `RuleExecutionTraceService`

**新文件**:  
`backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionTraceService.java`

**职责**:
- 创建 trace 主记录
- 写 step
- 标记成功 / 失败 / 部分成功
- 统一计算 duration

**接口草案**:

```java
public RuleExecutionTrace start(RuleExecutionType type, RuleExecutionRequest request)

public void stepSuccess(Long traceId, RuleExecutionStepCode stepCode, Object input, Object output)

public void stepFailed(Long traceId, RuleExecutionStepCode stepCode, Object input, String errorMessage)

public void finishSuccess(Long traceId)

public void finishPartial(Long traceId, String errorMessage)

public void finishFailed(Long traceId, String errorCode, String errorMessage)
```

---

### S34-E: 单入口试点归口（只接 `PipelineController.runFull`）

**改动文件**:

| 文件 | 改动 |
|---|---|
| `backend/.../pipeline/PipelineController.java` | `runFull()` 改调 facade |

**本期明确不改**:
- `CfeAdminFacade`
- `CareGapActionService`
- `AdminCareGapService`
- `PathwayAdminFacade`

> 这些入口放到 S34 后续子任务再逐个迁，避免一次性改动引入行为漂移。

---

### S34-F: 新增最小管理端只读接口（Trace 查看）

**新文件**:  
`backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionAdminController.java`

**新增 2 个接口**:

```java
GET /admin/rule-execution/traces?personaKey=li_father
```
返回该居民最近执行记录

```java
GET /admin/rule-execution/traces/{id}
```
返回 trace 主记录 + step 明细

**目的**:
- 不是给正式前端页面用
- 是给调试、验证、后续运营化打基础

---

### S34-G: 错误语义统一

**第一版错误码白名单**:
- `RULE_ENGINE_UNAVAILABLE`
- `RULE_ENGINE_TIMEOUT`
- `RULE_ENGINE_AUTH_FAILED`
- `RULE_ENGINE_UPSTREAM_4XX`
- `RULE_ENGINE_UPSTREAM_5XX`
- `RULE_ENGINE_RESULT_APPLY_FAILED`
- `RULE_ENGINE_RESULT_INVALID`

**失败语义**:

| step | 失败策略 |
|---|---|
| `CFE` | 终止 |
| `STRAT` | 终止 |
| `CAREGAP` | 继续，trace=`PARTIAL` |
| `PATHWAY` | 继续，trace=`PARTIAL` |
| `TASKS` | 继续，trace=`PARTIAL` |

---

## 本期明确不做

| 项 | 原因 |
|---|---|
| 独立新仓 `rule-execution-service` | 过早拆分，先收口边界 |
| 治理台发布 UI | S34 不碰 `HGI-RuleEngine` 前端 |
| 规则包正式发布链 | 放到 S35 |
| 回滚机制 | 放到 S35 |
| replay / compensation 接口 | 放到 S36 |
| KPI 统一纳入执行门面 | KPI 里有大量聚合逻辑，先不混入 |
| business audit event 表 | 放到后续 Sprint，S34 只做 execution trace |
| 一次性迁全部执行入口 | 风险过大，S34 只试点 `runFull` |

---

## 文件改动清单

| # | 任务 | 文件 | 新/改 |
|---|---|---|---|
| 1 | S34-A | `RuleExecutionFacade.java` | 新建 |
| 2 | S34-B | `V72__rule_execution_trace.sql` | 新建 |
| 3 | S34-C | `RuleExecutionRequest.java` | 新建 |
| 4 | S34-C | `RuleExecutionType.java` | 新建 |
| 5 | S34-C | `RuleExecutionStatus.java` | 新建 |
| 6 | S34-C | `RuleExecutionStepCode.java` | 新建 |
| 7 | S34-C | `RuleExecutionTrace.java` | 新建 |
| 8 | S34-C | `RuleExecutionTraceRepository.java` | 新建 |
| 9 | S34-C | `RuleExecutionStep.java` | 新建 |
| 10 | S34-C | `RuleExecutionStepRepository.java` | 新建 |
| 11 | S34-D | `RuleExecutionTraceService.java` | 新建 |
| 12 | S34-E | `PipelineController.java` | 改 |
| 13 | S34-F | `RuleExecutionAdminController.java` | 新建 |

---

## 执行依赖关系

```text
S34-B (migration) ──→ S34-C (实体/仓库)
                   └─→ S34-D (trace service)
S34-A (execution facade) ──→ S34-E (单入口归口)
S34-D (trace service) ──→ S34-A (facade)
S34-F (admin trace API) ──→ S34-C + S34-D
```

**建议顺序**:
1. `S34-B + S34-C`
2. `S34-D`
3. `S34-A`
4. `S34-E`
5. `S34-F`

---

## 预期效果

| 项 | S33 后 | S34 后 |
|---|---|---|
| 规则执行入口 | 分散在多个 Facade/Service | **统一门面（单入口试点）** |
| 执行 request 规范 | 只有弱 context | **RuleExecutionRequest** |
| 执行 trace | 无 | **有主记录 + step 明细** |
| ruleVersion 留痕 | context 内临时字符串 | **持久化到 trace** |
| 失败解释 | 日志分散 | **trace 可查失败点** |
| 后续 replay/补偿 | 无统一抓手 | **具备基础** |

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

# 4. 触发 pipeline
ADMIN_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | jq -r '.data.accessToken')

curl -s -X POST \
  http://localhost:8080/api/v1/admin/pipeline/li_father/run-full \
  -H "Authorization: Bearer $ADMIN_TOKEN"

# 5. 查看 trace
curl -s \
  "http://localhost:8080/api/v1/admin/rule-execution/traces?personaKey=li_father" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq .

# 6. 查看单次明细
TRACE_ID=<上一步返回的id>
curl -s \
  "http://localhost:8080/api/v1/admin/rule-execution/traces/$TRACE_ID" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq .
```

---

## Walk-through

| # | 检查项 | 预期 |
|---|---|---|
| 1 | `runFull` 仍能执行 | 返回与原契约兼容 |
| 2 | trace 主记录生成 | `execution_type=RUN_FULL` |
| 3 | `request_payload_json` 有值 | 至少包含 `targetKey/ruleVersion/operator/triggerSource/requestId` |
| 4 | step 记录生成 | 至少有 `CFE/STRAT/CAREGAP/PATHWAY/TASKS` |
| 5 | `CAREGAP/PATHWAY/TASKS` 软失败 | trace = `PARTIAL` |
| 6 | `CFE/STRAT` 失败 | trace = `FAILED` 且执行终止 |
| 7 | admin trace 接口 | 可按 persona 查最近执行记录 |

