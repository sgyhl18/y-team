# S41: Rule Execution P6 — Release Scope / 生效范围 / 版本边界收紧

> **日期**: 2026-04-12 | **状态**: 待执行  
> **类型**: 后端运行治理（高风险，涉及版本命中与发布边界）  
> **前置**: S40 完成  
> **目标**: 把规则执行从“有版本、有批量补偿”推进到“版本在什么范围生效、谁能命中哪个版本、补偿是否允许跨范围执行”都可控，补齐试点上线前最关键的 scope 治理。  
> **核心原则**: S41 不做复杂治理台 UI，先把运行时 scope 命中规则和版本边界收紧。

---

## Context

### S40 后现状

系统已经具备：

- `rule_package / rule_package_version / rule_active_release / rule_release_record`
- `RuleVersionResolver`
- release / rollback
- replay / compensation
- replay batch / queue / worker
- snapshot / replayDataMode
- request 级、业务副作用级幂等

但版本治理还有一个关键缺口：

> 当前 active version 仍主要是 `GLOBAL/default` 语义，试点环境下的城市/机构/批次边界还不够严。

也就是说，现在能做到：
- 有正式版本
- 有发布记录
- 有回滚
- 有补偿

但还做不到：
- 某城市只命中某版本
- 某试点机构只跑某范围规则
- 批量补偿不会误跨 scope
- 版本命中规则可解释

---

## 本期要解决的问题

1. **定义 release scope 命中顺序**
- `GLOBAL`
- `CITY`
- `ORG`
- `PILOT`
- 第一版必须有明确优先级

2. **补强运行时 version resolver**
- 根据 persona / doctor / org / city 上下文命中正式版本
- 不再只看 `GLOBAL/default`

3. **收紧补偿边界**
- batch replay 不能跨 scope 乱跑
- `PERSONA_BATCH` / `TRACE_BATCH` 的 scope 来源要可解释

4. **提供 scope explain**
- 能回答：
  - 为什么这个人命中 `2026.04.1`
  - 是因为 `GLOBAL`、`CITY`、`ORG` 还是 `PILOT`

---

## 芹芹审阅约束

1. **S41 不做治理台页面**
- 只做后端 scope 模型和 admin API

2. **S41 不做复杂 AB/灰度百分比**
- 第一版只做显式范围命中
- 不做按比例切流

3. **scope 命中必须 deterministic**
- 同样输入必须命中同样版本
- 不允许随机策略

4. **补偿必须继承原 scope 边界**
- `TRACE_BATCH` 默认继承 source trace 的 scope
- `PERSONA_BATCH` 支持两种模式：
  - `CURRENT_SCOPE`
  - `ORIGINAL_SCOPE`
- 不允许普通入口强行跨 scope override

5. **默认仍保守**
- 命中不到更细 scope 时，才回退到上层 scope
- 不允许直接 silent fallback 到 `local-dev`

6. **PILOT 必须有明确唯一归属**
- `pilotCode` 不能是自由文本标签
- 必须绑定清楚所属 `city/org`
- 第一版至少保证 `pilotCode` 在当前环境内唯一且可解释

7. **发布时必须做 scope 冲突检测**
- 同 package / environment / scopeType / scopeKey 不允许重复 active
- 对覆盖关系要显式检测和提示

8. **trace 必须锁定 scope**
- execution trace 必须记录：
  - `scopeType`
  - `scopeKey`
  - `scopeFallbackUsed`
  - `ruleVersion`
- 后续 replay 默认继承，不允许 silently rematch

---

## 核心设计

### Scope 优先级

第一版固定为：

1. `PILOT`
2. `ORG`
3. `CITY`
4. `GLOBAL`

### 命中原则

- 越细粒度优先级越高
- 同级只能命中一条 active release
- 若同级多条冲突，直接报配置错误

### 覆盖关系

- `PILOT` 覆盖 `ORG/CITY/GLOBAL`
- `ORG` 覆盖 `CITY/GLOBAL`
- `CITY` 覆盖 `GLOBAL`
- 覆盖本身不是错误，但发布时必须能被检测和说明

---

## 执行计划

### S41-A: Flyway V92 — Scope 细化字段

**新文件**:  
`backend/src/main/resources/db/migration/V92__rule_release_scope_refine.sql`

**目标**
在现有 release 体系上补足运行态 scope 字段和 explain 字段。

若当前 `rule_active_release / rule_release_record` 已有：
- `environment`
- `scope_type`
- `scope_key`

则本期补：
- `scope_priority`
- `scope_note`

建议字段：

```sql
ALTER TABLE rule_release_record
ADD COLUMN scope_priority INT NOT NULL DEFAULT 0,
ADD COLUMN scope_note VARCHAR(200) NULL;

ALTER TABLE rule_active_release
ADD COLUMN scope_priority INT NOT NULL DEFAULT 0;
```

并补索引与唯一性校验所需约束。

---

### S41-B: Scope 解析模型

**新文件**
- `RuleReleaseScopeContext.java`
- `RuleReleaseScopeResolution.java`

**作用**
把运行时输入整理成标准 scope 上下文。

建议字段：

```java
String environment;
String cityCode;
String orgCode;
String pilotCode;
String targetKey;
String operator;
```

`RuleReleaseScopeResolution` 返回：
- `packageCode`
- `versionCode`
- `scopeType`
- `scopeKey`
- `environment`
- `matched`
- `fallbackUsed`

---

### S41-C: 新建 ScopeResolver

**新文件**
- `RuleReleaseScopeResolver.java`

**职责**
- 根据 persona / trace / operator 上下文解析 scope
- 按优先级命中 active release

**最小接口**

```java
public RuleReleaseScopeResolution resolve(String packageCode, RuleReleaseScopeContext context)
```

### 第一版命中顺序
- `PILOT`
- `ORG`
- `CITY`
- `GLOBAL`

### 第一版规则
- 找到第一条合法命中即返回
- 如果同层冲突，抛错误
- 如果所有 scope 都无命中：
  - `h2/dev` 可回退到 `GLOBAL/default`
  - `test/prod` 直接报错

---

### S41-D: 发布时 scope 冲突检测

**改文件**
- `RuleReleaseService.java`

**目标**
在 release/rollback 时做配置冲突检测，而不是只等运行时命中。

### 第一版检测分两类

#### 1. 非法重复配置（必须阻断）
- 同 `packageCode + environment + scopeType + scopeKey`
- 出现重复 active

#### 2. 合法覆盖关系（必须提示/记录）
- `PILOT` 覆盖 `ORG`
- `ORG` 覆盖 `CITY`
- `CITY` 覆盖 `GLOBAL`

### 行为
- 非法重复：拒绝发布
- 合法覆盖：允许发布，但在 release record 中记 `scope_note`

---

### S41-E: RuleVersionResolver 接 scope

**改文件**
- `RuleVersionResolver.java`

**改动**
从“只按 environment + GLOBAL/default”解析，升级为：
- 接收 `RuleReleaseScopeContext`
- 返回 `RuleReleaseScopeResolution`

**新接口建议**

```java
public RuleReleaseScopeResolution resolvePipelineVersion(RuleReleaseScopeContext context)
public RuleReleaseScopeResolution resolveCareGapVersion(RuleReleaseScopeContext context)
public RuleReleaseScopeResolution resolvePathwayVersion(RuleReleaseScopeContext context)
public RuleReleaseScopeResolution resolveCfeVersion(RuleReleaseScopeContext context)
```

---

### S41-F: trace 级 scope 锁定

**改文件**
- `RuleExecutionTrace.java`
- `RuleExecutionTraceService.java`
- `RuleExecutionFacade.java`

**新增字段**
- `scopeType`
- `scopeKey`
- `scopeFallbackUsed`

### 规则
- execution 当次命中的 scope 必须落到 trace
- 后续 replay 默认继承 source trace 的 scope explain
- 不允许 silently rematch 成别的 scope

---

### S41-G: Replay / Batch 继承 scope 边界

**改文件**
- `RuleReplayService.java`
- `RuleReplayBatchService.java`
- `RuleReplayBatchWorker.java`

**目标**
让 replay 和 batch 不是“只知道 version”，而是也知道“这个 version 是在哪个 scope 命中的”。

### 规则

#### `TRACE_REPLAY`
- 默认继承 source trace 的 `scopeType/scopeKey`

#### `TRACE_BATCH`
- 默认继承 source trace 的 scope
- 不允许普通入口覆盖成别的 scope

#### `PERSONA_BATCH`
- 增加 `scopeMode`
  - `CURRENT_SCOPE`
  - `ORIGINAL_SCOPE`
- `CURRENT_SCOPE`: 重新命中当前 scope
- `ORIGINAL_SCOPE`: 若该 persona 有最近 trace，则继承最近 trace scope；无 trace 再退回当前 scope

---

### S41-H: Trace / Batch Explain 增加 scope 信息

**改文件**
- `RuleExecutionAdminController.java`
- `RuleReplayBatchAdminController.java`

**返回字段至少增加**
- `scopeType`
- `scopeKey`
- `scopeFallbackUsed`
- `scopeMatched`

### 目的
让运维直接看到：
- 这次执行为什么命中这个版本
- 是 global 命中还是 city/org/pilot 命中

---

### S41-I: Admin API — Scope 发布/查看增强

**改文件**
- `RuleReleaseAdminController.java`

**新增/增强接口**

1. 查询某 package 在某环境下所有 active scope
```http
GET /admin/rule-release/active/scopes?packageCode=PIPELINE&environment=h2
```

2. 按 scope release
```http
POST /admin/rule-release/release
```
支持：

```json
{
  "packageCode": "PIPELINE",
  "versionCode": "2026.04.2",
  "environment": "h2",
  "scopeType": "CITY",
  "scopeKey": "shanghai",
  "note": "shanghai pilot release"
}
```

3. 按 scope rollback
```http
POST /admin/rule-release/rollback
```

---

### S41-J: H2 最小 scope 种子

**改文件**
- `data.sql`

**新增最小样本**
- `PIPELINE @ GLOBAL/default -> 2026.04.1`
- `PIPELINE @ CITY/shanghai -> 2026.04.2`
- 可选再加一条 `PILOT/bureau_demo -> 2026.04.3`

### 目的
让 H2 下可以验证 scope 优先级。

---

## 本期明确不做

| 项 | 原因 |
|---|---|
| 治理台 scope UI | 本期只做后端 |
| 百分比灰度 / hash 分流 | 范围过大 |
| 自动按机构大规模迁移版本 | 风险高 |
| 多 package 联动发布事务 | 后续再做 |
| 完整租户体系 | 另起 Sprint |

---

## 文件改动清单

| # | 任务 | 文件 | 新/改 |
|---|---|---|---|
| 1 | S41-A | `V92__rule_release_scope_refine.sql` | 新建 |
| 2 | S41-B | `RuleReleaseScopeContext.java` | 新建 |
| 3 | S41-B | `RuleReleaseScopeResolution.java` | 新建 |
| 4 | S41-C | `RuleReleaseScopeResolver.java` | 新建 |
| 5 | S41-D | `RuleReleaseService.java` | 改 |
| 6 | S41-E | `RuleVersionResolver.java` | 改 |
| 7 | S41-F | `RuleExecutionTrace.java` | 改 |
| 8 | S41-F | `RuleExecutionTraceService.java` | 改 |
| 9 | S41-G | `RuleReplayService.java` | 改 |
| 10 | S41-G | `RuleReplayBatchService.java` | 改 |
| 11 | S41-H | `RuleExecutionAdminController.java` | 改 |
| 12 | S41-H | `RuleReplayBatchAdminController.java` | 改 |
| 13 | S41-I | `RuleReleaseAdminController.java` | 改 |
| 14 | S41-J | `data.sql` | 改 |

---

## 执行依赖关系

```text
S41-A ──→ S41-B
S41-B ──→ S41-C
S41-C ──→ S41-D
S41-C ──→ S41-E
S41-E ──→ S41-F
S41-F ──→ S41-G
S41-G ──→ S41-H
S41-I 依赖 S41-C + S41-D
S41-J 用于本地验证
```

**建议顺序**
1. `S41-A + S41-B`
2. `S41-C`
3. `S41-D + S41-E`
4. `S41-F`
5. `S41-G + S41-H`
6. `S41-I`
7. `S41-J`

---

## 预期效果

| 项 | S40 后 | S41 后 |
|---|---|---|
| 版本命中 | 主要 GLOBAL/default | **有明确 scope 命中** |
| replay 边界 | 版本可控 | **scope 也可控** |
| batch explain | 有临床问题字段 | **再加 scope explain** |
| 试点治理 | 还偏粗 | **可按 city/org/pilot 收口** |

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

# 4. 查看 active scopes
curl -s \
  "http://127.0.0.1:8080/api/v1/admin/rule-release/active/scopes?packageCode=PIPELINE&environment=h2" \
  -H "Authorization: Bearer $TOKEN" | jq .

# 5. 触发 runFull / replay / batch
# 然后查看 trace detail / batch detail 中的 scopeType/scopeKey
```

---

## Walk-through

| # | 检查项 | 预期 |
|---|---|---|
| 1 | active scope 查询 | 能看到 `GLOBAL/CITY/...` |
| 2 | pipeline 执行 | trace 带 `scopeType/scopeKey` |
| 3 | replay | 继承或解析到明确 scope |
| 4 | batch detail | item/batch 带 scope explain |
| 5 | compile/test | 全绿 |
