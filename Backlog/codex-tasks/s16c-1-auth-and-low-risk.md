# S16c-1: AuthService 动态化 + 低风险 Service 去硬编码

> **日期**: 2026-04-10 | **修订**: v2（芹芹审定拆分，从 S16c 拆出高风险项）
> **类型**: Codex 独立执行（需人工 review）
> **评分**: 7/10（AuthService 是高风险核心，但其余 4 处改动风险低）
> **前置**: **S16a 已完成**（JWT 已带 userKey/userType，Controller 已动态解析）
> **目标**: AuthService 从硬编码 → profile 表查询 + 4 处低风险 Service 去硬编码

---

## 🚨 执行顺序硬约束

```
Phase 1: 补 findByPhone 等 Repository 方法（基础设施）
  → 编译验证
Phase 2: AuthService 动态化（最高风险，单独做+单独验证）
  → 编译验证 + 四端登录验证（必须全过才进下一步）
Phase 3: 低风险 Service 层 4 处替换
  → 每处改完编译验证
Phase 4: 全端回归
```

**AuthService 必须单独先过，再动 Service 层。**

---

## ⚠️ 本次范围（6 处，从原 S16c 的 8 处中选出）

| # | 位置 | 硬编码 | 改法 | 风险 |
|---|---|---|---|---|
| 1 | AuthService:48-77 | 4 个 if 分支 | 查 profile 表 | **高** |
| 2 | AdminStatsService:38 | `countBy...("doc_main", ...)` | 改为全量聚合 | 低 |
| 3 | AdminStatsService:45 | `countBy...("doc_main", ...)` | 同上 | 低 |
| 4 | AdminCareGapService:121 | `getOrDefault(..., "doc_main")` | doctorKey 必填校验 | 低 |
| 5 | AdminMedCenterService:69-70 | switch `"li_mother"/"li_father"` | 查 hgi_scores.riskLevel | 低-中 |
| 6 | CaregiverService:118 | `"cg_main"` fallback | fallback 改 log.warn | 低 |

### 不在本次范围（拆到 S16c-2）

| 位置 | 原因 |
|---|---|
| CrossEndService:142 — `"li_main"` fallback 改抛异常 | **行为语义变化**：从"脏但能跑"变成直接 fail |
| FollowupScheduler:45 — 按签约医生分配 | **业务分配逻辑修正**：不是简单去硬编码，需要签约关系查询 |

---

## 执行计划

### Phase 1: 补 Repository 方法

#### 1.1 DoctorProfileRepository

**文件**: `backend/.../admin/DoctorProfileRepository.java`

```java
Optional<DoctorProfile> findByPhone(String phone);
```

#### 1.2 CaregiverProfileRepository

**文件**: `backend/.../homevisit/CaregiverProfileRepository.java`

```java
Optional<CaregiverProfile> findByPhone(String phone);
```

#### 1.3 HealthProfileRepository

**文件**: `shared-domain/.../profile/HealthProfileRepository.java`

```java
Optional<HealthProfile> findByPhone(String phone);
```

#### 1.4 FollowupTaskRepository

**文件**: `backend/.../followup/FollowupTaskRepository.java`（或 shared-domain 中，视实际位置）

```java
long countByStatus(String status);
long countByDueDateBeforeAndStatusIn(LocalDate date, List<String> statuses);
```

编译验证：
```bash
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q
```

---

### Phase 2: AuthService 动态化

> **这是整个 S16 改造中最危险的一步。一旦 `findByPhone` 查不到、或 phone 不一致、或返回 key/name 不一致，四端登录全挂。**
> **必须在编译通过后立即启动 H2 逐一测试四端登录。**

**文件**: `backend/.../auth/AuthService.java`

#### 2.1 注入 Repository

```java
private final DoctorProfileRepository doctorProfileRepo;
private final CaregiverProfileRepository caregiverProfileRepo;
private final HealthProfileRepository healthProfileRepo;
```

#### 2.2 重写 login() 方法

```java
public LoginResponse login(LoginRequest request) {
    String phone = request.getPhone();
    String password = request.getPassword();

    // 1. 管理员 — 保留硬编码（无 profile 表）
    if (ADMIN_PHONE.equals(phone)) {
        if (!passwordEncoder.matches(password, adminPwdHash)) {
            throw new IllegalArgumentException("手机号或密码错误");
        }
        String token = jwtTokenProvider.createToken(ADMIN_PHONE, "ROLE_ADMIN", "admin", "admin");
        return new LoginResponse(token, "admin", ADMIN_NAME, "ROLE_ADMIN");
    }

    // 2. 医生 — 查 doctor_profiles
    Optional<DoctorProfile> doc = doctorProfileRepo.findByPhone(phone);
    if (doc.isPresent()) {
        if (!passwordEncoder.matches(password, doctorPwdHash)) {
            throw new IllegalArgumentException("手机号或密码错误");
        }
        DoctorProfile d = doc.get();
        String token = jwtTokenProvider.createToken(phone, "ROLE_DOCTOR", d.getDoctorKey(), "doctor");
        return new LoginResponse(token, d.getDoctorKey(), d.getName(), "ROLE_DOCTOR");
    }

    // 3. 照护师 — 查 caregiver_profiles
    Optional<CaregiverProfile> cg = caregiverProfileRepo.findByPhone(phone);
    if (cg.isPresent()) {
        if (!passwordEncoder.matches(password, caregiverPwdHash)) {
            throw new IllegalArgumentException("手机号或密码错误");
        }
        CaregiverProfile c = cg.get();
        String token = jwtTokenProvider.createToken(phone, "ROLE_CAREGIVER", c.getCaregiverKey(), "caregiver");
        return new LoginResponse(token, c.getCaregiverKey(), c.getName(), "ROLE_CAREGIVER");
    }

    // 4. 参保人 — 查 health_profiles
    Optional<HealthProfile> hp = healthProfileRepo.findByPhone(phone);
    if (hp.isPresent()) {
        if (!passwordEncoder.matches(password, demoPwdHash)) {
            throw new IllegalArgumentException("手机号或密码错误");
        }
        HealthProfile h = hp.get();
        String token = jwtTokenProvider.createToken(phone, "ROLE_INSURED", h.getPersonaKey(), "patient");
        return new LoginResponse(token, h.getPersonaKey(), h.getName(), "ROLE_INSURED");
    }

    throw new IllegalArgumentException("手机号或密码错误");
}
```

> **密码仍用内存 hash**（profile 表无 password 列）。这是过渡方案——每种角色统一密码。
> 真正的密码存储需要给 profile 表加 password_hash 列，属于 S17+ 范围。

> **参保人端特殊说明**：health_profiles 有 5 个 persona（li_main/li_father/li_mother/li_wife/li_child），
> 但只有 `li_main` 的 phone (`13800138000`) 匹配登录手机号。其他 4 个 persona 是家庭成员，
> 通过 li_main 登录后按 personaKey 切换访问，不需要独立登录。

#### 2.3 可删除的常量（先注释不删）

```java
// 以下常量在新逻辑中不再需要，但保留也无害
// 等全端回归通过后再清理
// private static final String DOCTOR_KEY       = "doc_main";
// private static final String CAREGIVER_KEY    = "cg_main";
// private static final String DEMO_PERSONA_KEY = "li_main";
// private static final String DOCTOR_NAME      = "王医生（家庭医生）";  // S16a 已改为"张建国"
// private static final String CAREGIVER_NAME   = "张梅花（照护师）";    // S16a 已改为"陈慧敏"
// private static final String DEMO_NAME        = "李伟（演示账户）";
```

#### Phase 2 验证（必须全过才进 Phase 3）

```bash
# 1. 编译
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q

# 2. 启动 H2
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 8

# 3. 四端登录逐一验证
for CRED in '{"phone":"13900139000","password":"admin123"}' \
            '{"phone":"13700137000","password":"doctor123"}' \
            '{"phone":"13600136000","password":"care123"}' \
            '{"phone":"13800138000","password":"demo123"}'; do
  echo "--- Login: $CRED ---"
  curl -s http://localhost:8080/api/v1/auth/login \
    -H 'Content-Type: application/json' -d "$CRED" | python3 -c "
import sys,json
d=json.load(sys.stdin).get('data',{})
print('name:', d.get('name'), '| key:', d.get('personaKey'), '| role:', d.get('role'))
"
done
# 预期：
#   管理员 | admin | ROLE_ADMIN
#   张建国 | doc_main | ROLE_DOCTOR
#   陈慧敏 | cg_main | ROLE_CAREGIVER
#   李伟 | li_main | ROLE_INSURED

# 4. 验证 JWT payload 包含正确 userKey
DOC_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13700137000","password":"doctor123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

echo "$DOC_TOKEN" | cut -d. -f2 | base64 -d 2>/dev/null | python3 -m json.tool
# 预期：userKey=doc_main, userType=doctor
```

---

### Phase 3: 低风险 Service 层 4 处替换

> Phase 2 四端登录全过后再做。

#### 3.1 AdminStatsService — 查询口径从单医生改为全量

**文件**: `backend/.../admin/AdminStatsService.java`

```java
// 原（line 38）
long completedTasks = followupTaskRepo.countByDoctorKeyAndStatus("doc_main", "completed");
// 改为
long completedTasks = followupTaskRepo.countByStatus("completed");

// 原（line 44-45）
long overdueCount = followupTaskRepo.countByDoctorKeyAndDueDateBeforeAndStatusIn(
    "doc_main", LocalDate.now(), List.of("pending", "called"));
// 改为
long overdueCount = followupTaskRepo.countByDueDateBeforeAndStatusIn(
    LocalDate.now(), List.of("pending", "called"));
```

> **口径确认**：admin overview 展示的是全院数据，不是单医生数据。原来分母（totalTasks）就是全量 `.count()`，分子锁定 `"doc_main"` 是 bug。改后分子分母对齐。

编译验证后测试：
```bash
curl -s http://localhost:8080/api/v1/admin/stats/overview \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; d=json.load(sys.stdin)['data']
print('completedTasks:', d.get('completedTasks'), 'overdueCount:', d.get('overdueCount'))
"
```

#### 3.2 AdminCareGapService — doctorKey 必填校验

**文件**: `backend/.../caregap/AdminCareGapService.java`

```java
// 原（line 121）
String doctorKey = (String) body.getOrDefault("doctorKey", "doc_main");

// 改为
String doctorKey = (String) body.get("doctorKey");
if (doctorKey == null || doctorKey.isBlank()) {
    throw new IllegalArgumentException("doctorKey 为必填项");
}
```

> 管理端前端派发 CareGap 时已在 request body 中发送 doctorKey，这只是收紧后端校验。

#### 3.3 AdminMedCenterService — 假 riskLevel 改查 hgi_scores

**文件**: `backend/.../med/AdminMedCenterService.java`

```java
// 原（line 67-73）
private String resolveRiskLevel(String personaKey) {
    return switch (personaKey) {
        case "li_mother" -> "R3";
        case "li_father" -> "R4";
        default -> "R2";
    };
}

// 改为
private String resolveRiskLevel(String personaKey) {
    return hgiScoreRepo.findTopByPersonaKeyOrderByCalculatedAtDesc(personaKey)
        .map(HgiScore::getRiskLevel)
        .orElse("R2");
}
```

**需注入**: `HgiScoreRepository`（已有 `findTopByPersonaKeyOrderByCalculatedAtDesc` 方法）

> `AdminStatsService.getPatientList()` 已用同样的查询模式（line ~228），此处对齐。

#### 3.4 CaregiverService — fallback 改 log.warn

**文件**: `backend/.../homevisit/CaregiverService.java`

```java
// 原（line 118）
sc.setDoctorKey(r.getCaregiverKey() != null ? r.getCaregiverKey() : "cg_main");

// 改为
String cgKey = r.getCaregiverKey();
if (cgKey == null || cgKey.isBlank()) {
    log.warn("HomeVisitRecord {} caregiverKey 为空，使用 fallback", r.getId());
    cgKey = "cg_main";
}
sc.setDoctorKey(cgKey);
```

> visit record 的 caregiverKey 应该始终有值（是查询条件），但加 warn 可以发现数据问题。

---

## Phase 4 全端回归验证

```bash
# 医生端
curl -s http://localhost:8080/api/v1/doctor/me \
  -H "Authorization: Bearer $DOC_TOKEN" | python3 -c "
import sys,json; d=json.load(sys.stdin)['data']; print('doctor OK:', d.get('name'))
"

# 照护师端
CG_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13600136000","password":"care123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

curl -s http://localhost:8080/api/v1/caregiver/me \
  -H "Authorization: Bearer $CG_TOKEN" | python3 -c "
import sys,json; d=json.load(sys.stdin)['data']; print('caregiver OK:', d.get('name', d.get('caregiverName')))
"

# 参保人端
PATIENT_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13800138000","password":"demo123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

curl -s "http://localhost:8080/api/v1/health/li_main/contextual-summary?since=0" \
  -H "Authorization: Bearer $PATIENT_TOKEN" | python3 -c "
import sys,json; print('patient OK:', json.load(sys.stdin)['data']['aiNarrative'][:30])
"

# 前端 build
cd /Users/qq.huang/COPY-practice/frontend && npx vite build --mode shanghai
```

---

## 文件改动清单

| Phase | # | 文件 | 改动 | 风险 |
|---|---|---|---|---|
| **1** | 1 | `DoctorProfileRepository.java` | 加 `findByPhone` | 低 |
| **1** | 2 | `CaregiverProfileRepository.java` | 加 `findByPhone` | 低 |
| **1** | 3 | `HealthProfileRepository.java` | 加 `findByPhone` | 低 |
| **1** | 4 | `FollowupTaskRepository.java` | 加 `countByStatus` + `countByDueDateBeforeAndStatusIn` | 低 |
| **2** | 5 | `auth/AuthService.java` | 注入 3 Repo + login() 重写 | **高** |
| **3** | 6 | `admin/AdminStatsService.java:38,45` | 改为全量聚合 | 低 |
| **3** | 7 | `caregap/AdminCareGapService.java:121` | doctorKey 必填校验 | 低 |
| **3** | 8 | `med/AdminMedCenterService.java:67-73` | 查 hgi_scores.riskLevel | 低-中 |
| **3** | 9 | `homevisit/CaregiverService.java:118` | fallback 改 log.warn | 低 |

---

## 不做（拆到 S16c-2）

- `CrossEndService:142` — `"li_main"` fallback 改抛异常（行为语义变化，需单独评估）
- `FollowupScheduler:45` — 按签约医生分配（业务分配逻辑修正，需签约关系查询基础设施）

## 不做（超出 S16 范围）

- 给 profile 表加 `password_hash` 列（密码仍用内存 hash，S17+）
- 管理员迁移到 profile 表（admin 无 profile，保留硬编码）
- 删除 AuthService 不再使用的常量（先注释，等全端回归后清理）
