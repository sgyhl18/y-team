# S16a: JWT 多用户核心 — claim 扩展 + Controller 动态身份解析

> **日期**: 2026-04-10 | **修订**: v2（芹芹审定执行顺序）
> **类型**: Codex 独立执行（需人工 review）
> **评分**: 7/10（认证链路改造，出错全挂，需 fallback 兼容）
> **前置**: 无
> **目标**: 让 `/doctor/**` 和 `/caregiver/**` 端点能识别不同用户，不再硬编码 `doc_main` / `cg_main`

---

## 🚨 执行顺序硬约束（芹芹审定）

> **必须按以下顺序逐步推进，每步编译通过后再做下一步，不能一把梭。**

```
Phase 1: JWT 基础设施（Step 1 + 2 + 3）
  → 编译验证 + 登录验证 JWT payload
  
Phase 2: DoctorController 改造（Step 4a）
  → 编译验证 + /doctor/me 验证
  
Phase 3: DoctorCrossEndController 改造（Step 4b）
  → 编译验证 + /doctor/crossend 端点验证

Phase 4: CaregiverController 改造（Step 4c）
  → 编译验证 + /caregiver/me 验证
  
Phase 5: 全端回归（四端登录 + API 验证）
```

**每个 Phase 完成后必须 `mvn compile -pl shared-domain,backend -q` 确认编译通过。**
如果某个 Phase 编译失败，修复后再进入下一个 Phase，不要跳过。

---

## ⚠️ 已核实的关键事实

### JWT 当前结构

| claim | 值 | 来源 |
|---|---|---|
| `sub` | phone（如 `"13700137000"`） | `JwtTokenProvider.createToken(phone, role)` |
| `role` | `"ROLE_DOCTOR"` 等 | 同上 |

> **没有 userKey、userType。** 后端拿到 JWT 后无法知道"这是哪个医生"。

### 现有 profile 表都有 phone 字段

| 表 | phone 字段 | key 字段 | Repository | 有 findByPhone? |
|---|---|---|---|---|
| `doctor_profiles` | `phone VARCHAR(20)` | `doctorKey` | `DoctorProfileRepository` | ❌ 无 |
| `caregiver_profiles` | `phone VARCHAR(20)` | `caregiverKey` | `CaregiverProfileRepository` | ❌ 无 |
| `health_profiles` | `phone VARCHAR(20)` | `personaKey` | `HealthProfileRepository` | ❌ 无 |

### 硬编码位置（本次要改的 A 类）

| 文件 | 位置 | 硬编码 | 影响 |
|---|---|---|---|
| `DoctorController.java:19-22` | `doctorKey(Authentication auth)` | `return "doc_main"` | 全部 `/doctor/**` 端点 |
| `DoctorCrossEndController.java:18-20` | `doctorKey(Authentication auth)` | `return "doc_main"` | 全部 `/doctor/crossend/**` 端点 |
| `CaregiverController.java:31` | `CG_KEY` 常量 | `"cg_main"` | 全部 `/caregiver/**` 端点 |

### AuthService 名字不一致（本次一起修）

| 角色 | AuthService 名 | Profile 种子名 | 应统一为 |
|---|---|---|---|
| 医生 | `"王医生（家庭医生）"` | `张建国` | `张建国`（profile 表为准） |
| 照护师 | `"张梅花（照护师）"` | `陈慧敏` | `陈慧敏`（profile 表为准） |

---

## 执行计划

### Step 1: JWT payload 扩展 — 加 userKey + userType

**文件**: `backend/.../security/JwtTokenProvider.java`

修改 `createToken()` 方法签名，增加两个参数：

```java
// 原签名
public String createToken(String subject, String role)

// 改为
public String createToken(String subject, String role, String userKey, String userType)
```

在 builder 中增加 claim：

```java
return Jwts.builder()
    .subject(subject)
    .claim("role", role)
    .claim("userKey", userKey)       // 新增
    .claim("userType", userType)     // 新增
    .issuedAt(now)
    .expiration(expiry)
    .signWith(getKey())
    .compact();
```

新增两个提取方法：

```java
public String getUserKey(String token) {
    return parseToken(token).get("userKey", String.class);
}

public String getUserType(String token) {
    return parseToken(token).get("userType", String.class);
}
```

### Step 2: AuthService 登录时传入 userKey + userType

**文件**: `backend/.../auth/AuthService.java`

修改 4 处 `jwtTokenProvider.createToken()` 调用：

```java
// 管理员（line ~52）
String token = jwtTokenProvider.createToken(ADMIN_PHONE, "ROLE_ADMIN", "admin", "admin");

// 医生（line ~59）
String token = jwtTokenProvider.createToken(DOCTOR_PHONE, "ROLE_DOCTOR", DOCTOR_KEY, "doctor");

// 照护师（line ~66）
String token = jwtTokenProvider.createToken(CAREGIVER_PHONE, "ROLE_CAREGIVER", CAREGIVER_KEY, "caregiver");

// 参保人（line ~73）
String token = jwtTokenProvider.createToken(DEMO_PHONE, "ROLE_INSURED", DEMO_PERSONA_KEY, "patient");
```

同时修复名字不一致：

```java
// 原
private static final String DOCTOR_NAME = "王医生（家庭医生）";
private static final String CAREGIVER_NAME = "张梅花（照护师）";

// 改为（与 profile 种子一致）
private static final String DOCTOR_NAME = "张建国";
private static final String CAREGIVER_NAME = "陈慧敏";
```

### Step 3: JwtAuthFilter 把 userKey/userType 放入 SecurityContext

**文件**: `backend/.../security/JwtAuthFilter.java`

在 `doFilterInternal()` 中，将 userKey 和 userType 作为 details 存入 Authentication：

```java
// 现有代码（line ~33-36）
String subject = jwtTokenProvider.getSubject(token);
String role = jwtTokenProvider.getRole(token);
var authToken = new UsernamePasswordAuthenticationToken(
    subject, null, List.of(new SimpleGrantedAuthority(role)));

// 增加 details
String userKey = jwtTokenProvider.getUserKey(token);
String userType = jwtTokenProvider.getUserType(token);
Map<String, String> details = new HashMap<>();
details.put("userKey", userKey != null ? userKey : "");
details.put("userType", userType != null ? userType : "");
authToken.setDetails(details);
SecurityContextHolder.getContext().setAuthentication(authToken);
```

### Step 4a: DoctorController 改造（Phase 2）

> **⚠️ Phase 1（Step 1+2+3）编译通过后再做这步。**

**文件**: `backend/.../followup/DoctorController.java`

```java
// 原（line 19-22）
private String doctorKey(Authentication auth) {
    return "doc_main";
}

// 改为
private String doctorKey(Authentication auth) {
    if (auth != null && auth.getDetails() instanceof Map<?, ?> details) {
        String key = (String) details.get("userKey");
        if (key != null && !key.isBlank()) return key;
    }
    return "doc_main"; // fallback：旧 token 或异常时保持兼容
}
```

改完后编译验证：
```bash
mvn compile -pl shared-domain,backend -q
```

### Step 4b: DoctorCrossEndController 改造（Phase 3）

> **⚠️ Step 4a 编译通过后再做这步。**

**文件**: `backend/.../crossend/DoctorCrossEndController.java`

```java
// 同上改法（line 18-20）
private String doctorKey(Authentication auth) {
    if (auth != null && auth.getDetails() instanceof Map<?, ?> details) {
        String key = (String) details.get("userKey");
        if (key != null && !key.isBlank()) return key;
    }
    return "doc_main";
}
```

改完后编译验证：
```bash
mvn compile -pl shared-domain,backend -q
```

### Step 4c: CaregiverController 改造（Phase 4）

> **⚠️ Step 4b 编译通过后再做这步。这步改动量最大，需要多个方法签名变更。**

**文件**: `backend/.../homevisit/CaregiverController.java`

```java
// 原（line 31）
private static final String CG_KEY = "cg_main";

// 删除 CG_KEY 常量，新增 helper 方法
private String caregiverKey(Authentication auth) {
    if (auth != null && auth.getDetails() instanceof Map<?, ?> details) {
        String key = (String) details.get("userKey");
        if (key != null && !key.isBlank()) return key;
    }
    return "cg_main"; // fallback
}
```

需要给每个用到 `CG_KEY` 的端点方法签名加 `Authentication auth` 参数（Spring 自动注入）。
当前用到 `CG_KEY` 的方法（逐个替换 `CG_KEY` → `caregiverKey(auth)`）：

| 方法 | 约行号 | 当前用法 |
|---|---|---|
| `getTodayVisits()` | ~35 | `caregiverService.getTodayVisits(CG_KEY)` |
| `getWeekVisits()` | ~40 | `caregiverService.getWeekVisits(CG_KEY, ...)` |
| `getMe()` | ~101 | 多处使用 `CG_KEY` |
| `submitIncident()` | ~111 | `report.setCaregiverKey(CG_KEY)` |
| 其他 | ~106, 113-122, 170 | 同理 |

> **注意**：每个方法签名加 `Authentication auth` 即可，Spring Security 自动注入当前认证对象。

改完后编译验证：
```bash
mvn compile -pl shared-domain,backend -q
```

### Step 5: Repository 补 findByPhone（为后续 S16c 做准备，本次可选）

**可选但推荐**。如果 S16c 要从 AuthService 硬编码迁移到动态查表，需要这些方法。

```java
// DoctorProfileRepository
Optional<DoctorProfile> findByPhone(String phone);

// CaregiverProfileRepository
Optional<CaregiverProfile> findByPhone(String phone);

// HealthProfileRepository（在 shared-domain 中）
Optional<HealthProfile> findByPhone(String phone);
```

**本次 S16a 不改 AuthService 的 4 个 if 硬编码**——那是 S16c 的事。S16a 只确保 JWT 带 userKey，Controller 能读到。

---

## 文件改动清单（按 Phase 分组）

| Phase | # | 文件 | 改动 | 风险 | 编译门 |
|---|---|---|---|---|---|
| **1** | 1 | `security/JwtTokenProvider.java` | `createToken()` 加 2 参数 + 2 个 getter | 低 | Phase 1 结束后编译 |
| **1** | 2 | `auth/AuthService.java` | 4 处 `createToken()` 调用加参数 + 修名字 | 低 | ↑ |
| **1** | 3 | `security/JwtAuthFilter.java` | details 中存 userKey/userType | 中 | ↑ |
| **2** | 4 | `followup/DoctorController.java` | `doctorKey()` 读 details + fallback | 中 | Phase 2 结束后编译 |
| **3** | 5 | `crossend/DoctorCrossEndController.java` | 同上 | 中 | Phase 3 结束后编译 |
| **4** | 6 | `homevisit/CaregiverController.java` | 删 CG_KEY，加 `caregiverKey(auth)` + 方法签名 | 中 | Phase 4 结束后编译 |
| **5** | 7 | （可选）3 个 Repository 加 `findByPhone` | JPA 方法派生 | 低 | Phase 5 全端回归 |

---

## 验证

```bash
# 1. 编译
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q

# 2. 启动 H2
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 8

# 3. 医生登录 — 验证 JWT 包含 userKey
DOC_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13700137000","password":"doctor123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

# 解码 JWT payload（base64）
echo "$DOC_TOKEN" | cut -d. -f2 | base64 -d 2>/dev/null | python3 -m json.tool
# 预期：看到 "userKey": "doc_main", "userType": "doctor"

# 4. 医生端 API 正常工作
curl -s http://localhost:8080/api/v1/doctor/me \
  -H "Authorization: Bearer $DOC_TOKEN" | python3 -c "
import sys,json
d=json.load(sys.stdin)['data']
print('doctorKey used:', d.get('doctorKey', 'N/A'))
print('name:', d.get('name', 'N/A'))
"
# 预期：doctorKey = doc_main（当前只有一个医生，但这次是从 JWT 读的）

# 5. 照护师登录 + 验证
CG_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13600136000","password":"care123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

echo "$CG_TOKEN" | cut -d. -f2 | base64 -d 2>/dev/null | python3 -m json.tool
# 预期："userKey": "cg_main", "userType": "caregiver"

curl -s http://localhost:8080/api/v1/caregiver/me \
  -H "Authorization: Bearer $CG_TOKEN" | python3 -c "
import sys,json
d=json.load(sys.stdin)['data']
print('caregiverKey used:', d.get('caregiverKey', d.get('key', 'N/A')))
"

# 6. 参保人端 + 管理端回归（确认没挂）
PATIENT_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13800138000","password":"demo123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

curl -s "http://localhost:8080/api/v1/health/li_main/contextual-summary?since=0" \
  -H "Authorization: Bearer $PATIENT_TOKEN" | python3 -c "
import sys,json; print(json.load(sys.stdin)['data']['aiNarrative'][:50])
"
# 预期：正常返回叙事摘要

ADMIN_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

curl -s http://localhost:8080/api/v1/admin/dashboard/service-stats \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; d=json.load(sys.stdin); print('admin OK:', d.get('code'))
"
# 预期：code = 200

# 7. AuthService 名字修复验证
curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13700137000","password":"doctor123"}' | python3 -c "
import sys,json; print('name:', json.load(sys.stdin)['data']['name'])
"
# 预期："张建国"（不再是"王医生（家庭医生）"）

# 8. 前端 build（无改动但确认不破坏）
cd /Users/qq.huang/COPY-practice/frontend && npx vite build --mode shanghai
```

---

## 不做

- AuthService 4 个 if 硬编码迁移到 DB 查询（S16c 的事）
- Entity 字段默认值清理（S16b，在 S16c 之后）
- Service 层 8 处 `"doc_main"` / `"cg_main"` 替换（S16c 的事）
- 参保人端身份解析（参保人端通过 URL path `/health/{personaKey}` 传 key，逻辑不同）
- 新建 users 表（首版用 profile 表映射，统一账号层是后续工作）
