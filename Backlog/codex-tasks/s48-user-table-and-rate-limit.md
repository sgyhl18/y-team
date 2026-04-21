# S48: D2 工程就绪度次轮 — 用户表 bcrypt + API 限流

> **日期**: 2026-04-12 | **状态**: 待执行
> **类型**: D2 P0 次轮（安全类双项打包）
> **前置**: S47 完成（密钥外部化 + zenmux 链路断开 + 生产配置 + Go-Live Gate 快照就位）
> **对应台账**: **D2-02**（用户表 + bcrypt + 角色权限）+ **D2-04**（Spring Security RBAC API 限流）
> **目标**: 消灭 AuthService 4 个明文常量硬编码，用 `users` 表统一身份存储；补齐 API 限流，填完 D2-04 的最后一半
> **核心原则**: 最小侵入架构升级；保持前端契约不变；保持现有测试账号可登录（便于试点演示）

---

## ⚠️ 本期性质声明

S48 是 **S47 之后的第二个 D2 P0 Sprint**，目标很明确：清零内部开发阻塞的 3 项中的 2 项（D2-02 + D2-04），让 S49 只剩最后一项（D2-06 Flyway 种子分离）。

**本期 Sprint 的核心判断**（已实查支撑）：

1. **AuthService 架构已对，数据层错** — `BCryptPasswordEncoder` + `matches()` 路径早就正确，问题是"4 个明文常量硬编码在 Java" + "所有同角色用户共享一个 hash"（所有医生都是 `doctor123`）+ "Admin 完全无表支持"。**本期只改数据层**：建 `users` 表 + 迁移 seed + AuthService 逻辑替换，**不动 JWT / SecurityConfig / 前端契约**
2. **SecurityConfig RBAC URL 级已完整** — `/admin/**` / `/doctor/**` / `/caregiver/**` 三层角色判断已就位（`SecurityConfig.java:36-38`）；Swagger 生产关闭 S47 已做（通过 `springdoc.api-docs.enabled: false`）。**D2-04 只剩 API 限流**
3. **最小集原则**：本期**不做**改密码端点 / 锁定机制 / 失败计数 / admin 用户管理页 / 管理员可创建用户 UI — 这些都是增强集，留给未来运营需求驱动的独立 Sprint

---

## 现状盘点（基于代码实查，非估算）

### D2-02 相关现状

**`AuthService.java`（已 Read）**：

```java
// 4 个明文常量
DEMO_PLAINTEXT   = "demo123";      // 所有参保人共享
ADMIN_PLAINTEXT  = "admin123";     // admin 专用，但 admin 无表支持
DOCTOR_PLAINTEXT = "doctor123";    // 所有医生共享
CAREGIVER_PLAINTEXT = "care123";   // 所有照护师共享

// @PostConstruct 时 runtime bcrypt encode
demoPwdHash      = passwordEncoder.encode(DEMO_PLAINTEXT);
adminPwdHash     = passwordEncoder.encode(ADMIN_PLAINTEXT);
doctorPwdHash    = passwordEncoder.encode(DOCTOR_PLAINTEXT);
caregiverPwdHash = passwordEncoder.encode(CAREGIVER_PLAINTEXT);

// login() 按 phone 先匹配 admin 特例，再依次查 doctor_profiles / caregiver_profiles / health_profiles
```

**业务 profile 表里的 phone 分布**：

| 表 | 记录 | 代表 phone |
|---|---|---|
| `doctor_profiles` | 3 条 | 13700137000 (doc_main) / 13700137001 / 13700137002 |
| `caregiver_profiles` | 1 条 | 13600136000 (cg_main) |
| `health_profiles` | 多个 persona，**部分有 phone** | 13800138000 (li_main 等)、其他城市 demo persona |

**admin**：**没有任何表**，`AuthService` 里硬编码 `ADMIN_PHONE = "13900139000"` / `ADMIN_NAME = "管理员"`。

### D2-04 相关现状

**`SecurityConfig.java`（已 Read）**：
- ✅ RBAC URL 级齐全：`/admin/**` hasRole ADMIN / `/doctor/**` hasRole DOCTOR / `/caregiver/**` hasRole CAREGIVER
- ✅ CORS preflight permitAll
- ✅ `/auth/**` + `/error` permitAll
- ✅ Stateless session + JWT filter before UsernamePasswordAuthenticationFilter
- ✅ CSRF / formLogin / httpBasic 禁用
- ❌ **无任何限流**（0 个 rate limit filter / bucket / interceptor）

**Swagger 生产关闭**（S47 已做）：
- `application-prod.yml` L27-30 `springdoc.api-docs.enabled: false` + `swagger-ui.enabled: false`
- SecurityConfig 仍然 permitAll `/swagger-ui/**`，但 springdoc 禁用后这些路径根本不存在（404），**不是安全风险**
- 本期无需再动 SecurityConfig 的 swagger permitAll

### 前端登录契约（不能改）

**`frontend/api.ts:101-118`**：`LoginResponse` 结构 `{accessToken, personaKey, name, role}`，四端前端共用相同结构。本期 S48 必须保持此结构不变。

---

## 🔒 本期硬约束（3 条）

### 约束 1：前端契约零改动

`POST /api/v1/auth/login` 返回的 `LoginResponse` 结构在 S48 前后必须完全一致：

```
{
  accessToken: "...",
  personaKey: "...",  // admin 为 "admin"
  name: "...",
  role: "ROLE_ADMIN" | "ROLE_DOCTOR" | "ROLE_CAREGIVER" | "ROLE_INSURED"
}
```

任何偏离都会导致四端（参保人 / 医生 / 照护师 / 管理）的登录页面断链。S48-D 前端回归必须覆盖 4 个登录入口。

### 约束 2：测试账号可登录

现有 4 套测试账号必须在 S48 后仍可登录（便于试点演示和内部测试）：

| 端 | Phone | 密码 |
|---|---|---|
| 参保人（主账号） | 13800138000 | `demo123` |
| 管理 | 13900139000 | `admin123` |
| 医生 | 13700137000 | `doctor123` |
| 照护师 | 13600136000 | `care123` |

这些是初始 seed，不代表"生产环境必须使用"。生产环境的 seed 密码通过环境变量覆盖（S48-B 的 `UserSeeder` 设计支持）。

### 约束 3：每个用户独立 hash

S48 后，**禁止出现多个用户共享同一个 password_hash 的情况**。即使初始明文相同（都是 `doctor123`），也必须每条用户记录独立 bcrypt encode（salt 不同 → hash 不同），符合 `BCryptPasswordEncoder` 的标准使用方式。

---

## 执行计划（5 步）

执行顺序：`A → B → C → D → E`。A/B 是 D2-02 两段，C 是 D2-04 限流，D 是回归，E 是 Go-Live Gate 刷新。

### S48-A: `users` 表 + V98 migration

**新建文件**：`backend/src/main/resources/db/migration/V98__users_table.sql`

```sql
CREATE TABLE users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    phone VARCHAR(20) NOT NULL UNIQUE,
    password_hash VARCHAR(200) NOT NULL,
    role VARCHAR(30) NOT NULL COMMENT 'ROLE_ADMIN | ROLE_DOCTOR | ROLE_CAREGIVER | ROLE_INSURED',
    user_key VARCHAR(100) COMMENT '关联业务表：doctor_key / caregiver_key / persona_key；admin 为 "admin"',
    user_type VARCHAR(20) COMMENT 'admin | doctor | caregiver | patient',
    name VARCHAR(100),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_users_phone (phone),
    INDEX idx_users_user_key (user_key),
    INDEX idx_users_role (role)
);
```

**关键设计**：
- `phone UNIQUE` — 手机号是登录唯一标识
- `password_hash VARCHAR(200)` — bcrypt 标准长度 60，预留空间给未来 scrypt/argon2
- `role` 直接存 `ROLE_*` 格式，和 JWT claim 对齐，避免 runtime 转换
- `user_key` 冗余存储业务表关联 key，避免每次 login 都联表（性能 + 简洁）
- `name` 冗余字段，避免每次 login 联表取 profile.name
- `active` 预留禁用开关（本期不做 UI 禁用操作，但字段先建，未来增强集可用）
- **故意不建的字段**：`failed_login_count`、`locked_until`、`last_login_at` — 这些是未来运营需求，本期最小集不做

**Entity + Repository**：

- `User.java`（新建）：`@Entity` 映射 users 表
- `UserRepository.java`（新建）：`extends JpaRepository<User, Long>` + `Optional<User> findByPhone(String phone)`

**验证**：
- `mvn compile -pl shared-domain,backend -q` 全绿
- H2 profile 启动 → `SELECT COUNT(*) FROM users` → 0（表已建，空表）

---

### S48-B: `UserSeeder` + `AuthService` 重构

#### B-1: `UserSeeder @Component`（启动时幂等 seed）

**新建文件**：`backend/src/main/java/com/hgi/healtharchive/domain/auth/UserSeeder.java`

**设计原则**：
- 实现 `ApplicationRunner`，Spring Boot 启动完成后运行
- **幂等**：先检查 `users` 表是否为空，非空直接退出（避免生产环境误覆盖）
- 从 4 个来源汇总 seed 用户：
  1. Admin 硬编码 1 条（`admin` / 13900139000 / role=ROLE_ADMIN / user_key=admin / user_type=admin / name="管理员"）
  2. `doctor_profiles` 全表扫描，每条生成一条 users 记录（role=ROLE_DOCTOR / user_key=doctor_key / user_type=doctor）
  3. `caregiver_profiles` 全表扫描，同上（role=ROLE_CAREGIVER）
  4. `health_profiles WHERE phone IS NOT NULL AND phone <> ''`，同上（role=ROLE_INSURED / user_key=persona_key / user_type=patient）
- 每条用户**独立 bcrypt encode**（即使初始明文相同，每次 encode 的 salt 不同）
- 初始明文密码**通过配置读取**，而非硬编码在 Java：

```yaml
# application-dev.yml（新增段落）
hgi:
  seed:
    initial-password:
      admin: ${SEED_ADMIN_PASSWORD:admin123}
      doctor: ${SEED_DOCTOR_PASSWORD:doctor123}
      caregiver: ${SEED_CAREGIVER_PASSWORD:care123}
      insured: ${SEED_INSURED_PASSWORD:demo123}
```

生产环境必须通过 env var 覆盖默认值（否则启动日志警告）。

**UserSeeder 伪代码**：

```java
@Component
@RequiredArgsConstructor
@Slf4j
public class UserSeeder implements ApplicationRunner {

    private final UserRepository userRepo;
    private final DoctorProfileRepository doctorRepo;
    private final CaregiverProfileRepository caregiverRepo;
    private final HealthProfileRepository profileRepo;
    private final PasswordEncoder passwordEncoder;

    @Value("${hgi.seed.initial-password.admin:admin123}")
    private String adminPassword;
    // ... 同样 4 个 @Value

    @Value("${spring.profiles.active:default}")
    private String activeProfile;

    @Override
    public void run(ApplicationArguments args) {
        long existing = userRepo.count();
        if (existing > 0) {
            log.info("[UserSeeder] profile={}, users table non-empty (existing={}), SKIP seed to protect real data",
                activeProfile, existing);
            return;
        }

        // 🚨 Prod + 空表是高风险信号：要么是首次初始化（正常），要么是数据库没迁对（异常）
        // 用 warn 级别提高可见性，避免两种情况被混淆
        if (activeProfile.contains("prod")) {
            log.warn("[UserSeeder] ⚠️ profile=prod AND users table is EMPTY. " +
                "This is either first-time initialization OR a database migration failure. " +
                "Seeding default users now. If this is unexpected, STOP the service and investigate.");
        } else {
            log.info("[UserSeeder] profile={}, users table empty, begin seeding default users", activeProfile);
        }

        // 1. Admin
        insertUser("13900139000", adminPassword, "ROLE_ADMIN", "admin", "admin", "管理员");

        // 2. Doctors
        doctorRepo.findAll().stream()
            .filter(d -> d.getPhone() != null && !d.getPhone().isBlank())
            .forEach(d -> insertUser(d.getPhone(), doctorPassword, "ROLE_DOCTOR",
                d.getDoctorKey(), "doctor", d.getName()));

        // 3. Caregivers
        caregiverRepo.findAll().stream()
            .filter(c -> c.getPhone() != null && !c.getPhone().isBlank())
            .forEach(c -> insertUser(c.getPhone(), caregiverPassword, "ROLE_CAREGIVER",
                c.getCaregiverKey(), "caregiver", c.getName()));

        // 4. Insured (health profiles with phone)
        profileRepo.findAll().stream()
            .filter(p -> p.getPhone() != null && !p.getPhone().isBlank())
            .forEach(p -> insertUser(p.getPhone(), insuredPassword, "ROLE_INSURED",
                p.getPersonaKey(), "patient", p.getName()));

        log.info("[UserSeeder] seeded {} users", userRepo.count());

        // 安全警告
        if ("admin123".equals(adminPassword) || "doctor123".equals(doctorPassword)
            || "care123".equals(caregiverPassword) || "demo123".equals(insuredPassword)) {
            log.warn("[UserSeeder] ⚠️ SECURITY: default demo passwords in use. Set SEED_*_PASSWORD env vars for production.");
        }
    }

    private void insertUser(String phone, String plaintext, String role,
                            String userKey, String userType, String name) {
        User u = new User();
        u.setPhone(phone);
        u.setPasswordHash(passwordEncoder.encode(plaintext));  // 每次调用产生不同 salt/hash
        u.setRole(role);
        u.setUserKey(userKey);
        u.setUserType(userType);
        u.setName(name);
        u.setActive(true);
        userRepo.save(u);
    }
}
```

**重要**：
- 这个 Seeder 对**dev / h2 / prod** 三个 profile 都跑
- 幂等：生产环境启动时若 users 表已有数据（可能来自真实医保局数据对接），Seeder 跳过，不覆盖真实数据
- 初始密码配置化，生产环境 **必须** 设 env var 覆盖默认，否则启动 log 警告

#### B-2: `AuthService` 重构

**改动文件**：`backend/src/main/java/com/hgi/healtharchive/domain/auth/AuthService.java`

**新版本**（简化大幅）：

```java
@Service
@RequiredArgsConstructor
public class AuthService {

    private final JwtTokenProvider jwtTokenProvider;
    private final PasswordEncoder passwordEncoder;
    private final UserRepository userRepo;

    public LoginResponse login(LoginRequest request) {
        String phone = request.getPhone();
        String password = request.getPassword();

        User user = userRepo.findByPhone(phone)
            .orElseThrow(() -> new IllegalArgumentException("手机号或密码错误"));

        if (!Boolean.TRUE.equals(user.getActive())) {
            throw new IllegalArgumentException("账号已禁用，请联系管理员");
        }

        if (!passwordEncoder.matches(password, user.getPasswordHash())) {
            throw new IllegalArgumentException("手机号或密码错误");
        }

        String token = jwtTokenProvider.createToken(
            phone,
            user.getRole(),
            user.getUserKey(),
            user.getUserType()
        );

        return new LoginResponse(
            token,
            user.getUserKey(),
            user.getName(),
            user.getRole()
        );
    }
}
```

**删除的内容**：
- 所有 4 个 `*_PLAINTEXT` 明文常量
- 所有 4 个 `*_PwdHash` 字段 + `@PostConstruct` 初始化
- `ADMIN_PHONE` / `ADMIN_NAME` 硬编码
- 3 个 Repository 注入（`doctorProfileRepo` / `caregiverProfileRepo` / `healthProfileRepo`）
- 4 个角色分支（全部统一为一次查询 + 一次比较）

**行数对比**：原 97 行 → 新版 ~40 行

**关键约束**：
- 错误信息"手机号或密码错误"保持一致（不泄露用户是否存在）
- **`LoginResponse.personaKey` 对 admin 必须稳定返回 `"admin"`**（前端管理端依赖这个字面值判断角色，变了会断链）
- `LoginResponse` 构造参数顺序严格一致

#### B-2 权衡记录：`active=false` 错误提示策略

当前方案的错误提示分两档：

| 场景 | 响应文案 |
|---|---|
| 用户不存在 / 密码错误 | "手机号或密码错误" |
| 用户存在且密码正确但 active=false | "账号已禁用，请联系管理员" |

**权衡说明**：
- 第二种文案会**暴露"该账号存在"** 的信息，违反"不泄露用户是否存在"的严格安全原则
- **但本期决定保留这个行为**，理由：
  1. GRYBY 是医保局内部系统，非公网开放注册平台，"用户枚举攻击"威胁模型较弱
  2. 运营可解释性优先 — 让管理员和用户都能理解"禁用生效"这个状态
  3. 本期 Sprint 的核心目标是安全收口，不是 threat model 调优，过度保守会让运营体验变差
- **如果未来威胁模型升级**（例如系统开放给外部供应商登录），可单独提一个 Sprint 统一改为"手机号或密码错误"，同时把禁用原因写 audit log
- 此权衡已和芹芹（2026-04-12 S48 评审）确认

#### B-3: 配置补充

`application-dev.yml` 新增 `hgi.seed.initial-password` 段（见 B-1）
`application-prod.yml` 同样新增段，但默认值不同（或无默认，强制 env var）
`application-h2.yml` 同 dev（便于测试）
`.env.example` 新增 4 个 SEED_*_PASSWORD 环境变量说明

**验证**：
- `mvn compile -pl shared-domain,backend -q` 全绿
- 启动 h2 profile → 日志出现 `[UserSeeder] seeded N users`
- `SELECT count(*) FROM users` → ≥ 5（admin + 3 doctor + 1 caregiver + N insured）
- `SELECT phone, role, user_key, name, LENGTH(password_hash) FROM users` → hash 长度约 60 字符
- `SELECT COUNT(DISTINCT password_hash) FROM users WHERE role = 'ROLE_DOCTOR'` → **等于医生数量**（每个医生独立 hash，非共享）
- 四端登录 smoke：
  - admin/13900139000/admin123 → 返回 ROLE_ADMIN ✅
  - doctor/13700137000/doctor123 → 返回 ROLE_DOCTOR + doc_main ✅
  - caregiver/13600136000/care123 → 返回 ROLE_CAREGIVER + cg_main ✅
  - enrollee/13800138000/demo123 → 返回 ROLE_INSURED + 某个 persona_key ✅

---

### S48-C: `RateLimitFilter` + bucket 配置

**目标**：为 S48 的第二项 D2-04 API 限流落地。实现 in-memory token bucket + filter chain 接入。

#### C-1: `RateLimitFilter` 实现

**新建文件**：
- `backend/src/main/java/com/hgi/healtharchive/security/RateLimitFilter.java`
- `backend/src/main/java/com/hgi/healtharchive/security/RateLimitBucket.java`

**设计决策**：
- **不引入 bucket4j 依赖** — 当前单实例部署，手写 token bucket 成本可控（~80 行），避免引入 Maven 依赖
- **线程安全的 bucket**：`synchronized tryConsume` + 原子计数器 + Caffeine cache 管理生命周期。**不是无锁实现**，但对当前 QPS 量级（单实例 < 100 req/s）足够
- **⚠️ 单机限流声明**：本实现仅作用于**当前 JVM 实例内存**，多实例部署时各实例独立计数，不共享状态。多实例场景不适用，届时需切换 bucket4j + Redis 或等价分布式方案
- **三档限流**：
  1. `/auth/login` 严格 per-IP：dev/h2 默认 **10 req / 分钟**，**prod 默认收紧到 5 req / 分钟**（防暴力破解）
  2. 已认证用户 per-user：**300 req / 分钟**（正常使用不会触发）
  3. 未认证其他端点 per-IP：**60 req / 分钟**（防爬虫）
- **超限响应**：HTTP 429 + JSON `{"code":429,"error":"RATE_LIMIT_EXCEEDED","msg":"请求过于频繁，请稍后重试"}` + `Retry-After` header
- **Bucket 清理**：用 Caffeine cache（`expireAfterAccess(10, MINUTES)`），避免 Map 无限增长
- **IP 获取**：支持 `X-Forwarded-For` 首段（为将来反向代理部署预留）

**RateLimitBucket 伪代码**：

```java
public class RateLimitBucket {
    private final int capacity;
    private final long refillIntervalNanos;  // 每 refillIntervalNanos 补 1 个 token
    private final AtomicLong tokens;
    private final AtomicLong lastRefillAt;

    public RateLimitBucket(int perMinute) {
        this.capacity = perMinute;
        this.refillIntervalNanos = TimeUnit.MINUTES.toNanos(1) / perMinute;
        this.tokens = new AtomicLong(perMinute);
        this.lastRefillAt = new AtomicLong(System.nanoTime());
    }

    public synchronized boolean tryConsume() {
        refill();
        if (tokens.get() > 0) {
            tokens.decrementAndGet();
            return true;
        }
        return false;
    }

    private void refill() {
        long now = System.nanoTime();
        long elapsed = now - lastRefillAt.get();
        long tokensToAdd = elapsed / refillIntervalNanos;
        if (tokensToAdd > 0) {
            tokens.updateAndGet(t -> Math.min(capacity, t + tokensToAdd));
            lastRefillAt.addAndGet(tokensToAdd * refillIntervalNanos);
        }
    }
}
```

**RateLimitFilter 伪代码**（关键逻辑）：

```java
@Component
@RequiredArgsConstructor
@Slf4j
public class RateLimitFilter extends OncePerRequestFilter {

    private final Cache<String, RateLimitBucket> ipBuckets = Caffeine.newBuilder()
        .expireAfterAccess(10, TimeUnit.MINUTES)
        .maximumSize(10_000)
        .build();

    private final Cache<String, RateLimitBucket> userBuckets = Caffeine.newBuilder()
        .expireAfterAccess(10, TimeUnit.MINUTES)
        .maximumSize(10_000)
        .build();

    @Value("${hgi.rate-limit.login-per-minute:10}")
    private int loginPerMinute;

    @Value("${hgi.rate-limit.user-per-minute:300}")
    private int userPerMinute;

    @Value("${hgi.rate-limit.anonymous-per-minute:60}")
    private int anonymousPerMinute;

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse resp, FilterChain chain) {
        String path = req.getRequestURI();
        String ip = clientIp(req);

        // 1. Login 严格限流
        if (path.endsWith("/auth/login")) {
            RateLimitBucket b = ipBuckets.get("login:" + ip, k -> new RateLimitBucket(loginPerMinute));
            if (!b.tryConsume()) {
                respond429(resp, "登录请求过于频繁，请 1 分钟后再试");
                return;
            }
        }

        // 2. 已认证 / 未认证分别限流
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && auth.getPrincipal() != null
            && !"anonymousUser".equals(auth.getPrincipal())) {
            String userKey = auth.getName();
            RateLimitBucket b = userBuckets.get("user:" + userKey, k -> new RateLimitBucket(userPerMinute));
            if (!b.tryConsume()) {
                respond429(resp, "请求过于频繁，请稍后重试");
                return;
            }
        } else {
            RateLimitBucket b = ipBuckets.get("anon:" + ip, k -> new RateLimitBucket(anonymousPerMinute));
            if (!b.tryConsume()) {
                respond429(resp, "请求过于频繁，请稍后重试");
                return;
            }
        }

        chain.doFilter(req, resp);
    }

    private String clientIp(HttpServletRequest req) {
        String xff = req.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        return req.getRemoteAddr();
    }

    private void respond429(HttpServletResponse resp, String msg) throws IOException {
        resp.setStatus(429);
        resp.setHeader("Retry-After", "60");
        resp.setContentType("application/json;charset=UTF-8");
        resp.getWriter().write("{\"code\":429,\"error\":\"RATE_LIMIT_EXCEEDED\",\"msg\":\"" + msg + "\"}");
    }
}
```

#### C-2: SecurityConfig 接入

**改动**：`SecurityConfig.java` 添加 `RateLimitFilter`，放在 `JwtAuthFilter` **之后**（这样已认证用户的 userKey 已经解析，可以按 user 维度限流）：

```java
.addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class)
.addFilterAfter(rateLimitFilter, JwtAuthFilter.class)  // 新增
```

**注意**：`auth/login` 端点在 JwtAuthFilter 之前匹配（因为没有 token），此时 SecurityContext 的 Authentication 为 null，会落到"未认证 per-IP"分支。但 login 端点**又有自己的严格 per-IP 限流**（10/min），所以 login 端点会过两次限流（严格 IP login bucket + 宽松 IP anon bucket），双重保护。

#### C-3: 配置与 pom.xml

**`pom.xml`**：引入 Caffeine（如果项目未有）：

```xml
<dependency>
    <groupId>com.github.ben-manes.caffeine</groupId>
    <artifactId>caffeine</artifactId>
    <version>3.1.8</version>
</dependency>
```

（需先 grep 确认是否已经有 Caffeine 依赖）

**`application-dev.yml`** / **`application-h2.yml`**：dev 宽松默认

```yaml
hgi:
  rate-limit:
    login-per-minute: ${HGI_RATE_LIMIT_LOGIN_PER_MINUTE:10}   # dev: 10 便于本地调试
    user-per-minute: ${HGI_RATE_LIMIT_USER_PER_MINUTE:300}
    anonymous-per-minute: ${HGI_RATE_LIMIT_ANONYMOUS_PER_MINUTE:60}
```

**`application-prod.yml`**：prod 严格默认（**login 收紧到 5/min**，其他保持一致）

```yaml
hgi:
  rate-limit:
    login-per-minute: ${HGI_RATE_LIMIT_LOGIN_PER_MINUTE:5}    # prod: 5 更保守，防暴力破解
    user-per-minute: ${HGI_RATE_LIMIT_USER_PER_MINUTE:300}
    anonymous-per-minute: ${HGI_RATE_LIMIT_ANONYMOUS_PER_MINUTE:60}
```

**设计意图**：通过 profile 默认值差异，让 dev/演示环境宽松可用，prod 默认更严格，env var 仍可覆盖两者。这是 Spring Boot profile 层级配置的标准用法。

**`.env.example`**：新增 3 个 rate limit env vars 说明（可选，有默认值）

#### C-4: 类头注释硬要求 — 必须阻止未来多实例误用

`RateLimitFilter.java` 和 `RateLimitBucket.java` 顶部**必须**包含以下类头注释，防止未来团队成员在多实例部署时误以为限流仍然有效：

```java
/**
 * ⚠️ SINGLE-INSTANCE RATE LIMITER
 *
 * This implementation stores bucket state in the current JVM's heap only.
 * In a multi-instance deployment, each instance maintains its own counters,
 * and the effective rate limit is multiplied by the number of instances.
 *
 * DO NOT rely on this as-is for multi-instance production. Before scaling out:
 *   - Switch to bucket4j + Redis-backed state, or
 *   - Move rate limiting to an upstream API gateway (Kong / Nginx plus / APISIX)
 *
 * Current assumption: GRYBY runs as a single Spring Boot instance during pilot.
 * See Backlog/go-live-gate-snapshot.md "D2-04 limitations" for tracking.
 */
```

**在 `Backlog/go-live-gate-snapshot.md` 新增同样说明**：D2-04 条目添加 "当前为单实例限流，多实例部署需重做" 的标注。

**验证**：
- 启动后 curl `/auth/login` 11 次，第 11 次应返回 429 + `Retry-After: 60`
- 登录成功后的已认证请求不受 anonymous IP 限制影响
- 等 1 分钟后 login 可重试
- 单元测试 `RateLimitBucketTest`：基础 tryConsume + 超限 + refill

---

### S48-D: 前端回归 + 4 端登录 smoke + 压测

#### D-1: 四端登录手动回归

按以下顺序测试，每端登录成功 + 能进主页面 + 能拉到用户信息：

1. **参保人端**（`http://localhost:3000/`）：13800138000 / demo123
2. **管理端**（`http://localhost:3000/admin.html`）：13900139000 / admin123
3. **医生端**（`http://localhost:3000/doctor.html` 或对应入口）：13700137000 / doctor123
4. **照护师端**（`http://localhost:3000/caregiver.html` 或对应入口）：13600136000 / care123

每端检查点：
- 登录 API 返回 200 + `LoginResponse` 结构完整（`accessToken` / `personaKey` / `name` / `role`）
- 前端 JWT 存储成功
- 进入主页后能拉到 `/{role}/me` 或等价用户信息端点
- 角色相关的导航/按钮正确展示（ROLE_ADMIN 能进抽屉、ROLE_DOCTOR 能进工单等）

#### D-2: 负向测试

- 错误密码：返回 400 + "手机号或密码错误"
- 手机号不存在：返回 400 + "手机号或密码错误"（不泄露用户是否存在）
- 禁用账号（手动 `UPDATE users SET active=false WHERE phone='13700137000'` 后 login）：返回 400 + "账号已禁用"

#### D-3: 限流冒烟

- **Login 严格限流**：连续 curl 11 次 `/auth/login` 错误密码 → 第 11 次 429
- **匿名限流**：无 token 请求公共端点 61 次 → 第 61 次 429
- **已认证宽松**：带 token 请求业务端点 300 次 → 全部 200（300/min 宽松）
- **Retry-After**：429 响应含 `Retry-After: 60` header

#### D-4: 数据库验证

```sql
-- 用户数合理
SELECT role, COUNT(*) FROM users GROUP BY role;
-- 预期：ROLE_ADMIN 1 / ROLE_DOCTOR 3 / ROLE_CAREGIVER 1 / ROLE_INSURED N

-- 每个医生独立 hash
SELECT COUNT(DISTINCT password_hash) AS distinct_hash, COUNT(*) AS total
FROM users WHERE role = 'ROLE_DOCTOR';
-- 预期：distinct_hash = total（hash 全部独立）

-- hash 长度合理
SELECT phone, LENGTH(password_hash) FROM users LIMIT 5;
-- 预期：长度约 60 字符（bcrypt 标准）
```

---

### S48-E: Go-Live Gate 快照刷新

**改动**：`Backlog/go-live-gate-snapshot.md`

1. 头部 "最后更新" 改为 S48 完成日期
2. D2 P0 代码类表格：
   - D2-02 🔴 → 🟢（完成 in S48）
   - D2-04 🟡 → 🟢（API 限流补齐 in S48）
   - D2-06 🔴 保持（留给 S49）
3. "D2 代码类 P0 完成度" 从 **5/8** 改为 **7/8**
4. 新增 "S48 完成项清单"（本期新增绿灯）：
   - ✅ `users` 表 + V98 migration
   - ✅ `UserSeeder` 启动时 seed，每用户独立 bcrypt hash
   - ✅ `AuthService` 从明文常量 + 4 角色分支 → 统一 `users` 表查询
   - ✅ Admin 从硬编码迁入数据表
   - ✅ `RateLimitFilter` + bucket（三档限流）
   - ✅ `SEED_*_PASSWORD` + `HGI_RATE_LIMIT_*` 环境变量支持
5. "总体结论"：
   - 内部 P0 阻塞从 3 项 → 1 项（仅剩 D2-06）
   - "距离最小可上线状态" 更新为 "S49 清零 D2-06 后内部代码 P0 全绿"
6. "下一次快照更新"：S49 完成时
7. **更新"3 个重要结论"**：S48 后内部代码类阻塞只剩 1 项，go/no-go 决策权即将完全回到外部依赖

---

## 评审反馈采纳记录（2026-04-12 S48 v2）

芹芹对 S48 v1 的评估反馈全部采纳，具体改动点：

| # | 反馈要点 | 采纳方式 |
|---|---|---|
| 1 | UserSeeder 的 skip 逻辑太粗，应分 profile 打日志 | B-1 新增 `@Value("${spring.profiles.active}")` 注入，分三档日志：prod + 空表用 warn 级别 + "STOP and investigate" 提示 |
| 2 | Admin 登录后 `personaKey="admin"` 必须稳定 | A 档新增 #10 强制验收，**必须实测**，不能只靠单测 |
| 3 | `active=false` 错误提示会暴露账号存在性 | 新增 B-2 权衡记录段，说明保留"账号已禁用"文案的理由（内部系统 + 运营可解释优先）+ 记录升级阈值 |
| 4 | 文档说"无锁"但伪代码用 synchronized，表述不一致 | C-1 改为"线程安全的 bucket + 原子计数器 + synchronized tryConsume，不是无锁实现" |
| 5 | 必须明确这是单机限流，防止多实例误用 | C-4 新增类头注释硬要求 + Go-Live Gate 同步标注 |
| 6 | Login 10/min 对 prod 偏松，建议收紧到 5/min | C-3 改为：dev/h2 默认 10、**prod 默认 5**，通过 profile 差异 + env var 覆盖实现 |
| 7 | Seed 密码保留 admin123 等默认值，但必须有 prod 警告 | B-1 的 UserSeeder 已有 `log.warn` 警告，A 档 #11 强制验收 warn 级别日志输出 |

---

## 本期明确不做

| 不做 | 原因 | 留给 |
|---|---|---|
| **D2-06 Flyway migration 种子分离** | 大工作量（36 migration 共 319 条 INSERT + data.sql 6388 行重组），本质是分类决策 Sprint，和安全类分开更 clean | S49 独立 Sprint |
| **改密码端点** | 运营需求驱动，本期最小集 | 增强集 Sprint |
| **账号锁定 / 失败计数** | 同上，依赖限流已经部分缓解暴力破解 | 增强集 Sprint |
| **Admin 用户管理页**（前端创建/禁用用户） | 同上 | 增强集 Sprint |
| **bucket4j 分布式限流** | 当前单实例，手写 in-memory 够用 | 多实例部署时再做 |
| **限流指标 Prometheus 暴露** | 可观测性整体推进时一起做 | D2-10 运维基础 Sprint |
| **前端 429 提示优化** | 前端当前统一错误处理已能显示后端 msg，够用 | 按试点反馈驱动 |
| **git 历史重写 / 密钥历史清理** | S47 已接受"rotate 后无效"的策略 | 除非芹芹明确授权 |

---

## 产出物清单

| 类型 | 文件 | 数量 |
|---|---|---|
| Migration 新建 | `V98__users_table.sql` | 1 |
| Java 新建 | `User.java` / `UserRepository.java` / `UserSeeder.java` / `RateLimitFilter.java` / `RateLimitBucket.java` | 5 |
| Java 修改 | `AuthService.java`（重构 ~60% 代码）、`SecurityConfig.java`（加 RateLimitFilter） | 2 |
| 配置修改 | `application-dev.yml`（加 seed.initial-password + rate-limit 段）、`application-prod.yml`（同样）、`application-h2.yml`（同 dev）、`.env.example`（新增 7 个 env var） | 4 |
| pom.xml 修改 | 可能引入 Caffeine 依赖（先 grep 确认） | 0-1 |
| 文档 | `Backlog/go-live-gate-snapshot.md`（刷新） | 1 |
| 可选单测 | `UserSeederTest.java` / `RateLimitBucketTest.java` / `AuthServiceTest.java` | 0-3 |
| **合计** | | ~13-17 个文件变更 |

---

## 验证清单

```bash
# 1. 编译
mvn compile -pl shared-domain,backend -q

# 2. 可选：单元测试
mvn test -pl backend -Dtest='UserSeederTest,RateLimitBucketTest,AuthServiceTest' -q

# 3. H2 启动
mvn spring-boot:run -Dspring-boot.run.profiles=h2 &
sleep 15

# 4. users seed 验证
# 登录后从 H2 console 或通过 admin API 验证：
# SELECT role, COUNT(*) FROM users GROUP BY role
# 预期：ADMIN 1 / DOCTOR 3 / CAREGIVER 1 / INSURED N

# 5. 4 端登录 smoke
for u in "13900139000:admin123" "13700137000:doctor123" "13600136000:care123" "13800138000:demo123"; do
  phone=$(echo $u | cut -d: -f1)
  pwd=$(echo $u | cut -d: -f2)
  curl -s -X POST http://localhost:8080/api/v1/auth/login \
    -H "Content-Type: application/json" \
    -d "{\"phone\":\"$phone\",\"password\":\"$pwd\"}"
  echo
done
# 每次预期返回 200 + accessToken 非空

# 6. 错误密码
curl -X POST http://localhost:8080/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"phone":"13900139000","password":"wrong"}'
# 预期：400 + "手机号或密码错误"

# 7. Login 限流
for i in {1..11}; do
  curl -s -o /dev/null -w "%{http_code}\n" \
    -X POST http://localhost:8080/api/v1/auth/login \
    -H "Content-Type: application/json" \
    -d '{"phone":"13900139000","password":"wrong"}'
done
# 预期：前 10 次 400，第 11 次 429

# 8. zenmux / 密钥残留（S47 基线）
grep -rn "sk-ss-v1\|hgi_app_secret_2026\|hgi_root_secret_2026" backend/src/ backend/docker-compose.yml
# 预期：0 匹配（S47 已做，S48 不应引入回退）

# 9. 前端构建
cd frontend && npx vite build --mode shanghai

# 10. 4 端手动登录回归（浏览器实测）
```

---

## 验收口径

### A 档（必须完成）

**D2-02 用户表 bcrypt**

1. ✅ `V98__users_table.sql` 存在并生效，含所有必要列 + 3 个索引
2. ✅ `User.java` + `UserRepository.java` + `UserSeeder.java` 新建
3. ✅ 启动 h2 profile → `SELECT COUNT(*) FROM users` ≥ 5
4. ✅ `AuthService` 4 个明文常量全部删除（`grep "demo123\|admin123\|doctor123\|care123" backend/src/main/java/com/hgi/healtharchive/domain/auth/` → 0 匹配）
5. ✅ `AuthService.login()` 只走 `userRepo.findByPhone` + `passwordEncoder.matches` 单一路径
6. ✅ 每个医生独立 hash（`SELECT COUNT(DISTINCT password_hash) = COUNT(*) FROM users WHERE role='ROLE_DOCTOR'`）
7. ✅ 4 端登录 smoke 全通（13900139000/13700137000/13600136000/13800138000 + 对应默认密码）
8. ✅ 错误密码返回 400 + "手机号或密码错误"
9. ✅ 前端 `LoginResponse` 结构与 S47 前完全一致（`accessToken` / `personaKey` / `name` / `role` 四字段）
10. ✅ **Admin 登录后 `LoginResponse.personaKey === "admin"`**（字面值严格匹配，前端管理端依赖此判断，**必须在回归测试中实测验证**）
11. ✅ **UserSeeder 启动日志覆盖 3 种情况**：
    - `profile=h2/dev, users table empty, begin seeding ...`（info 级别）
    - `profile=prod, users table is EMPTY ... STOP the service and investigate` ⚠️（**warn 级别**）
    - `profile=..., users table non-empty (existing=N), SKIP seed to protect real data`（info 级别）

**D2-04 API 限流**

12. ✅ `RateLimitFilter.java` + `RateLimitBucket.java` 存在，接入 `SecurityConfig` filter chain
13. ✅ 两个类顶部都有 **`⚠️ SINGLE-INSTANCE RATE LIMITER` 硬警告类头注释**（grep 可验证）
14. ✅ Login 连续 11 次（dev 默认 10/min），第 11 次返回 429 + `Retry-After: 60` header
15. ✅ **prod profile 的 login-per-minute 默认值是 5**（grep `application-prod.yml` 验证 `:5}` 而非 `:10}`）
16. ✅ dev/h2 profile 的 login-per-minute 默认值是 10
17. ✅ `hgi.rate-limit.*` 配置可通过环境变量覆盖（`HGI_RATE_LIMIT_LOGIN_PER_MINUTE=3 mvn spring-boot:run` 后验证 curl 4 次触发 429）
18. ✅ 未认证用户限流不影响已认证用户（同 IP 下，带 token 请求可继续）
19. ✅ 429 响应格式 `{"code":429,"error":"RATE_LIMIT_EXCEEDED","msg":"..."}`

**基础验证**

20. ✅ `mvn compile` + `npx vite build --mode shanghai/beijing` 全绿
21. ✅ S47 基线密钥清零验证仍通过（grep sk-ss-v1 / zenmux / MySQL 密码 = 0 匹配）
22. ✅ `Backlog/go-live-gate-snapshot.md` 已刷新：
    - D2-02 + D2-04 标绿
    - D2 P0 完成度 5/8 → 7/8
    - **D2-04 条目下明确标注"当前为单实例限流，多实例部署需重做"**

### B 档（加分项）

18. ⬜ `UserSeederTest` 单元测试（验证幂等 + seed 数量 + 独立 hash）
19. ⬜ `RateLimitBucketTest` 单元测试（验证 tryConsume / refill / 边界情况）
20. ⬜ `AuthServiceTest` 单元测试（验证 login 成功 / 错误密码 / 禁用账号 / 不存在用户）
21. ⬜ 生产环境启动日志的"默认密码安全警告"实测（设 `SEED_ADMIN_PASSWORD=admin123` 启动验证 log.warn 出现）

---

## 风险与降级

### 高风险项

| 风险 | 触发 | 降级 |
|---|---|---|
| **V98 migration 与 users Entity 不匹配** | 列定义、长度、nullable 不一致 | `ddl-auto: validate` 启动会报错，必须在提交前 h2 profile 跑一遍 |
| **UserSeeder 在真实数据环境误覆盖** | 幂等逻辑写错 | B-1 必须严格 `if (userRepo.count() > 0) return;`，单测覆盖 |
| **某个参保人 phone 重复导致 UNIQUE 冲突** | `health_profiles` 里两个 persona 有相同 phone | Seeder 里 try-catch `DataIntegrityViolationException`，log warning + skip |
| **前端契约偏差导致登录断链** | `LoginResponse` 字段顺序或命名变了 | D-1 必须四端全跑，任何一个断链都回滚 |
| **限流误伤正常流量** | 300 req/min 上限太严 | D-3 用真实页面操作验证；若误伤，通过 env var 放宽 |
| **Caffeine 依赖引入冲突** | pom.xml 已有其他版本 | C-3 前先 grep 确认现状 |

### 小心处理项

- **AuthService 重构不改 LoginRequest/LoginResponse 结构** — 否则前端回归崩
- **错误信息文案保持一致** — "手机号或密码错误" 不变（不能泄露用户是否存在）
- **Admin 账号必须能登录** — S48 最容易翻车的就是 admin（无业务表支持），Seeder 逻辑第一条就必须是 admin 硬编码
- **生产环境部署前必须设 `SEED_*_PASSWORD` env var** — 启动日志的 `log.warn` 必须实测出现作为提醒

### 回滚方案

- V98 migration 可通过 Flyway `undo` 或手动 `DROP TABLE users` 回滚
- AuthService 回滚到 S48 之前版本即可恢复原逻辑
- 限流功能通过 SecurityConfig 移除 `RateLimitFilter` 即可禁用（不删代码，只解绑 filter chain）

---

## D2 台账状态更新（S48 后预期）

| 台账项 | S47 前 | S47 后 | S48 后 |
|---|---|---|---|
| D2-01 密钥清理 + 环境变量化 | 🔴 | 🟢 | 🟢 |
| D2-02 用户表 + bcrypt + 角色权限 | 🔴 | 🔴 | 🟢 **完成** |
| D2-03 application-prod.yml | 🔴 | 🟢 | 🟢 |
| D2-04 RBAC API 限流 + Swagger 生产关闭 | 🔴 | 🟡（半绿） | 🟢 **完成** |
| D2-05 CORS 生产化 | 🔴 | 🟢 | 🟢 |
| D2-06 Flyway migration 种子分离 | 🔴 | 🔴 | 🔴（留 S49） |
| D2-07 data.sql 生产禁用 | 🔴 | 🟢 | 🟢 |
| D2-08 Docker Compose 密码 | 🔴 | 🟢 | 🟢 |
| D2-18 Claude API 域内替代（zenmux） | 🔴 | 🟢 | 🟢 |
| **D2 P0 代码类完成度** | **0/8** | **5/8** | **7/8** |

---

## 与后续 Sprint 的关系

- **S49 候选**：D2-06 Flyway migration 种子分离（唯一剩余 P0）+ L3 尾部小项（D1-07 / D1-09）+ 部分 D2 P1 运维基础（D2-10 Actuator 完善 / D2-11 日志结构化）
- **S50+ 候选**：P1 运维尾部 + 等外部依赖（医保局数据对接 / 合规评审 / 部署环境分配）
- **外部路线**（并行）：D3-05/06 医保局回复 + D3-01 等保差距分析 + SSL 证书获取 + 真实 MySQL/Redis 分配
- **AI 模块**：独立未来 Sprint，见 `Backlog/managed-agents/ai-module-roadmap.md`，不在 S49/S50 考虑范围
- **驾驶舱**：推迟到真实数据接入后，见 `Backlog/four-layer-audit.md` v5

---

## S48 完成后的系统状态（预期）

```
L1 接口化     ████████████████████ 99%
L2 数据真实化 █████████████████░░░ ~94%
L3 业务闭环   ████████████████░░░░ ~92%
L4 运营化     ████████████░░░░░░░░ ~60%
```

**内部代码类 P0 阻塞**从 S47 的 3 项 → S48 的 **1 项**（仅剩 D2-06），S49 清零后正式进入 "go/no-go 决策权回到外部依赖" 阶段。

**业务层**完全就绪，剩余工作**全部是工程就绪度 + 外部依赖**。
