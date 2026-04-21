# 医保局部署就绪审计报告

> **审计日期**: 2026-04-12 | **基准**: commit `cd545219`（S40 后）
> **结论**: 系统处于**演示/原型阶段**，距生产部署有 6 类共 ~28 项缺口

---

## 总览：6 类缺口

| 类别 | 严重度 | 缺口数 | 一句话 |
|---|---|---|---|
| **P0 安全** | 🔴 阻塞 | 5 | 硬编码密码、明文 API Key、无鉴权 |
| **P0 数据** | 🔴 阻塞 | 4 | 种子数据混在 migration 里、data.sql 6351 行假数据 |
| **P1 前端假数据** | 🟡 重要 | 6 | 46 个 MOCK_ fallback、照护师端全假、管理端 24 页 seed |
| **P1 运维** | 🟡 重要 | 5 | 无生产 profile、无健康检查、无日志规范、无部署脚本 |
| **P2 外部依赖** | 🟠 中等 | 4 | Claude API 断链、规则引擎对接、数据源对接 |
| **P2 质量** | 🟠 中等 | 4 | 3 个 JUnit、无集成测试、无前端测试、无性能基线 |

---

## P0：安全（阻塞部署）

### 1. 硬编码用户账号

**文件**: `AuthService.java:30-31`
```java
private static final String ADMIN_PHONE = "13900139000";
private static final String ADMIN_PLAINTEXT = "admin123";
```

4 个用户（admin/doctor/caregiver/patient）全部硬编码在代码里，密码明文，无数据库用户表。

**需要**:
- 用户表（`sys_users`）+ 密码 bcrypt 哈希
- 角色权限表（`sys_roles` / `sys_user_roles`）
- 登录失败锁定 + 密码复杂度策略

### 2. JWT 密钥为开发占位符

**文件**: `application-dev.yml` / `application-h2.yml`
```yaml
hgi:
  jwt:
    secret: dev-secret-change-in-prod-must-be-32chars!!
```

**需要**: 生产环境从环境变量或 Vault 读取真实密钥

### 3. Anthropic API Key 提交到代码仓库

**文件**: `application-dev.yml:38`
```yaml
anthropic:
  api-key: sk-ss-v1-***[REDACTED]
```

**风险**: 密钥已暴露，即使删除也在 git 历史中
**需要**: 立即轮换密钥 + 改用环境变量或保持默认禁用

### 4. API 端点无鉴权

当前所有 `/admin/*`、`/doctor/*`、`/caregiver/*` 端点仅靠 JWT token 区分身份，但：
- 无角色级别权限控制（admin 能否调 caregiver 接口？）
- 无 API 限流
- Swagger UI 公开暴露（`/swagger-ui.html`）

**需要**: Spring Security 角色拦截 + Swagger 生产关闭 + API rate limit

### 5. CORS 配置仅允许 localhost

**文件**: `CorsConfig.java`

**需要**: 生产环境配置为实际域名或内网 IP 范围

---

## P0：数据（阻塞部署）

### 6. Flyway migration 中混有演示种子数据

**共 189 条 INSERT 分布在 30+ 个 migration 文件中**，两类数据混在一起：

| 类型 | 示例表 | 示例 migration | 生产处理 |
|---|---|---|---|
| ✅ 配置数据（应保留） | `care_gap_defs`, `insurance_products`, `pathway_def`, `cfe_feature_def`, `kpi_metrics` | V25, V44, V46, V48, V49, V69 | 保留 — 规则/配置是系统运行必需 |
| ❌ 演示数据（应移除） | `health_profiles`, `chronic_diseases`, `hgi_scores`, `followup_tasks` | V2, V20, V50, V51, V68 | 移除 — 李家5口人不应出现在生产库 |

**需要**: 分离 migration — 结构+配置 vs 种子数据，或新建 `V_seed__` 前缀在生产 profile 中跳过

### 7. data.sql（6,351 行）仅用于演示

包含"李先生一家"全部业务数据（就诊、用药、检查、消息等），生产环境不应加载。

**需要**: `application-prod.yml` 中 `spring.sql.init.mode: never`

### 8. Docker Compose 数据库密码硬编码

**文件**: `docker-compose.yml:10-13`
```yaml
MYSQL_ROOT_PASSWORD: hgi_root_secret_2026
MYSQL_PASSWORD: hgi_app_secret_2026
```

**需要**: 环境变量 / Docker secrets

### 9. 无数据备份/恢复方案

生产环境需要：定时备份策略、恢复演练文档、数据保留策略

---

## P1：前端假数据残留

### 10. admin/api.ts 46 个 MOCK_ 常量

41 个作为 `.catch()` fallback（API 失败时静默返回假数据），5 个已无外部引用。
**风险**: 生产环境 API 报错时，页面显示假数据而非错误提示，误导决策。

**需要**: `.catch(() => [])` 替换所有 `.catch(() => MOCK_*)` + 删除常量

### 11. 管理端 24 个 seed 页面 + 21 个 simulated 页面

| 分类 | 页面数 | 说明 |
|---|---|---|
| `real` | ~19 | 数据完全来自后端 API |
| `seed` | 24 | 部分数据真实，部分 fallback 到种子 |
| `simulated` | 21 | 完全模拟数据（如工伤、大屏、跨城市） |

**需要**: seed 页面逐个接 API 或标注"暂无数据"；simulated 页面明确标注"演示"或隐藏

### 12. 照护师端 ~54 处假数据

照护师端 13 个页面大量 MOCK_ 和 hardcoded 数据，是四端中假数据最多的。

**需要**: 照护师端系统性真实化（类似 S32 对管理端所做的工作）

### 13. 参保人端 12 处 MOCK_ 残留

`frontend/api.ts` 中仍有 12 个 MOCK_ 常量。

### 14. 页面内局部 MOCK 常量

至少 10 个页面文件内定义了局部 MOCK 常量（PaymentLedgerPage、MedRulesPage、CityConfigPage 等）。

### 15. Dashboard 488 数据点

管理端 Dashboard 统计卡片数字全为硬编码，需要 `AdminStatsService` 聚合查询。

---

## P1：运维基础设施

### 16. 无 application-prod.yml

没有生产环境 Spring Profile 配置。

**需要**:
```yaml
# application-prod.yml
spring:
  datasource:
    url: ${DB_URL}
    username: ${DB_USER}
    password: ${DB_PASSWORD}
  jpa:
    hibernate:
      ddl-auto: validate
    show-sql: false
  flyway:
    enabled: true
    validate-on-migrate: true
  sql:
    init:
      mode: never  # 不加载 data.sql
  h2:
    console:
      enabled: false
springdoc:
  swagger-ui:
    enabled: false
anthropic:
  api-key: ${ANTHROPIC_API_KEY:}  # 域内无需
```

### 17. 无健康检查端点

Spring Boot Actuator 未启用。

**需要**: `/actuator/health` + `/actuator/info` + `/actuator/prometheus`（监控）

### 18. 无日志规范

当前 `show-sql: true`（SQL 全量输出），无结构化日志（JSON format），无日志级别分层。

**需要**: Logback 配置、日志分级、敏感数据脱敏

### 19. 无部署脚本 / CI/CD

`start_sh.sh` 是开发用脚本（`mvn spring-boot:run`），不适合生产。

**需要**: Docker 镜像构建、Kubernetes/systemd 部署配置、健康检查、优雅停机

### 20. 无 SSL/TLS

当前 HTTP 明文，医保局内网也需要 HTTPS（等保要求）。

---

## P2：外部依赖

### 21. Claude API 依赖（域内不可用）

3 个 Service 依赖外部 Claude API：
- `MedicalChatService`（参保人 AI 问诊）
- `MedicalAnalysisService`（医疗分析）
- `ClaudeNarrativeClient`（健康叙事）

**域内方案**:
- `ClaudeNarrativeClient` → 已有 `TemplateNarrativeClient` fallback ✅
- `MedicalChatService` → 需域内国产模型或关闭功能
- `MedicalAnalysisService` → 同上

### 22. 规则引擎对接

`RemoteRuleEngineClient` 调用外部规则引擎中台 API。生产环境需：
- 确认规则引擎中台在医保局域内部署
- 或改用本地加密规则包（当前架构已支持）

### 23. 真实数据源对接

系统当前所有业务数据来自种子数据。生产需对接：
- 医保结算系统 → `claims` 表
- HIS 系统 → `medical_visit_records`, `medication_records`
- 参保人基本信息 → `health_profiles`
- 长护险评估系统 → `ltc_assessments`

**这是最大工作量项**，涉及数据映射、ETL 管道、增量同步。

### 24. 城市参数外部化

`frontend/admin/city-configs/` 硬编码了上海/北京/益阳参数。生产需从 `admin_city_configs` 表动态读取。

---

## P2：质量保障

### 25. 后端测试：仅 3 个 JUnit

无集成测试、无 API 契约测试、无数据库测试。

**需要**: 至少覆盖核心链路（CareGap 引擎、KPI 计算、规则执行）的集成测试

### 26. 前端测试：零

无 React 组件测试、无 E2E 测试。

**需要**: 至少关键页面的 Playwright/Cypress E2E

### 27. 性能基线：无

不知道系统能承受多少并发。

**需要**: 基础压测（10/100/1000 并发下响应时间和错误率）

### 28. 安全扫描：未做

未执行 OWASP 扫描、依赖漏洞扫描。

**需要**: `mvn dependency-check:check` + OWASP ZAP 基础扫描

---

## 部署路径建议

### 阶段 1：安全加固（1-2 Sprint，必须在部署前完成）

| # | 任务 | 工作量 |
|---|---|---|
| 1 | 用户表 + bcrypt + 角色权限 | 大 |
| 2 | JWT 密钥外部化 | 小 |
| 3 | API Key 轮换 + .gitignore | 小 |
| 4 | application-prod.yml | 中 |
| 5 | Swagger 生产关闭 | 小 |
| 6 | CORS 配置生产化 | 小 |
| 7 | Spring Security 角色拦截 | 中 |

### 阶段 2：数据清理（1 Sprint）

| # | 任务 | 工作量 |
|---|---|---|
| 8 | 分离 migration（配置 vs 种子） | 中 |
| 9 | data.sql 生产禁用 | 小 |
| 10 | 数据库密码环境变量化 | 小 |
| 11 | admin/api.ts MOCK_ fallback 清除 | 大（41个） |

### 阶段 3：数据对接（3-6 Sprint，最大工作量）

| # | 任务 | 工作量 |
|---|---|---|
| 12 | 医保结算数据 ETL | 特大 |
| 13 | HIS 数据对接 | 大 |
| 14 | 参保人信息同步 | 中 |
| 15 | 长护险数据对接 | 中 |

### 阶段 4：运维就绪（1-2 Sprint）

| # | 任务 | 工作量 |
|---|---|---|
| 16 | Docker 镜像 + 部署脚本 | 中 |
| 17 | Actuator 健康检查 | 小 |
| 18 | 日志规范 | 小 |
| 19 | SSL/TLS | 小 |
| 20 | 备份恢复策略 | 中 |

### 阶段 5：质量保障（2 Sprint，可与阶段 3 并行）

| # | 任务 | 工作量 |
|---|---|---|
| 21 | 核心链路集成测试 | 大 |
| 22 | 关键页面 E2E | 中 |
| 23 | 基础压测 | 中 |
| 24 | 安全扫描 | 小 |

---

## 现在可以部署的部分（零改动即可用）

| 模块 | 说明 |
|---|---|
| Flyway DDL schema | 91 个 migration 的表结构，生产可直接用 |
| 规则引擎配置数据 | care_gap_defs(25条)、pathway_def、cfe_feature_def、kpi_metrics — 规则/配置类 INSERT 是生产必需 |
| 规则执行追溯体系 | RuleExecutionFacade + Trace + Snapshot + Replay — 架构就绪 |
| 规则版本管理 | RuleRelease + Package + Version — 架构就绪 |
| KPI 引擎 | 五维 KPI 计算（b1-b5）+ 影子结算 — 有真数据即可运行 |
| CareGap 引擎 | 25 条规则 + 状态机 + 自动动作 — 有真数据即可运行 |
| 通知管道 | SystemNotificationService — 架构就绪 |
| WorkOrder 状态机 | 完整 CREATED→ASSIGNED→IN_PROGRESS→RESOLVED 流程 |
