# S34: H2 Profile 从 create-drop 切换为 validate（Flyway 管理 Schema）

> **日期**: 2026-04-11 | **前置**: S31 (`V71` 为最新 migration)
> **目标**: `application-h2.yml` 的 `ddl-auto` 从 `create-drop` 改为 `validate`，Schema 统一由 Flyway migration 管理，与 dev profile 行为一致。
> **收益**: H2 环境和 MySQL 环境共享同一套 DDL，消灭"H2 能跑但 MySQL 报错"（或反过来）的隐患。

---

## 现状分析

### 当前 H2 Profile 行为（`application-h2.yml`）
1. `ddl-auto: create-drop` — Hibernate 自动建表，启动时建、停止时删
2. `flyway.enabled: false` — Flyway 完全关闭
3. `sql.init.mode: always` — 启动后执行 `data.sql` + `data_bf06_expanded.sql` 灌种子数据
4. `defer-datasource-initialization: true` — 保证 Hibernate 建完表后再执行 data.sql

### 目标 H2 Profile 行为
1. `ddl-auto: validate` — Hibernate 只校验 Entity 与表结构一致
2. `flyway.enabled: true` — Flyway 按 V1~V71 顺序建表
3. `sql.init.mode: always` — 保留不变，Flyway 跑完 migration 后再执行 data.sql 灌种子
4. `defer-datasource-initialization: true` — 保留不变

### H2 使用场景（`_lib.sh:72-88`）
- Docker 不可用 / MySQL 60 秒内未就绪时自动降级到 H2
- `SPRING_PROFILE="h2"` → `mvn spring-boot:run -Dspring-boot.run.profiles=h2`
- 主要用于无 Docker 环境的快速演示和测试

---

## 风险评估：71 个 Migration 的 H2 兼容性

### 类型 1: `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 ...`（16 个文件，93 处）

**问题**: H2 的 MySQL 兼容模式（`MODE=MySQL`）**支持** `ENGINE=InnoDB` 语法，会静默忽略。
**结论**: **无需修改**。H2 `MODE=MySQL` 会自动忽略这些子句。

**涉及文件**: V1, V3, V4, V5, V7, V8, V9, V10, V11, V13, V14, V18, V27, V35, V49, V69

### 类型 2: `ON UPDATE CURRENT_TIMESTAMP`（11 个文件）

**问题**: H2 `MODE=MySQL` **支持** `ON UPDATE CURRENT_TIMESTAMP`。
**结论**: **无需修改**。

**涉及文件**: V9, V13, V18, V21, V22, V23, V24, V26, V28, V43 内的 column comment 等

### 类型 3: `COLUMN COMMENT 'xxx'`（21 个文件，196 处）

**问题**: H2 `MODE=MySQL` **支持** 行内 `COMMENT 'xxx'`。
**结论**: **无需修改**。

### 类型 4: `TABLE COMMENT='xxx'`（表级注释，7 处）

**问题**: H2 `MODE=MySQL` **支持** `CREATE TABLE ... COMMENT='xxx'`。
**结论**: **无需修改**。

**涉及文件**: V5, V11, V28, V32, V33, V34, V49

### 类型 5: `TINYINT(1)`（V4, V5, V17）

**问题**: H2 支持 `TINYINT`，显示宽度 `(1)` 被忽略。
**结论**: **无需修改**。

### 类型 6: `UNIQUE KEY uk_xxx (col1, col2)` — MySQL 简写语法（12 处）

**问题**: H2 `MODE=MySQL` **支持** `UNIQUE KEY` 语法。
**结论**: **无需修改**。

**涉及文件**: V4, V5, V16, V26, V34, V35, V49, V69

### 类型 7: `MODIFY COLUMN`（4 处）

**问题**: H2 **支持** `ALTER TABLE ... MODIFY COLUMN` 语法（自 H2 2.x 起）。但需注意 H2 的 `MODIFY COLUMN` 行为与 MySQL 略有差异 — 如果只想改类型或默认值，应确认列定义完整。
**结论**: **低风险，需实际验证**。

**涉及文件**:
- `V15`: `MODIFY COLUMN followup_task_id BIGINT DEFAULT NULL`
- `V13`: `MODIFY COLUMN care_plan_id BIGINT DEFAULT NULL`
- `V42`: `MODIFY COLUMN tag_track VARCHAR(30) NOT NULL`
- `V43`: `MODIFY COLUMN gap_tier VARCHAR(20) NOT NULL COMMENT '...'`

### 类型 8: `ALTER TABLE ... DROP CHECK chk_xxx`（1 处，V47）

**问题**: MySQL 语法是 `DROP CHECK constraint_name`，H2 语法是 `DROP CONSTRAINT constraint_name`。**这是已知的不兼容点**。
**结论**: **需要修改 V47**，使用 H2 兼容写法。

**涉及文件**: `V47__caregap_phase_c_batch1b_event_infra.sql:21`

### 类型 9: `INDEX idx_xxx (col)` 内联在 CREATE TABLE 中（V1 等）

**问题**: H2 `MODE=MySQL` **支持**内联 `INDEX` 定义。
**结论**: **无需修改**。

### 类型 10: `NON_KEYWORDS=VALUE`（JDBC URL）

**问题**: 当前 JDBC URL 已有 `NON_KEYWORDS=VALUE`，用于处理 `year_month` 等列名中的 `VALUE` 关键字冲突。需确认所有 migration 中的保留字列名都已覆盖。
**结论**: 需确认是否有其他 H2 保留字被用作列名。

---

## 任务清单

### S34-A: 修改 `application-h2.yml` 配置

**文件**: `backend/src/main/resources/application-h2.yml`

**改动**:

```yaml
# 改前
spring:
  jpa:
    hibernate:
      ddl-auto: create-drop
    defer-datasource-initialization: true
  flyway:
    enabled: false

# 改后
spring:
  jpa:
    hibernate:
      ddl-auto: validate
    defer-datasource-initialization: true
  flyway:
    enabled: true
    locations: classpath:db/migration
    baseline-on-migrate: true
    out-of-order: true
    validate-on-migrate: false
  sql:
    init:
      mode: always
      data-locations: classpath:data.sql,optional:classpath:data_bf06_expanded.sql
```

**注意**: `defer-datasource-initialization: true` 保留 — 它确保 Flyway migration 跑完、Hibernate 校验完之后才执行 `data.sql`。Flyway 在 Spring Boot 中的执行优先级高于 `sql.init`，所以顺序是：Flyway → Hibernate validate → data.sql。

### S34-B: 修复 V47 的 `DROP CHECK` 语法（H2 不兼容）

**文件**: `backend/src/main/resources/db/migration/V47__caregap_phase_c_batch1b_event_infra.sql`

**问题**: 第 21 行 `ALTER TABLE care_gap_defs DROP CHECK chk_trigger_mode;` 是 MySQL 专用语法，H2 不支持。

**方案**: 由于 Flyway migration 不应被修改（checksum 会变导致已部署的 MySQL 环境报错），正确做法是**不修改已有 migration**，而是在 H2 配置中使用 Flyway 的 `callbacks` 或用条件 SQL。

**推荐方案 — H2 兼容 wrapper**:

因为不能改已有 migration（会破坏 MySQL 环境的 checksum），采用以下策略：

1. **在 `application-h2.yml` 中关闭 Flyway 校验**（已包含 `validate-on-migrate: false`）
2. **新建 H2 专用的 migration 目录**，仅在 H2 profile 下加载：

```yaml
# application-h2.yml
spring:
  flyway:
    enabled: true
    locations: classpath:db/migration/common,classpath:db/migration/h2
    baseline-on-migrate: true
    out-of-order: true
    validate-on-migrate: false
```

**但这需要重组所有 migration 目录，改动太大。**

**更实际的方案 — 修改 V47 使其同时兼容 MySQL 和 H2**:

由于此项目 Flyway **尚未在生产环境部署**（仅 dev 环境），可以安全修改 V47 并 repair：

```sql
-- 改前（MySQL only）
ALTER TABLE care_gap_defs DROP CHECK chk_trigger_mode;

-- 改后（MySQL + H2 兼容）
ALTER TABLE care_gap_defs DROP CONSTRAINT chk_trigger_mode;
```

H2 和 MySQL 8.0.16+ 都支持 `DROP CONSTRAINT` 语法。MySQL 8.0.16+ 把 `DROP CONSTRAINT` 作为 `DROP CHECK` 的别名。

**验证**: 确认后端使用的 MySQL 版本 >= 8.0.16（Docker compose 中指定的版本）。

| # | 文件 | 改动 |
|---|---|---|
| 1 | `backend/src/main/resources/application-h2.yml` | ddl-auto → validate, flyway.enabled → true |
| 2 | `backend/.../db/migration/V47__caregap_phase_c_batch1b_event_infra.sql:21` | `DROP CHECK` → `DROP CONSTRAINT` |

### S34-C: 确认 MySQL Docker 版本 >= 8.0.16

**文件**: `backend/docker-compose.yml`（或同目录）

查看 MySQL image tag，确认版本 >= 8.0.16 以支持 `DROP CONSTRAINT`。

### S34-D: 处理 `data.sql` 与 Flyway seed migration 的冲突

**问题**: 部分 Flyway migration（V2, V6, V20, V21, V25, V30, V36, V37, V38, V39, V40, V46, V70 等）包含 INSERT 语句。`data.sql` 也包含 INSERT 语句。在 H2 上两者都会执行，可能导致主键冲突。

**分析**:
- Flyway migration 中的 INSERT 主要插入**配置数据**（care_gap_defs, insurance_products, pathway_def 等）
- `data.sql` 中的 INSERT 插入**测试人员数据**（health_profiles, chronic_diseases, medical_visit_records 等）
- 两者的目标表**不重叠**（migration 插入规则/配置表，data.sql 插入人员表）
- **例外**: V21 中的 `med_contracts`, `care_gap_instances`, `med_rules`, `med_team_kpi` 数据与 data.sql 后续的 INSERT 可能有 persona_key 交集，但 ID 是 AUTO_INCREMENT，不会冲突

**结论**: **大概率无冲突**。但需要实际启动验证。如果有冲突，在 data.sql 对应的 INSERT 前加 `DELETE FROM table_name WHERE persona_key LIKE 'bf01_%';` 清理。

### S34-E: 检查 H2 保留字冲突

**当前 JDBC URL**: `NON_KEYWORDS=VALUE`

**需确认**:
- `year_month` 列名中 `YEAR` 和 `MONTH` 是 H2 保留字 — 已用反引号 `` `year_month` `` 引用（V1 中可见）
- `VALUE` — 已通过 `NON_KEYWORDS=VALUE` 处理
- `KEY` — 在 V65 中 `ADD COLUMN kpi_key` 可能冲突。需检查。
- `YEAR` — 在 V16 `annual_payment_params` 中有 `year` 列

**方案**: 如果启动时报保留字错误，在 JDBC URL 中追加到 `NON_KEYWORDS` 列表：

```
NON_KEYWORDS=VALUE,YEAR,KEY
```

---

## 执行步骤（Codex Sonnet）

### 步骤 1: 修改 V47 migration

```bash
# 确认当前内容
grep -n "DROP CHECK" backend/src/main/resources/db/migration/V47__caregap_phase_c_batch1b_event_infra.sql
```

将第 21 行从：
```sql
ALTER TABLE care_gap_defs DROP CHECK chk_trigger_mode;
```
改为：
```sql
ALTER TABLE care_gap_defs DROP CONSTRAINT chk_trigger_mode;
```

同时更新第 20 行的注释：
```sql
-- 改前
-- MySQL: must use ALTER TABLE DROP CHECK to remove named constraint

-- 改后
-- MySQL 8.0.16+ and H2 both support DROP CONSTRAINT
```

### 步骤 2: 修改 application-h2.yml

将整个文件替换为：

```yaml
# H2 in-memory profile — runs WITHOUT Docker/MySQL for quick testing
spring:
  autoconfigure:
    exclude:
      - org.springframework.boot.autoconfigure.data.redis.RedisAutoConfiguration
      - org.springframework.boot.autoconfigure.data.redis.RedisReactiveAutoConfiguration
  datasource:
    url: jdbc:h2:mem:hgi_health_archive;MODE=MySQL;DB_CLOSE_DELAY=-1;DB_CLOSE_ON_EXIT=FALSE;NON_KEYWORDS=VALUE,YEAR,KEY
    username: sa
    password:
    driver-class-name: org.h2.Driver
  jpa:
    hibernate:
      ddl-auto: validate
    database-platform: org.hibernate.dialect.H2Dialect
    show-sql: false
    defer-datasource-initialization: true
  sql:
    init:
      mode: always
      data-locations: classpath:data.sql,optional:classpath:data_bf06_expanded.sql
  flyway:
    enabled: true
    locations: classpath:db/migration
    baseline-on-migrate: true
    out-of-order: true
    validate-on-migrate: false
  h2:
    console:
      enabled: true
      path: /h2-console

summary:
  narrative:
    provider: template

hgi:
  jwt:
    secret: dev-secret-change-in-prod-must-be-32chars!!
    access-token-ttl: 7200
    refresh-token-ttl: 2592000
```

**关键变更**:
1. `ddl-auto: create-drop` → `validate`
2. `flyway.enabled: false` → `true` + 完整配置
3. JDBC URL 追加 `YEAR,KEY` 到 `NON_KEYWORDS`

### 步骤 3: 确认 MySQL Docker 版本

```bash
grep -r "mysql:" backend/docker-compose.yml 2>/dev/null || grep -r "mysql:" backend/compose.yml 2>/dev/null
# 确认 image tag >= 8.0.16
```

如果版本 < 8.0.16（极不可能，项目用 MySQL 8），需要保持 V47 不变并采用 dual-location 方案。

### 步骤 4: 启动验证

```bash
# 确保没有残留后端进程
lsof -ti :8080 | xargs kill -9 2>/dev/null || true

# 用 H2 profile 启动
cd backend
../backend/mvnw spring-boot:run -Dspring-boot.run.profiles=h2 2>&1 | tee /tmp/h2_validate_test.log &
BACKEND_PID=$!

# 等待启动（最多 90 秒）
for i in $(seq 1 18); do
  curl -sf http://localhost:8080/api/v1/auth/login -X POST -H "Content-Type: application/json" -d '{}' >/dev/null 2>&1 && break
  sleep 5
done

# 检查 Flyway 执行结果
grep -i "flyway" /tmp/h2_validate_test.log | head -20
grep -i "Successfully applied" /tmp/h2_validate_test.log
grep -i "ERROR\|WARN\|Exception" /tmp/h2_validate_test.log | head -20

# 验证 H2 console 可访问
curl -sf http://localhost:8080/api/v1/h2-console/ >/dev/null && echo "H2 console OK"

# 验证基本 API 功能
curl -sf http://localhost:8080/api/v1/auth/login \
  -X POST -H "Content-Type: application/json" \
  -d '{"phone":"13900139000","password":"admin123"}' | python3 -m json.tool | head -5

# 停止后端
kill $BACKEND_PID 2>/dev/null
```

### 步骤 5: 故障处理 — 如果某个 migration 在 H2 上报错

**症状**: 日志中出现 `Migration V{n} failed`

**处理**:
1. 读取报错的具体 SQL 行
2. 常见修复：
   - `ENGINE=InnoDB` 系列 → 不应报错（MODE=MySQL 处理）
   - 保留字冲突 → 在 JDBC URL 的 `NON_KEYWORDS` 中追加
   - `MODIFY COLUMN` 失败 → 改为 `ALTER TABLE xxx ALTER COLUMN yyy SET DATA TYPE ...`（但需同步验证 MySQL 兼容性）
3. 修改对应 migration 文件使其兼容 H2 + MySQL 双方
4. 删除 H2 内存数据库的 Flyway 元数据表不需要（H2 每次启动都是全新的内存库）

### 步骤 6: 故障处理 — data.sql 主键冲突

**症状**: `Unique index or primary key violation` on INSERT from data.sql

**处理**: data.sql 中被冲突的表已有 migration 插入了同 persona_key 的数据。在 data.sql 对应 INSERT 前添加条件判断或改为 `MERGE INTO`（H2 语法）。

但更好的方案是：如果冲突来自 migration 的 seed 数据，且 data.sql 的数据是不同的 persona_key 前缀（bf01_* vs li_*），则不应冲突。如果确实冲突，检查是否是同一条 INSERT 在 migration 和 data.sql 中重复出现。

---

## 回滚方案

如果验证失败且短期内无法修复所有 migration 兼容性问题：

1. 恢复 `application-h2.yml` 中的原始配置（`create-drop` + `flyway.enabled: false`）
2. 恢复 V47 的 `DROP CHECK` 语法（如果已改为 `DROP CONSTRAINT`）
3. 提交记录不兼容项清单，作为后续 Sprint 逐步修复的 Backlog

```bash
# 快速回滚（git 恢复两个文件）
git checkout -- backend/src/main/resources/application-h2.yml
git checkout -- backend/src/main/resources/db/migration/V47__caregap_phase_c_batch1b_event_infra.sql
```

---

## 完成标准

- [ ] `application-h2.yml` 中 `ddl-auto=validate` + `flyway.enabled=true`
- [ ] V47 使用 `DROP CONSTRAINT`（MySQL 8 + H2 双兼容）
- [ ] H2 profile 启动成功，71 个 migration 全部通过
- [ ] `data.sql` 种子数据加载成功（无主键冲突）
- [ ] 基本 API 可用（login endpoint 返回 token）
- [ ] dev profile（MySQL）启动不受影响（回归验证）
