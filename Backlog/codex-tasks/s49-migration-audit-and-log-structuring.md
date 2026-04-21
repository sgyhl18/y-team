# S49: D2 工程就绪度尾轮 — Flyway 种子审计制度化 + 日志结构化

> **日期**: 2026-04-12 | **状态**: 待执行
> **类型**: D2 P0 尾轮（D2-06）+ D2 P1 运维基础（D2-11）+ S48 技术债务补丁
> **前置**: S48 完成（commit `8493a14a` — users 表 + bcrypt + API 限流落地）
> **对应台账**: **D2-06**（Flyway migration 种子分离）+ **D2-11**（日志结构化）
> **目标**: 清零内部 P0 代码阻塞的最后 1 项（D2-06），同时补齐运维可观测性基础（D2-11），把系统从"能部署"推到"可运维"
> **核心原则**: 对 Flyway 历史不可变，D2-06 通过**制度 + 规范 + baseline 策略**解决而非大规模重构；日志结构化从零开始建立

---

## ⚠️ 本期性质声明

S49 是**内部开发 P0 阻塞的最后一个 Sprint**。S47 把密钥清零 / zenmux 断开 / prod 配置就位，S48 把认证体系从硬编码切到数据库表 / 补齐限流，S49 要把最后一件事做完：**把 Flyway 历史和 data.sql 里混杂的演示数据从"隐形风险"变成"显式可控的已知债务"**，同时补齐**运维可观测性的日志基础**，让系统从"能部署"推进到"可运维"。

**本期 Sprint 完成后的系统状态**：
- **内部 P0 代码阻塞**：从 1 项 → **0 项**
- **go/no-go 决策权**：完全回到外部依赖（医保局数据对接 / 合规评审 / 部署环境分配）
- **运维可观测性**：具备结构化日志 + MDC 上下文，可以接入任意 ELK / Loki 类日志平台

**本期有两条核心设计决策**（事先和芹芹对齐的）：

> **决策 1 — Flyway 历史不可变原则**：不修改任何已发布的 migration 文件内容。D2-06 的真实价值不是"清理历史数据"，而是：① 产出审计清单让未来迁移决策有据可依；② 通过 Flyway locations 分离预埋"未来演示 migration 独立目录"；③ 制度化新增 migration 的规范，防止未来继续污染；④ 部署文档明确 prod 接入医保局真实数据时走 baseline 策略而非从 V1 重放历史。
>
> **决策 2 — 日志结构化从零建立**：项目当前**没有**任何 logback 自定义配置 / MDC 使用 / logstash encoder 依赖，走的是 Spring Boot 默认 logback。本期从零建立 `logback-spring.xml` + 引入 `logstash-logback-encoder` 依赖 + 新建 `MdcContextFilter`，dev profile 保留人类可读的 console pattern，prod profile 输出 JSON。

---

## 现状盘点（基于代码实查，非估算）

### D2-06 现状

**Migration INSERT 分布**（已 grep count）：

| 类别 | migration 数量 | INSERT 总条数 | 代表文件 |
|---|---|---|---|
| 36 个含 INSERT 的 migration | 36 | **319 条** | V2 / V30 / V51 / V70 等 |

**抽样分类（已 Read 验证）**：

| Migration | INSERT 内容 | 分类 | 理由 |
|---|---|---|---|
| `V2__seed_demo_data.sql` | `li_main/li_father/li_mother/li_wife/li_child` 5 个主 persona 的 HealthProfile + HgiScore + ChronicDisease + VitalMeasurements | 🔴 **演示性** | 硬编码 5 persona，不幂等 |
| `V30__shanghai_products.sql` | ALTER TABLE + 63 条上海商业保险产品 | 🟢 **混合**（DDL + 配置） | 真实商业保险产品数据，是配置 |
| `V70__seed_insurance_benefit_data.sql` | 28 条 HGI 试点产品 + `WHERE NOT EXISTS` 幂等 | 🟢 **配置性** | 产品配置 + 幂等模式 |
| `V51__pathway_task_engine.sql` | ALTER TABLE + 8 个 bf05_* test persona | 🟡 **混合**（DDL + 演示） | 8 个 bf05 test persona 是演示 |
| `V71__ltc_caregiver_key.sql` | ALTER + 1 条 `cg_main` 陈慧敏 seed | 🟡 **混合**（DDL + 演示） | cg_main 是试点演示 caregiver |

**Flyway 配置**（S48 后）：

- `application-prod.yml`：`flyway.validate-on-migrate: true` + `baseline-on-migrate: false`（严格）→ **任何修改历史 migration 内容会 checksum 失败**
- `application-dev.yml`：`flyway.validate-on-migrate: false` + `baseline-on-migrate: true`（宽松）
- `application-h2.yml`：同 dev

**data.sql 分段结构**（已 grep count）：

- 全文 6388 行
- 326 个 `-- ` section markers，40 个 `-- ===` 大分隔线
- 顶部 L1-1216：BF-01 10 个 Python baseline personas（bf01_* 前缀，算法验证 harness）
- 中段 L1787-5392：最大 block，5 个主 persona（li_main 系列）+ 多城市 demo personas
- 尾段 L5589-6388：Batch A/B/C + S2/S3/S5/S9 分段演示 seed（caregiver profile / doctor settlement / messages / kpi / incident reports）
- **核心事实**：data.sql 全文**没有配置性 seed 块**，所有 6388 行都是演示数据

### D2-11 现状（零起点）

**Logback 配置**：
- ❌ 无 `logback.xml` / `logback-spring.xml`（grep `logback*.xml` → "No files found"）
- ✅ 走 Spring Boot 默认配置（console pattern `%d{yyyy-MM-dd HH:mm:ss.SSS} %-5level %logger{36} - %msg%n`）

**MDC 使用**：
- ❌ **零 `MDC.` 调用**（grep backend/src/main/java → 0 matches）
- ✅ 42 个文件使用 `@Slf4j` / `LoggerFactory` 纯日志（无上下文字段）

**依赖状态**：
- ❌ 无 `logstash-logback-encoder`（grep pom.xml → 0 matches）
- ✅ Spring Boot 默认带 slf4j + logback-classic

**已有的"日志基础设施"（非结构化但有结构）**：
- `@Slf4j` 广泛使用
- S42 做了 `audit_event` 表（DB 持久化审计链，不是日志）
- S43 做了 `health_event_log` 业务事件流（DB 持久化，不是日志）
- 这些是**业务审计**，不是**运维可观测性** — 两者互补

**结论**：D2-11 必须**从零建立** logback 自定义配置 + 引入 encoder 依赖 + 新建 MDC filter。

### S48 技术债务

- `RateLimitFilter.java` / `RateLimitBucket.java` **类头缺失 `SINGLE-INSTANCE` 硬警告注释**（S48 v2 A 档 #13 要求，grep 验证 0 匹配）— 本期 S49-F 顺手补

---

## 🔒 本期硬约束（3 条）

### 约束 1：Flyway 历史不可变

**任何已发布的 `db/migration/V*.sql` 文件的内容不得修改**（包括删除 INSERT、改注释、改 VALUES），否则 prod profile 的 Flyway `validate-on-migrate: true` 会 checksum 失败。

唯一允许的变更：
- **新建** `db/migration-demo/` 目录（空，仅放 README）
- **新建** `db/migration/V99__*.sql` 等**未来** migration

### 约束 2：不改 Java 业务代码

本期只做制度 / 配置 / 文档 + 新建 MDC filter。**不修改任何 domain 层 Service / Repository / Controller 的业务逻辑**。

唯一允许的 Java 改动：
- 新建 `MdcContextFilter.java`
- `SecurityConfig.java` 接入 filter chain（一行 addFilterAfter）
- `RateLimitFilter.java` / `RateLimitBucket.java` 顶部补加类注释（S48 债务）
- 可选：`GlobalExceptionHandler` 加 `requestId` 回显到错误响应

### 约束 3：日志字段固定最小集

本期 MDC 字段**只做 4 个必需字段**，不做"未来可能有用"的扩展：

| 字段 | 来源 | 作用 |
|---|---|---|
| `requestId` | `UUID.randomUUID()` 每请求生成 | 跨服务 / 跨日志行关联 |
| `userKey` | JWT 解析 | 按用户维度查日志 |
| `userType` | JWT 解析 | 按端维度（admin/doctor/caregiver/patient） |
| `clientIp` | `X-Forwarded-For` 首段 或 `req.getRemoteAddr()` | 按来源 IP 查日志 |

**明确不做**：`traceId`（需要 OpenTelemetry / Sleuth 依赖）、`sessionId`（stateless 架构无 session）、`orgId` / `cityCode`（业务字段，不进日志上下文）

---

## 执行计划（6 步）

执行顺序：`A → B → C → D → E → F`。A-D 是 D2-06（审计 → 分拆 → 目录 → 文档），E 是 D2-11（日志结构化），F 是收尾（Gate 刷新 + S48 技术债务补丁）。

### S49-A: Migration INSERT 全量审计清单

**目标**：产出 `Backlog/migration-seed-audit.md`，对 36 个 migration 的 319 条 INSERT 逐个分类，作为未来迁移决策的唯一真实来源。

**新建文件**：`Backlog/migration-seed-audit.md`

**审计方法**：
- 遍历 `backend/src/main/resources/db/migration/V*.sql`，对每个文件：
  1. 读文件全文
  2. 按 `INSERT INTO <table>` 分段识别 INSERT 块
  3. 对每个 INSERT 块判断分类（DDL / 配置 / 演示 / 混合）
  4. 记录到清单表格

**清单格式**：

```markdown
# Migration Seed Audit

> 审计日期：2026-04-12 (S49)
> 审计范围：backend/src/main/resources/db/migration/V*.sql（36 个含 INSERT 的 migration）
> 总计：319 条 INSERT

## 分类定义

- 🟢 **配置**（config）：业务配置数据（城市产品 / 规则库 / 服务项目字典 / 权益规则），prod 和 dev 都需要，幂等优先
- 🔴 **演示**（demo）：persona / 测试账号 / 场景 seed（li_*、bf01_*、bf05_* 等），仅 dev/h2 需要，prod 禁止
- 🟡 **混合**（mixed）：同一个 migration 文件里既有 DDL / 配置 / 演示多种类型
- ⚪ **DDL-only**：migration 文件里没有 INSERT，或只有 schema 相关的 DCL

## 逐 migration 分类

| File | INSERT count | Category | Table(s) | Rows belong to | Action needed | Notes |
|---|---|---|---|---|---|---|
| V2__seed_demo_data.sql | 9 | 🔴 demo | health_profiles, hgi_scores, chronic_diseases, vital_measurements, ... | li_main/li_father/li_mother/li_wife/li_child 5 persona | **标记**（不改历史，未来 prod baseline 时跳过） | 5 persona 硬编码 seed |
| V9__insurance_products.sql | 20 | 🟢 config | insurance_products | 险种产品配置 | 无需动作 | 幂等 |
| V30__shanghai_products.sql | 63 | 🟡 mixed (DDL + config) | insurance_products, product_coverages | 上海商业保险真实产品配置 | 无需动作 | DDL + 63 条配置 |
| V51__pathway_task_engine.sql | 17 | 🟡 mixed (DDL + demo) | profile_tasks, ... | 8 个 bf05_* test persona | **标记**（未来 prod baseline 时跳过） | ALTER TABLE + 8 test persona |
| V70__seed_insurance_benefit_data.sql | 28 | 🟢 config | insurance_products, ... | 试点险种产品 + `WHERE NOT EXISTS` | 无需动作 | 幂等模式，配置正确范例 |
| V71__ltc_caregiver_key.sql | 1 | 🟡 mixed (DDL + demo) | ltc_caregivers | cg_main 陈慧敏 1 条 | **标记** | cg_main 是演示账号 |
| ... | ... | ... | ... | ... | ... | ... |
| **合计** | **319** | — | — | — | — | — |

## 统计总览

| Category | Migration count | INSERT count |
|---|---|---|
| 🟢 pure config | ? | ? |
| 🔴 pure demo | ? | ? |
| 🟡 mixed | ? | ? |
| **合计** | **36** | **319** |

## 部署决策矩阵

| 部署场景 | Migration 策略 | data.sql 策略 |
|---|---|---|
| **dev/h2**（本地开发） | 跑全部 V* migration（含演示） | 加载 data-demo.sql + data-config.sql |
| ⛔ **prod 全新空库从 V1 启动** | **HARD PROHIBITED** — 演示数据会污染生产 | — |
| ✅ **prod 接入医保局真实数据库**（唯一合规路径） | **MUST** Flyway `baseline-on-migrate: true` + `baseline-version: <latest>`，只跑 baseline 之后的增量 | 不加载 data.sql（`sql.init.mode: never`） |
| ✅ **prod 从 dev 快照迁移**（试点隔离环境） | 同上 baseline 策略 | 不加载 data.sql |
| ✅ **prod 从 DDL extract 起步**（greenfield 特例） | 先提取 V1~V<latest> 的 DDL-only（去除所有 INSERT），手动 apply 到空库，然后 baseline 到 V<latest> | 不加载 data.sql |

**硬约束**：任何情况下 prod Flyway 都**不允许**在空库上从 V1 开始跑历史 migration。违反此规则的部署必须拒绝上线。

## 已知债务清单（不在 S49 修，仅记录）

| # | 债务 | 受影响 migration | 影响 | 建议处理 |
|---|---|---|---|---|
| 1 | V2 直接 INSERT 5 persona | V2 | prod 全新启动会 seed 演示数据 | 走 baseline 策略回避 |
| 2 | V51 8 个 bf05_* test persona | V51 | 同上 | 同上 |
| 3 | V71 cg_main 1 条 | V71 | 同上 | 同上 |
| ... | ... | ... | ... | ... |

## 未来 migration 新增规范

见 `Backlog/migration-seed-policy.md`（S49-D 产出）。
```

**工作量**：~1 天（36 个 migration 逐个读 + 分类 + 填表）

**验证**：
- `Backlog/migration-seed-audit.md` 存在
- 表格覆盖 36 个 migration
- 统计总览数字自洽（各类别之和 = 319）
- 无遗漏的 migration 文件（grep 核对）

---

### S49-B: data.sql 语义澄清（改名 + 占位）

**目标**：把 data.sql 的"这是演示数据"语义显化，为未来可能的"真实 prod 配置 seed"预留空间。

**改动**：

1. **改名**：`backend/src/main/resources/data.sql` → `backend/src/main/resources/data-demo.sql`
2. **新建空占位**：`backend/src/main/resources/data-config.sql`（只含注释说明未来用途）：

```sql
-- ============================================================
-- data-config.sql
--
-- Purpose: Configuration seed that MUST be present in all environments
-- (dev, h2, prod). Currently EMPTY — all configuration seed lives
-- directly in Flyway migrations (db/migration/V*.sql).
--
-- Future use cases:
--   - Real city parameters that came from production
--   - Vendor-provided reference data
--   - Compliance-mandated baseline records
--
-- Rules:
--   - MUST be idempotent (use INSERT ... WHERE NOT EXISTS or MERGE)
--   - MUST NOT contain persona demo data (those go to data-demo.sql)
--   - MUST be reviewable for production deployment
--
-- See Backlog/migration-seed-policy.md for details.
-- ============================================================
```

3. **新建空占位**：`backend/src/main/resources/data.sql`（兼容性壳，指向两个实际文件）：

**实际上更好的做法**：**不创建 data.sql 壳文件**，直接通过 Spring Boot 的 `spring.sql.init.data-locations` 加载多文件。

**application-h2.yml 改动**：

```yaml
spring:
  sql:
    init:
      mode: always
      continue-on-error: true
      data-locations: classpath:data-config.sql,classpath:data-demo.sql,optional:classpath:data_bf06_expanded.sql
```

（原 `data-locations: classpath:data.sql,...` 改为 `data-config.sql,data-demo.sql,...`）

**application-dev.yml 改动**：如果当前有加载 data.sql 的配置，同样改；如果没有，保持不变（dev 一般不加载 data.sql）。

**application-prod.yml 保持不变**：`sql.init.mode: never`（S47 已做）

**`.gitignore` 影响**：无（data-demo.sql / data-config.sql 都应该被 git tracked，和 data.sql 一样）

**验证**：
- `test -f backend/src/main/resources/data-demo.sql` ✅
- `test -f backend/src/main/resources/data-config.sql` ✅
- `test -f backend/src/main/resources/data.sql` → 不存在（已改名）
- h2 profile 启动成功，`SELECT count(*) FROM health_profiles` ≥ 预期（演示数据正常加载）
- 启动日志里 data-locations 路径正确

---

### S49-C: Flyway locations 分离（预埋未来演示 migration 目录）

**目标**：为未来**新增**的演示 migration 建立独立目录，使 prod 和 dev 的 Flyway locations 分离。**不动已有的** `db/migration/` 目录。

**改动**：

1. **新建目录 + README**：`backend/src/main/resources/db/migration-demo/README.md`

```markdown
# db/migration-demo/

This directory is loaded by Flyway ONLY in dev and h2 profiles.
Production (application-prod.yml) does NOT include this path.

## When to put a migration file here

Put a new `V999__*.sql` here ONLY when ALL of the following are true:

1. It contains ONLY demo seed data (e.g., test personas, scenario fixtures)
2. It MUST NOT run in production
3. It does not contain DDL (schema changes go to `db/migration/`)
4. It is idempotent or safe to run multiple times

## When NOT to put a migration file here

- DDL (use `db/migration/`)
- Real configuration data that prod also needs (use `db/migration/` with
  `INSERT ... WHERE NOT EXISTS` idempotent pattern, or use `data-config.sql`)
- One-off data fixes (discuss with team first — may need both prod and dev)

## Naming convention

- Use `V{100+n}__demo_{description}.sql` format
- Version numbers here should start at 100+ to not collide with `db/migration/`
- Currently empty — first file goes at V100

See Backlog/migration-seed-policy.md for full policy.
```

2. **新建 `.gitkeep`** 确保空目录被 git track：`backend/src/main/resources/db/migration-demo/.gitkeep`

3. **application-h2.yml / application-dev.yml** 的 flyway.locations 改动：

```yaml
spring:
  flyway:
    enabled: true
    locations: classpath:db/migration,classpath:db/migration-demo    # 新增 migration-demo
    baseline-on-migrate: true
    out-of-order: true
    validate-on-migrate: false
```

4. **application-prod.yml** 保持不变：

```yaml
spring:
  flyway:
    enabled: true
    locations: classpath:db/migration    # prod 只加载 core migration
    baseline-on-migrate: false
    validate-on-migrate: true
```

**验证**：
- h2 profile 启动成功（空的 migration-demo 目录不影响 Flyway）
- Flyway 启动日志能看到 2 个 location 被扫描
- prod profile（模拟启动 dry-run 或 config inspection）只扫描 1 个 location

---

### S49-D: Migration seed policy 制度文档

**目标**：产出 `Backlog/migration-seed-policy.md`，明确未来新增 migration 和 seed 数据的规范，防止 D2-06 的问题复发。

**新建文件**：`Backlog/migration-seed-policy.md`

```markdown
# Migration & Seed Data Policy

> Created: 2026-04-12 (S49)
> Owner: Backend team
> Audience: Every developer (including Codex) who adds new migrations or seed data

## Core Principle

**Flyway history is IMMUTABLE**. Once a migration file is merged and has been
executed in any environment (dev, h2, prod), its content cannot be changed.
Any modification will cause checksum validation failures on environments that
already applied the old version.

Therefore, the right way to keep production clean is NOT to retroactively
remove demo data from existing migrations. Instead:

1. Audit what already exists (see `migration-seed-audit.md`)
2. Accept existing demo pollution as known debt
3. Prevent future pollution via this policy
4. Use deployment strategies (Flyway baseline, data-locations selection) to
   bypass historical demo data when deploying to real environments

## Naming Conventions

| Directory | File pattern | Purpose | Runs in |
|---|---|---|---|
| `db/migration/` | `V{n}__{desc}.sql` (n = 1..99) | DDL + idempotent config seed | dev, h2, prod |
| `db/migration-demo/` | `V{100+m}__demo_{desc}.sql` | Demo/test persona seed | dev, h2 ONLY |

## Rules for adding a new migration file

### Always applies

1. **File name must be unique and strictly increasing** (Flyway convention)
2. **NEVER edit an already-merged migration file**
3. **DDL changes** always go to `db/migration/`
4. **Use `IF NOT EXISTS` / `WHERE NOT EXISTS`** for any INSERT to ensure idempotency

### Config data (goes to `db/migration/`)

- Real business configuration (city parameters, product catalogs, rule definitions)
- Must be idempotent via `WHERE NOT EXISTS` or equivalent
- Must be reviewable for production deployment
- Example: `V70__seed_insurance_benefit_data.sql` is the correct pattern

### Demo data (goes to `db/migration-demo/`)

- Persona seed (li_*, bf01_*, bf05_*)
- Scenario fixtures (specific CareGap cases, specific visits)
- Must be prefixed with a version number ≥ 100 (to avoid collision)
- Example: `V100__demo_li_family_personas.sql`

### data-*.sql files

| File | Loaded by | Purpose |
|---|---|---|
| `data-config.sql` | dev, h2 (future: possibly prod) | Idempotent config seed not yet in a migration |
| `data-demo.sql` | dev, h2 ONLY | Demo persona + scenario seed |
| `data.sql` | — | DO NOT RE-INTRODUCE. Was split into the above two in S49. |

## Deployment Strategy

### ⛔ HARD RULE: Production MUST NOT run `V1..V<latest>` from scratch

Regardless of how the production database is provisioned, the application
**MUST NOT** let Flyway run the full migration history from V1. Historical
migrations contain demo persona seed (V2 `li_*` family, V51 `bf05_*` test
personas, V71 `cg_main` caregiver, and others — see `migration-seed-audit.md`
for the complete list). Running them against production would irreversibly
inject demo data into real patient records.

**This is not a recommendation. It is a deployment gate.** Any prod Flyway
invocation that tries to apply V1 on an empty database must be blocked at
review, rejected in release gate, and treated as a P0 incident if it slips
through.

### ✅ Approved deployment paths (pick one)

**Path 1 — Baseline from existing database (preferred for 医保局 real data integration)**

1. Start with an existing production database snapshot (e.g., 医保局 real data)
2. Set `spring.flyway.baseline-on-migrate: true`
3. Set `spring.flyway.baseline-version: <current latest>` matching the schema version already present
4. Only migrations strictly newer than `baseline-version` will run
5. Verify via `Flyway info` that historical migrations are marked `<< Baseline >>` and skipped

**Path 2 — Baseline from dev snapshot (for pilot with isolated demo environment)**

1. Take a post-seed dev database snapshot
2. Import into the pilot production database
3. Set same baseline config as Path 1
4. Manually verify no `bf01_* / li_* / bf05_* / cg_main` records exist before go-live (if demo leak found, roll back)

**Path 3 — Fresh schema via DDL extract (only for greenfield, rarely used)**

1. Extract DDL-only statements from `V1..V<latest>`, skipping ALL `INSERT` statements
2. Apply the extracted DDL to the empty production database manually
3. Set `baseline-on-migrate: true` + `baseline-version: <latest>` at the target version
4. Subsequent migrations go through normal Flyway flow

### Absolutely prohibited configurations for production

- ❌ `spring.flyway.baseline-on-migrate: false` + empty production database
- ❌ `spring.sql.init.mode: always` in production
- ❌ Running Flyway CLI `migrate` against empty prod DB without explicit baseline
- ❌ Any path that results in `V2__seed_demo_data.sql` being applied to a production database

### When deploying on top of an existing production database (normal ongoing deployments)

1. Confirm current Flyway version via `Flyway info`
2. `baseline-on-migrate: false` (strict validation — prevents accidental baseline reset)
3. `validate-on-migrate: true` (checksum enforcement)
4. Only apply truly new migrations added since last deploy

### Environment variable checklist for production

| Variable | Required | Purpose |
|---|---|---|
| `SPRING_PROFILES_ACTIVE=prod` | ✅ | Load prod config |
| `SPRING_SQL_INIT_MODE=never` | ✅ (set in prod yml) | Do not load any data.sql |
| `SPRING_FLYWAY_LOCATIONS=classpath:db/migration` | ✅ (set in prod yml) | Do NOT include migration-demo |
| `SPRING_FLYWAY_VALIDATE_ON_MIGRATE=true` | ✅ (set in prod yml) | Strict checksum validation |
| `SPRING_FLYWAY_BASELINE_ON_MIGRATE=false` | ✅ (set in prod yml) | No accidental baseline |

## Known Debt (as of S49)

See `migration-seed-audit.md` for the full 319-INSERT audit.

Known items that cannot be removed without breaking Flyway history:

- V2: 5 persona seed (li_* family)
- V51: 8 bf05_* test personas
- V71: cg_main caregiver demo
- (full list in audit file)

These items WILL run if production is deployed to an empty database. Use the
baseline strategy above to avoid them.

## Review Checklist (for PRs adding migrations)

Before merging any PR that adds a new migration or modifies data-*.sql:

- [ ] Does this migration follow the naming convention?
- [ ] Is the INSERT content idempotent?
- [ ] Does it belong in `db/migration/` or `db/migration-demo/`?
- [ ] If config seed: is it safe for production?
- [ ] If demo seed: is it clearly marked?
- [ ] Is the table/column referenced actually created by an earlier migration?
- [ ] Has `mvn spring-boot:run -Dspring-boot.run.profiles=h2` been smoked?
```

**验证**：
- `Backlog/migration-seed-policy.md` 存在
- 内容覆盖上述所有段落
- 与 `migration-seed-audit.md` 相互引用一致

---

### S49-E: D2-11 日志结构化（logback + MDC + JSON encoder）

**目标**：建立 prod 环境可用的结构化日志基础设施。dev/h2 保留人类可读的 console pattern，prod 输出 JSON 到 stdout（可被 Fluent Bit / Filebeat 等 agent 消费）。

#### E-1: 引入 `logstash-logback-encoder` 依赖

**改动文件**：`backend/pom.xml`

```xml
<dependency>
    <groupId>net.logstash.logback</groupId>
    <artifactId>logstash-logback-encoder</artifactId>
    <version>7.4</version>
</dependency>
```

**验证**：
- `mvn dependency:tree | grep logstash` → 看到 logstash-logback-encoder 7.4
- 无冲突依赖

#### E-2: 新建 `logback-spring.xml`

**新建文件**：`backend/src/main/resources/logback-spring.xml`

```xml
<?xml version="1.0" encoding="UTF-8"?>
<configuration>

    <!-- Dev / H2: human-readable console -->
    <springProfile name="dev,h2,default">
        <appender name="CONSOLE" class="ch.qos.logback.core.ConsoleAppender">
            <encoder>
                <pattern>%d{yyyy-MM-dd HH:mm:ss.SSS} %-5level [%X{requestId:-}] [%X{userKey:-}] %logger{36} - %msg%n</pattern>
            </encoder>
        </appender>

        <root level="INFO">
            <appender-ref ref="CONSOLE"/>
        </root>
        <logger name="com.hgi" level="DEBUG"/>
        <logger name="org.springframework.security" level="INFO"/>
    </springProfile>

    <!-- Prod: JSON to stdout for log aggregation agents -->
    <springProfile name="prod">
        <appender name="JSON_STDOUT" class="ch.qos.logback.core.ConsoleAppender">
            <encoder class="net.logstash.logback.encoder.LogstashEncoder">
                <includeContext>false</includeContext>
                <!-- includeMdc=true (默认) 会输出所有 MDC 字段；
                     不使用 <includeMdcKeyName> white-list，
                     这样未来新增的 MDC 字段（如 orgId / cityCode）会自动带出，
                     无需改动 encoder 配置 -->
                <includeMdc>true</includeMdc>
                <customFields>{"service":"gryby-backend","env":"prod"}</customFields>
                <fieldNames>
                    <timestamp>@timestamp</timestamp>
                    <message>msg</message>
                    <logger>logger</logger>
                    <thread>thread</thread>
                    <level>level</level>
                </fieldNames>
            </encoder>
        </appender>

        <!-- Optional: rolling file appender for local-disk fallback -->
        <appender name="JSON_FILE" class="ch.qos.logback.core.rolling.RollingFileAppender">
            <file>/var/log/gryby/backend.json</file>
            <rollingPolicy class="ch.qos.logback.core.rolling.TimeBasedRollingPolicy">
                <fileNamePattern>/var/log/gryby/backend-%d{yyyy-MM-dd}.json</fileNamePattern>
                <maxHistory>14</maxHistory>
                <totalSizeCap>1GB</totalSizeCap>
            </rollingPolicy>
            <encoder class="net.logstash.logback.encoder.LogstashEncoder">
                <includeMdc>true</includeMdc>
                <customFields>{"service":"gryby-backend","env":"prod"}</customFields>
            </encoder>
        </appender>

        <root level="INFO">
            <appender-ref ref="JSON_STDOUT"/>
            <appender-ref ref="JSON_FILE"/>
        </root>
        <logger name="com.hgi" level="INFO"/>
        <logger name="org.springframework.security" level="WARN"/>
    </springProfile>

</configuration>
```

**关键设计**：
- 用 `<springProfile>` 标签按 profile 切换（logback-spring.xml 支持 Spring 的 profile，纯 logback.xml 不支持）
- dev 的 console pattern 在末尾包含 `[%X{requestId}] [%X{userKey}]`，让本地调试也能看到 MDC 上下文
- prod 的 JSON encoder 把 4 个 MDC 字段和标准字段（timestamp/message/logger/level/thread）都输出
- prod 同时输出 stdout（容器日志）+ 文件（本地 fallback），支持 14 天滚动 + 1GB 总量
- `customFields` 加 `service` / `env` 让多服务日志聚合时能区分来源

#### E-3: 新建 `MdcContextFilter`

**新建文件**：`backend/src/main/java/com/hgi/healtharchive/security/MdcContextFilter.java`

```java
package com.hgi.healtharchive.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.springframework.core.annotation.Order;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Map;
import java.util.UUID;

/**
 * Injects MDC context (requestId, userKey, userType, clientIp) for every request.
 *
 * <p>Order: runs AFTER {@link JwtAuthFilter} so authenticated user info is available.
 * Runs BEFORE {@link RateLimitFilter} so rate-limit log lines already carry MDC.
 *
 * <p>MDC fields are cleared in a finally block to prevent thread-local leakage
 * in thread-pooled servlet containers.
 */
@Component
public class MdcContextFilter extends OncePerRequestFilter {

    public static final String MDC_REQUEST_ID = "requestId";
    public static final String MDC_USER_KEY   = "userKey";
    public static final String MDC_USER_TYPE  = "userType";
    public static final String MDC_CLIENT_IP  = "clientIp";

    public static final String HEADER_REQUEST_ID = "X-Request-Id";

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse resp, FilterChain chain)
            throws ServletException, IOException {
        try {
            // 1. requestId: take from header if upstream supplied one, else generate
            String requestId = req.getHeader(HEADER_REQUEST_ID);
            if (!StringUtils.hasText(requestId)) {
                requestId = UUID.randomUUID().toString();
            }
            MDC.put(MDC_REQUEST_ID, requestId);
            resp.setHeader(HEADER_REQUEST_ID, requestId);

            // 2. clientIp: X-Forwarded-For first segment or remote addr
            MDC.put(MDC_CLIENT_IP, clientIp(req));

            // 3. userKey + userType: from authenticated JWT if present
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth != null && auth.isAuthenticated()
                && auth.getDetails() instanceof Map<?, ?> details) {
                Object userKey = details.get("userKey");
                Object userType = details.get("userType");
                if (userKey != null) MDC.put(MDC_USER_KEY, userKey.toString());
                if (userType != null) MDC.put(MDC_USER_TYPE, userType.toString());
            }

            chain.doFilter(req, resp);
        } finally {
            MDC.clear();
        }
    }

    private String clientIp(HttpServletRequest req) {
        String xff = req.getHeader("X-Forwarded-For");
        if (StringUtils.hasText(xff)) {
            return xff.split(",")[0].trim();
        }
        return req.getRemoteAddr();
    }
}
```

**关键细节**：
- 实现 `OncePerRequestFilter` 确保每个请求只跑一次
- `MDC.clear()` 放 `finally` 块 — **防止线程池 thread-local 泄漏**（如果不 clear，下一个复用的请求会看到旧的 MDC）
- 支持 `X-Request-Id` header 透传（未来接入 API Gateway 或前端统一埋点时可用）
- 从 `JwtAuthFilter` 写入的 `auth.getDetails()` Map 里读 `userKey` / `userType`（见 `JwtAuthFilter.java:40-43`）

#### E-4: 接入 SecurityConfig filter chain（⚠️ 顺序是生产事故级风险点）

**改动文件**：`backend/src/main/java/com/hgi/healtharchive/config/SecurityConfig.java`

**⚠️ 顺序是硬约束 — 写错会造成生产事故级后果**：

```
JwtAuthFilter  →  MdcContextFilter  →  RateLimitFilter
     ↓                  ↓                    ↓
  解析 JWT          读 auth.getDetails    429 响应日志
  写入 SecurityContext  写入 MDC        带 requestId
```

**如果顺序错会发生什么**：
- `MdcContextFilter` 在 `JwtAuthFilter` 之前 → `SecurityContextHolder.getContext().getAuthentication()` 为 null → **所有日志的 userKey 字段永远为空 → 运维时无法按用户维度排查日志**
- `RateLimitFilter` 在 `MdcContextFilter` 之前 → 429 响应日志不带 requestId → **用户报"被限流"时无法定位对应的日志行**
- 这两类问题都是 silent failure，启动不报错，只有真正需要查日志时才发现断链 — **生产环境事故级**

**必须在 SecurityConfig 这样接入**：

```java
.addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class)
.addFilterAfter(mdcContextFilter, JwtAuthFilter.class)      // 🔒 MUST be AFTER JwtAuthFilter
.addFilterAfter(rateLimitFilter, MdcContextFilter.class)    // 🔒 MUST be AFTER MdcContextFilter
```

构造函数或字段需要新增 `MdcContextFilter mdcContextFilter` 注入（`final` + `@RequiredArgsConstructor`）。

**验收**：
- 冒烟测试必须包括："登录后带 token 调业务 API → 看日志里 userKey 非空"（A 档 #15）
- grep `SecurityConfig.java` 必须能看到上面 3 行的 addFilter 顺序（A 档 #14 新增）

#### E-5: 可选增强 — GlobalExceptionHandler 回显 requestId

**改动文件**（如存在）：`backend/src/main/java/com/hgi/healtharchive/common/GlobalExceptionHandler.java`

让异常响应 JSON 里带 `requestId`，方便用户报 bug 时提供这个 id 给后端快速定位日志：

```java
@ExceptionHandler(Exception.class)
public ResponseEntity<Map<String, Object>> handleAll(Exception e) {
    String requestId = MDC.get(MdcContextFilter.MDC_REQUEST_ID);
    log.error("[Unhandled] requestId={}", requestId, e);
    return ResponseEntity.status(500).body(Map.of(
        "code", 500,
        "msg", "服务器内部错误",
        "requestId", requestId != null ? requestId : "unknown"
    ));
}
```

（如果没有 `GlobalExceptionHandler`，本期不新建，留给后续）

#### E-6: 验证

```bash
# 1. 编译 + 依赖树
mvn compile -pl shared-domain,backend -q
mvn dependency:tree -pl backend -Dincludes=net.logstash.logback | grep logstash

# 2. 启动 h2 profile + 发请求 + 看 console
mvn spring-boot:run -Dspring-boot.run.profiles=h2 &
sleep 10
curl http://localhost:8080/api/v1/auth/login -X POST \
    -H "Content-Type: application/json" \
    -d '{"phone":"13900139000","password":"admin123"}'

# 预期 console 输出格式类似：
# 2026-04-12 21:30:00.123 INFO  [7a3f...] [admin] c.h.h.d.a.AuthService - login success

# 3. 启动 prod profile 模拟（需要 mock env vars）+ 看 JSON
SPRING_PROFILES_ACTIVE=prod \
  MYSQL_URL=jdbc:h2:mem:test \
  MYSQL_USER=sa MYSQL_PASSWORD= \
  JWT_SECRET=test-secret-for-prod-profile-validation-32chars \
  HGI_CORS_ALLOWED_ORIGIN_PATTERNS='*' \
  mvn spring-boot:run

# 预期 stdout 每行是一个 JSON object:
# {"@timestamp":"...","level":"INFO","logger":"...","msg":"...","service":"gryby-backend","env":"prod","requestId":"...","userKey":"..."}

# 4. X-Request-Id 透传
curl -H "X-Request-Id: test-fixed-id-001" http://localhost:8080/api/v1/auth/login \
    -X POST -H "Content-Type: application/json" \
    -d '{"phone":"13900139000","password":"admin123"}'
# 预期：响应 header 里 X-Request-Id: test-fixed-id-001
# 日志里 requestId=test-fixed-id-001

# 5. MDC 泄漏检查（发 2 次请求，确保第 2 次的 MDC 不继承第 1 次的 userKey）
```

---

### S49-F: Go-Live Gate 刷新 + S48 技术债务补丁 + 验证

#### F-1: 补 S48 技术债务 — RateLimitFilter 类头注释

**改动**：`RateLimitFilter.java` + `RateLimitBucket.java` 顶部加类注释（来自 S48 v2 A 档 #13 未完成项）：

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

#### F-2: Go-Live Gate 快照刷新

**改动**：`Backlog/go-live-gate-snapshot.md`

1. 头部 "最后更新" → 2026-04-12（S49 完成时）
2. D2 P0 代码类表格：
   - D2-02 标绿（S48 完成）
   - D2-04 标绿（S48 完成）
   - **D2-06 🔴 → 🟢**（S49 完成，通过制度 + 审计 + 配置分离）
3. **D2 代码类 P0 完成度 5/8 → 7/8 → 8/8**
4. **D2-04 下新增"⚠️ 当前为单实例限流"标注**
5. D2-11 日志结构化：🟡 → 🟢（S49 完成）
6. 新增 "S49 完成项清单"：
   - ✅ migration-seed-audit.md 319 条 INSERT 分类完成
   - ✅ data.sql 分拆为 data-demo.sql + data-config.sql 占位
   - ✅ db/migration-demo/ 目录预埋
   - ✅ application-h2/dev.yml flyway.locations 扩展
   - ✅ migration-seed-policy.md 制度文档
   - ✅ logstash-logback-encoder + logback-spring.xml + MdcContextFilter
   - ✅ 4 个 MDC 字段（requestId / userKey / userType / clientIp）全链路注入
   - ✅ X-Request-Id header 透传
   - ✅ S48 技术债务补丁：RateLimitFilter 类头 SINGLE-INSTANCE 注释
7. **"总体结论"大更新**：
   - 内部 P0 阻塞从 1 项 → **0 项**
   - "距离最小可上线状态" 改为 "内部代码层已就绪，仅等外部依赖"
8. "3 个重要结论" 更新：
   - **内部代码类 P0 阻塞全部清零**
   - **go/no-go 决策权完全回到外部依赖**（医保局数据对接 / 合规评审 / 部署环境）
   - **运维可观测性已具备基础**（日志结构化 + MDC 上下文）
9. 下一次快照更新：S50（P1 运维尾部）或等外部依赖进展

#### F-3: 最终全量验证

```bash
# 1. 基础编译 + 构建
mvn compile -pl shared-domain,backend -q
cd frontend && npx vite build --mode shanghai
cd frontend && npx vite build --mode beijing

# 2. S48 基线验证（不能有回退）
grep -rn "sk-ss-v1\|hgi_app_secret_2026" backend/ || echo "✅ S47 baseline clean"
grep -rn "demo123\|admin123\|doctor123\|care123" backend/src/main/java/com/hgi/healtharchive/domain/auth/AuthService.java || echo "✅ S48 AuthService clean"

# 3. S49 新增文件存在性
test -f Backlog/migration-seed-audit.md && echo "✅ audit"
test -f Backlog/migration-seed-policy.md && echo "✅ policy"
test -f backend/src/main/resources/data-demo.sql && echo "✅ data-demo"
test -f backend/src/main/resources/data-config.sql && echo "✅ data-config"
test -d backend/src/main/resources/db/migration-demo && echo "✅ migration-demo dir"
test -f backend/src/main/resources/logback-spring.xml && echo "✅ logback config"
test -f backend/src/main/java/com/hgi/healtharchive/security/MdcContextFilter.java && echo "✅ MDC filter"

# 4. S48 债务补丁
grep -l "SINGLE-INSTANCE" backend/src/main/java/com/hgi/healtharchive/security/RateLimitFilter.java backend/src/main/java/com/hgi/healtharchive/security/RateLimitBucket.java

# 5. 启动 h2 + 四端登录 + 日志 MDC 含 requestId
mvn spring-boot:run -Dspring-boot.run.profiles=h2 &
sleep 15
# 4 端 login curl + 看 /tmp/backend.log 里有 [requestId] [userKey]

# 6. Go-Live Gate 已刷新
grep "D2 代码类 P0 完成度.*8/8\|D2 P0 完成度.*8/8" Backlog/go-live-gate-snapshot.md
```

---

## 评审反馈采纳记录（2026-04-12 S49 v2）

芹芹对 S49 v1 的评估反馈全部采纳，具体改动点：

| # | 反馈要点 | 采纳方式 |
|---|---|---|
| 1 | "prod 全新空库启动 → 跑全部 migration + 接受污染"这条路径必须禁止 | S49-A 部署决策矩阵改写：`prod 全新空库从 V1 启动` 标记为 **⛔ HARD PROHIBITED**，唯一合规路径是 baseline 策略 |
| 2 | Policy 文档需要把"生产禁止 from V1"提升为硬规则 | S49-D policy 文档重写 "Deployment Strategy" 段，加 `⛔ HARD RULE` 标题 + "这不是建议，是部署门禁" + 列出 3 条合规路径 + 明确禁止清单 |
| 3 | Logback encoder 应该用 `<includeMdc>true</includeMdc>` 而非 `<includeMdcKeyName>` white-list | S49-E-2 `logback-spring.xml` 改写：prod block 使用 `<includeMdc>true</includeMdc>`，删除 4 行 `<includeMdcKeyName>` white-list，未来新 MDC 字段自动带出 |
| 4 | Filter 顺序是生产事故级风险点，必须强调 | S49-E-4 加入"如果顺序错会发生什么"详细说明 + silent failure 警告；A 档 #12 新增 grep 顺序验收项 |
| 5 | 日志聚合管道（ELK/Loki）未接入应该明确是边界而非缺失 | 新增"已知边界"段落，把"日志结构化输出"和"日志被消费"分开说清楚 |

---

## 已知边界（非缺失，是 expected scope 边界）

这些是 S49 主动**不**覆盖的范围，写在这里让未来的人知道"这些本来就不在 S49 承诺里"，而不是"S49 做漏了"：

| 边界 | 说明 | 在哪里做 |
|---|---|---|
| **日志聚合消费管道** | S49 只解决"日志能结构化输出"（JSON to stdout + rolling file），不解决"日志被哪个系统消费"。ELK / Loki / Fluent Bit / Filebeat 等 agent 的部署和对接都属于部署阶段工作 | 部署阶段（S51+ 或运维） |
| **日志告警规则** | 基于结构化日志的告警（如 `level=ERROR AND userType=admin` 触发告警）需要告警系统（Alertmanager / Grafana）接入后才能配 | 部署阶段 |
| **日志审计留存政策** | 合规上日志保留多久、存哪、谁能查，这些是合规决策，不是代码问题 | 合规 + 运维 |
| **Migration policy 的自动化执行** | S49 产出的是 `migration-seed-policy.md` 文档，靠人工 review 执行。未来可以加 pre-commit hook / CI 检查强制化，但本期不做 | S50+ 可选 |
| **Migration policy 的历史 migration 清理** | 接受 V2 / V51 / V71 等历史债务，通过 baseline 策略回避，不回头清 | 永不做 |
| **D2-10 Actuator 接监控系统** | S47 已启用 `health,info` 最小集，但未接 Prometheus / Grafana | 部署阶段 |
| **D2-12 SSL/TLS** | 等医保局证书 | 外部依赖 |
| **D2-13 数据备份方案** | 依赖 prod MySQL 实例 | 部署阶段 |
| **D2-19 CI/CD Pipeline** | 依赖 Gitee / Jenkins 环境 | 部署准备 |

**这份边界清单的价值**：S49 完成后评估"系统是否可上线"时，有人会问"日志不是结构化了吗？为什么还没接告警？"——本段就是回答这种问题。**结构化日志是"可观测性的前置条件"，不是"可观测性的完整交付"**。

---

## 本期明确不做

| 不做 | 原因 | 留给 |
|---|---|---|
| **修改历史 migration 内容** | Flyway 不可变原则，会 checksum 失败 | 永不做 |
| **删除 V2 的 5 persona 或 V51 的 bf05 test personas** | 同上 | 部署时通过 baseline 策略回避 |
| **data.sql 的内容重写** | S49-B 只做改名 + 占位，不触内容 | 未来按需 |
| **把 migration 里的演示 INSERT 迁到 db/migration-demo/** | 同上，会破坏历史 | 同上 |
| **OpenTelemetry / Sleuth 分布式追踪** | 需要额外依赖 + agent 部署 | 多实例部署时 |
| **Actuator 接监控系统**（D2-10 剩余部分） | 依赖外部监控系统（Prometheus / Grafana）分配 | 部署阶段 |
| **SSL/TLS**（D2-12） | 依赖医保局证书 | 外部依赖 |
| **数据备份方案**（D2-13） | 依赖 prod MySQL 实例 | 部署阶段 |
| **CI/CD**（D2-19） | 依赖 Gitee / Jenkins 环境 | 部署准备 |
| **业务层改动** | 本期只做运维 + 制度 | — |

---

## 产出物清单

| 类型 | 文件 | 数量 |
|---|---|---|
| Backlog 文档新建 | `migration-seed-audit.md` + `migration-seed-policy.md` | 2 |
| Backlog 文档刷新 | `go-live-gate-snapshot.md`（S49 完成刷新）| 1 |
| 后端配置修改 | `application-dev.yml` / `application-h2.yml`（flyway.locations + data-locations 调整） | 2 |
| 后端配置新建 | `logback-spring.xml` | 1 |
| data.sql 改名 + 占位 | `data-demo.sql`（原 data.sql 改名）+ `data-config.sql`（新空占位） | 2 |
| migration-demo 目录 | `db/migration-demo/README.md` + `.gitkeep` | 2 |
| pom.xml 修改 | 新增 `logstash-logback-encoder` 依赖 | 1 |
| Java 新建 | `MdcContextFilter.java` | 1 |
| Java 修改 | `SecurityConfig.java`（接入 MDC filter）、`RateLimitFilter.java` + `RateLimitBucket.java`（类头注释补丁） | 3 |
| 可选 Java 修改 | `GlobalExceptionHandler.java`（requestId 回显） | 0-1 |
| **合计** | | **~15-16 个文件变更** |

---

## 验收口径

### A 档（必须完成）

**D2-06 制度化**

1. ✅ `Backlog/migration-seed-audit.md` 存在，覆盖全部 36 个 migration，分类总和 = 319
2. ✅ `Backlog/migration-seed-policy.md` 存在，包含"不可变原则 / 命名规范 / 部署策略 / review checklist"
3. ✅ `data.sql` 已改名为 `data-demo.sql`，`data-config.sql` 作为空占位存在
4. ✅ `backend/src/main/resources/db/migration-demo/` 目录存在，含 README + .gitkeep
5. ✅ `application-dev.yml` + `application-h2.yml` 的 `flyway.locations` 包含 `db/migration-demo`
6. ✅ `application-prod.yml` 的 `flyway.locations` **不包含** `db/migration-demo`（grep 验证）
7. ✅ h2 profile 启动成功，演示数据加载正常

**D2-11 日志结构化**

8. ✅ `pom.xml` 含 `logstash-logback-encoder` 7.4 依赖
9. ✅ `logback-spring.xml` 存在，含 `<springProfile name="dev,h2,default">` 和 `<springProfile name="prod">` 两个块
10. ✅ `logback-spring.xml` 的 prod block 使用 `<includeMdc>true</includeMdc>` **而非** `<includeMdcKeyName>` white-list（未来新 MDC 字段自动带出）
11. ✅ `MdcContextFilter.java` 存在，`finally { MDC.clear(); }` 必须在代码里（防止 thread-local 泄漏）
12. ✅ **Filter 顺序硬验收**：`grep -A2 "addFilter" SecurityConfig.java` 必须依次看到 `jwtAuthFilter` → `mdcContextFilter` → `rateLimitFilter` 的顺序，**顺序错即违反 A 档**
13. ✅ h2 profile 启动后，访问任意 API（登录后带 token 调 `/admin/*`），console 日志末尾有 `[requestId] [userKey]` 且 **userKey 非空**（即 JWT → MDC 链路通畅）
14. ✅ 请求响应 header 含 `X-Request-Id`
15. ✅ 同一 requestId 在多行日志里保持一致（同一请求的所有日志行 requestId 相同）
16. ✅ 跨请求 MDC 无泄漏（两次请求的 requestId 不同，第二次不继承第一次的 userKey）
17. ✅ **限流 429 日志也带 requestId**（curl 11 次 login 触发 429，看日志第 11 行的 requestId 和响应 header 一致）

**S48 技术债务补丁**

18. ✅ `RateLimitFilter.java` + `RateLimitBucket.java` 类头含 `⚠️ SINGLE-INSTANCE RATE LIMITER` 注释（grep 验证）

**基础验证**

19. ✅ `mvn compile` + `vite build shanghai/beijing` 全绿
20. ✅ S47 + S48 基线验证仍通过（grep 密钥清零 + AuthService 明文清零）
21. ✅ 4 端登录回归（admin / doctor / caregiver / insured）全部通过
22. ✅ `Backlog/go-live-gate-snapshot.md` 已刷新：D2-06 标绿，D2 P0 完成度 **7/8 → 8/8**，D2-04 附加"单实例限流"标注

### B 档（加分项）

23. ⬜ prod profile 模拟启动，stdout 日志每行是合法 JSON object（可被 `jq` parse）
24. ⬜ `GlobalExceptionHandler` 异常响应 JSON 含 `requestId` 字段（便于用户报 bug 时提供）
25. ⬜ `X-Request-Id` 从上游透传能正确 override 自动生成的 UUID
26. ⬜ `logback-spring.xml` 的 prod profile 配置 `RollingFileAppender` 文件输出（双保险）
27. ⬜ 部署文档片段：在 `Backlog/go-live-gate-snapshot.md` 或新建 `deployment-guide-draft.md` 里记录"baseline 策略"的具体 Flyway 命令

---

## 风险与降级

### 高风险项

| 风险 | 触发条件 | 降级方案 |
|---|---|---|
| **data.sql 改名导致 h2 启动失败** | `data-locations` 里路径写错或少写 | S49-B 必须先 dry-run：改名后立刻启动 h2 验证 |
| **logback-spring.xml 语法错误导致日志系统崩溃** | XML 不合法、appender 配错 | 保留 Spring Boot 默认配置作为 fallback；启动失败时立即回滚 |
| **MdcContextFilter thread-local 泄漏** | 忘记 `MDC.clear()` | A 档 #10 强制验收 `finally { MDC.clear(); }` 在代码里 |
| **pom.xml 引入 logstash-encoder 冲突** | 现有 logback 版本不兼容 | E-1 先 `mvn dependency:tree` 验证；若冲突改用 `logstash-logback-encoder` 6.6（老版本） |
| **prod profile 启动时 logback-spring.xml 配置误用 dev appender** | `<springProfile name>` 写错 | 严格按 `name="dev,h2,default"` 和 `name="prod"` 区分，测试两个 profile 都能启动 |
| **SecurityConfig filter chain 顺序错乱** | MdcContextFilter 放在 JwtAuthFilter 之前，导致 JWT 还没解析就读 userKey | E-4 明确 `.addFilterAfter(mdcContextFilter, JwtAuthFilter.class)` |

### 小心处理项

- **`data-demo.sql` 里的 bf06_expanded 可选加载不能丢**：原 `data_bf06_expanded.sql` 作为 `optional:classpath:` 加载，改名后 data-locations 仍需保留这一行
- **日志级别 prod 不要过粗**：`com.hgi: INFO` 在 prod 是合适的，但 `org.springframework: WARN` 可能漏掉 Spring Boot 启动期的关键错误 — 保持 S47 的 `org.springframework.security: WARN`
- **MDC 字段和 audit_event 表的字段命名不必一致**：日志用 `requestId`，audit_event 用 `eventId` / `correlationId`，两套体系互不干涉
- **X-Request-Id header 透传**：如果前端未来会埋 requestId，后端应该尊重；如果前端未来接入网关，网关会生成 — 两种情况代码都支持

### 回滚方案

- **D2-06 部分**：data.sql 改名是文件系统操作，回滚简单（改回原名 + 回滚 application yml）
- **D2-11 部分**：删除 `logback-spring.xml` + 从 pom 移除 encoder + 删除 `MdcContextFilter.java` + SecurityConfig 一行 revert
- **S48 技术债务补丁**：类头注释是纯文本，revert 成本为 0

---

## D2 台账状态更新（S49 后预期）

| 台账项 | S47 后 | S48 后 | **S49 后** |
|---|---|---|---|
| D2-01 密钥清理 + 环境变量化 | 🟢 | 🟢 | 🟢 |
| D2-02 用户表 + bcrypt | 🔴 | 🟢 | 🟢 |
| D2-03 application-prod.yml | 🟢 | 🟢 | 🟢 |
| D2-04 RBAC API 限流 | 🟡 | 🟢（含单实例警告） | 🟢 |
| D2-05 CORS 生产化 | 🟢 | 🟢 | 🟢 |
| **D2-06 Flyway migration 种子分离** | 🔴 | 🔴 | 🟢 **完成**（制度化 + 审计 + 配置分离） |
| D2-07 data.sql 生产禁用 | 🟢 | 🟢 | 🟢 |
| D2-08 Docker Compose 密码 | 🟢 | 🟢 | 🟢 |
| D2-18 zenmux 禁用 | 🟢 | 🟢 | 🟢 |
| **D2-11 日志结构化** | 🟡 | 🟡 | 🟢 **完成** |
| **D2 P0 代码类完成度** | 5/8 | 7/8 | **8/8** |
| **D2 P1 部分完成** | 0/多 | 0/多 | **D2-11 完成，D2-10 部分** |

---

## S49 完成后的系统状态（预期）

```
L1 接口化     ████████████████████ 99%
L2 数据真实化 █████████████████░░░ ~94%
L3 业务闭环   ████████████████░░░░ ~92%
L4 运营化     █████████████░░░░░░░ ~65%
```

**系统状态的本质变化**：
- **内部 P0 代码阻塞 = 0**
- **go/no-go 决策权完全回到外部依赖**
- **可运维性**：从"能部署"升级到"能查错"（有 requestId / userKey 查日志）
- **部署可预测性**：有 migration-seed-policy 指导未来 migration 编写

**剩余到真实上线的距离**：
- D2 P1 运维尾部：Docker 镜像 / 部署脚本 / Actuator 接监控 / SSL / 备份方案 / CI/CD（S50+ 或部署阶段）
- D3 外部依赖：医保局数据对接回复 / 脱敏样例 / 等保评审 / 证书 / 真实环境分配（不受内部 Sprint 节奏控制）

---

## 与后续 Sprint 的关系

- **S50 候选**：D2 P1 运维小包（D2-10 Actuator 接监控 + D2-13 数据备份方案 + D2-19 CI/CD 起点）+ L3 尾部（D1-09 预约链路）
- **S51+ 候选**：部署阶段配套（Docker 镜像 / 部署脚本 / SSL / 压测基线 / 安全扫描）
- **外部路线**（并行，不受内部 Sprint 影响）：
  - D3-05/06 医保局数据对接 Q1-Q7 回复 + 脱敏样例获取
  - D3-01/02 等保三级差距分析 + 技术整改
  - 真实 MySQL/Redis 环境分配 + SSL 证书
- **AI 模块**：独立未来 Sprint，见 `Backlog/managed-agents/ai-module-roadmap.md`
- **驾驶舱**：推迟到真实数据接入后，见 `Backlog/four-layer-audit.md` v5+

**S49 完成后的下一次"go/no-go" review**：建议等**外部依赖**出现任一实质性进展（例如医保局 Q1-Q7 回复、等保差距分析产出）后触发，而不是盲目推进 S50。
