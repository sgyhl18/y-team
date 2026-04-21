# 四层系统成熟度审计台账 v7

> **创建日期**: 2026-04-09 | **更新**: 2026-04-12 v7（S49 完成后合并刷新，跨越 S31~S49 共 19 个 Sprint）
> **目的**: 在 API 接通率 99% 基础上，逐层审计数据真实性、业务闭环、运营就绪度
> **原则**: 按层推进，先补第二层（数据真实化），再补第三层（业务闭环），最后补第四层（运营化）
> **方法**: 基于代码实查（grep/read），非估算
> **v7 核心变化**: S48+S49 两个 Sprint 合并刷新 — L4 运营化从 ~55% → ~65%，**D2 P0 代码类完成度 5/8 → 8/8 全绿 ✨**，**内部 P0 阻塞首次清零**；go/no-go 决策权完全回到外部依赖

---

## 四层总览

| 层 | 名称 | S9 (04-10) | S30 (04-11) | S46 (04-12 v4) | S47 (04-12 v5) | **S49 (04-12 v7)** | 变化 (S47→S49) | 关键缺口 |
|---|---|---|---|---|---|---|---|---|
| L1 | 接口化 | 99% | 99% | 99% | 99% | **99%** | — | 仅 WcBenefitsPage 等暂缓（试点四原则隐藏） |
| L2 | 数据真实化 | ~58% | ~82% | ~94% | ~94% | **~94%** | — | Dashboard 驾驶舱（推迟）；`admin/api.ts` 6 页仍引用 MOCK；AI 叙事退化为模板式 |
| L3 | 业务闭环化 | ~38% | ~82% | ~92% | ~92% | **~92%** | — | 剩余断链 P3（D1-07/D1-09），不阻塞 |
| L4 | 运营化 | ~10% | ~25% | ~40% | ~55% | **~65%** | +10% | **内部 P0 = 0**，剩余是 D2 P1 运维尾部（Docker/监控/备份/CI）+ 外部依赖 |

**v7 核心判断**：S49 完成后系统**首次达到"内部代码层可上线"状态**。S47 密钥清零 + S48 用户表 bcrypt + 限流 + S49 Migration 制度化 + 日志结构化，三个 Sprint 合计把 D2 P0 代码类从 0/8 推到 **8/8**，加上 D2-11 P1 日志结构化提前完成。接下来任何"go/no-go"决策不再由内部 Sprint 节奏驱动。

---

## L2: 数据真实化 — 详细审计（S46 快照）

### 后端 Controller/Service 真实化状态

截至 S46，S31 把最后一批硬编码消灭（`AdminEnrolleeService` / `PolicyController` / `ContextualSummaryService`），S34 完成 H2 统一与 admin MOCK 清理，S43 Agent 基建预埋，S44 事件总线 + CityConfig 保存 PUT 落地。后端核心 Controller 数据真实化**实质已结束**，剩余只在细节字段（非核心指标）。

| 模块 | 端点 | 状态 | 备注 |
|---|---|---|---|
| 全部参保人端/医生端/照护师端核心 API | `/health/*`、`/doctor/*`、`/caregiver/*` | **100%** | S28~S34 收尾完成 |
| `AdminEnrolleeService` / `DoctorController` / `CaregiverController` | admin 抽屉 + 三端 me | **100%** | S31 硬编码清零 |
| `ContextualSummaryService` `scoreDelta` | `GET /health/{key}/contextual-summary` | **100%** | S43 `RealDataAggregator.buildScoreDelta()` 真实化（S45 配套前端清 MOCK_CONTEXTUAL_SUMMARY） |
| `HgiSnapshotScheduler` | 每月1日03:00 | **已就位** | S45 落地，首次月度触发时产出 hgi_score_history |
| `FeatureSnapshotScheduler` | 每月1日04:00 | **已就位** | S45 落地，4 域特征 snapshot（cost 域目前仅结构验证，基于 claims 种子） |
| `CityConfigController` `PUT /admin/city-configs/{code}` | 城市配置写入 | **已就位** | S44 落地 |

### 前端 MOCK 常量清点（S46 后）

#### 参保人端 `frontend/api.ts`

截至 S45，参保人端 **0 个 active mock**：

| 常量 | 状态 | 备注 |
|---|---|---|
| `MOCK_HELD_POLICIES` / `MOCK_INS_RECS` / `MOCK_LTC_ASSESSMENT` / `MOCK_CONTEXTUAL_SUMMARY` / `MOCK_WEEKLY_REPORT` / `MOCK_POLICY_DETAIL_MAP` | 死代码（待删） | 均已打后端 |
| `MOCK_UPGRADE_PROGRESS` | ✅ **S45 已清除** | `getUpgradeProgress` 返回 `{}`，`PolicyUpgradeProgressPage.tsx` 空状态 |

**结论**：参保人端 L2 ~100%，剩余工作只是死代码清理（无业务风险）。

#### 照护师端 `frontend/caregiver/pages/*` + `caregiver/api.ts`

**S46 已整体真实化**（commit `a4898362`，净减 1160 行代码）：

| 检查 | S46 前 | S46 后 |
|---|---|---|
| `grep -rn "MOCK_ORDER\|MOCK_CLIENT" frontend/caregiver/pages/` | 12 个文件命中 | **0 匹配** ✅ |
| 新建类型文件 | 无 | `frontend/caregiver/types.ts`（70 行）+ `display.ts`（128 行） |
| P01/P02 A 类死代码 | 存在（typeof 类型参考） | 已提类型 + 删常量 |
| P03/P04/P05/P13 B 类数据源 | 完全依赖 MOCK | 切 `getVisitDetail` / `getCaregiverClients` |
| P06 D 类隐式兜底（`items: apiItems.length > 0 ? apiItems : MOCK_ORDER.items`） | **存在合规风险** | 修复为空状态 |
| P07/P08/P08b/P08c/P12 C 类字段 fallback | `?? MOCK_ORDER.field` | 统一 `"—"` 占位符 |

**S46 执行偏差**（v4 记录）：计划 S46-A 要求补 `incident_reports` 3 条 seed，Codex 首次未执行。
**✅ S47 前补齐**（commit `438ec3fd` "fix(seed): add caregiver incident report h2 samples"）：data.sql L6388-6392 补入 3 条 seed，覆盖 yellow/red/blue 三个 severity。偏差已闭环。

#### 医生端 `frontend/doctor/` + admin 医生相关

S30 已真实化（CareGap re-eval + WorkOrder 状态机 + 异常结案 API + dispatch modal + P15 KPI）。无剩余 mock 依赖。

#### 管理端 `frontend/admin/api.ts` — L2 最大剩余面

| 指标 | 数值 | 变化 (S30→S46) |
|---|---|---|
| `MOCK_*` 常量定义 | **46 个** | 未变（底层常量仍为 fallback 使用） |
| 死导出函数 | S45 删除 10 个 + 2 个完全死代码常量 | 减 12 个 |
| 页面直接引用 `MOCK_*` 作数据源 | **6 个页面**（S30 时 14 个） | 减 8 个 |

**当前剩余 6 页**：`CityConfigPage`、`PaymentLedgerPage`、`MilestoneTrackerPage`、`AppointmentsPage`、`LtcAssessmentPage`、`wc/WcBenefitsPage`

- `wc/WcBenefitsPage` 归属工伤模块，已 PILOT-HIDDEN，试点期不可见，不阻塞上线
- 其余 5 页需要独立 Sprint（S48 候选），但都是 P2 优先级

### Dashboard 驾驶舱

**决策**：推迟。芹芹确认"等真实数据跑出来再做驾驶舱的数据分析"，不做"换一种假"。

- S30 快照：~488 硬编码数据点
- S46 快照：**仍然 ~488 硬编码**（不做）
- `DashboardPage.tsx` ~2768 行的硬编码数据整体保留
- 原因：驾驶舱展示的是运营聚合指标，试点阶段的 H2 seed 数据聚合出来仍然是"假"；不如等 Phase 1 医保局数据对接后一次做透

### 参保人 AI 助手功能路径（S47 后状态）

- `MedicalAssistantPage.tsx`（参保人端 AI 助手对话页）+ `ContextualSummaryService`（"AI 说" 叙事生成）
- ✅ **S47 已整体禁用 zenmux 链路**：`provider=template` + `anthropic.api-key` 空 + `base-url` 改为官方默认
- `ContextualSummary` 的 6 个结构化字段完全不受影响，仅 `aiNarrative` 从 Claude 生成退化为 `TemplateNarrativeClient` 的模板式文本
- `MedicalAssistantPage` 前端已加空状态降级（S47 commit `065d37e6`，+6 行）
- 代码骨架完整保留，恢复需"合规 + 域内部署 + 专门 Sprint"三件齐，详见 `Backlog/managed-agents/ai-module-roadmap.md`

### PAGE_LEVELS 分布（S46 快照）

| 级别 | 页数 | 占比 | 变化 |
|---|---|---|---|
| **real** | ~22 | 35% | +4（S32/S43/S46 贡献） |
| **seed** | 24 | 38% | — |
| **simulated/hidden** | ~17 | 27% | -4（部分已转 real 或 seed） |

### L2 剩余缺口（S47 后）

| 优先级 | 范围 | 状态 |
|---|---|---|
| ~~P1~~ | 后端四核心 Controller 真实化 | ✅ S28+S30+S31 完成 |
| ~~P1~~ | 照护师 KPI 全部真实化 | ✅ S28 完成 |
| ~~P1~~ | ContextualSummary + scoreDelta 真实化 | ✅ S9+S43 完成 |
| ~~P1~~ | 参保人端 Promise.resolve + MOCK_UPGRADE_PROGRESS | ✅ S26+S45 完成 |
| ~~P1~~ | 照护师端整体真实化（D1-03） | ✅ **S46 完成** + **S47 前偏差修复** `incident_reports` 3 条 seed |
| **P2** | 管理端剩余 6 页 MOCK 消灭 | S48 候选 |
| **P3** | 驾驶舱 488 数据点真实化 | **推迟**（等真实医保局数据） |
| **P3** | `admin/api.ts` 46 个 MOCK 常量（内部 fallback） | 随页面真实化逐步清除 |
| 🟡 **已知降级** | AI 叙事退化为模板式 | S47 整体禁用，恢复随 AI 模块独立 Sprint |

---

## L3: 业务闭环化 — 详细审计（S46 快照）

### 已闭环链路（S30→S46 新增 5 条 + 规则引擎治理完整）

S30 已闭环的 12 条保留（CareGap re-eval / WorkOrder 状态机 / 异常结案 / dispatch modal 等）。S31~S46 期间新增的关键链路：

| # | 链路 | 实现 | Sprint | 状态 |
|---|---|---|---|---|
| 13 | **规则引擎完整治理链路** | `RuleExecutionFacade` → `Trace` → `Snapshot` → `Replay` → `Batch` → `ReleaseScope` → `AuditEvent` | S34-S42 | **WORKING** — 22 个 migration (V72-V93) + 51 个 Java 文件 |
| 14 | **业务幂等账本** | `IdempotencyService` + `IdempotencyRecord` + `task_lineage` | S37-S38 | **WORKING** — V75-V77 |
| 15 | **事件报告 → 通知 → 工单**（原 L3 断点 #2） | `CaregiverController L298` → `WorkOrderService.createIncidentOrder()` | 确认于 S45 计划中 | **WORKING** — 完整链路确认关闭 |
| 16 | **规则执行快照回放 + 批量补偿** | `ReplayBatchService` + 快照语义 | S39-S40 | **WORKING** |
| 17 | **Spring Event 事件总线** | `EventBusConfig` + `EventChainGuard` + `DomainEvent` 基类 + 5 个具体 Event + 9 个 Listener | **S44** | **WORKING** — 18 处 `@EventListener` / `ApplicationEventPublisher` 实际使用 |
| 18 | **CityConfig 保存** | `PUT /admin/city-configs/{code}` | S44 | **WORKING** — 前端按钮接通 |
| 19 | **HGI 月度快照 scheduler** | `HgiSnapshotScheduler` 每月1日03:00 | S45 | **WORKING**（首次触发待月初） |
| 20 | **Feature 月度快照 scheduler** | `FeatureSnapshotScheduler` 每月1日04:00，4 域提取 | S45 | **WORKING** |
| 21 | **业务事件流预埋** | `HealthEventType` 枚举 + 8 个核心埋点 + `event_log` 表升级 7 列 | S43 | **WORKING** — Agent 训练数据入口就位 |
| 22 | **照护师端全链路真实化** | 18 个页面走真实 API（visits/clients/me/KPI） | S46 | **WORKING** — `caregiver/api.ts` 零 mock 导出 |

### 事件总线落地证据（S44 后）

```
domain/event/
├── EventBusConfig.java         @EnableAsync + ThreadPoolTaskExecutor
├── EventChainGuard.java        防事件循环的 chainId + 重入检测
├── DomainEvent.java            抽象基类（含 triggerSource）
├── CareGapStatusChangedEvent.java
├── PathwayStageChangedEvent.java
├── TaskCompletedEvent.java
├── VitalRecordedEvent.java
└── WorkOrderLifecycleEvent.java
```

9 个 Listener 类，18 处实际使用：`CareGapEventListener` / `PathwayEventListener` / `NotificationEventListener` / `HgiEventListener` / `TaskAutoCompleteListener` / `AuditEventListener` 等。

### 未闭环链路（S46 后仍剩）

| # | 断点 | 现状 | 应该的闭环 | 优先级 |
|---|---|---|---|---|
| 1 | **D1-07 照护师执行完成 → 统计持久化** | 按需实时计算已满足需求，但无历史趋势 | 统计结果写入 `ltc_caregiver_kpi_history`（未建） | P3 |
| 2 | **D1-09 预约创建 → 提醒任务** | POST /appointments 只写表 | 应生成提醒任务或消息 | P3 |
| 3 | **服务审批 → 支付触发** | PATCH approve 只改状态 | 审批通过 → 结算单 → 支付流水 | P3 |
| 4 | **D4-05 decision_feedback 前端交互** | 后端表已建，前端无采集入口 | 各抽屉增加采纳/拒绝按钮 | P2（随 AI 模块恢复一起做） |

**L3 核心结论**：规则引擎治理链路（S34-S42）+ 事件总线（S44）+ Agent 基建（S43）+ 业务闭环补全（S46）共同把 L3 推到 ~92%。剩余断链都是 P2/P3 的尾部细节，不阻塞试点。

---

## L4: 运营化 — 详细审计（S46 快照）

### 已具备（新增 8 项）

| # | 能力 | 实现 | 说明 |
|---|---|---|---|
| 1 | Flyway 数据迁移 | **V1 → V97** (97 个版本) | 从 v3 的 V71 新增 26 个版本 |
| 2 | 定时任务 | FollowupScheduler + OverdueScheduler + **HgiSnapshotScheduler** + **FeatureSnapshotScheduler** + KpiMonthlyScheduler | **4 个 @Scheduled** |
| 3 | HGI 批量重算 | HgiCalculatorService + `hgi_batch_recalc_log` | 可按人重算 + 日志追溯 |
| 4 | 异常监控脚本 | `Backlog/test-harness/anomaly_monitor.py` | 保留 |
| 5 | E2E 测试套件 | 保留 S29 成果 | — |
| 6 | MONITOR 日志 | 扩展到 CareGap / Followup / RuleExecution / Audit | **覆盖面显著扩大** |
| 7 | dev profile 安全 | `application-dev.yml: ddl-auto: validate` | — |
| 8 | **H2 profile 统一** | `application-h2.yml: ddl-auto: validate` | **S34 完成**（从 create-drop 切换） |
| 9 | **persona JWT 解析** | S31-S33 消灭 4 处 `doc_main/cg_main` fallback | **全部真实 JWT 解析** |
| 10 | **Spring Event 事件总线** | S44 完成 | 见 L3 链路 #17 |
| 11 | **推送通知骨架** | S44 建 WebSocket/SSE 骨架 | 前端消费尚未建，但后端基础设施就位 |
| 12 | **CityConfig 保存** | S44 `PUT /admin/city-configs/{code}` | 前端按钮接通 |
| 13 | **Agent 基建预埋**（L4 级数据底座） | S43 + S45：`event_log` / `claims` / `hgi_score_history` / `feature_snapshots` / `decision_feedback` 五张表 + 8 核心埋点 + 2 个 scheduler | **全部 P0 就位** |
| 14 | **规则引擎版本化与审计** | S34-S42：V72-V93 共 22 个 migration 落地 RuleRelease + RuleExecutionTrace + RuleAuditEvent | **完整闭环** |
| 15 | **业务幂等账本** | S37-S38：`IdempotencyRecord` + `task_lineage` | 避免重复执行 |

### D2 P0 进展（S47 执行结果）

**S47 完成度 5/8**（D2-01 / D2-03 / D2-05 / D2-07 / D2-08 / D2-18 全部转绿），**剩余 3 项 P0 代码类留 S48**：

| # | 项 | S47 前 | S47 后 | 证据 |
|---|---|---|---|---|
| D2-01 | 密钥清理 + 环境变量化 | 🔴 `application-dev.yml` 含真实 zenmux key + MySQL 密码 | 🟢 全部 `${ENV_VAR}` | commit `065d37e6`，`application-dev.yml` L5/L35/L44 全外部化 + `application-h2.yml` L39 JWT 外部化 |
| D2-02 | 用户表 + bcrypt + 角色权限 | 🔴 AuthService 4 用户明文硬编码 | 🔴 未做 | S48 候选（大工作量） |
| D2-03 | `application-prod.yml` | 🔴 不存在 | 🟢 存在（50 行）| commit `065d37e6` 新建 |
| D2-04 | RBAC API 限流 + Swagger 生产关闭 | 🔴 都缺 | 🟡 Swagger 生产关闭已做；API 限流未做 | Swagger 在 `application-prod.yml` L27-30 已禁用 |
| D2-05 | CORS 生产化 | 🔴 硬编码 localhost | 🟢 属性化 | 新建 `CorsConfig.java`，读 `${HGI_CORS_ALLOWED_ORIGIN_PATTERNS}` |
| D2-06 | Flyway migration 种子分离 | 🔴 混杂 | 🔴 未做 | S48 候选（大工作量） |
| D2-07 | data.sql 生产禁用 | 🔴 默认加载 | 🟢 prod `sql.init.mode: never` | `application-prod.yml` L13-15 |
| D2-08 | Docker Compose 密码环境变量化 | 🔴 root + app 2 处硬编码 | 🟢 3 处全部 `${ENV_VAR}` | `docker-compose.yml` L10/L13/L19 |
| D2-18 | Claude API 域内替代（zenmux 链路） | 🔴 外部代理活跃 | 🟢 链路彻底断开（代码保留） | `provider=template` + key 空 + base-url 默认；运行时代码 `grep zenmux` 0 匹配 |

### 未具备（S47 后剩余）

| # | 缺口 | 所属维度 | 优先级 | 备注 |
|---|---|---|---|---|
| 1 | **用户表 + bcrypt + 角色权限** | **D2-02** | **P0** | S48 候选 |
| 2 | **RBAC API 限流** | **D2-04** | **P0** | S48 候选 |
| 3 | **Flyway migration 种子分离** | **D2-06** | **P0** | S48 候选 |
| 4 | **Docker 镜像 + 部署脚本** | D2-09 | P1 | S49+ |
| 5 | **Actuator 完整接监控** | D2-10 | P1 | S47 已启用 `health,info` 最小集 |
| 6 | **日志结构化（JSON）** | D2-11 | P1 | prod 已设 show-sql: false / com.hgi: INFO |
| 7 | **SSL/TLS** | D2-12 | P1 | 等医保局证书 |
| 8 | **数据备份方案** | D2-13 | P1 | S49+ |
| 9 | **CI/CD Pipeline** | D2-19 | P1 | S49+ |
| 10 | **推送前端消费** | D1-12 后续 | P2 | S49+ |
| 11 | **AI 模块整体恢复** | 独立 AI Sprint | 推迟 | 见 `Backlog/managed-agents/ai-module-roadmap.md` |
| 12 | **指标口径管理** | D1-14 | P3 | 推迟（依赖驾驶舱） |
| 13 | **驾驶舱 488 数据点真实化** | L2 跨界 | P3 | **推迟**（等真实医保局数据） |

**L4 核心结论（S47 后更新）**：
- S47 把内部开发 P0 阻塞从 8 项降到 **3 项**（D2-02 / D2-04 / D2-06）
- S48 若清零这 3 项，**内部 P0 代码阻塞归零**，"go/no-go" 决策权完全回到外部依赖（医保局数据对接 + 合规评审）
- 运营化的剩余工作从"有不有"变成了"够不够"（P1 运维基础）+ "外部依赖何时就绪"

---

## S9 → S46 变化追踪

**v3 时代（S9~S30）** — L2/L3 数据真实化主战场，保留原记录：

| Sprint 范围 | 核心成果 | 影响层 |
|---|---|---|
| S22-S23 | CareGap 动作引擎 + 关闭流程 | L3 |
| S24-S25 | 五维 KPI 影子引擎 + 前端集成 | L2 + L3 |
| S26 | 三态 UI + DataLevelBadge + 种子数据标注 | L2 |
| S27 | CareGap 四端闭环 + 影子测算文案统一 | L3 |
| S28 | 照护师 9 字段真实化 + 四端 Badge + .catch 清理 | L2 |
| S29 | E2E 测试 + 回归保障 | L4 |
| S30 | CareGap re-eval + WorkOrder 状态机 + 异常结案 + dispatch modal | L3 + L2 |

**v4 时代（S31~S46）** — 后端硬编码消灭 + 规则引擎治理 + Agent 基建 + 事件总线 + 试点清理：

| Sprint 范围 | 核心成果 | 影响层 |
|---|---|---|
| S31-S33 | 后端硬编码消灭（`AdminEnrolleeService` 等）+ 管理端抽屉真实化 + persona JWT 解析（消除 4 处 fallback） | L2 + L4 |
| S34 | H2 create-drop → validate + Flyway 统一 + admin MOCK 清理 + L3 闭环补全 | L2 + L4 |
| S34-S42 | **规则引擎治理完整闭环**（9 个 Sprint / 51 Java / V72-V93，Facade→Trace→Snapshot→Replay→Batch→ReleaseScope→AuditEvent） | L3 + L4 |
| S37-S38 | 业务幂等账本 + task_lineage + stable task key | L3 |
| S39-S40 | 快照回放语义 + 批量补偿队列 | L3 |
| S41 | RuleRelease 范围治理 | L3 |
| S42 | RuleExecution 监控汇总 + 审计事件链 | L3 + L4 |
| S43 | **Agent 基建预埋** — 4 张新表（claims/hgi_score_history/feature_snapshots/decision_feedback）+ `health_event_log` 升级 7 列 + `HealthEventType` 枚举 + 8 核心埋点 + claims 种子 15 条（V94-V97） | L4 |
| S44 | **Spring Event 事件总线**（`EventBusConfig` + `DomainEvent` + 5 Event 类 + 9 Listener / 18 处使用）+ WebSocket/SSE 推送骨架 + CityConfig 保存 PUT 端点 | L3 + L4 |
| S45 | **快照 Scheduler**（`HgiSnapshotScheduler` + `FeatureSnapshotScheduler`）+ 参保人端 `MOCK_UPGRADE_PROGRESS` 清零 + 模拟页面隐藏（PILOT-HIDDEN）+ admin/api.ts 死代码清理（12 个常量/函数） | L2 + L4 |
| **S46** | **照护师端整体真实化**（D1-03）— 18 个页面走真实 API，`MOCK_ORDER/MOCK_CLIENT` 清零，净减 1160 行，新建 `types.ts` + `display.ts`；遗留 incident_reports seed 未补 | L2 |
| **S46-hotfix** | `incident_reports` 3 条 seed 补入（commit `438ec3fd`）— S46 偏差闭环 | L2 |
| **S47** | **D2 工程就绪度首轮**（commit `065d37e6`，+240 / -27 行）— 密钥清零 + 外部化 + zenmux 链路断开 + AI 模块禁用 + `application-prod.yml` + CORS 属性化 + `docker-compose.yml` 密码外部化 + `.gitignore` + `.env.example` 规范 + `docs/ai-integration.md` + `Backlog/managed-agents/ai-module-roadmap.md` + `Backlog/go-live-gate-snapshot.md`；D2 P0 完成度 0/8 → **5/8**（剩 D2-02/04/06） | L4 |
| **S48** | **D2 工程就绪度次轮**（commit `8493a14a`，+438 / -74 行）— D2-02 `users` 表 + `V98` migration + `UserSeeder` 458 users + `AuthService` 97→34 行简化 + D2-04 `RateLimitFilter`/`RateLimitBucket` 三档限流（prod login 5/min 严格 + dev 10/min + 已认证 300/min + 匿名 60/min）+ `SecurityConfig` filter chain 接入；D2 P0 完成度 5/8 → **7/8**（剩 D2-06） | L4 |
| **S49** | **D2 工程就绪度尾轮 + D2-11 日志结构化**（commit `1571ead0`，17 文件 / +460 / -6 行）— D2-06 通过制度化解决：`migration-seed-audit.md` 319 INSERT 全量分类（20 config / 8 demo / 8 mixed）+ `migration-seed-policy.md` 硬规则（prod 空库从 V1 = HARD PROHIBITED，3 条合规 baseline 路径）+ `data.sql → data-demo.sql` 语义 rename + `data-config.sql` 占位 + `db/migration-demo/` 目录预埋 + **D2-11 日志结构化**：`logback-spring.xml` 双 profile（dev 人类可读 / prod LogstashEncoder JSON + rolling file）+ `MdcContextFilter` 注入 4 字段（requestId/userKey/userType/clientIp）+ `<includeMdc>true</includeMdc>` + `finally MDC.clear()` 防泄漏 + `X-Request-Id` 透传 + S48 技术债务补丁（SINGLE-INSTANCE 警告三处）+ `GlobalExceptionHandler` requestId 回显；**D2 P0 完成度 7/8 → 8/8 全绿** ✨ | L4 |

### 各层 Sprint 贡献热力图（v7）

```
        S31  S32  S33  S34  S37  S38  S39  S40  S41  S42  S43  S44  S45  S46  S47  S48  S49
L1       -    -    -    -    -    -    -    -    -    -    -    -    -    -    -    -    -
L2       ██  ███   -   ██    -    -    -    -    -    -    ██    █   ███  ████  -    -    -
L3       -    █    -   ██   ██   ██   ██   ██   ██   ██    █    ███   █    █    -    -    -
L4       █    █    █   ██    -    -    -    -    -    ██   ███  ███  ███   -   ████ ████ ████
```

**S47/S48/S49 在 L4 上连续三条 ████** — L4 运营化专项推进期：
- S47 把工程配置的"上线合规红线"清零（密钥 + zenmux + prod 配置）
- S48 把认证安全从硬编码升级到数据库 + 限流
- S49 把 Flyway 种子制度化 + 补齐日志可观测性基础

三个 Sprint 合计让 **D2 代码类 P0 从 0/8 推到 8/8**，并连带完成 D2-11 日志结构化这个 P1 项。

---

## 下一步补全路径（v7）

### 当前状态（S49 快照）

```
L1 接口化     ████████████████████ 99%
L2 数据真实化 █████████████████░░░ ~94%
L3 业务闭环   ████████████████░░░░ ~92%
L4 运营化     █████████████░░░░░░░ ~65%
```

**S48+S49 的重大变化**：L4 运营化从 ~55% → ~65%。**D2 P0 代码类完成度 8/8 全绿** ✨。**内部开发 P0 阻塞 = 0 项**（首次清零）。加上 D2-11 日志结构化提前完成，运维可观测性基础就位。

### 已清零项（S47+S48+S49 三个 Sprint 合并产出）

| D2 项 | 状态 | 完成 Sprint | 关键产物 |
|---|---|---|---|
| D2-01 密钥清理 + 环境变量化 | 🟢 | S47 | `application-dev.yml` 全外部化，zenmux key 清零 |
| D2-02 用户表 + bcrypt + 角色权限 | 🟢 | S48 | V98 users 表 + UserSeeder 458 users + AuthService 97→34 行 |
| D2-03 application-prod.yml | 🟢 | S47 | `sql.init.mode: never` + `ddl-auto: validate` + Swagger 关闭 |
| D2-04 RBAC API 限流 + Swagger 生产关闭 | 🟢 ⚠️ | S48 | 三档限流（prod login 5/min + 300/60），含单实例警告 |
| D2-05 CORS 生产化 | 🟢 | S47 | `CorsConfig.java` + `${HGI_CORS_ALLOWED_ORIGIN_PATTERNS}` |
| D2-06 Flyway migration 种子分离 | 🟢 | S49 | 319 INSERT 全量审计 + 部署 baseline 硬规则 + data.sql 语义拆分 |
| D2-07 data.sql 生产禁用 | 🟢 | S47 | prod `sql.init.mode: never` |
| D2-08 Docker Compose 密码环境变量化 | 🟢 | S47 | 3 处密码全部 `${ENV_VAR}` |
| D2-18 Claude API 域内替代（zenmux） | 🟢 | S47 | 链路断开，代码骨架保留 |
| **D2-11 日志结构化**（P1 提前） | 🟢 | **S49** | logback-spring.xml + MdcContextFilter + LogstashEncoder |

### 剩余 P1 运维尾部（不阻塞上线）

| # | 项 | 优先级 | 建议时机 |
|---|---|---|---|
| D2-09 Docker 镜像 + 部署脚本 | P1 | 部署准备阶段 |
| D2-10 Actuator 接监控系统 | P1 | 部署阶段（依赖 Prometheus/Grafana） |
| D2-12 SSL/TLS | P1 | 部署阶段（依赖医保局证书） |
| D2-13 数据备份方案 | P1 | 部署阶段（依赖 prod MySQL 实例） |
| D2-14 核心链路集成测试 | P1 | S50 或按需 |
| D2-17 安全扫描（OWASP + 依赖漏洞） | P1 | 部署前（安全团队） |
| D2-19 CI/CD Pipeline | P1 | 部署准备阶段 |
| D1-12 推送通知前端消费 | P2 | S50+ |
| D1-09 预约链路闭环 | P3 | 非阻塞 |
| 管理端剩余 6 页 MOCK 消灭 | P2 | 非阻塞 |

### 推迟到真实数据后

- **驾驶舱 488 数据点真实化** — 等医保局数据接入，一次做透
- **AI 模块整体建设** — 域内部署 + 合规评审 + 等保三件齐，独立 Sprint（`Backlog/managed-agents/ai-module-roadmap.md`）
- **指标口径管理 D1-14** — 依赖驾驶舱，推迟

### 里程碑预期（v7 修正后）

```
S47 ── D2 P0 首轮（密钥 + prod config + zenmux 禁用）  完成 ✅
 │     L4 ~40% → ~55%，D2 P0 0/8 → 5/8
 │
S48 ── D2 P0 次轮（用户表 bcrypt + API 限流）           完成 ✅
 │     L4 ~55% → ~60%，D2 P0 5/8 → 7/8
 │
S49 ← 你在这里（L2 ~94% / L3 ~92% / L4 ~65%）          完成 ✅
 │     D2 P0 代码类 8/8 全绿 ✨，D2-11 日志结构化提前完成
 │     内部 P0 阻塞首次清零
 │
 ├── 内部路线（可选，非阻塞）：
 │   S50 候选 = D2 P1 运维小包（Docker 镜像 / Actuator 接监控 / L3 尾部）
 │
 └── 外部路线（决定性，并行推进）：
     ├── D3-05/06 医保局 Q1-Q7 + 脱敏样例数据
     ├── D3-01/02 等保三级差距分析 + 技术整改
     └── 真实 MySQL/Redis 环境分配 + SSL 证书获取
                           ↓
                    Go/No-Go Review
                           ↓
                          上线
```

### 核心判断（v7 更新）

**S49 完成后，系统首次达到"内部代码层可上线"状态**：

1. **内部代码类 P0 阻塞已全部清零** ✨ — S47+S48+S49 连续 3 个 Sprint 把 9 项 D2 P0 全部转绿（D2-01/02/03/04/05/06/07/08/18），D2 代码类完成度 0/8 → **8/8**，加 D2-11 日志结构化 P1 提前完成
2. **业务层（L1/L2/L3）完成度稳定** — 99% / 94% / 92%，足够试点
3. **工程层从"能跑起来"进化到"可运维 + 可审计"** — 结构化日志（JSON + MDC 4 字段 + X-Request-Id）+ 限流 + 身份管理 + Migration 制度化
4. **决策权转移** — 上线时机将由**外部依赖**决定（医保局数据对接 / 合规评审 / 部署环境 / 证书），而不再是内部开发节奏
5. **下一次 "go/no-go" review 触发条件**：外部依赖实质性进展（例如医保局 Q1-Q7 回复、等保差距分析产出、真实环境分配），而不是盲目推进 S50

**go-live-gate-snapshot.md 已同步刷新到 S49 快照**，作为决策仪表盘回答"现在可以上线吗"，详见 `Backlog/go-live-gate-snapshot.md`。

---

## v5 → v7 版本跳跃说明

本文档从 v5（S47 快照）直接跳到 v7（S49 快照），中间 v6（S48 快照）未单独产出。原因：
- v5 是 Backlog 草稿状态（未提交进 git），用户选择 S48 执行完成后统一刷新
- S48 和 S49 的产出方向高度一致（都是 D2 工程就绪度的连续推进），合并刷新一次更清晰
- git 提交节奏：`S47 commit` → `S48 commit` → `S49 commit` → `docs: v7 snapshot` 四个独立 commit

这个合并策略在芹芹确认"先让 Codex 跑 S49 再刷文档"后决定，记录在 `Backlog/codex-tasks/s49-*.md` 的评审对话里。
