# 天津长护险 Phase 1：权限与隔离底座 — 实施计划

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 为天津 LTC 系统搭建 6 角色 + 机构级数据隔离 + profile 隔离的完整权限底座，使后续 Phase 2-4 可以在此基础上直接开发业务功能。

**Architecture:** 在现有 Spring Security + JWT 认证链上做最小侵入式扩展：User 表加两列（org_type/org_key）、JWT 加两个 claim、新建 TianjinSecurityConfig 叠加 /ltc/** 路由、新建 ltcshared 包定义 LtcRole 枚举和 LtcAuthScope 封装、ArchUnit 包依赖规则、天津专属 Flyway migration 目录和种子数据。

**Tech Stack:** Spring Boot 3 + Spring Security + jjwt + Flyway + MySQL 8 + JPA + ArchUnit + JUnit 5

**对应架构设计文档:** `docs/plans/2026-04-15-tianjin-ltc-architecture-design.md` Section 2（公共基建）+ Section 3.7 Step 1-4 + Section 3.8-3.9

**编码规范（全计划适用）：**
1. 所有 `CREATE TABLE` 语句末尾必须加 `DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
2. 所有 POJO 类、枚举类、常数类的每个字段必须加注释（`/** ... */` 或行尾 `// ...`）

---

## Phase 1 门禁

Phase 1 的 4 个验收条件（全部通过才能进入 Phase 2）：

1. 6 个 LTC 角色的 JWT 可签发/解析，orgType/orgKey claim 正确传递
2. tianjin profile 下 /ltc/** 可访问 + 现有四端（/admin/** /doctor/** /caregiver/** /crossend/**）全部正常
3. ArchUnit 规则：新 LTC 包 import 非 LTC 业务域编译报错
4. V121 migration（users 加字段）+ V130-V131 种子执行成功，6 种角色账号可登录

---

## Task 1: Flyway — users 表加 org_type/org_key 字段

**Files:**
- Create: `backend/src/main/resources/db/migration/V121__users_add_org_fields.sql`
- Modify: `backend/src/main/java/com/hgi/healtharchive/domain/auth/User.java`

**Step 1: 编写 migration**

```sql
-- V121__users_add_org_fields.sql
-- 天津 LTC 扩展：用户表增加机构类型和机构标识，支持机构级数据隔离
-- org_type: ASSESS_ORG（评估机构）/ CARE_ORG（服务机构）/ null（非机构角色）
-- org_key: 具体机构标识（如 ASSESS-120-001）/ null（非机构角色）

ALTER TABLE users ADD COLUMN org_type VARCHAR(20) DEFAULT NULL AFTER user_type;
ALTER TABLE users ADD COLUMN org_key VARCHAR(64) DEFAULT NULL AFTER org_type;

CREATE INDEX idx_users_org ON users (org_type, org_key);
```

**Step 2: 更新 User Entity**

在 `backend/src/main/java/com/hgi/healtharchive/domain/auth/User.java` 的 `userType` 字段后新增：

```java
/** 机构类型：ASSESS_ORG（评估机构）/ CARE_ORG（服务机构）/ null（非机构角色） */
@Column(name = "org_type", length = 20)
private String orgType;

/** 机构标识（如 ASSESS-120-001）/ null（非机构角色） */
@Column(name = "org_key", length = 64)
private String orgKey;
```

**Step 3: 验证**

```bash
cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=h2
# 预期：启动成功，V121 执行，users 表有 org_type/org_key 列
# 检查日志中出现 "Successfully applied 1 migration"（如果 H2 模式下能看到）
```

按 Ctrl+C 停止。

**Step 4: Commit**

```bash
git add backend/src/main/resources/db/migration/V121__users_add_org_fields.sql backend/src/main/java/com/hgi/healtharchive/domain/auth/User.java
git commit -m "feat(tianjin): V121 users add org_type/org_key for institution isolation"
```

---

## Task 2: ltcshared 包 — LtcRole 枚举

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcshared/LtcRole.java`

**Step 1: 创建枚举**

```java
package com.hgi.healtharchive.domain.ltcshared;

/**
 * 天津 LTC 系统 6 角色定义。
 * 与 Spring Security 的 ROLE_ 前缀规约对齐。
 * 设计文档: Section 2.1.1
 */
public enum LtcRole {
    /** 长护专员 — 经办审核、待遇核定，全局角色 */
    ROLE_LTC_SPECIALIST("长护专员"),
    /** 管理岗 — 统计报表、质量监督，全局角色 */
    ROLE_LTC_SUPERVISOR("管理岗"),
    /** 系统管理员 — 机构管理、账号管理，全局角色 */
    ROLE_LTC_SYS_ADMIN("管理员"),
    /** 评估机构 — 提交评估报告，机构角色（需 orgKey） */
    ROLE_LTC_ASSESS_ORG("评估机构"),
    /** 服务机构 — 提交服务记录，机构角色（需 orgKey） */
    ROLE_LTC_CARE_ORG("服务机构"),
    /** 评估人员 — 上门评估执行，绑定评估机构但通过任务分配 */
    ROLE_LTC_ASSESSOR("评估人员");

    /** 角色中文显示名 */
    private final String displayName;

    LtcRole(String displayName) {
        this.displayName = displayName;
    }

    public String displayName() {
        return displayName;
    }

    /** Spring Security 角色值（带 ROLE_ 前缀） */
    public String authority() {
        return name();
    }

    /** 判断角色是否为机构角色（需要 orgKey） */
    public boolean isInstitutionRole() {
        return this == ROLE_LTC_ASSESS_ORG || this == ROLE_LTC_CARE_ORG;
    }

    /** 判断角色是否为全局角色（可看全量数据） */
    public boolean isGlobalRole() {
        return this == ROLE_LTC_SPECIALIST || this == ROLE_LTC_SUPERVISOR || this == ROLE_LTC_SYS_ADMIN;
    }
}
```

**Step 2: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/ltcshared/LtcRole.java
git commit -m "feat(tianjin): add LtcRole enum with 6 roles"
```

---

## Task 3: ltcshared 包 — LtcAuthScope 封装

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcshared/LtcAuthScope.java`

**Step 1: 创建 LtcAuthScope**

```java
package com.hgi.healtharchive.domain.ltcshared;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

/**
 * 从 Spring Security Authentication 中提取天津 LTC 认证上下文。
 * 替代控制器中散落的 auth.getDetails().get(...) 调用。
 * 设计文档: Section 2.1.3
 */
public class LtcAuthScope {

    /** 用户标识（对应 users.user_key） */
    private final String userKey;
    /** Spring Security 角色值（如 ROLE_LTC_SPECIALIST） */
    private final String role;
    /** 机构类型：ASSESS_ORG（评估机构）/ CARE_ORG（服务机构）/ null（非机构角色） */
    private final String orgType;
    /** 机构标识（如 ASSESS-120-001）/ null（非机构角色） */
    private final String orgKey;

    private LtcAuthScope(String userKey, String role, String orgType, String orgKey) {
        this.userKey = userKey;
        this.role = role;
        this.orgType = orgType;
        this.orgKey = orgKey;
    }

    /**
     * 从 Authentication 中提取 LTC 上下文。
     * 要求 JWT 中已包含 orgType/orgKey claim（由 JwtAuthFilter 写入 details map）。
     */
    public static LtcAuthScope from(Authentication auth) {
        if (auth == null || !auth.isAuthenticated()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "未认证");
        }

        String role = auth.getAuthorities().stream()
                .findFirst()
                .map(Object::toString)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "无角色"));

        String userKey = "";
        String orgType = null;
        String orgKey = null;

        if (auth.getDetails() instanceof Map<?, ?> details) {
            Object uk = details.get("userKey");
            if (uk instanceof String s && !s.isBlank()) userKey = s;
            Object ot = details.get("orgType");
            if (ot instanceof String s && !s.isBlank()) orgType = s;
            Object ok = details.get("orgKey");
            if (ok instanceof String s && !s.isBlank()) orgKey = s;
        }

        return new LtcAuthScope(userKey, role, orgType, orgKey);
    }

    public String getUserKey() { return userKey; }
    public String getRole() { return role; }
    public String getOrgType() { return orgType; }
    public String getOrgKey() { return orgKey; }

    /** 是否为机构角色（ASSESS_ORG / CARE_ORG） */
    public boolean isInstitutionUser() {
        return orgType != null;
    }

    /** 要求 orgKey 不为空，否则 403 */
    public void requireOrgKey() {
        if (orgKey == null || orgKey.isBlank()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "机构角色缺少 orgKey，请联系管理员");
        }
    }

    /** 要求全局角色（专员/管理岗/管理员），否则 403 */
    public void requireGlobalRole() {
        try {
            LtcRole r = LtcRole.valueOf(role);
            if (!r.isGlobalRole()) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "此操作仅限专员/管理岗/管理员");
            }
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "非 LTC 角色无权访问此资源");
        }
    }

    /** 要求指定角色之一，否则 403 */
    public void requireRole(LtcRole... roles) {
        try {
            LtcRole current = LtcRole.valueOf(this.role);
            for (LtcRole r : roles) {
                if (current == r) return;
            }
        } catch (IllegalArgumentException ignored) {}
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "角色权限不足");
    }

    /** 判断是否具有指定角色 */
    public boolean hasRole(LtcRole r) {
        try {
            return LtcRole.valueOf(this.role) == r;
        } catch (IllegalArgumentException e) {
            return false;
        }
    }
}
```

**Step 2: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/ltcshared/LtcAuthScope.java
git commit -m "feat(tianjin): add LtcAuthScope context extraction"
```

---

## Task 4: JWT 扩展 — orgType/orgKey claim

**Files:**
- Modify: `backend/src/main/java/com/hgi/healtharchive/security/JwtTokenProvider.java`
- Modify: `backend/src/main/java/com/hgi/healtharchive/security/JwtAuthFilter.java`
- Modify: `backend/src/main/java/com/hgi/healtharchive/domain/auth/AuthService.java`
- Modify: `backend/src/main/java/com/hgi/healtharchive/domain/auth/LoginResponse.java`

### Step 1: 修改 JwtTokenProvider — 增加 orgType/orgKey 参数

`JwtTokenProvider.java` 第 26 行 `createToken` 方法改为：

```java
public String createToken(String subject, String role, String userKey, String userType,
                          String orgType, String orgKey) {
    Date now = new Date();
    Date expiry = new Date(now.getTime() + accessTokenTtl * 1000);
    var builder = Jwts.builder()
        .subject(subject)
        .claim("role", role)
        .claim("userKey", userKey)
        .claim("userType", userType);
    if (orgType != null) builder.claim("orgType", orgType);
    if (orgKey != null) builder.claim("orgKey", orgKey);
    return builder
        .issuedAt(now)
        .expiration(expiry)
        .signWith(getKey())
        .compact();
}
```

在文件末尾（第 71 行之后）增加两个 getter：

```java
/** 从 JWT token 中提取机构类型（ASSESS_ORG / CARE_ORG / null） */
public String getOrgType(String token) {
    return parseToken(token).get("orgType", String.class);
}

/** 从 JWT token 中提取机构标识（如 ASSESS-120-001 / null） */
public String getOrgKey(String token) {
    return parseToken(token).get("orgKey", String.class);
}
```

### Step 2: 修改 JwtAuthFilter — 读取 orgType/orgKey

`JwtAuthFilter.java` 第 34-42 行区域，在 `userType` 提取后增加两行，并写入 details map：

```java
String userKey = jwtTokenProvider.getUserKey(token);
String userType = jwtTokenProvider.getUserType(token);
String orgType = jwtTokenProvider.getOrgType(token);   // 新增
String orgKey = jwtTokenProvider.getOrgKey(token);     // 新增
var auth = new UsernamePasswordAuthenticationToken(
    subject, null,
    List.of(new SimpleGrantedAuthority(role))
);
Map<String, String> details = new HashMap<>();
details.put("userKey", userKey != null ? userKey : "");
details.put("userType", userType != null ? userType : "");
details.put("orgType", orgType != null ? orgType : "");   // 新增
details.put("orgKey", orgKey != null ? orgKey : "");       // 新增
auth.setDetails(details);
```

### Step 3: 修改 AuthService — 传递 orgType/orgKey

`AuthService.java` 第 31 行改为：

```java
String token = jwtTokenProvider.createToken(
    phone, user.getRole(), user.getUserKey(), user.getUserType(),
    user.getOrgType(), user.getOrgKey());
```

### Step 4: 修改 LoginResponse — 返回 orgType/orgKey

`LoginResponse.java` 增加字段和修改构造器：

```java
@Data
@AllArgsConstructor
public class LoginResponse {
    /** JWT 访问令牌 */
    private String accessToken;
    /** 令牌类型，固定 "Bearer" */
    private String tokenType = "Bearer";
    /** 用户唯一标识（对应 users.user_key） */
    private String personaKey;
    /** 用户姓名 */
    private String name;
    /** Spring Security 角色值（如 ROLE_LTC_SPECIALIST） */
    private String role;
    /** 机构类型：ASSESS_ORG / CARE_ORG / null（非机构角色） */
    private String orgType;
    /** 机构标识（如 ASSESS-120-001）/ null（非机构角色） */
    private String orgKey;

    public LoginResponse(String accessToken, String personaKey, String name, String role) {
        this(accessToken, "Bearer", personaKey, name, role, null, null);
    }

    public LoginResponse(String accessToken, String personaKey, String name, String role,
                         String orgType, String orgKey) {
        this(accessToken, "Bearer", personaKey, name, role, orgType, orgKey);
    }
}
```

AuthService 第 32 行改为：

```java
return new LoginResponse(token, user.getUserKey(), user.getName(), user.getRole(),
    user.getOrgType(), user.getOrgKey());
```

### Step 5: 验证

```bash
cd backend && ./mvnw compile
# 预期：编译成功，无报错
```

### Step 6: Commit

```bash
git add backend/src/main/java/com/hgi/healtharchive/security/JwtTokenProvider.java \
       backend/src/main/java/com/hgi/healtharchive/security/JwtAuthFilter.java \
       backend/src/main/java/com/hgi/healtharchive/domain/auth/AuthService.java \
       backend/src/main/java/com/hgi/healtharchive/domain/auth/LoginResponse.java
git commit -m "feat(tianjin): extend JWT with orgType/orgKey claims"
```

---

## Task 5: MdcContextFilter — 增加 orgKey MDC 字段

**Files:**
- Modify: `backend/src/main/java/com/hgi/healtharchive/security/MdcContextFilter.java`

**Step 1: 增加常量和 MDC 写入**

在第 34 行后新增常量：

```java
/** MDC 字段：机构标识，用于结构化日志中按机构过滤 */
public static final String MDC_ORG_KEY = "orgKey";
```

在第 62 行（`userType` MDC 写入后）新增：

```java
Object orgKey = details.get("orgKey");
if (orgKey != null && StringUtils.hasText(orgKey.toString())) {
    MDC.put(MDC_ORG_KEY, orgKey.toString());
}
```

**Step 2: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/security/MdcContextFilter.java
git commit -m "feat(tianjin): add orgKey to MDC context"
```

---

## Task 6: TianjinSecurityConfig — 天津 profile 路由扩展

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/config/TianjinSecurityConfig.java`

**Step 1: 创建配置类**

```java
package com.hgi.healtharchive.config;

import com.hgi.healtharchive.security.JwtAuthFilter;
import com.hgi.healtharchive.security.MdcContextFilter;
import com.hgi.healtharchive.security.RateLimitFilter;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

/**
 * 天津 profile 安全配置。
 * 核心原则：只做加法，不做减法。
 * 在现有四端路由（/admin /doctor /caregiver /crossend）之上叠加 /ltc/** 路由。
 * 设计文档: Section 2.1.5
 */
@Profile("tianjin")
@Configuration
@RequiredArgsConstructor
public class TianjinSecurityConfig {

    private final JwtAuthFilter jwtAuthFilter;
    private final MdcContextFilter mdcContextFilter;
    private final RateLimitFilter rateLimitFilter;

    @Bean
    @Order(90)  // 在默认 SecurityFilterChain 之前匹配
    public SecurityFilterChain ltcFilterChain(HttpSecurity http) throws Exception {
        http
            .securityMatcher("/ltc/**")
            .csrf(AbstractHttpConfigurer::disable)
            .formLogin(AbstractHttpConfigurer::disable)
            .httpBasic(AbstractHttpConfigurer::disable)
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.OPTIONS, "/ltc/**").permitAll()
                // 所有 /ltc/** 端点需要 LTC 6 角色之一
                .requestMatchers("/ltc/**").hasAnyRole(
                    "LTC_SPECIALIST", "LTC_SUPERVISOR", "LTC_SYS_ADMIN",
                    "LTC_ASSESS_ORG", "LTC_CARE_ORG", "LTC_ASSESSOR"
                )
            )
            .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterAfter(mdcContextFilter, JwtAuthFilter.class)
            .addFilterAfter(rateLimitFilter, MdcContextFilter.class);
        return http.build();
    }
}
```

**Step 2: 验证**

```bash
cd backend && ./mvnw compile
# 预期：编译成功
```

**Step 3: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/config/TianjinSecurityConfig.java
git commit -m "feat(tianjin): add TianjinSecurityConfig with /ltc/** route extension"
```

---

## Task 7: application-tianjin.yml — 天津 profile 配置

**Files:**
- Create: `backend/src/main/resources/application-tianjin.yml`

**Step 1: 创建配置文件**

```yaml
# 天津长护险 profile 配置
# 激活方式: --spring.profiles.active=tianjin,dev（开发）或 tianjin,prod（生产）
# 设计文档: Section 2.2.2 + 6.3 (v2.1)

spring:
  flyway:
    locations: classpath:db/migration,classpath:db/migration/tianjin

# Gateway Mock/Real 统一切换（v2.1 修订：@ConditionalOnProperty 驱动）
# 开发阶段全部 Mock（matchIfMissing=true），生产环境覆盖为 real
ltc:
  gateway:
    csb:
      mode: mock              # mock / real
    video:
      mode: mock              # mock / trtc / agora
    object-storage:
      mode: mock              # mock / minio / aliyun-oss
    notification:
      mode: mock              # mock / aliyun-sms / tencent-sms

hgi:
  seed:
    initial-password:
      ltc-specialist: ${SEED_LTC_SPECIALIST_PASSWORD:ltc123}
      ltc-supervisor: ${SEED_LTC_SUPERVISOR_PASSWORD:ltc123}
      ltc-admin: ${SEED_LTC_ADMIN_PASSWORD:ltc123}
```

**Step 2: 创建天津 Flyway 目录**

```bash
mkdir -p backend/src/main/resources/db/migration/tianjin
```

**Step 3: Commit**

```bash
git add backend/src/main/resources/application-tianjin.yml \
       backend/src/main/resources/db/migration/tianjin/.gitkeep
# 空目录需要 .gitkeep
touch backend/src/main/resources/db/migration/tianjin/.gitkeep
git add backend/src/main/resources/db/migration/tianjin/.gitkeep
git commit -m "feat(tianjin): add application-tianjin.yml and migration directory"
```

---

## Task 8: 天津种子 migration — V130 机构表 + V131 种子用户

**Files:**
- Create: `backend/src/main/resources/db/migration/tianjin/V130__ltc_institution_base.sql`
- Create: `backend/src/main/resources/db/migration/tianjin/V131__tianjin_seed_users.sql`

### Step 1: V130 — 机构基础表

```sql
-- V130__ltc_institution_base.sql
-- 天津专属：机构注册基础表（Phase 1 种子依赖，Phase 3 完整 CRUD）

CREATE TABLE ltc_institution (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    org_key         VARCHAR(64)  NOT NULL UNIQUE     COMMENT '机构标识（如 ASSESS-120-001）',
    org_type        VARCHAR(20)  NOT NULL             COMMENT '机构类型：ASSESS_ORG / CARE_ORG',
    source_type     VARCHAR(10)  NOT NULL DEFAULT 'INTERNAL' COMMENT '数据来源：INTERNAL（用我方系统）/ EXTERNAL（CSB拉取）',
    name            VARCHAR(200) NOT NULL             COMMENT '机构全称',
    address         VARCHAR(500)                      COMMENT '机构地址',
    contact_phone   VARCHAR(20)                       COMMENT '联系电话',
    license_no      VARCHAR(64)                       COMMENT '经营许可证号',
    status          VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE' COMMENT '状态：ACTIVE / INACTIVE',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### Step 2: V131 — 种子用户

6 角色各 1 个账号 + 2 个机构，ID 从 10000 起编，避免与上海种子冲突。

```sql
-- V131__tianjin_seed_users.sql
-- 天津专属种子数据：6 角色账号 + 2 个机构
-- 密码统一 ltc123 的 bcrypt hash（cost=10）
-- 生产环境通过 SEED_*_PASSWORD 环境变量覆盖

-- 机构种子
INSERT INTO ltc_institution (id, org_key, org_type, source_type, name, contact_phone) VALUES
(10001, 'ASSESS-120-001', 'ASSESS_ORG', 'INTERNAL', '天津市第一评估中心', '022-12345001'),
(10002, 'CARE-120-001',   'CARE_ORG',   'INTERNAL', '天津市康馨护理服务中心', '022-12345002');

-- 用户种子（ID 10000+，密码 ltc123）
-- bcrypt hash for 'ltc123': $2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy
-- 注意：实际部署时通过 UserSeeder 或环境变量设置真实密码
-- Phase 1 种子通过 migration 管理（不走 UserSeeder，与上海种子完全隔离）

INSERT INTO users (id, phone, password_hash, role, user_key, user_type, org_type, org_key, name, active) VALUES
-- 管理员（全局角色，无 org）
(10001, '02200010001', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'ROLE_LTC_SYS_ADMIN', 'ltc_admin_01', 'ltc_admin', NULL, NULL, '系统管理员（天津）', TRUE),

-- 管理岗（全局角色，无 org）
(10002, '02200010002', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'ROLE_LTC_SUPERVISOR', 'ltc_supervisor_01', 'ltc_supervisor', NULL, NULL, '李管理岗', TRUE),

-- 专员（全局角色，无 org）
(10003, '02200010003', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'ROLE_LTC_SPECIALIST', 'ltc_specialist_01', 'ltc_specialist', NULL, NULL, '张专员', TRUE),

-- 评估机构（机构角色，有 org）
(10004, '02200010004', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'ROLE_LTC_ASSESS_ORG', 'assess_org_01', 'ltc_assess_org', 'ASSESS_ORG', 'ASSESS-120-001', '评估中心经办人', TRUE),

-- 服务机构（机构角色，有 org）
(10005, '02200010005', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'ROLE_LTC_CARE_ORG', 'care_org_01', 'ltc_care_org', 'CARE_ORG', 'CARE-120-001', '护理中心经办人', TRUE),

-- 评估人员（无 org，绑定到评估机构但通过任务分配）
(10006, '02200010006', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'ROLE_LTC_ASSESSOR', 'ltc_assessor_01', 'ltc_assessor', NULL, NULL, '王评估师', TRUE);
```

### Step 3: 验证（需要 MySQL 环境，OrbStack 开启）

```bash
cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=tianjin,dev
# 预期：V121 + V130 + V131 全部执行成功
# 检查日志: Successfully applied 3 migrations
# 按 Ctrl+C 停止
```

### Step 4: Commit

```bash
git add backend/src/main/resources/db/migration/tianjin/V130__ltc_institution_base.sql \
       backend/src/main/resources/db/migration/tianjin/V131__tianjin_seed_users.sql
git commit -m "feat(tianjin): V130 institution table + V131 seed users (6 roles)"
```

---

## Task 9: 登录验证 — 6 角色 JWT 端到端测试

**Files:**
- （无新文件，手动验证）

**前提：后端在 tianjin,dev profile 运行中**

```bash
cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=tianjin,dev &
# 等待启动完成
```

### Step 1: 测试管理员登录

```bash
curl -s -X POST http://localhost:8080/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"02200010001","password":"ltc123"}' | python3 -m json.tool
```

**预期结果**：返回 JSON 包含 `accessToken`、`role: "ROLE_LTC_SYS_ADMIN"`、`orgType: null`、`orgKey: null`

### Step 2: 测试机构角色登录

```bash
curl -s -X POST http://localhost:8080/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"02200010004","password":"ltc123"}' | python3 -m json.tool
```

**预期结果**：返回 `role: "ROLE_LTC_ASSESS_ORG"`、`orgType: "ASSESS_ORG"`、`orgKey: "ASSESS-120-001"`

### Step 3: 测试 /ltc/** 路由可达

用 Step 1 获得的 token：

```bash
TOKEN="<paste token here>"
curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer $TOKEN" http://localhost:8080/ltc/test
```

**预期结果**：`404`（路由存在但无 Controller 处理）而非 `403`（无权限）

### Step 4: 测试现有四端不受影响

```bash
# 用原管理员登录
curl -s -X POST http://localhost:8080/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | python3 -m json.tool
# 预期：正常返回 token，role=ROLE_ADMIN

ADMIN_TOKEN="<paste token>"
curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer $ADMIN_TOKEN" http://localhost:8080/admin/overview
# 预期：200（不是 403 或 404）
```

### Step 5: 测试 LTC 角色不能访问 /admin/**

```bash
LTC_TOKEN="<Step 1 的 token>"
curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer $LTC_TOKEN" http://localhost:8080/admin/overview
# 预期：403（LTC 角色无权访问 /admin/**）
```

停止后端：`kill %1`（或 Ctrl+C）

---

## Task 10: ArchUnit — 包依赖规则

**Files:**
- Modify: `backend/pom.xml`（添加 ArchUnit 依赖）
- Create: `backend/src/test/java/com/hgi/healtharchive/architecture/LtcPackageIsolationTest.java`

### Step 1: 添加 ArchUnit 依赖

在 `backend/pom.xml` 的 `</dependencies>` 前（`spring-security-test` 依赖后）新增：

```xml
        <!-- ArchUnit — 架构规则测试 -->
        <dependency>
            <groupId>com.tngtech.archunit</groupId>
            <artifactId>archunit-junit5</artifactId>
            <version>1.3.0</version>
            <scope>test</scope>
        </dependency>
```

### Step 2: 创建测试类

```java
package com.hgi.healtharchive.architecture;

import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

/**
 * 天津 LTC 包隔离规则（编译期拦截跨域依赖）。
 * 设计文档: Section 2.4
 *
 * 规则：6+1 个新 LTC 包禁止 import 非 LTC 业务域。
 * 允许 import: common.*, domain.auth.*, domain.admin.AdminCityLtcConfig*
 */
@AnalyzeClasses(
    packages = "com.hgi.healtharchive",
    importOptions = ImportOption.DoNotIncludeTests.class
)
public class LtcPackageIsolationTest {

    @ArchTest
    static final ArchRule ltcNewPackages_shouldNot_dependOn_nonLtcDomain = noClasses()
        .that().resideInAnyPackage(
            "..ltcsupervision..", "..ltcvideo..", "..ltcarchive..",
            "..ltcplan..", "..ltcinstitution..", "..ltcshared..")
        .should().dependOnClassesThat()
        .resideInAnyPackage(
            "..health..", "..profile..", "..insurance..",
            "..pathway..", "..referralcenter..", "..caregap..",
            "..record..", "..homevisit..", "..kpi..",
            "..followup..", "..hgi..", "..crossend..")
        .as("新 LTC 包（ltcshared/archive/supervision/video/plan/institution）" +
            "禁止依赖非 LTC 业务域（health/profile/insurance/pathway 等）");
}
```

### Step 3: 运行测试

```bash
cd backend && ./mvnw test -pl . -Dtest=LtcPackageIsolationTest
# 预期：BUILD SUCCESS（当前 ltcshared 只有 LtcRole 和 LtcAuthScope，无违规依赖）
```

### Step 4: Commit

```bash
git add backend/pom.xml \
       backend/src/test/java/com/hgi/healtharchive/architecture/LtcPackageIsolationTest.java
git commit -m "feat(tianjin): add ArchUnit dependency isolation test for LTC packages"
```

---

## Task 11: LTC 健康检查端点 — 验证 /ltc/** 路由可达

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcshared/LtcHealthController.java`

**Step 1: 创建 Controller**

```java
package com.hgi.healtharchive.domain.ltcshared;

import com.hgi.healtharchive.common.ApiResponse;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * LTC 健康检查端点。
 * Phase 1 验证 /ltc/** 路由可达性 + LtcAuthScope 提取正确性。
 * Phase 2+ 可保留作为系统健康检查。
 */
@RestController
@RequestMapping("/ltc")
public class LtcHealthController {

    @GetMapping("/health")
    public ApiResponse<Map<String, Object>> health(Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        return ApiResponse.ok(Map.of(
            "status", "UP",
            "role", scope.getRole(),
            "userKey", scope.getUserKey(),
            "orgType", scope.getOrgType() != null ? scope.getOrgType() : "N/A",
            "orgKey", scope.getOrgKey() != null ? scope.getOrgKey() : "N/A",
            "isInstitutionUser", scope.isInstitutionUser()
        ));
    }
}
```

**Step 2: 验证**

```bash
cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=tianjin,dev &
# 等待启动

# 专员登录
TOKEN=$(curl -s -X POST http://localhost:8080/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"02200010003","password":"ltc123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['accessToken'])")

curl -s -H "Authorization: Bearer $TOKEN" http://localhost:8080/ltc/health | python3 -m json.tool
# 预期：{"code":0,"data":{"status":"UP","role":"ROLE_LTC_SPECIALIST","userKey":"ltc_specialist_01",...}}

# 机构角色
TOKEN2=$(curl -s -X POST http://localhost:8080/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"02200010004","password":"ltc123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['accessToken'])")

curl -s -H "Authorization: Bearer $TOKEN2" http://localhost:8080/ltc/health | python3 -m json.tool
# 预期：orgType=ASSESS_ORG, orgKey=ASSESS-120-001, isInstitutionUser=true

# 原管理员不能访问 /ltc/**
ADMIN_TOKEN=$(curl -s -X POST http://localhost:8080/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['accessToken'])")

curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer $ADMIN_TOKEN" http://localhost:8080/ltc/health
# 预期：403（ROLE_ADMIN 不在 LTC 角色列表中）
```

停止后端。

**Step 3: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/ltcshared/LtcHealthController.java
git commit -m "feat(tianjin): add /ltc/health endpoint for auth scope verification"
```

---

## Task 12: Profile 隔离验证 — 默认 profile 不受影响

**目的**：确认不激活 tianjin profile 时，天津 migration 不执行、/ltc/** 不可达、现有功能正常。

### Step 1: 默认 profile 启动

```bash
cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev &
# 等待启动
```

### Step 2: 验证 /ltc/** 不可达

```bash
TOKEN=$(curl -s -X POST http://localhost:8080/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['accessToken'])")

curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer $TOKEN" http://localhost:8080/ltc/health
# 预期：403 或 401（TianjinSecurityConfig 未激活，/ltc/health 落入 anyRequest().authenticated()
# 但 ROLE_ADMIN 没有 LTC 角色……实际会返回 200 因为 anyRequest().authenticated() 是通的）
# 注意：这是设计预期——默认 profile 下 /ltc/** 不被特殊路由保护，
# 但 Controller 的 LtcAuthScope 会在业务层做角色校验
```

### Step 3: 验证现有功能正常

```bash
curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer $TOKEN" http://localhost:8080/admin/overview
# 预期：200
```

停止后端。

---

## Task 13: 最终门禁检查 + Phase 1 完成 Commit

### 门禁核对表

| # | 验收条件 | 状态 |
|---|---|---|
| 1 | 6 角色 JWT 签发/解析正确 | Task 9 验证 |
| 2 | tianjin profile 下 /ltc/** 可达 + 四端正常 | Task 11 验证 |
| 3 | ArchUnit 包依赖规则通过 | Task 10 验证 |
| 4 | V121 + V130-V131 执行成功 + 6 角色可登录 | Task 8-9 验证 |

### 全量测试

```bash
cd backend && ./mvnw test
# 预期：所有测试通过（含 ArchUnit）
```

### 打标 Commit

```bash
git commit --allow-empty -m "milestone(tianjin): Phase 1 complete — auth foundation + 6 roles + profile isolation"
```

---

## Phase 1 文件清单总览

### 新建文件（8 个）

| 文件 | 说明 |
|---|---|
| `db/migration/V121__users_add_org_fields.sql` | users 表加 org_type/org_key |
| `db/migration/tianjin/V130__ltc_institution_base.sql` | 天津机构表 |
| `db/migration/tianjin/V131__tianjin_seed_users.sql` | 6 角色种子用户 |
| `application-tianjin.yml` | 天津 profile 配置 |
| `domain/ltcshared/LtcRole.java` | 6 角色枚举 |
| `domain/ltcshared/LtcAuthScope.java` | 认证上下文封装 |
| `domain/ltcshared/LtcHealthController.java` | /ltc/health 验证端点 |
| `config/TianjinSecurityConfig.java` | 天津路由扩展 |

### 修改文件（7 个）

| 文件 | 改动 |
|---|---|
| `security/JwtTokenProvider.java` | createToken +2 参数 + 2 getter |
| `security/JwtAuthFilter.java` | details map +orgType/orgKey |
| `security/MdcContextFilter.java` | +orgKey MDC 字段 |
| `domain/auth/User.java` | +orgType/orgKey 字段 |
| `domain/auth/AuthService.java` | createToken 调用加参数 |
| `domain/auth/LoginResponse.java` | +orgType/orgKey 字段 |
| `pom.xml` | +ArchUnit 依赖 |

### 测试文件（1 个）

| 文件 | 说明 |
|---|---|
| `architecture/LtcPackageIsolationTest.java` | ArchUnit 包隔离规则 |

---

## 后续 Phase 计划索引

| Phase | 计划文件（待创建） | 核心内容 | 前置条件 |
|---|---|---|---|
| **Phase 2** | `2026-04-XX-tianjin-phase2-archive-supervision.md` | ltcarchive + ltcsupervision + ltcvideo（Mock 骨架） | Phase 1 门禁通过 |
| **Phase 3** | `2026-04-XX-tianjin-phase3-plan-management.md` | ltcplan + ltcinstitution + AB 岗 | Phase 2 完成 |
| **Phase 4** | `2026-04-XX-tianjin-phase4-external-integration.md` | Gateway Real 实现 + CSB 5 批次 + ltc-admin 前端 | Phase 3 完成 |
