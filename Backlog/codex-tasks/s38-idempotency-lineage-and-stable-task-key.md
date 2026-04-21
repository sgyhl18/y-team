# S38: Rule Execution P4 — 幂等链路串联 + 稳定 Task 业务键 v2

> **日期**: 2026-04-12 | **状态**: 待执行  
> **类型**: 后端运行治理（中高风险，涉及 trace 串联与 task 幂等口径修正）  
> **前置**: S37 完成（业务副作用幂等账本已落地）  
> **目标**: 把 S37 的“能跳过重复副作用”推进到“能解释重复对象来自哪次执行”，并修正 task 幂等键目前依赖弱字段的问题。  
> **核心原则**: 幂等不只是防重，还要可追溯；task 业务键不能长期依赖临时字段拼接；幂等规则的演进必须可版本化。

---

## Context

### S37 后的现状

系统已经具备：

- `rule_execution_trace / step`
- `rule_business_idempotency`
- `RuleExecutionFacade`
- `BusinessIdempotencyService`
- gap / task / dispatch 三类副作用的最小防重
- duplicate 命中后返回已有 `entityId`

但还有三个明显缺口：

1. **duplicate 的来源 trace 没有串起来**
- 当前 `existingSourceTraceId` 在多数链路里仍是 `null`
- 运维只能看到“跳过了一个已存在对象”
- 但无法回答“这个对象是由哪次执行创建的”

2. **task 业务键仍基于弱字段降级**
- 目前 task key 受现有 payload 限制，部分场景只能用：
  - `generationSource`
  - `stageCode`
  - `careGapInstanceId`
- 这能暂时防重，但还不是稳定业务口径

3. **幂等规则本身没有版本控制**
- S37 的账本还没有 `key_version`
- 后续一旦调整 task key 口径，历史记录和新记录会混在一起
- replay / explain 会越来越难解释

### 这轮为什么必须做

S37 解决的是“别重复写”，但还没有完全解决：

- 已存在对象从哪来
- 这次 replay 为什么判定为 duplicate
- task 是否因为字段不稳定而被误判为 duplicate / not duplicate

如果这两件事不补，后面的：

- 批量补偿
- 运营排查
- 历史 explain
- snapshot replay

都会缺一层关键基础。

---

## 芹芹审阅约束（建议直接写进文档）

1. **S38 不扩新副作用域**
- 只补现有 `CARE_GAP / FOLLOWUP_TASK / DISPATCH`
- 不顺手把更多业务对象拉进来

2. **source trace 必须是“真实创建来源”**
- 不能为了补字段随便填当前 replay trace
- duplicate 命中时返回的 source trace 必须指向最初创建该对象的执行链，若没有就保持 `null`

3. **task 业务键先补稳定字段，不先做大重构**
- 先把真正缺的字段补到生成链路 DTO / payload
- 不先重构所有 task 引擎

4. **这轮不做历史回填**
- 历史已有 task / gap / dispatch 若没有 source trace，不补历史
- 只保证新写入数据从 S38 开始可追

5. **只改最终写入链路**
- 不能把 lineage 拼接逻辑放在 controller 层或 facade 外层
- 必须在最终创建对象时写入

6. **task 幂等键必须补临床语义锚点**
- 不能只靠 `taskType + dueDate + sourceType`
- 至少要能区分不同疾病/不同缺口/不同 episode 的同类任务

7. **核心业务表允许最小预留 `source_trace_id`**
- 本期只对核心对象预留，不做历史回填
- 先保证后续支付/KPI/审计不会永久依赖幂等账本

---

## 核心设计

### 设计原则

1. **“已存在对象”必须能回指创建它的 trace**
- 账本记录 duplicate 时，要返回 `existingEntityId + existingSourceTraceId`
- 如果对象本身没有 trace 关联，则优先从幂等账本取

2. **task 业务键必须转向稳定业务字段 + 临床语义锚点**
- 第一版目标字段：
  - `personaKey`
  - `taskType`
  - `dueDate`
  - `sourceType`
  - `sourceRuleCode` 或 `pathwayCode`
  - `clinicalContextKey`

3. **幂等键本身要版本化**
- S37 口径记为 `keyVersion = 1`
- S38 新 task 口径记为 `keyVersion = 2`
- 历史记录不回填，只在解释和 duplicate 判断时兼容

4. **新字段先补到生成 payload，再落到幂等键**
- 不用临时字符串长期兜底
- 临时降级逻辑只保留为 backward-compatible fallback

5. **lineage 以账本为主，但核心业务表最小预留 trace 引用**
- 本期不大规模给所有业务表加 trace 外键
- 只对核心对象预留 `source_trace_id`
- 幂等账本仍然是 lineage explain 主体

---

## 执行计划

---

### S38-A: 固定三类副作用的 lineage 口径

#### 1. CareGap

- source trace 来源：
  - 当前执行上下文中的 `traceId`
- duplicate 返回：
  - 取 `rule_business_idempotency.source_trace_id`

#### 2. Followup Task

- source trace 来源：
  - 任务首次创建时的当前执行 `traceId`
- duplicate 返回：
  - 先查幂等账本的 `source_trace_id`

#### 3. Dispatch

- source trace 来源：
  - 若来自 replay / execution 链，则取当前执行 `traceId`
  - 若来自纯手工派发且无执行 trace，则允许为 `null`
- duplicate 返回：
  - 取幂等账本原记录的 `source_trace_id`

### 说明

S38 第一版的规则很明确：

> **source trace 只记录“首次创建来源”，不记录“最近一次命中 duplicate 的请求”。**

---

### S38-B: Flyway V76 — 幂等账本版本化

**新文件**:  
`backend/src/main/resources/db/migration/V76__rule_business_idempotency_key_version.sql`

**目标**

给 `rule_business_idempotency` 增加幂等键版本控制。

**新增字段**

```sql
key_version INT NOT NULL DEFAULT 1
```

**唯一约束调整**

从：

```sql
UNIQUE(domain_type, business_key)
```

改为：

```sql
UNIQUE(domain_type, business_key, key_version)
```

### 说明

- 历史 S37 数据统一视为 `keyVersion = 1`
- S38 新 task 口径写入 `keyVersion = 2`
- gap / dispatch 暂维持 `keyVersion = 1`

---

### S38-C: Flyway V77 — 任务稳定字段 + 核心对象 source_trace 预留

**新文件**:  
`backend/src/main/resources/db/migration/V77__task_lineage_source_fields.sql`

**目标**

给当前任务生成链路补最小稳定字段，避免长期依赖临时降级 key。

**建议新增字段**

#### `profile_tasks`

```sql
due_date         DATE NULL
source_rule_code VARCHAR(64) NULL
clinical_context_key VARCHAR(64) NULL
pathway_code     VARCHAR(64) NULL
source_trace_id  BIGINT NULL
```

#### `care_gap_instances`

```sql
source_trace_id BIGINT NULL
```

#### `followup_tasks`

```sql
source_trace_id BIGINT NULL
```

### 说明

- S38 不改历史数据
- 新字段允许 `NULL`
- 从这轮开始，新生成任务尽量补齐

---

### S38-D: 任务生成 DTO / payload 扩字段

**改动候选文件**

- `PathwayAdminFacade.java`
- `RuleEngineResultApplier.java`
- task 生成相关 DTO / payload 类

**新增字段**

| 字段 | 含义 |
|---|---|
| `dueDate` | 任务应完成日期 |
| `sourceType` | `PATHWAY` / `CAREGAP` / `MANUAL` / `SYSTEM` |
| `sourceRuleCode` | 触发该任务的规则代码 |
| `pathwayCode` | 若来自 pathway，则记录 pathway code |
| `clinicalContextKey` | 疾病/缺口/episode 等临床语义锚点 |

### 要求

- 新字段必须贯穿到最终 insert 之前
- 不允许只出现在 facade 入参，不落到最终创建对象

---

### S38-E: BusinessIdempotencyService 串联 `existingSourceTraceId` + `keyVersion`

**改文件**

- `BusinessIdempotencyService.java`
- `BusinessIdempotencyDecision.java`

**目标**

duplicate 命中时，返回完整 lineage 信息：

```java
duplicate
businessKey
existingEntityId
existingSourceTraceId
domainType
keyVersion
```

### 行为

1. reserve 命中 duplicate：
- 从幂等账本直接取：
  - `entityId`
  - `sourceTraceId`
  - `keyVersion`

2. markCreated：
- 把当前创建成功时的 traceId 回填到账本

3. 历史无 sourceTraceId 的旧记录：
- 保持 `null`
- 不做自动回填

---

### S38-F: 最终写入链路补 source trace 回填

**固定收口点**

#### 1. gap 最终写入点
- `RuleEngineResultApplier.java`

#### 2. task 最终写入点
- `RuleEngineResultApplier.java`
- 如有单独 service 真正 insert，以最终 insert service 为准

#### 3. dispatch 最终写入点
- `AdminCareGapService.java`

### 要做的事

- 创建成功后：
  - 回填 `rule_business_idempotency.source_trace_id = 当前 traceId`
  - 同步写入核心对象的 `source_trace_id`
- duplicate 返回时：
  - 把 `existingSourceTraceId` 返回给调用方

---

### S38-G: task 幂等键切换到稳定口径 v2

**改文件**

- `BusinessIdempotencyService.java`
- task 生成链路相关类

### 第一版目标键（v2）

优先使用：

```text
personaKey + taskType + dueDate + sourceType + sourceRuleCode + clinicalContextKey
```

若 `sourceRuleCode` 为空但来自 pathway：

```text
personaKey + taskType + dueDate + sourceType + pathwayCode + clinicalContextKey
```

其中：

```text
clinicalContextKey =
  careGapCode
  或 diseaseCode
  或 episodeId
  或 pathwayCode
```

若仍缺字段，再退回旧降级逻辑，但必须打 `MONITOR warn`，并仍使用 `keyVersion = 2`。

### 说明

S38 的目标不是完全消灭 fallback，而是：

> **把 task 幂等键从“默认依赖弱字段”改成“默认依赖稳定字段，弱字段只做最后 fallback”。**

---

### S38-H: Replay / Dispatch API 返回 lineage

**改文件**

- `RuleReplayAdminController.java`
- `AdminCareGapService.java`
- 如有相关 response DTO，一并修改

### 返回增强

重复命中时，除了：

- `skipped=true`
- `reason=SKIPPED_DUPLICATE`
- `businessKey`

还应返回：

- `existingSourceTraceId`
- `existingEntityId`
- `keyVersion`

### 目的

让 admin / 运维不需要再手动二次查账本，接口就能直接解释：

“这次为什么被跳过，以及原对象来自哪里。”

---

### S38-I: Admin 只读查询增强

**改文件**

- `BusinessIdempotencyAdminController.java`

### 新增 / 增强能力

支持过滤：

```http
GET /admin/rule-execution/idempotency?targetKey=li_father&domainType=FOLLOWUP_TASK
GET /admin/rule-execution/idempotency?sourceTraceId=123
```

### 返回字段增强

- `sourceTraceId`
- `entityId`
- `entityType`
- `sourceRuleVersion`
- `keyVersion`
- `status`

如可低成本实现，再加：

- `replaySourceTraceId`
- `executionType`

但不是本期硬要求。

---

## 本期明确不做

| 项 | 原因 |
|---|---|
| 历史数据 source trace 回填 | 风险高，且不是本期目标 |
| 全业务表统一 trace 外键 | 范围过大，本期只预留核心对象 |
| snapshot 历史重放 | 放到后续 Sprint |
| KPI 周期级 lineage | 另起 Sprint |
| 自动修复 task 旧弱键数据 | 不在本期 |
| 所有手工业务操作统一纳入 rule trace | 范围过大 |

---

## 文件改动清单（建议）

| # | 任务 | 文件 | 新/改 |
|---|---|---|---|
| 1 | S38-B | `V76__rule_business_idempotency_key_version.sql` | 新建 |
| 2 | S38-C | `V77__task_lineage_source_fields.sql` | 新建 |
| 3 | S38-D | task 生成 DTO / payload 类 | 改 |
| 4 | S38-E | `BusinessIdempotencyService.java` | 改 |
| 5 | S38-E | `BusinessIdempotencyDecision.java` | 改 |
| 6 | S38-F | `RuleEngineResultApplier.java` | 改 |
| 7 | S38-F/H | `AdminCareGapService.java` | 改 |
| 8 | S38-G | task 生成 service / helper | 改 |
| 9 | S38-I | `BusinessIdempotencyAdminController.java` | 改 |
| 10 | S38-C/F | `ProfileTask.java` / `CareGapInstance.java` / `FollowupTask.java` | 改 |

---

## 执行依赖关系

```text
S38-A (lineage 口径冻结) ──→ S38-E / S38-F
S38-B (key_version migration) ──→ S38-E / S38-G
S38-C (任务/核心对象字段 migration) ──→ S38-D / S38-F / S38-G
S38-D (payload 扩字段) ──→ S38-G
S38-E (decision/sourceTrace/keyVersion 回填) ──→ S38-F / S38-H / S38-I
S38-F (最终写入点接回填) ──→ S38-H
S38-I 独立，可在 E 后做
```

**建议顺序**

1. `S38-A`
2. `S38-B`
3. `S38-C`
4. `S38-D`
5. `S38-E`
6. `S38-F`
7. `S38-G`
8. `S38-H + S38-I`

---

## 预期效果

| 项 | S37 后 | S38 后 |
|---|---|---|
| duplicate explain | 只知道已有 `entityId` | **知道原对象来自哪次 trace** |
| task 幂等键 | 默认依赖弱字段降级 | **默认依赖稳定业务字段 + clinicalContextKey** |
| 幂等规则演进 | 无版本控制 | **有 `keyVersion`** |
| admin 排查 | 需查多处接口 | **账本/API 可直接解释 lineage** |
| replay explain | 只能说“跳过重复” | **能说清“跳过的是哪次执行创建的对象”** |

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

# 5. 重复派发，检查 lineage
curl -s -X POST \
  "http://localhost:8080/api/v1/admin/caregap/instances/1/dispatch" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"doctorKey":"doc_main","reason":"lineage verify"}' | jq .

curl -s -X POST \
  "http://localhost:8080/api/v1/admin/caregap/instances/1/dispatch" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"doctorKey":"doc_main","reason":"lineage verify duplicate"}' | jq .

# 6. 查幂等账本
curl -s \
  "http://localhost:8080/api/v1/admin/rule-execution/idempotency?targetKey=li_father&domainType=DISPATCH" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq .
```

---

## Walk-through

| # | 检查项 | 预期 |
|---|---|---|
| 1 | dispatch duplicate 返回 | 带 `existingEntityId` + `existingSourceTraceId` |
| 2 | task duplicate 命中 | 默认走稳定字段业务键 + `clinicalContextKey` |
| 3 | 历史无 source trace 记录 | 仍可运行，但 `existingSourceTraceId=null` |
| 4 | 幂等账本查询 | 能按 `targetKey/domainType/sourceTraceId` 过滤 |
| 5 | 新建副作用对象 | 账本回填真实 `sourceTraceId` |
| 6 | 新建 task/gap/dispatch | 核心表写入 `source_trace_id` |
| 7 | compile/test | 全绿 |

---

## 一句话给团队

> **S38 不是再加一层幂等，而是把“这个重复对象是谁在什么时候创建的”讲清楚，并把 task 幂等键从临时拼接拉回稳定业务语义，同时给幂等规则本身加上演进版本。**
