# S33: 消灭 doc_main / cg_main 硬编码 — 从 JWT 读真实用户 key

> **日期**: 2026-04-11 | **前置**: S31 (`s31-backend-hardcode-elimination.md`)
> **目标**: 生产代码中 4 处 `doc_main` / `cg_main` fallback 全部消灭，从 JWT auth context 解析真实用户 key。无法解析时返回 401 或记录 MONITOR 日志（Scheduler/Service 场景）。

---

## 背景

### 当前认证机制

系统已有完整的 JWT 认证链路：

```
登录 → AuthService.login() → JwtTokenProvider.createToken(phone, role, userKey, userType)
请求 → JwtAuthFilter → 解析 token → 放入 SecurityContext.Authentication.details["userKey"]
Controller → Authentication auth 参数 → auth.getDetails().get("userKey")
```

**关键信息**：
- JWT claims 包含 `userKey`（如 `doc_main`、`cg_main`、`li_father`）和 `userType`（`doctor`/`caregiver`/`patient`/`admin`）
- `JwtAuthFilter` 已将 `userKey` 放入 `Authentication.details` Map 中
- 所有 Controller 都已注入 `Authentication auth` 参数
- **问题在于**: `doctorKey(auth)` / `caregiverKey(auth)` 方法在解析失败时 fallback 到硬编码值

### 已正确工作的参考模式

`DoctorCrossEndController.doctorKey(auth)` 和 `DoctorController.doctorKey(auth)` 方法结构相同，都已正确尝试从 auth 读取，只是 fallback 不对。修改量极小——只需将 fallback 改为抛异常。

---

## 改动总表

| # | 文件 | 行号 | 类型 | 当前行为 | 改为 |
|---|---|---|---|---|---|
| 1 | `DoctorController.java` | :41-49 | Controller | auth 解析失败 → `return "doc_main"` | auth 解析失败 → 抛 `ResponseStatusException(401)` |
| 2 | `DoctorCrossEndController.java` | :18-26 | Controller | auth 解析失败 → `return "doc_main"` | auth 解析失败 → 抛 `ResponseStatusException(401)` |
| 3 | `CaregiverController.java` | :41-49 | Controller | auth 解析失败 → `return "cg_main"` | auth 解析失败 → 抛 `ResponseStatusException(401)` |
| 4 | `CareGapActionService.java` | :102-104 | Service(自动任务) | resolveDoctor 返回 null → `doctorKey = "doc_main"` | resolveDoctor 返回 null → 跳过派单 + `log.error("MONITOR: ...")` |
| 5 | `FollowupScheduler.java` | :49-51 | Scheduler(定时任务) | resolveDoctor 返回 null → `doctorKey = "doc_main"` | resolveDoctor 返回 null → 跳过本次任务生成 + `log.error("MONITOR: ...")` |

---

## 详细改动

### 改动 1: DoctorController.java

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`

**当前代码** (行 41-49):
```java
private String doctorKey(Authentication auth) {
    if (auth != null && auth.getDetails() instanceof Map<?, ?> details) {
        Object key = details.get("userKey");
        if (key instanceof String userKey && !userKey.isBlank()) {
            return userKey;
        }
    }
    log.warn("No auth context, using default key");
    return "doc_main";
}
```

**改为**:
```java
private String doctorKey(Authentication auth) {
    if (auth != null && auth.getDetails() instanceof Map<?, ?> details) {
        Object key = details.get("userKey");
        if (key instanceof String userKey && !userKey.isBlank()) {
            return userKey;
        }
    }
    log.warn("MONITOR: doctorKey extraction failed, auth={}", auth);
    throw new org.springframework.web.server.ResponseStatusException(
            org.springframework.http.HttpStatus.UNAUTHORIZED,
            "Unable to resolve doctor key from auth context");
}
```

**新增 import**:
```java
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
```

> **注意**: `ResponseStatusException` 是 Spring 6 内建类，Spring Boot 3 已包含，无需额外依赖。

---

### 改动 2: DoctorCrossEndController.java

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/crossend/DoctorCrossEndController.java`

**当前代码** (行 18-26):
```java
private String doctorKey(Authentication auth) {
    if (auth != null && auth.getDetails() instanceof Map<?, ?> details) {
        Object key = details.get("userKey");
        if (key instanceof String userKey && !userKey.isBlank()) {
            return userKey;
        }
    }
    return "doc_main";
}
```

**改为**:
```java
private String doctorKey(Authentication auth) {
    if (auth != null && auth.getDetails() instanceof Map<?, ?> details) {
        Object key = details.get("userKey");
        if (key instanceof String userKey && !userKey.isBlank()) {
            return userKey;
        }
    }
    throw new org.springframework.web.server.ResponseStatusException(
            org.springframework.http.HttpStatus.UNAUTHORIZED,
            "Unable to resolve doctor key from auth context");
}
```

**新增 import**（该文件当前无 Slf4j）:
```java
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
```

> 此 Controller 原先没有 `@Slf4j` 注解也没有日志。改动后抛异常即可，Spring 框架会自动记录 401 响应。如需日志，可选择性添加 `@Slf4j` + `log.warn`。

---

### 改动 3: CaregiverController.java

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverController.java`

**当前代码** (行 41-49):
```java
private String caregiverKey(Authentication auth) {
    if (auth != null && auth.getDetails() instanceof Map<?, ?> details) {
        Object key = details.get("userKey");
        if (key instanceof String userKey && !userKey.isBlank()) {
            return userKey;
        }
    }
    log.warn("No auth context, using default key");
    return "cg_main";
}
```

**改为**:
```java
private String caregiverKey(Authentication auth) {
    if (auth != null && auth.getDetails() instanceof Map<?, ?> details) {
        Object key = details.get("userKey");
        if (key instanceof String userKey && !userKey.isBlank()) {
            return userKey;
        }
    }
    log.warn("MONITOR: caregiverKey extraction failed, auth={}", auth);
    throw new org.springframework.web.server.ResponseStatusException(
            org.springframework.http.HttpStatus.UNAUTHORIZED,
            "Unable to resolve caregiver key from auth context");
}
```

**新增 import**:
```java
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
```

---

### 改动 4: CareGapActionService.java

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapActionService.java`

**当前代码** (行 100-105):
```java
private void handleCreateTask(CareGapInstance instance, AutoAction action, CareGapDef def) {
    String doctorKey = notificationService.resolveDoctor(instance.getPersonaKey());
    if (doctorKey == null || doctorKey.isBlank()) {
        log.error("MONITOR: no doctor for patient {}, falling back to doc_main", instance.getPersonaKey());
        doctorKey = "doc_main";
    }
```

**改为**:
```java
private void handleCreateTask(CareGapInstance instance, AutoAction action, CareGapDef def) {
    String doctorKey = notificationService.resolveDoctor(instance.getPersonaKey());
    if (doctorKey == null || doctorKey.isBlank()) {
        log.error("MONITOR: no doctor for patient {}, skipping auto-dispatch for gap {}",
                instance.getPersonaKey(), instance.getGapCode());
        return;
    }
```

**说明**:
- 这是 Service 层自动任务，**没有 HTTP 请求上下文**，不能抛 401
- 患者没有签约医生时，不应把工单派给不相关的 `doc_main`
- `return` 跳过本次派单，MONITOR 日志触发运营告警
- 后续 CareGap 状态仍为 DUE/OVERDUE，不会丢失，下次调度时如果患者绑定了医生会正常派单

---

### 改动 5: FollowupScheduler.java

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/followup/FollowupScheduler.java`

**当前代码** (行 48-52):
```java
String doctorKey = notificationService.resolveDoctor(patientKey);
if (doctorKey == null || doctorKey.isBlank()) {
    log.error("MONITOR: no doctor for patient {}, falling back to doc_main", patientKey);
    doctorKey = "doc_main";
}
```

**改为**:
```java
String doctorKey = notificationService.resolveDoctor(patientKey);
if (doctorKey == null || doctorKey.isBlank()) {
    log.error("MONITOR: no doctor for patient {}, skipping followup task generation for disease {}",
            patientKey, rule.getDiseaseName());
    continue;
}
```

**说明**:
- Scheduler 层定时任务，**没有 HTTP 请求上下文**
- `continue` 跳过当前患者的当前疾病随访任务生成，不影响其他患者/疾病
- 因为任务判重逻辑基于 `lastDue + frequencyDays`，跳过后下次调度仍会进入此分支，不会丢失
- MONITOR 日志触发运营检查为什么该患者没有签约医生

---

## 日志策略

| 层级 | 日志级别 | 前缀 | 行为 |
|---|---|---|---|
| Controller | `log.warn` | `MONITOR:` | 抛 `ResponseStatusException(401)` — Spring 自动返回 HTTP 401 |
| Service（自动任务） | `log.error` | `MONITOR:` | `return`（跳过本次操作） |
| Scheduler（定时任务） | `log.error` | `MONITOR:` | `continue`（跳过本条记录，继续处理下一条） |

> **为什么 Service/Scheduler 用 `log.error`**: 因为这些场景意味着数据完整性问题（患者没绑定签约医生），需要运营介入。Controller 层用 `log.warn` 是因为 401 本身就是明确的错误响应，前端会处理。

---

## 依赖关系

```
本任务无外部依赖（不需要新建表、不需要新增 Flyway migration）

改动 1、2、3 完全独立，可并行执行
改动 4、5 完全独立，可并行执行
所有 5 处改动互不依赖
```

- **不依赖 S31**: S31 消灭的是业务数据硬编码，S33 消灭的是身份标识硬编码，领域不同
- **不依赖新 migration**: 不涉及数据库 schema 变更
- **向后兼容**: 只要前端正确携带 JWT token（当前已实现），行为不变

---

## 验证步骤

### Step 1: 编译

```bash
cd /Users/qq.huang/COPY-practice/backend && ./mvnw compile -q
```

### Step 2: 运行现有测试

```bash
cd /Users/qq.huang/COPY-practice/backend && ./mvnw test -q
```

> **注意**: 现有测试 `KpiCalculationServiceTest` 和 `DoctorServiceCareGapTest` 使用 `"doc_main"` 作为测试数据，这些是 mock 测试中的数据参数，**不受本次改动影响**（它们 mock 了 `resolveDoctor` 的返回值）。

### Step 3: 验证 Controller 层改动（401 行为）

先获取 doctor token:
```bash
DOC_TOKEN=$(curl -s http://localhost:8080/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13700137000","password":"doctor123"}' | jq -r '.data.accessToken')
```

验证正常请求（带 token）:
```bash
# 应返回 200 + 正常数据
curl -s -o /dev/null -w "%{http_code}" \
  http://localhost:8080/doctor/me \
  -H "Authorization: Bearer $DOC_TOKEN"
```

验证无 token 请求:
```bash
# 应返回 401（Spring Security 拦截） 或 403
curl -s -o /dev/null -w "%{http_code}" \
  http://localhost:8080/doctor/me
```

照护师端同理:
```bash
CG_TOKEN=$(curl -s http://localhost:8080/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13600136000","password":"care123"}' | jq -r '.data.accessToken')

curl -s -o /dev/null -w "%{http_code}" \
  http://localhost:8080/caregiver/me \
  -H "Authorization: Bearer $CG_TOKEN"
```

### Step 4: 全量 grep 确认无残留

```bash
# 排除 test/seed/migration/data.sql，确认生产代码中无 doc_main/cg_main 残留
grep -rn 'doc_main\|cg_main' backend/src/main/java/ | grep -v '/test/'
```

预期输出: **无匹配行**

### Step 5: 回归测试

```bash
cd /Users/qq.huang/COPY-practice/backend && ./mvnw test -q 2>&1 | tail -5
```

预期: `BUILD SUCCESS`，无测试失败

---

## 不改动的文件（排除项说明）

| 文件 | 包含 `doc_main`/`cg_main` | 为什么不改 |
|---|---|---|
| `data.sql` | 多处 | 种子数据，用于开发环境初始化，`doc_main` 是合法的 persona key |
| `V8__followup_and_homevisit.sql` | 多处 | Flyway migration，已执行，不可修改 |
| `V13__crossend_linkage.sql` | DEFAULT 值 | Flyway migration，已执行，不可修改 |
| `V14__admin_portal.sql` | INSERT | Flyway migration，已执行，不可修改 |
| `V17__doctor_profile_extend.sql` | WHERE 条件 | Flyway migration，已执行，不可修改 |
| `V71__ltc_caregiver_key.sql` | INSERT/UPDATE | Flyway migration，已执行，不可修改 |
| `KpiCalculationServiceTest.java` | 测试数据参数 | 单元测试中 `"doc_main"` 是 mock 数据，不是硬编码 fallback |
| `DoctorServiceCareGapTest.java` | 测试数据参数 | 同上 |

---

## 风险评估

| 风险 | 概率 | 影响 | 缓解 |
|---|---|---|---|
| 前端未携带 JWT → 401 | 低 | 页面白屏 | 前端已有 token 管理，登录后所有请求都带 Bearer header |
| Scheduler 跳过任务 → 患者漏随访 | 中 | 运营 | MONITOR 日志告警 + 下次调度重试 |
| CareGap 自动派单跳过 → 工单未创建 | 中 | 运营 | MONITOR 日志告警 + CareGap 仍为 DUE/OVERDUE 状态 |

---

## 提交信息

```
fix(auth): remove doc_main/cg_main hardcoded fallbacks in favor of JWT auth context

Controller layer: throw 401 when userKey cannot be extracted from JWT
Service/Scheduler layer: skip operation + log MONITOR error when doctor cannot be resolved
```
