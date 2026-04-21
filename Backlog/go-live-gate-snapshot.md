# Go-Live Gate Snapshot

> **最后更新**: 2026-04-12（**S49 完成时刷新**，跨 S48+S49 合并刷新）
> **用途**: 回答一个问题 — "现在可以上线吗？"
> **定位**: 决策仪表盘，仅列 P0 阻塞 + P1 强烈推荐项。和 `go-live-master-checklist.md`（56 项完整台账）分工：master 是工作台账，本文档是 go/no-go 决策视图
> **色标**: 🔴 P0 阻塞 ｜ 🟡 P1 推荐先做 ｜ 🟢 已完成
> **刷新责任**: 每个 Sprint 结束由该 Sprint 负责人刷新对应条目；新增阻塞项时同时在 master-checklist 登记

---

## 总体结论（S49 快照）

**可否上线**：❌ 尚不可（但**内部代码 P0 阻塞已清零**，剩余全部是外部依赖和部署环境）

**P0 阻塞总数**：**7 项**（全部为外部 / 部署类）
- **内部开发阻塞**：**0 项** ✨（S47+S48+S49 连续清零 D2-01/02/03/04/05/06/07/08/18 共 9 项 P0）
- **外部依赖阻塞**：**5 项**（D3-01 / D3-02 / D3-05 / D3-06 / 等保评审）
- **部署环境阻塞**：**2 项**（真实 MySQL/Redis 环境 / SSL 证书）

**距离最小可上线状态**：**内部代码层已就绪**，go/no-go 决策权完全回到外部依赖。下一次推进来自外部合作方回复（医保局 Q1-Q7 / 等保差距分析 / 脱敏样例数据）或部署环境就位，不再受内部 Sprint 节奏控制。

---

## P0 硬阻塞（必须全绿才能部署）

### D2 工程就绪度 — 代码与配置

| # | 项 | 状态 | 负责 | 完成 Sprint |
|---|---|---|---|---|
| D2-01 | 密钥清理 + 环境变量化 | 🟢 完成 | 开发 | **S47** — `application-dev.yml` 全外部化，zenmux key 清零 |
| D2-02 | 用户表 + bcrypt + 角色权限 | 🟢 完成 | 开发 | **S48** — V98 users 表 + UserSeeder 458 users + AuthService 从 97 行简化到 34 行 |
| D2-03 | `application-prod.yml` | 🟢 完成 | 开发 | **S47** — 含 `sql.init.mode: never` / `ddl-auto: validate` / Swagger 关闭 |
| D2-04 | Spring Security RBAC API 限流 + Swagger 生产关闭 | 🟢 完成 ⚠️ | 开发 | **S48** — `RateLimitFilter` 三档限流（login dev 10/prod 5 + 已认证 300/min + 匿名 60/min），Swagger 生产关闭 S47 已做。**⚠️ 当前为单实例限流，多实例部署需切换到 bucket4j+Redis** |
| D2-05 | CORS 生产化 | 🟢 完成 | 开发 | **S47** — `CorsConfig.java` 读 `${HGI_CORS_ALLOWED_ORIGIN_PATTERNS}` |
| D2-06 | Flyway migration 种子分离 | 🟢 完成 | 开发 | **S49** — 通过制度化解决：319 INSERT 全量审计（20 config / 8 demo / 8 mixed），data.sql → data-demo.sql 语义拆分，`db/migration-demo/` 目录预埋，`migration-seed-policy.md` 硬规则文档（prod 空库从 V1 启动 = HARD PROHIBITED，唯一合规路径是 Flyway baseline） |
| D2-07 | data.sql 生产禁用 | 🟢 完成 | 开发 | **S47** — prod profile `sql.init.mode: never` 已设 |
| D2-08 | Docker Compose 密码环境变量化 | 🟢 完成 | 开发 | **S47** — MySQL root + 应用密码 + healthcheck 3 处全部 `${ENV_VAR}` |
| D2-18 | Claude API 域内替代（zenmux 链路） | 🟢 **已禁用**（代码骨架保留） | 开发 | **S47** — `provider=template` + key 空；恢复需"合规 + 域内部署 + 专门 Sprint"三件齐，见 `Backlog/managed-agents/ai-module-roadmap.md` |

**D2 代码类 P0 完成度**：**8/8** ✨ **全绿**

### D2 运维基础（P1）— 本期新增绿灯

| # | 项 | 状态 | 备注 |
|---|---|---|---|
| D2-11 | 日志结构化 | 🟢 完成 | **S49** — `logback-spring.xml` 双 profile（dev 人类可读 / prod LogstashEncoder JSON）+ `MdcContextFilter` 注入 4 字段（requestId / userKey / userType / clientIp）+ `<includeMdc>true</includeMdc>` 自动输出未来新字段 + `X-Request-Id` header 透传 + `finally MDC.clear()` 防 thread-local 泄漏 |

### D2 工程就绪度 — 数据与部署环境

| # | 项 | 状态 | 备注 |
|---|---|---|---|
| D2-(部署环境) | 真实 MySQL/Redis 生产实例 | 🔴 未就位 | 等医保局信息中心分配 |
| D2-12 | SSL/TLS 证书 | 🔴 HTTP 明文 | 等保三级硬性要求 |

### D3 合规与外部依赖

| # | 项 | 状态 | 负责 | 备注 |
|---|---|---|---|---|
| D3-01 | 等保三级差距分析清单 | 🔴 未启动 | 安全团队 | 外部依赖 |
| D3-02 | 等保技术整改 | 🔴 未启动 | 开发 + 安全 | 与 D2 部分重叠 |
| D3-05 | 数据交互方式确认（Q1-Q7） | 🔴 待医保局信息中心回复 | 芹芹 | **外部阻塞**，不受内部 Sprint 节奏影响 |
| D3-06 | 脱敏样例数据获取 | 🔴 未获取 | 医保局 | **外部阻塞** |

---

## 🟡 P1 强烈推荐（部署前做完风险显著降低）

| # | 项 | 状态 | 所属 Sprint |
|---|---|---|---|
| D2-09 | Docker 镜像 + 部署脚本 | 🟡 仅 dev 用 start_sh.sh | S49 候选 |
| D2-10 | Actuator 健康检查 | 🟡 已在 `application-prod.yml` 启用最小集 `health,info`，尚未接监控 | 部分完成 |
| D2-11 | 日志规范化 | 🟡 prod 已设 `show-sql: false`、`level: com.hgi: INFO`；缺结构化日志（JSON） | S49 候选 |
| D2-13 | 数据备份/恢复方案 | 🔴 无 | 运维 |
| D2-14 | 核心链路集成测试 | 🟡 仅 3 个 JUnit + Python smoke | S49+ |
| D2-17 | 安全扫描（OWASP + 依赖漏洞） | 🔴 未做 | 安全团队 |
| D2-19 | CI/CD Pipeline | 🔴 无自动化构建 | S49 候选 |
| D1-12 | 推送通知前端消费 | 🟡 S44 后端骨架已建，前端未消费 | S49+ |

---

## 业务完成度（D1 快照，非阻塞）

| 维度 | S46 状态 | S47 后 |
|---|---|---|
| L1 接口化 | 99% | 99% |
| L2 数据真实化 | ~94% | ~94% |
| L3 业务闭环 | ~92% | ~92% |
| L4 运营化 | ~40% | **~65%**（S47 密钥+prod 配置+CORS / S48 用户表+限流 / S49 迁移制度化+结构化日志） |

**业务侧不是上线阻塞** — S46 后业务层已足够试点；S47+S48+S49 已把 L4 工程就绪度推到"可运维"状态。

---

## S47 + S48 + S49 累计完成项清单

### S47（commit `065d37e6`）— 密钥清零 + zenmux 断开 + prod 配置骨架
- ✅ `sk-ss-v1-***` zenmux API key 从 git 移除
- ✅ MySQL 密码 `hgi_app_secret_2026` / `hgi_root_secret_2026` 从 4 处移除
- ✅ JWT dev secret 外部化（h2 profile 在 S48 一并补齐）
- ✅ `application-prod.yml` 新建 + 安全默认值
- ✅ CORS 生产化（`CorsConfig.java` + `${HGI_CORS_ALLOWED_ORIGIN_PATTERNS}`）
- ✅ `docker-compose.yml` 3 处密码环境变量化
- ✅ `.gitignore` + `application-dev.local.yml.template` + `.env.example` 规范化
- ✅ zenmux 链路彻底断开（配置 + 文档 + 6 个 backlog 引用标注）
- ✅ `docs/ai-integration.md` + `Backlog/managed-agents/ai-module-roadmap.md` 新建

### S48（commit `8493a14a`）— 用户表 + bcrypt + API 限流
- ✅ V98 `users` 表 + `User` / `UserRepository` / `UserSeeder`
- ✅ `UserSeeder` 启动时 seed 458 users，每用户独立 bcrypt hash
- ✅ `AuthService` 从 97 行简化到 34 行，删除 4 个明文常量
- ✅ Admin 登录 `personaKey="admin"` 严格保持
- ✅ `RateLimitFilter` + `RateLimitBucket`（三档限流，dev login 10 / prod login 5 / 已认证 300 / 匿名 60）
- ✅ Spring Security filter 接入（`SecurityConfig` JWT → RateLimit）
- ✅ Codex 实测：429 + Retry-After header 验证通过

### S49（commit `1571ead0`）— Migration 制度化 + 日志结构化
- ✅ `Backlog/migration-seed-audit.md` 319 条 INSERT 逐条分类（20 config / 8 demo / 8 mixed）
- ✅ `Backlog/migration-seed-policy.md` 硬规则文档（prod 空库从 V1 = HARD PROHIBITED，3 条合规路径）
- ✅ `data.sql` → `data-demo.sql` 语义 rename + `data-config.sql` 占位
- ✅ `db/migration-demo/` 目录 + README + `.gitkeep` 预埋
- ✅ `pom.xml` 引入 `logstash-logback-encoder` 7.4
- ✅ `logback-spring.xml` 双 profile（dev 人类可读 / prod LogstashEncoder JSON + rolling file）
- ✅ `MdcContextFilter` 注入 4 字段 + `finally MDC.clear()` 防泄漏 + `X-Request-Id` 透传
- ✅ Spring Security filter 顺序严格：**JWT → MDC → RateLimit**（SecurityConfig L45-47 grep 验证）
- ✅ `<includeMdc>true</includeMdc>` 替代 white-list，未来新字段自动带出
- ✅ S48 技术债务补丁：`RateLimitFilter` / `RateLimitBucket` / `MdcContextFilter` 三处 `SINGLE-INSTANCE` 警告
- ✅ GlobalExceptionHandler +7 行（B 档加分项 #24 requestId 回显）

### 手动动作清单（项目外，需人工确认状态）
- [ ] **芹芹在 zenmux.ai 控制台作废旧 API key**（如未完成，git 历史里的 key 仍可能被扫描工具扫到）
- [ ] 生产环境部署前必须设环境变量：`JWT_SECRET`、`MYSQL_PASSWORD`、`SEED_*_PASSWORD`、`HGI_CORS_ALLOWED_ORIGIN_PATTERNS`、`ANTHROPIC_API_KEY`（留空）等
- [ ] 生产部署必须走 **Flyway baseline** 策略，不允许从 V1 在空库启动（详见 `Backlog/migration-seed-policy.md` HARD RULE 章节）

---

## 外部依赖汇总

不受内部 Sprint 节奏控制的阻塞项，需要并行推进：

| 项 | 负责方 | 当前状态 |
|---|---|---|
| D3-05 数据交互方式 Q1-Q7 | 医保局信息中心 | 未回复 |
| D3-06 脱敏样例数据（100 人 × 12 月） | 医保局 | 未获取 |
| D3-01 等保三级差距分析 | 安全团队 | 未启动 |
| 等保技术评审 | 安全团队 | 未启动 |
| 医保局真实数据库/Redis 环境 | 医保局运维 | 未分配 |
| SSL 证书 | 医保局运维 / 安全团队 | 未获取 |

---

## 决策建议

### 从当前状态到可上线的路径（S49 后）

```
S47 → S48 → S49 完成（当前）
  │    │     │
  │    │     └── D2 P0 8/8 全绿 ✨
  │    │        D2-11 日志结构化 ✅
  │    │        内部 P0 阻塞 = 0
  │    │
  │    └── D2-02/D2-04 完成
  │
  └── D2-01/D2-03/D2-05/D2-07/D2-08/D2-18 完成

现在只剩外部依赖 + 部署环境：
  ├── D3-05/06 医保局 Q1-Q7 回复 + 脱敏样例       ← 外部阻塞
  ├── D3-01/02 等保三级差距分析 + 技术整改        ← 外部阻塞
  ├── 真实 MySQL/Redis 环境 + SSL 证书            ← 部署环境
  └── D2-09/10/12/13/19 运维尾部（Docker/监控/备份/CI）← S50+ 或部署阶段
                     ↓
                Go/No-Go Review
                     ↓
                    上线
```

### 下一次快照更新

由**外部依赖实质性进展**触发，不再由内部 Sprint 节奏驱动。触发条件示例：
- 医保局 Q1-Q7 回复（任一问题有书面答复）
- 等保三级差距分析清单产出
- 真实 MySQL/Redis 环境分配
- SSL 证书获取
- S50 运维尾部 Sprint 启动

### 本快照的 3 个重要结论

1. **内部代码类 P0 阻塞已全部清零** ✨ — S47+S48+S49 连续 3 个 Sprint 把 9 项 P0 全部转绿，D2 代码类完成度 0/8 → **8/8**
2. **go/no-go 决策权已完全回到外部依赖** — 从 S49 开始，上线节奏不再由内部开发决定，而是由医保局数据对接 / 合规评审 / 部署环境 / 证书等外部因素决定
3. **运维可观测性基础就位** — 结构化日志（JSON + MDC 4 字段 + X-Request-Id）让系统从"能部署"跨越到"可运维"；**但注意**：S49 只解决"日志能结构化输出"，**不解决**"日志被哪个系统消费"（ELK/Loki 接入属于部署阶段工作，详见 S49 计划的"已知边界"段）

---

## 引用文档

- `Backlog/go-live-master-checklist.md` — 完整 56 项工作台账
- `Backlog/four-layer-audit.md` — 四层系统成熟度审计（v7 S49 快照）
- `Backlog/deployment-readiness-audit.md` — 工程就绪度 6 类 28 项审计
- `Backlog/migration-seed-audit.md` — 319 条 INSERT 全量分类审计（S49 产出）
- `Backlog/migration-seed-policy.md` — Migration seed 硬规则与部署 baseline 策略（S49 产出）
- `Backlog/managed-agents/ai-module-roadmap.md` — AI 模块未来独立建设占位
- `docs/ai-integration.md` — AI 集成开发者说明
- `Backlog/codex-tasks/s47-secrets-cleanup-prod-readiness.md` — S47 计划
- `Backlog/codex-tasks/s48-user-table-and-rate-limit.md` — S48 计划
- `Backlog/codex-tasks/s49-migration-audit-and-log-structuring.md` — S49 计划
