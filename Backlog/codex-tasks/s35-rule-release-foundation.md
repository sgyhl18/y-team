# S35: Rule Execution P1 — 规则版本骨架 + Release / Rollback（修订版）

> **日期**: 2026-04-11 | **状态**: 待执行
> **类型**: 后端运行治理（中风险，涉及新表 + 运行时版本切换）
> **前置**: S34 完成（`RuleExecutionFacade + trace` 已落地）
> **目标**: 让规则执行从“能跑、有 trace”进入“有正式版本、有发布记录、可回滚”的运行治理阶段。
> **核心原则**: 先做最小正式版本骨架，不先做复杂治理台 UI；先能发布/回滚，再做 replay/compensation。

---

## Context

### S34 后的现状

当前系统已经具备：

- 统一执行入口：`RuleExecutionFacade`
- 执行请求规范：`RuleExecutionRequest`
- 执行 trace：`rule_execution_trace / rule_execution_step`
- admin trace 查询接口
- 渐进式归口第一步：`PipelineController.runFull()`

但仍然存在 5 个关键缺口：

1. **版本不是正式运行对象**
- trace 中 `ruleVersion` 目前仍可能是 `local-dev` 这类弱字符串
- 没有正式的版本主数据

2. **没有发布记录**
- 谁在什么时候把哪个规则版本发布到哪个范围，目前没有系统记录

3. **没有回滚能力**
- 当前只能改配置/改代码，没有“回退到上一版”的正式动作

4. **没有作用域控制**
- 未来至少要区分：
  - 环境
  - 城市/试点范围
  - 机构
- S35 先做最小版，不一次做完复杂优先级

5. **没有运行治理约束**
- 当前没有数据库唯一约束、幂等约束和 from/to 回滚语义
- 如果直接开做，很容易变成“表建了但版本治理仍然不可信”

---

## 芹芹审阅修订（必须落实）

1. `rule_active_release` 必须有唯一约束  
   `UNIQUE(package_id, environment, scope_type, scope_key)`

2. `rule_package_version` 必须有唯一约束  
   `UNIQUE(package_id, version_code)`

3. rollback 必须显式记录 `from_version_id -> to_version_id`

4. `local-dev` fallback 必须按环境分级  
   - `h2/dev` 允许 fallback + `MONITOR warn`
   - `test/prod` 禁止 fallback，直接拒绝执行

5. `data.sql` 中的版本数据仅作为 **H2 最小验证种子**  
   不能被误认为正式环境长期主数据来源

6. release / rollback 必须有幂等与合法性校验  
   - release：同版本重复发布需要幂等策略  
   - rollback：目标版本必须存在、属于同 package、且不能等于当前激活版本

---

## 核心设计

### 设计原则

1. **先做运行时版本骨架，不先做治理台页面**
- S35 只做后端模型 + admin API
- `HGI-RuleEngine` 治理台 UI 对接放后续 Sprint

2. **先做“当前激活版本”语义**
- 执行时要能明确知道当前使用哪个正式版本
- 不再依赖临时字符串

3. **先支持手动 release / rollback**
- 不做审批流
- 不做复杂灰度 UI
- 先把正式动作和记录打通

4. **作用域先收窄**
- S35 第一版只支持：
  - `environment`
  - `scopeType`
  - `scopeKey`
- 命中范围固定为 `GLOBAL/default`

5. **普通业务执行路径不允许任意绕过 active version**
- 管理员调试接口后续可支持显式指定 version
- 但正常业务执行路径默认走 resolver

---

## 执行计划

---

### S35-A: Flyway V73 — 规则版本与发布表

**新文件**:  
`backend/src/main/resources/db/migration/V73__rule_release_foundation.sql`

**新增 4 张表**

#### 1. `rule_package`

```sql
id
package_code
package_name
description
enabled
created_at
updated_at
```

**约束**
- `package_code` 唯一

---

#### 2. `rule_package_version`

```sql
id
package_id
version_code
version_label
version_notes
source_type
artifact_ref
status
created_by
created_at
```

**约束**
- `UNIQUE(package_id, version_code)`

---

#### 3. `rule_release_record`

```sql
id
package_id
from_version_id
to_version_id
release_action
environment
scope_type
scope_key
request_id
released_by
release_note
created_at
```

**说明**
- `RELEASE`：`from_version_id` 可为空，`to_version_id` 必填
- `ROLLBACK`：`from_version_id` 和 `to_version_id` 都必填

---

#### 4. `rule_active_release`

```sql
id
package_id
environment
scope_type
scope_key
version_id
updated_by
updated_at
```

**约束**
- `UNIQUE(package_id, environment, scope_type, scope_key)`

---

### S35-B: 实体 + Repository

**新目录**:  
`backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/`

**新文件**

| 文件 | 职责 |
|---|---|
| `RulePackage.java` | `rule_package` 实体 |
| `RulePackageVersion.java` | `rule_package_version` 实体 |
| `RuleReleaseRecord.java` | `rule_release_record` 实体 |
| `RuleActiveRelease.java` | `rule_active_release` 实体 |
| `RulePackageRepository.java` | package 查询 |
| `RulePackageVersionRepository.java` | version 查询 |
| `RuleReleaseRecordRepository.java` | release record 查询 |
| `RuleActiveReleaseRepository.java` | active release 查询 |

**关键查询能力**
- `findByPackageCode(...)`
- `findByPackageIdAndVersionCode(...)`
- `findByPackageCodeOrderByCreatedAtDesc(...)`
- `findTopByPackageIdAndEnvironmentAndScopeTypeAndScopeKeyOrderByUpdatedAtDesc(...)`

---

### S35-C: H2 最小验证种子（提前执行）

**改文件**:  
`backend/src/main/resources/data.sql`

**新增最小种子**
- `rule_package`
  - `CFE`
  - `CAREGAP`
  - `PATHWAY`
  - `PIPELINE`

- `rule_package_version`
  - 每个 package 至少一版
  - 建议：`2026.04.1`

- `rule_active_release`
  - `environment = h2`
  - `scopeType = GLOBAL`
  - `scopeKey = default`

**重要说明**
- 这里只是 **H2 最小验证种子**
- 正式环境的 package/version/release 主数据不能长期依赖 `data.sql`

---

### S35-D: 新建 `RuleReleaseService`

**新文件**:  
`backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RuleReleaseService.java`

**职责**
- 创建 package/version
- 手动 release
- 手动 rollback
- 解析当前激活版本

**最小接口**

```java
public RuleReleaseRecord release(...)
public RuleReleaseRecord rollback(...)
public String resolveActiveVersion(...)
```

**必须补的校验**

#### release 幂等
同一组：
- `packageCode`
- `versionCode`
- `environment`
- `scopeType`
- `scopeKey`

若当前 active 已经是该版本：
- 允许写一条 `rule_release_record`
- 标记为幂等发布语义
- 不重复改 pointer

#### rollback 合法性
必须校验：
- targetVersion 存在
- targetVersion 属于同 package
- targetVersion 不等于当前 active version

否则拒绝 rollback

---

### S35-E: 新建 `RuleVersionResolver`

**新文件**:  
`backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RuleVersionResolver.java`

**职责**
- 给运行时执行层提供统一版本解析
- 封装“当前环境下某 package 的当前激活版本”

**接口**

```java
public String resolvePipelineVersion()
public String resolveCareGapVersion()
public String resolvePathwayVersion()
public String resolveCfeVersion()
```

**环境策略（必须）**

#### `h2/dev`
- 允许 fallback `local-dev`
- 记录 `MONITOR warn`

#### `test/prod`
- 禁止 fallback
- 直接拒绝执行或抛异常

**默认 scope**
- `scopeType = GLOBAL`
- `scopeKey = default`

---

### S35-F: Admin API — 版本 / 发布 / 回滚

**新文件**:  
`backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RuleReleaseAdminController.java`

**新增接口**

#### 1. 查询 package 列表
```http
GET /admin/rule-release/packages
```

#### 2. 查询某 package 的 version 列表
```http
GET /admin/rule-release/packages/{packageCode}/versions
```

#### 3. 查询当前 active version
```http
GET /admin/rule-release/active?packageCode=PIPELINE&environment=h2
```

#### 4. 手动 release
```http
POST /admin/rule-release/release
```

#### 5. 手动 rollback
```http
POST /admin/rule-release/rollback
```

**返回要求**
- `packageCode`
- `fromVersion`
- `toVersion`
- `environment`
- `scopeType`
- `scopeKey`
- `action`
- `createdAt`

---

### S35-G: `RuleExecutionFacade` 接入正式版本解析

**改文件**:  
`backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionFacade.java`

**改动**
- 注入 `RuleVersionResolver`
- 正常业务执行路径默认走 resolver
- request 中显式传入的 version，不作为普通运行路径默认优先级

**本期规则**
- `PipelineController.runFull()` 这类正式运行入口：走 resolver
- 后续如果新增 debug/preview 接口，才允许显式 override version

---

### S35-H: Trace 查询增强

**改文件**:  
`backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionAdminController.java`

**增强点**
- trace 返回正式 `ruleVersion`
- 可选支持：
```http
GET /admin/rule-execution/traces?personaKey=li_father&executionType=RUN_FULL
```

---

## 本期明确不做

| 项 | 原因 |
|---|---|
| 治理台发布 UI | S35 只做后端骨架 |
| 审批流 | 先把 release/rollback 运行链打通 |
| 多层 scope 命中算法 | 第一版只做 `GLOBAL/default` |
| replay / compensation | 放到 S36 |
| 完整规则包签名校验 | 放到后续 Sprint |
| package diff / preview 结果对比 | 放到后续 Sprint |
| KPI 全部纳入 version resolver | KPI 暂不并入 S35 范围 |

---

## 文件改动清单

| # | 任务 | 文件 | 新/改 |
|---|---|---|---|
| 1 | S35-A | `V73__rule_release_foundation.sql` | 新建 |
| 2 | S35-B | 4 个实体 | 新建 |
| 3 | S35-B | 4 个 Repository | 新建 |
| 4 | S35-C | `data.sql` | 改 |
| 5 | S35-D | `RuleReleaseService.java` | 新建 |
| 6 | S35-E | `RuleVersionResolver.java` | 新建 |
| 7 | S35-F | `RuleReleaseAdminController.java` | 新建 |
| 8 | S35-G | `RuleExecutionFacade.java` | 改 |
| 9 | S35-H | `RuleExecutionAdminController.java` | 改 |

---

## 执行依赖关系

```text
S35-A (migration) ──→ S35-B (实体/仓库)
S35-A + S35-B ──→ S35-C (H2 最小验证种子)
S35-B + S35-C ──→ S35-D (release service)
S35-B + S35-C ──→ S35-E (version resolver)
S35-D ──→ S35-F (admin release API)
S35-E ──→ S35-G (facade 接正式版本)
S35-H 独立，可在 S35-G 后做
```

**建议顺序**
1. `S35-A + S35-B`
2. `S35-C`
3. `S35-D + S35-E`
4. `S35-F`
5. `S35-G`
6. `S35-H`

---

## 预期效果

| 项 | S34 后 | S35 后 |
|---|---|---|
| `ruleVersion` | 弱字符串 / `local-dev` | **正式版本主数据** |
| 发布记录 | 无 | **有 release record** |
| 当前生效版本 | 无 | **有 active pointer** |
| rollback | 无 | **可手动回滚** |
| 运行语义 | trace 可查，但版本不可信 | **版本可信 + 发布可审计** |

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

# 5. 查看 package
curl -s "http://localhost:8080/api/v1/admin/rule-release/packages" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq .

# 6. 查看 PIPELINE 当前 active version
curl -s "http://localhost:8080/api/v1/admin/rule-release/active?packageCode=PIPELINE&environment=h2" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq .

# 7. 触发 runFull
curl -s -X POST "http://localhost:8080/api/v1/admin/pipeline/li_father/run-full" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq .

# 8. 查看 trace
curl -s "http://localhost:8080/api/v1/admin/rule-execution/traces?personaKey=li_father" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq .

# 9. 手动 rollback（示例）
curl -s -X POST "http://localhost:8080/api/v1/admin/rule-release/rollback" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "packageCode":"PIPELINE",
    "targetVersionCode":"2026.04.1",
    "environment":"h2",
    "scopeType":"GLOBAL",
    "scopeKey":"default",
    "note":"rollback smoke test"
  }' | jq .
```

---

## Walk-through

| # | 检查项 | 预期 |
|---|---|---|
| 1 | package 列表可查 | 有 `CFE/CAREGAP/PATHWAY/PIPELINE` |
| 2 | version 列表可查 | 每个 package 至少 1 个版本 |
| 3 | active version 可查 | `PIPELINE@h2` 返回正式 version |
| 4 | runFull trace | `ruleVersion` 不再只是裸 `local-dev` |
| 5 | release 动作 | 写入 `rule_release_record` |
| 6 | rollback 动作 | 更新 `rule_active_release` + 记录 `from/to` |
| 7 | `test/prod` 查不到 active version | 拒绝执行，不允许 fallback |
| 8 | `h2/dev` 查不到 active version | fallback `local-dev` + `MONITOR warn` |
| 9 | mvn compile/test | 全绿 |
