# 上线总台账 — 四维待办全景

> **创建日期**: 2026-04-12 | **最后更新**: 2026-04-12（S49 后）| **当前基准**: commit `1571ead0`（S49 后）
> **原始基准**: commit `885cf56d`（S41 后）
> **目的**: 合并四个审计维度，形成从当前状态到医保局上线的完整待办清单
> **状态标记**: `[x]` 已完成 / `[ ]` 待做 / `[~]` 部分完成

---

## 四维总览（S49 快照）

| # | 维度 | 定义 | 当前进度 | 已完成 | 剩余项 |
|---|---|---|---|---|---|
| D1 | **产品完成度** | 功能做完了吗？假数据清干净了吗？ | L2 ~94% / L3 ~92% / L4 ~65% | **8/14** | 6 项（全部 P2/P3 非阻塞） |
| D2 | **工程就绪度** | 技术上能安全稳定地跑吗？ | ~63%（**P0 代码类 8/8 全绿 ✨**） | **12/19** | 7 项（P1 运维尾部，依赖部署环境） |
| D3 | **业务上线准备** | 组织/合规/流程准备好了吗？ | ~0%（全部为外部依赖） | 0/14 | 14 项（等医保局 / 安全团队回复） |
| D4 | **Agent 基建预埋** | 上线后要用的 ML 地基现在铺好了吗？ | ~53% | **8/15**（含历史 3） | 7 项（P2 大部分为上线后） |

**总计 56 项**：**已完成 ~28 项**（D1 8 + D2 12 + D4 8 − 已完成行重复 3），剩余 28 项 — 其中内部可控 13 项（D1 + D2 P1 尾部 + D4），外部依赖 14 项（D3 全部 + 部分 D2）。

**内部 P0 阻塞数**：**0 项** ✨（S47+S48+S49 连续三个 Sprint 清零 D2 代码类 P0 共 9 项 + D2-11 日志结构化 P1 提前完成）

---

## 上线阻塞链（S49 后）

```
D2-01 密钥清理 ──✅
D2-02 用户表 ────✅
D2-03 prod 配置 ─✅  ┬──→ D3-01 等保三级材料 ──→ D3-02 等保评测提交
D2-04 RBAC ──────✅  │         ↑
D2-05 CORS ──────✅  │         │
D2-06 Flyway 种子─✅  │         │（等外部安全团队）
D2-07 data.sql ──✅  │         │
D2-08 Docker ────✅  │         │
D2-18 zenmux ────✅  │         │
D2-11 日志结构化 ─✅  │         │
D2-12 SSL/TLS ────⏳ │（等医保局证书）
                    │         │
D3-05 数据对接 Q&A ──┼──→ D3-07 ETL ──→ D3-08 UAT 验收 ──→ D3-14 Go-Live
D3-06 脱敏样例 ──────┤        ↑              ↑
                    │        │              │
D1 产品缺口全清 ──✅─┘        │              │
                             │              │
D4 Agent 表+Hook ──✅─────────┘              │（不阻塞 UAT，但 Go-Live 前必须完成）
```

**阻塞链解读**：
- 左侧**内部开发 P0 全部 ✅**（9 项 D2 代码类 + D2-11 日志提前），三个 Sprint 合并完成
- 右侧**外部依赖未动**（D3-01/02/05/06 全部等医保局 / 安全团队回复）
- 中间**部署环境阻塞** 2 项：SSL 证书 + 真实 MySQL/Redis 实例
- **决策权已完全转移到外部**：内部推进不能再缩短上线时间，必须等外部响应

---

## D1: 产品完成度（S49 后状态）

> 来源：`four-layer-audit.md` v7 + 代码实查（S49 后）

### L2 数据真实化剩余（~94%，目标 97%+）

| # | 项目 | 状态 | 现状 / 完成 Sprint | 优先级 |
|---|---|---|---|---|
| D1-01 | Dashboard 488 数据点真实化 | **[ ] 推迟** | **芹芹决策推迟** — 等医保局真实数据接入后一次做透，不做"换一种假" | P3 |
| D1-02 | admin/api.ts 46 个 MOCK_ 常量清除 | [~] 部分完成 | S45 清了 12 个死代码 + 死导出；页面引用从 14 → 6；`wc/WcBenefitsPage` 已 PILOT-HIDDEN，其余 5 页非阻塞 | P2 |
| D1-03 | 照护师端 ~54 处假数据真实化 | **[x] 完成** | **S46** — 18 个页面走真实 API，`MOCK_ORDER/MOCK_CLIENT` grep 0 匹配，净减 1160 行，+`types.ts`+`display.ts`（S46-hotfix `438ec3fd` 补 incident_reports seed） | ✅ |
| D1-04 | 参保人端 MOCK_UPGRADE_PROGRESS | **[x] 完成** | **S45** — 已清除，`getUpgradeProgress` 返回空，前端空状态 | ✅ |
| D1-05 | scoreDelta H/P 分历史对比 | **[x] 完成** | **S43** — `RealDataAggregator.buildScoreDelta()` 取最近两条 hgi_scores diff | ✅ |
| D1-06 | 管理端 simulated 页标注/隐藏 | **[x] 完成** | **S45** — 4 个分析页 PILOT-HIDDEN + 3 个中央管控页加 `SimulatedDataBanner` + wc 工伤模块全部隐藏 | ✅ |

### L3 业务闭环剩余（~92%，目标 95%+）

| # | 项目 | 状态 | 现状 / 完成 Sprint | 优先级 |
|---|---|---|---|---|
| D1-07 | 照护师执行完成 → 统计更新 | [ ] 未做 | 按需实时计算已满足，历史趋势非 P1 | P3 |
| D1-08 | 事件报告 → 通知 → 工单 | **[x] 完成** | S45 确认关闭 — `CaregiverController L298` → `WorkOrderService.createIncidentOrder()` 完整链路 | ✅ |
| D1-09 | 预约创建 → 提醒任务/消息 | [ ] 未做 | P3 非阻塞 | P3 |
| D1-10 | 服务审批 → 支付触发 | [ ] 未做 | 需接入结算系统，依赖外部 | P2 |

### L4 运营化剩余（~65%，目标 70%+）

| # | 项目 | 状态 | 现状 / 完成 Sprint | 优先级 |
|---|---|---|---|---|
| D1-11 | Spring Event 事件总线 | **[x] 完成** | **S44** — `EventBusConfig` + `EventChainGuard` + 5 Event 类 + 9 Listener / 18 处 `@EventListener` 实际使用 | ✅ |
| D1-12 | 推送通知 | [~] 骨架完成 | **S44** 建 WebSocket/SSE 骨架 + `PushNotificationService`；前端消费未做，留部署阶段 | P2 |
| D1-13 | CityConfig 保存 | **[x] 完成** | **S44** — `PUT /admin/city-configs/{code}` 端点 + 前端按钮接通 | ✅ |
| D1-14 | 指标口径管理 | [ ] 推迟 | 依赖驾驶舱（D1-01），同步推迟 | P3 |

**D1 合计**：14 项中 **8 项完成**（D1-03 / D1-04 / D1-05 / D1-06 / D1-08 / D1-11 / D1-13 + D1-12 骨架），剩余 6 项全部是 P2/P3 **非阻塞**项或主动推迟项。

---

## D2: 工程就绪度（S49 后状态）

> 来源：`deployment-readiness-audit.md` + `backlog_v3 X-001~X-005` + S47/S48/S49 commits

### P0 安全（阻塞部署）— **8/8 全绿** ✨

| # | 项目 | 状态 | 完成 Sprint / 现状 | 优先级 |
|---|---|---|---|---|
| D2-01 | 密钥清理 + 环境变量化 | **[x]** | **S47** — `application-dev.yml` 全外部化，zenmux key 清零，JWT/MYSQL/Anthropic 全部 `${ENV_VAR}` | **P0 ✅** |
| D2-02 | 用户表 + bcrypt + 角色权限 | **[x]** | **S48** — V98 `users` 表 + `UserSeeder` 458 users + `AuthService` 97→34 行，每用户独立 bcrypt hash | **P0 ✅** |
| D2-03 | application-prod.yml | **[x]** | **S47** — 含 `sql.init.mode: never` + `ddl-auto: validate` + Swagger 关闭 + Actuator 最小启用 + CORS 属性化 | **P0 ✅** |
| D2-04 | Spring Security RBAC 补全 | **[x]** ⚠️ | **S48** — `RateLimitFilter` 三档限流（prod login 5/min + 已认证 300/min + 匿名 60/min）+ Swagger 生产关闭（S47）。**⚠️ 单实例限流**，多实例需切 bucket4j+Redis | **P0 ✅** |
| D2-05 | CORS 配置生产化 | **[x]** | **S47** — `CorsConfig.java` 读 `${HGI_CORS_ALLOWED_ORIGIN_PATTERNS}` | **P0 ✅** |

### P0 数据（阻塞部署）— **3/3 全绿** ✨

| # | 项目 | 状态 | 完成 Sprint / 现状 | 优先级 |
|---|---|---|---|---|
| D2-06 | Flyway migration 种子分离 | **[x]** | **S49** — 制度化解决：319 INSERT 全量审计（`migration-seed-audit.md`，20 config / 8 demo / 8 mixed）+ `migration-seed-policy.md` 硬规则（prod 空库从 V1 = HARD PROHIBITED，3 条合规 baseline 路径）+ `data.sql → data-demo.sql` 语义拆分 + `db/migration-demo/` 目录预埋 | **P0 ✅** |
| D2-07 | data.sql 生产禁用 | **[x]** | **S47** — prod profile `sql.init.mode: never` 已设 | **P0 ✅** |
| D2-08 | Docker Compose 数据库密码 | **[x]** | **S47** — `docker-compose.yml` root 密码 + 应用密码 + healthcheck 3 处全部 `${ENV_VAR}` | **P0 ✅** |

### P1 运维基础设施

| # | 项目 | 状态 | 完成 Sprint / 现状 | 优先级 |
|---|---|---|---|---|
| D2-09 | Docker 镜像 + 部署脚本 | [ ] 未做 | 仅 dev 用 start_sh.sh；留部署准备阶段 | P1 |
| D2-10 | Actuator 健康检查 | [~] 部分完成 | **S47** 已在 `application-prod.yml` 启用 `management.endpoints.web.exposure.include: health,info` 最小集；未接监控系统（依赖 Prometheus/Grafana 分配，部署阶段做） | P1 |
| D2-11 | 日志规范化 | **[x] 完成** | **S49** — `logback-spring.xml` 双 profile（dev 人类可读 / prod LogstashEncoder JSON + rolling file）+ `MdcContextFilter` 注入 4 字段（requestId/userKey/userType/clientIp）+ `<includeMdc>true</includeMdc>` + `finally MDC.clear()` 防泄漏 + `X-Request-Id` 透传 | **P1 ✅** |
| D2-12 | SSL/TLS | [ ] 外部依赖 | HTTP 明文，等医保局证书 | P1 |
| D2-13 | 数据备份/恢复方案 | [ ] 部署阶段 | 依赖 prod MySQL 实例 | P1 |

### P1 质量保障

| # | 项目 | 状态 | 现状 | 优先级 |
|---|---|---|---|---|
| D2-14 | 核心链路集成测试 | [ ] 未做 | 仅 3 个 JUnit + Python smoke；S50+ 或按需 | P1 |
| D2-15 | 关键页面 E2E | [ ] 未做 | 0 前端测试 | P2 |
| D2-16 | 基础压测 | [ ] 未做 | 无性能基线 | P2 |
| D2-17 | 安全扫描 | [ ] 未做 | 未做 OWASP/依赖漏洞；部署前由安全团队做 | P1 |

### P1 外部依赖

| # | 项目 | 状态 | 完成 Sprint / 现状 | 优先级 |
|---|---|---|---|---|
| D2-18 | Claude API 域内替代 | **[x] 链路已禁用** | **S47** — zenmux 链路彻底断开（`provider=template` + `api-key` 空 + `base-url` 改默认）；代码骨架保留 in `ClaudeNarrativeClient` / `MedicalAnalysisService` / `MedicalChatService`，**整体作为独立 AI 模块 Sprint 留后续**，见 `Backlog/managed-agents/ai-module-roadmap.md`；恢复需"合规 + 域内部署 + 专门 Sprint" | **P0 升级 ✅** |
| D2-19 | CI/CD Pipeline | [ ] 未做 | 依赖 Gitee / Jenkins 环境，部署准备阶段 | P1 |

**D2 合计**：19 项中 **12 项完成**（P0 8/8 全绿 + D2-10 部分 + D2-11 P1 提前完成 + D2-18 通过禁用），剩余 7 项全部是 P1 运维尾部，依赖部署阶段外部条件。

---

## D3: 业务上线准备（S49 后状态）

> 来源：散落在 backlog_v3、docs/、memory 中的碎片 + 缺失项分析
>
> **D3 状态说明（S49 后）**：14 项中 **0 项完成**。D3 维度**全部依赖外部合作方**（医保局 / 安全团队 / 运维团队 / 产品 / 培训），不受内部 Sprint 节奏控制。S49 完成后，**go/no-go 决策权已从内部开发转移到 D3 维度** — 下一次上线进展必须来自本维度的外部响应。

### 合规与准入

| # | 项目 | 现状 | 负责方 | 工作量 | 优先级 |
|---|---|---|---|---|---|
| D3-01 | 等保三级差距分析清单 | X-005 定义了用户故事，未产出实际清单 | 安全团队 | 中 | **P0** |
| D3-02 | 等保技术整改 | 审计日志/RBAC/HTTPS/备份/登录锁定 | 开发 + 安全 | 大（与 D2 重叠） | **P0** |
| D3-03 | 等保材料提交 | 定级报告 + 差距分析 + 整改记录 + 测试报告 | 安全团队 + 芹芹 | 中 | P1 |
| D3-04 | 数据安全评估 | 医疗数据等保 2.0 三级要求 | 安全团队 | 中 | P1 |

### 数据对接

| # | 项目 | 现状 | 负责方 | 工作量 | 优先级 |
|---|---|---|---|---|---|
| D3-05 | 数据交互方式确认 | Q1-Q7 待医保局信息中心回复 | 芹芹 + 医保局 | — | **P0** |
| D3-06 | 脱敏样例数据获取 | 100 人×12 月联调用 | 医保局 | — | **P0** |
| D3-07 | 数据映射 + ETL 开发 | 6 张核心表对接方案已写，待确认字段 | 开发 | 特大 | P1 |
| D3-08 | 数据迁移/割接方案 | 不存在 | 开发 + DBA | 中 | P1 |

### 试点运营

| # | 项目 | 现状 | 负责方 | 工作量 | 优先级 |
|---|---|---|---|---|---|
| D3-09 | 试点实施方案正文 | `docs/research/06-pilot-plan.md` 仅占位符 | 芹芹 | 中 | P1 |
| D3-10 | 终端用户培训材料 | 现有 8 篇面向开发团队，无面向医生/照护师/管理员的 | 产品 + 培训 | 大 | P1 |
| D3-11 | UAT 验收计划 | 不存在（35 条 BF 验收清单可作为基础） | 产品 + 医保局 | 中 | P1 |
| D3-12 | 运维 SOP / 应急预案 | 不存在 | 运维 | 中 | P1 |
| D3-13 | 业务连续性 / 灾备方案 | 不存在 | 运维 + 安全 | 中 | P2 |
| D3-14 | Go-Live 当天检查清单 | 不存在 | 全员 | 小 | P1 |

---

## D4: Agent 基建预埋（S49 后状态）

> 来源：`managed-agents/00-infrastructure-blueprint.md`
> 原则：表结构 + 数据写入 Hook 必须上线前就位；训练管道和模型部署上线后再做

### 已完成（历史）

| # | 项目 | 状态 | Sprint |
|---|---|---|---|
| D4-✅-1 | G5 规则版本化（RuleRelease 体系） | V72-V92，37+11 个 Java 文件 | S34-S41 |
| D4-✅-2 | 规则执行追溯（Facade→Trace→Snapshot→Replay→Batch） | 完整链路 | S34-S40 |
| D4-✅-3 | 业务幂等账本（IdempotencyService + Record） | V75-V77 | S37-S38 |

### P0：上线前必须预埋的表 — **5/5 全绿** ✨

| # | 项目 | 状态 | 完成 Sprint / Migration | 优先级 |
|---|---|---|---|---|
| D4-01 | `event_log` 表 | **[x]** | **S43** + V94 升级 7 列（含 `event_category`）+ `HealthEventType` 枚举 | **P0 ✅** |
| D4-02 | `claims` 表 | **[x]** | **S43** — V95，含 15 条种子数据 | **P0 ✅** |
| D4-03 | `hgi_score_history` 表 | **[x]** | **S43** — V96；**S45** 配套 `HgiSnapshotScheduler` 月度快照 | **P0 ✅** |
| D4-04 | `feature_snapshots` 表 | **[x]** | **S43** — V97；**S45** 配套 `FeatureSnapshotScheduler` 4 域提取 | **P0 ✅** |
| D4-05 | `decision_feedback` 表 | **[x]** | **S43** — 表结构已建；前端交互留 AI 模块独立 Sprint | **P1 ✅** |

### P1：上线前必须预埋的后端 Hook — **3/3 全绿** ✨

| # | 项目 | 状态 | 完成 Sprint / 现状 | 优先级 |
|---|---|---|---|---|
| D4-06 | `EventLogService` + 业务触发点埋点 | **[x]** | **S43** — `HealthEventLogService` + 8 个核心埋点（CareGap 开/关、任务完成、就诊、工单等） | **P0 ✅** |
| D4-07 | `HgiSnapshotScheduler` 每月 1 日 03:00 | **[x]** | **S45** — `HgiSnapshotScheduler.java` 79 行，幂等实现 | **P1 ✅** |
| D4-08 | `FeatureSnapshotScheduler` 每月 1 日 04:00 | **[x]** | **S45** — `FeatureSnapshotScheduler.java` 193 行，4 域提取（含 `AgentSnapshotAdminController` 手动触发） | **P1 ✅** |

### P2：上线后再做也行

| # | 项目 | 状态 | 原因 / 时机 |
|---|---|---|---|
| D4-09 | `audit_decisions` 表 | [ ] | 依赖审核流程建立，P2 外部数据源 |
| D4-10 | `patient_satisfaction` 表 | [ ] | 依赖四端评价入口，P2 数据采集 |
| D4-11 | G6 脱敏管道 | [ ] | 模型出域才需要，Month 3+ |
| D4-12 | 训练环境搭建 | [ ] | 域内独立服务器，Month 3+ |
| D4-13 | 前端 decision_feedback 采集交互 | [ ] | **AI 模块整体推迟**，见 `Backlog/managed-agents/ai-module-roadmap.md` |

**D4 合计**：15 项（含历史 3）中 **11 项完成**（P0 5 张表 + P1 3 个 Hook + 历史 3 项），剩余 4 项（D4-09/10/11/12 + D4-13）全部是 P2 上线后 / AI 模块独立 Sprint。

**关键结论**：D4 Agent 基建预埋已经**超额完成** — 原计划只要求 P0 表结构 + P1 Hook 就位，实际 S43+S45 把 P0 + P1 全部做完，并且 `HgiSnapshotScheduler` 和 `FeatureSnapshotScheduler` 作为"P1"提前入库。

---

## 阶段路线图（S49 后刷新）

```
✅ 阶段 0: 安全加固 + Agent 表预埋（实际 2 Sprint：S43 + S47）— 完成
  ├── ✅ D2-01~08  安全 P0 全清（S47 密钥/prod配置/Docker；S48 用户表/RBAC；S49 种子分离）
  ├── ✅ D4-01~04  五张 Agent 表 migration（S43，V94-V97）
  ├── ✅ D4-06     EventLogService + 8 个核心埋点（S43）
  ├── ⏳ D3-01     等保差距分析启动（外部依赖，未启动）
  └── ⏳ D3-05~06  数据交互方式确认 + 脱敏样例获取（外部依赖，未响应）
  │
  │ 产出：✅ 内部 P0 阻塞清零，Agent 数据底座就位
  │
✅ 阶段 1: 运维就绪 + 产品补全（实际 4 Sprint：S44-S46 + S49 部分）— 大部分完成
  ├── ⏳ D2-09    Docker 镜像 + 部署脚本（留部署阶段）
  ├── [~] D2-10   Actuator 已启用最小集（S47），接监控留部署阶段
  ├── ✅ D2-11    日志结构化（S49，提前完成）
  ├── ⏳ D2-12    SSL/TLS（外部依赖证书）
  ├── ⏳ D2-13    数据备份（部署阶段）
  ├── ✅ D2-18    Claude API → zenmux 禁用（S47，AI 模块独立）
  ├── ⏳ D2-19    CI/CD Pipeline（部署准备阶段）
  ├── [~] D1-01   Dashboard 真实化（**推迟**到真实数据后）
  ├── [~] D1-02   MOCK 清除（S45 清 12 个，剩 6 页非阻塞）
  ├── ✅ D1-03    照护师端 54 处真实化（S46）
  ├── ✅ D1-04    参保人端 MOCK_UPGRADE_PROGRESS（S45）
  ├── ✅ D1-05    scoreDelta 真实化（S43）
  ├── ✅ D1-06    simulated 页面隐藏（S45）
  ├── ✅ D4-07~08 两个月度快照 Scheduler（S45）
  └── ⏳ D3-09    试点实施方案正文（外部 + 产品）
  │
  │ 产出：✅ L2 ~94% / L3 ~92% / L4 ~65%，运维可观测性基础具备
  │
🔄 阶段 2: 等保整改 + 质量保障（外部依赖阻塞）— 未启动
  ├── ⏳ D2-14,17  集成测试 + 安全扫描
  ├── ⏳ D3-02     等保技术整改收敛
  ├── ⏳ D3-10~12  终端用户培训 + UAT 计划 + 运维 SOP
  ├── ⏳ D1-07~10  L3 剩余断链修复（P2/P3 非阻塞）
  └── ✅ D4-05     decision_feedback 表（S43，前端留 AI 模块独立 Sprint）
  │
  │ 当前卡点：D3-02 需要 D3-01 差距分析先行，D3-01 等外部安全团队启动
  │
🔄 阶段 3: 数据对接（外部依赖阻塞）— 未启动
  ├── ⏳ D3-07     ETL 开发（6 张核心表，依赖 D3-05 确认）
  ├── ⏳ D3-08     数据迁移/割接方案
  ├── ⏳ D2-15~16  E2E 测试 + 压测
  └── ✅ D1-11~12  事件总线 + 推送骨架（S44，前端消费未做）
  │
  │ 当前卡点：依赖 D3-05 医保局 Q1-Q7 回复
  │
🔄 阶段 4: 验收上线（最末）— 未启动
  ├── ⏳ D3-03     等保材料提交
  ├── ⏳ D3-11     UAT 执行
  ├── ⏳ D3-13     灾备方案
  ├── ⏳ D3-14     Go-Live Checklist 逐项过
  └── 全维度回归验证
  │
  │ 产出：上线
  │
上线后: Agent 能力增长
  ├── D4-11~12  脱敏管道 + 训练环境
  ├── Month 3   首个 ML Agent（A3 费用异常）
  ├── Month 6   预测类 Agent（B1/B3）
  └── Month 12  全部 20 个 Agent 可训练
```

**当前所处位置**：阶段 0 + 阶段 1 **内部部分全部完成**，剩余阶段 1 的部署相关项（Docker/SSL/备份/CI）随部署准备阶段推进。阶段 2/3 **完全阻塞在外部依赖上**（D3-01/02/05/06），需要等医保局和安全团队响应才能推进。

---

## 优先级统计（S49 后）

| 优先级 | D1 产品 | D2 工程 | D3 业务 | D4 Agent | 合计 | 已完成 | 剩余 |
|---|---|---|---|---|---|---|---|
| **P0** | 0 | 8 | 3 | 5 | 16 | **13** (D2 8 + D4 5) | 3 (D3-01/02/05/06 的 3 个 P0) |
| **P1** | 5 | 7 | 8 | 2 | 22 | **5** (D1-03/04/05/06/D4-07/08, D2-11, D2-18) | 16 |
| **P2** | 7 | 2 | 1 | 5 | 15 | **3** (D1-08/11/13) | 12 |
| **P3** | 2 | 0 | 0 | 0 | 2 | 0 | 2 |
| 历史已完成 | — | — | — | 3 | 3 | 3 | 0 |
| **合计** | 14 | 17 | 12 | 15 (含3) | **56** | **~24** | **~32** |

**解读**：
- **P0 清零内部部分**：16 项 P0 中 13 项完成，剩余 3 项全部是 D3 外部依赖（等保差距分析 / 数据对接 Q&A / 脱敏样例）
- **P1 完成度还不高**：22 项中 5 项完成，剩余 16 项主要是 D2 运维尾部（~7）+ D3 合规/培训/UAT（~8）+ D4 少量
- **P2/P3 非阻塞**：完成度不代表上线风险，可以部署后补

---

## S42 → S49 完成清单（本次总刷新的核心产出）

从 S41 基准到 S49 基准，**共 8 个 Sprint 完成以下项目**：

### S42-S43（Agent 基建 + 规则引擎收尾）
- ✅ S42 规则引擎 monitoring summary + audit event chain
- ✅ S43 Agent 基建预埋 — 4 张新表（claims / hgi_score_history / feature_snapshots / decision_feedback）+ `health_event_log` 升级 7 列 + `HealthEventType` 枚举 + 8 核心埋点 + claims 种子 15 条（V94-V97）

### S44（事件总线 + 推送骨架）
- ✅ Spring Event 事件总线完整落地（`EventBusConfig` + 5 Event 类 + 9 Listener / 18 处使用）
- ✅ WebSocket/SSE 推送骨架（`PushNotificationService`）
- ✅ CityConfig PUT 端点（D1-13）

### S45（快照 Scheduler + 模拟页清理）
- ✅ `HgiSnapshotScheduler`（月度 HGI 快照）
- ✅ `FeatureSnapshotScheduler`（4 域特征提取）
- ✅ `MOCK_UPGRADE_PROGRESS` 清除（D1-04）
- ✅ 7 个模拟页面 PILOT-HIDDEN + `SimulatedDataBanner`（D1-06）
- ✅ admin/api.ts 死代码清理（12 个常量 + 死导出）

### S46（照护师端真实化）
- ✅ 照护师端 18 个页面整体真实化（D1-03），`MOCK_ORDER/MOCK_CLIENT` 清零
- ✅ 净减 1160 行，新建 `types.ts` + `display.ts`
- ✅ P06 隐式兜底 bug 修复
- ✅ S46-hotfix：`incident_reports` 3 条 seed 补齐

### S47（D2 工程就绪度首轮）
- ✅ 密钥清零 + 外部化（D2-01）
- ✅ zenmux 链路彻底禁用（D2-18）
- ✅ `application-prod.yml` 新建（D2-03）
- ✅ CORS 生产化（D2-05）
- ✅ `docker-compose.yml` 密码外部化（D2-08）
- ✅ `Backlog/go-live-gate-snapshot.md` 创建（决策仪表盘）
- ✅ `Backlog/managed-agents/ai-module-roadmap.md` 创建（AI 模块未来建设占位）
- ✅ `docs/ai-integration.md` 开发者说明
- ✅ `MedicalAssistantPage.tsx` AI 禁用空状态

### S48（D2 工程就绪度次轮）
- ✅ V98 `users` 表 + `User`/`UserRepository`/`UserSeeder`（458 users seed）
- ✅ `AuthService` 97 行 → 34 行，4 个明文常量清零（D2-02）
- ✅ `RateLimitFilter` + `RateLimitBucket` 三档限流（D2-04）
- ✅ prod login 默认 5/min，dev login 10/min（通过 profile 差异）
- ✅ Admin `personaKey="admin"` 严格保持

### S49（D2 工程就绪度尾轮 + D2-11 提前）
- ✅ `Backlog/migration-seed-audit.md` 319 INSERT 全量分类（D2-06）
- ✅ `Backlog/migration-seed-policy.md` 硬规则文档（HARD RULE：prod 空库从 V1 = PROHIBITED）
- ✅ `data.sql` → `data-demo.sql` 语义拆分 + `data-config.sql` 占位
- ✅ `db/migration-demo/` 目录 + README 预埋
- ✅ `logback-spring.xml` 双 profile（dev 可读 / prod JSON）（D2-11）
- ✅ `MdcContextFilter` 4 字段注入 + `<includeMdc>true</includeMdc>` + `finally MDC.clear()` + `X-Request-Id` 透传
- ✅ S48 技术债务补丁（三处 SINGLE-INSTANCE 警告）
- ✅ `GlobalExceptionHandler` requestId 回显

**合并效果**：D2 P0 代码类完成度 **0/8 → 8/8**（全绿）+ D2-11 P1 提前完成 + D4 基建 P0+P1 全部就位 + L3 事件总线 + D1-03 照护师端清零 + 各类小项若干 = **~24 项从 0 推进到完成**。

---

## 负责方分布

| 负责方 | 项数 | 代表项 |
|---|---|---|
| **开发团队** | 35 | D1 全部 + D2 大部 + D4 全部 |
| **芹芹 + 医保局** | 6 | D3-05/06 数据确认、D3-09 试点方案、D3-11 UAT |
| **安全团队** | 5 | D3-01~04 等保、D2-17 安全扫描 |
| **运维团队** | 4 | D2-09/13 部署/备份、D3-12/13 SOP/灾备 |
| **产品 + 培训** | 3 | D3-10 用户培训、D3-11 UAT 计划、D3-14 Go-Live |

---

## 与现有文档的关系

| 文档 | 角色 | 本台账中的位置 |
|---|---|---|
| `four-layer-audit.md` v7 | D1 维度的详细底稿（S49 快照） | D1 全部项来源于此 |
| `deployment-readiness-audit.md` | D2 维度的详细底稿 | D2 全部项来源于此 |
| `go-live-gate-snapshot.md` | **Go/No-Go 决策仪表盘** | 快速回答"现在可以上线吗" |
| `migration-seed-audit.md` | S49 产出：Flyway 319 INSERT 分类 | 对应 D2-06 的详细清单 |
| `migration-seed-policy.md` | S49 产出：migration 规范 + 部署 baseline 硬规则 | 未来 migration 增改的治理依据 |
| `backlog_v3_part1_header_X_A.md` | D2 的 Backlog 用户故事（X-001~X-005） | D2 中标注了对应 Backlog 编号 |
| `00-infrastructure-blueprint.md` | D4 维度的详细底稿 | D4 全部项来源于此 |
| `managed-agents/ai-module-roadmap.md` | AI 模块未来独立建设占位 | D2-18 + D4-13 的未来路径 |
| `上海医保局数据对接需求清单.md` | D3-05~08 的详细需求 | D3 数据对接部分 |
| `backlog_v3_part4_G_sprint_checklist.md` | 35 条 BF 验收 → D3-11 UAT 基础 | D3-11 可直接复用 |
| `codex-tasks/s47/s48/s49-*.md` | S47/S48/S49 执行计划 | 三个 Sprint 的完整 scope + 评审记录 |

> 底稿保持不动，本台账是**汇总视图**。更新时：底稿改明细，台账改状态。

---

## 下一次刷新触发条件

本台账下次刷新**不由内部 Sprint 节奏驱动**，而由以下之一触发：
- 外部依赖实质性进展（医保局 Q1-Q7 回复、等保差距分析产出、部署环境分配）
- S50+ 内部可选 Sprint 启动（仅限 D2 P1 运维尾部 / L3 小项，非必须）
- 部署阶段启动（Docker 镜像、CI/CD、监控接入、SSL 证书、数据备份）

**内部开发节奏已完成使命**。系统进入等待期。
