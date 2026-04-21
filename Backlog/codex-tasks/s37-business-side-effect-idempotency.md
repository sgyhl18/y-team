# S37: Rule Execution P3 — 业务副作用幂等 + 补偿安全落地（修订版）

> **日期**: 2026-04-11 | **状态**: 待执行
> **类型**: 后端运行治理（高风险，涉及 replay 的业务副作用防重）
> **前置**: S36 完成（replay / compensation / 运行级幂等已落地）
> **目标**: 把 replay 从“请求级不重复执行”推进到“业务结果不重复落库”，避免重跑导致重复 gap、重复任务、重复派单。
> **核心原则**: S37 只解决 replay / compensation 下的高风险副作用重复写入；不清历史脏数据，不顺手重构全业务域幂等。

---

## Context

### S36 后的现状

系统已经具备：

- `RuleExecutionFacade`
- `RuleReplayService`
- `RuleExecutionTrace`
- `rule_execution_idempotency_lock`
- replay / compensation / trace 链查询
- `idempotencyKey` 级别运行防重

但仍有一个关键风险没有解决：

> **如果 replay 真正跑通规则执行链，业务副作用仍可能重复落库。**

高风险副作用先只收 3 类：

1. `gap_created`
2. `task_generated`
3. `dispatch_created`

---

## 芹芹审阅修订（必须落实）

1. **gap key 不把 `ruleVersion` 放进主键主体**
- 第一版 key：`personaKey + gapCode + dueDate`
- `ruleVersion` 只记录，不参与唯一业务键

2. **task 降级 key 不使用 `doctorKey`**
- 优先：`personaKey + taskType + dueDate + sourceGapInstanceId`
- 降级：`personaKey + taskType + dueDate + sourceType`

3. **dispatch key 补来源语义**
- 第一版 key：`gapInstanceId + assigneeKey + dispatchType + sourceAction`

4. **唯一约束只作用于幂等账本**
- 不直接加到业务表
- 不回填历史数据
- 不清洗历史重复数据

5. **真正收口点必须冻结**
- gap：`RuleEngineResultApplier.applyCareGapResult()`
- task：`RuleEngineResultApplier.applyTaskGenerationResult()`
- dispatch：`AdminCareGapService.dispatchGapToDoctor()/autoDispatchGapToDoctor()`

6. **duplicate 命中必须返回旧对象**
- `existingEntityId`
- `existingSourceTraceId`
- `businessKey`

---

## 核心设计

### 设计原则

1. **只在最终落库点做幂等**
- 不接 controller
- 不接 facade
- 只接最终 insert / save 点

2. **幂等账本独立于业务表**
- 用于 replay / compensation 的副作用去重
- 不替代业务主表

3. **命中 duplicate 不报错**
- 记录 `SKIPPED_DUPLICATE`
- replay 仍可视为成功或部分成功

4. **命中 duplicate 必须可解释**
- 跳过了什么
- 之前是哪个实体
- 来自哪次 trace

---

## 执行计划

---

### S37-A: 定义三类业务幂等键

#### 1. CareGap business key

```text
personaKey + gapCode + dueDate
```

`ruleVersion` 作为记录字段，不进入主键主体。

#### 2. Followup / Pathway Task business key

优先：

```text
personaKey + taskType + dueDate + sourceGapInstanceId
```

降级：

```text
personaKey + taskType + dueDate + sourceType
```

#### 3. Dispatch business key

```text
gapInstanceId + assigneeKey + dispatchType + sourceAction
```

---

### S37-B: Flyway V75 — 业务幂等账本

**新文件**:
`backend/src/main/resources/db/migration/V75__rule_business_idempotency.sql`

**新增表**
`rule_business_idempotency`

字段建议：

```sql
id
domain_type           -- CARE_GAP / FOLLOWUP_TASK / DISPATCH
business_key          -- 解释性幂等键
target_ref            -- personaKey / gap ref / other target
source_trace_id       -- 当前 replay / execution trace
source_rule_version
status                -- CREATED / SKIPPED_DUPLICATE / FAILED_AFTER_RESERVE
entity_type           -- CARE_GAP_INSTANCE / PROFILE_TASK / FOLLOWUP_TASK
entity_id
existing_source_trace_id
created_at
updated_at
```

**唯一约束**

```sql
UNIQUE(domain_type, business_key)
```

> 该约束只作用于幂等账本，不回填历史业务表，也不做历史重复清洗。

---

### S37-C: 新建 BusinessIdempotencyService

**新文件**
- `BusinessIdempotencyRecord.java`
- `BusinessIdempotencyRepository.java`
- `BusinessIdempotencyService.java`
- `BusinessIdempotencyDecision.java`

**职责**
- 构造三类业务幂等键
- 尝试占位
- duplicate 命中时返回已有实体信息
- 创建成功后回填 `entityType/entityId/status`
- 失败后标记 `FAILED_AFTER_RESERVE`

**返回对象**

```java
boolean duplicate;
String businessKey;
Long existingEntityId;
Long existingSourceTraceId;
String domainType;
```

---

### S37-D: Gap 最终写入点接幂等

**冻结写入点**
`RuleEngineResultApplier.applyCareGapResult()`

**行为**
1. 构造 gap business key：`personaKey + gapCode + dueDate`
2. `tryReserveGap(...)`
3. duplicate：
   - 不 insert
   - 标记 `SKIPPED_DUPLICATE`
4. create：
   - 正常 `save(instance)`
   - 回填 entityId

---

### S37-E: Task 最终写入点接幂等

**冻结写入点**
`RuleEngineResultApplier.applyTaskGenerationResult()`

**行为**
1. 仅对新建 task 路径做幂等检查
2. 构造 task business key：
   - 优先 `personaKey + taskType + dueDate + sourceGapInstanceId`
   - 降级 `personaKey + taskType + dueDate + sourceType`
3. duplicate：
   - 不新建
   - 保留已有任务
   - 标记 `SKIPPED_DUPLICATE_TASK`
4. create：
   - 正常 `save(task)`
   - 回填 entityId

---

### S37-F: Dispatch 最终写入点接幂等

**冻结写入点**
- `AdminCareGapService.dispatchGapToDoctor()`
- `AdminCareGapService.autoDispatchGapToDoctor()`

**行为**
1. 构造 dispatch key：
   - `gapInstanceId + assigneeKey + dispatchType + sourceAction`
2. duplicate：
   - 不重复创建 followup task / patient task
   - 返回已存在 `followupTaskId`
   - 标记 `SKIPPED_DUPLICATE_DISPATCH`
3. create：
   - 正常写 `FollowupTask` + `ProfileTask`
   - 回填 followup task id 作为主实体

---

### S37-G: Trace / Step 可视化增强

**改文件**
- `RuleExecutionTraceService.java`
- `RuleExecutionAdminController.java`

**增强**
- 新增 step 记录方法：
  - `stepSkippedDuplicate(...)`
- detail 返回可带：
  - `domainType`
  - `businessKey`
  - `entityId`
  - `existingSourceTraceId`

---

### S37-H: 幂等账本查询接口

**新增接口**

```http
GET /admin/rule-execution/idempotency?targetKey=li_father&domainType=CARE_GAP&sourceTraceId=1
```

**最小过滤**
- `targetKey`
- `domainType`
- `sourceTraceId`

---

## 本期明确不做

| 项 | 原因 |
|---|---|
| 直接给业务表加唯一索引 | 历史脏数据风险高 |
| 回填历史业务对象到幂等账本 | 本期不做历史治理 |
| 全业务域统一幂等 | 本期只收 replay 高风险链路 |
| KPI 周期重算业务幂等 | 单独 Sprint |
| snapshot 历史重放 | 仍不在本期 |

---

## 文件改动清单（建议）

| # | 任务 | 文件 | 新/改 |
|---|---|---|---|
| 1 | S37-B | `V75__rule_business_idempotency.sql` | 新建 |
| 2 | S37-C | `BusinessIdempotencyRecord.java` | 新建 |
| 3 | S37-C | `BusinessIdempotencyRepository.java` | 新建 |
| 4 | S37-C | `BusinessIdempotencyService.java` | 新建 |
| 5 | S37-C | `BusinessIdempotencyDecision.java` | 新建 |
| 6 | S37-D | `RuleEngineResultApplier.java` | 改 |
| 7 | S37-F | `AdminCareGapService.java` | 改 |
| 8 | S37-G | `RuleExecutionTraceService.java` | 改 |
| 9 | S37-H | `RuleExecutionAdminController.java` 或独立 controller | 改 |
| 10 | S37-A | `Backlog/codex-tasks/s37-business-side-effect-idempotency.md` | 新建 |

---

## 执行依赖关系

```text
S37-A (冻结业务键与落库点) ──→ S37-B (migration)
S37-B ──→ S37-C (service/repository)
S37-C ──→ S37-E (task)
S37-C ──→ S37-D (gap)
S37-C ──→ S37-F (dispatch)
S37-G/H 在 D/E/F 后补
```

**建议顺序**
1. `S37-A`
2. `S37-B + S37-C`
3. `S37-E`
4. `S37-D`
5. `S37-F`
6. `S37-G + S37-H`

---

## 预期效果

| 项 | S36 后 | S37 后 |
|---|---|---|
| replay 防重 | 请求级 | 业务结果级 |
| gap replay | 可能重复插入 | 可解释地跳过重复 |
| task replay | 可能重复生成 | 可解释地跳过重复 |
| dispatch replay | 可能重复派发 | 可解释地跳过重复 |

---

## 验证

```bash
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q
cd backend && mvn test -q

ADMIN_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | jq -r '.data.accessToken')

curl -s "http://localhost:8080/api/v1/admin/rule-execution/idempotency?targetKey=li_father" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq .
```

---

## Walk-through

| # | 检查项 | 预期 |
|---|---|---|
| 1 | replay 触发 gap 写入 | 首次创建成功 |
| 2 | 同业务结果 replay 再跑 | gap 不重复插入 |
| 3 | task replay 再跑 | 不重复新建任务 |
| 4 | dispatch replay 再跑 | 不重复派发 |
| 5 | trace / step | 有 `SKIPPED_DUPLICATE` |
| 6 | idempotency 查询 | 能看到 `businessKey / entityId / existingSourceTraceId` |

