# S26: 全量真实化 — 从可演示到可信

> **日期**: 2026-04-11 | **状态**: 计划中
> **类型**: 前端空态体系 + 后端种子 + 端点补全 + 标识体系
> **前置**: S25 完成
> **目标**: 消灭全部 HYBRID fallback，但"用户感觉不到 mock 被删了"

---

## Context

**核心定位**（芹芹审阅确认）：
> S26 不是"删 mock"，而是"系统从演示走向真实"的切换。
> 去 fallback = 暴露所有数据问题。必须同时补齐空态、标识和灰度机制。
> **成功标准：用户感觉不到 mock 被删了。**

**现状**（S25 后）：
- 医生端 / 照护师端：已 0 fallback
- 参保人端：8 处 `.catch(() => MOCK_*)`
- 管理端：~42 处 `.catch(() => MOCK_*)` + 5 处纯 `Promise.resolve(MOCK_*)`
- 参保人端组件层**没有使用 StateViews**（无空态保护）

**芹芹审阅修正（9 条，2026-04-11）**：

*第一轮（6条）：*
1. **空态体系**：每个去 fallback 的接口必须有 SUCCESS/EMPTY/ERROR 三态，不能 SUCCESS/CRASH 二态
2. **种子标识**：所有种子数据必须标记 `is_seed = true`，前端展示 `[演示数据]` 标签
3. **ProductOps/TaskValue**：标记"模拟聚合"，不假装是真实分析数据
4. **WeeklyReport**：后端 DTO 必须严格对齐前端结构，不只是减少数据量
5. **全局演示标识**：统一开关控制所有种子/模拟数据的标记
6. **拆两步**：S26-1 先上安全区 + 参保人，S26-2 再做管理端

*第二轮（3条）：*
7. **统一空态文案规范**：不同开发写不同文案（暂无数据/没有记录/空）→ 产品体验混乱 → 必须按端统一文案标准
8. **页面级数据可信度标识**：DemoTag 只解决"展示"不解决"误用" → 必须三级标识 REAL/SEED/SIMULATED → 页面角标（非条目标）→ 颜色区分（绿/蓝/灰）
9. **ProductOps = MOCK 2.0**：种子聚合 ≠ 真实分析 → 必须 `trustLevel: "LOW"` + 前端明确标记"模拟经营分析（非真实业务数据）"

**设计原则**：
- 去 fallback 前**必须先有空态兜底**
- 种子数据 ≠ 真实数据，必须可识别
- 无数据 ≠ 异常（EmptyView vs ErrorView 严格区分）
- 跨城市/运营分析等无真实数据源的模块**保留 mock + 标记**
- **空态文案统一**：同一端同一场景只有一种标准文案，防止"不专业"
- **页面级可信度**：用户看一眼角标就知道这个页面的数据能不能用于决策
- **MOCK 2.0 ≠ REAL**：结构真实不代表数据可信，必须显式标注

---

## 分两步执行

---

## S26-1: 安全区 + 参保人（先上）

### S26-1A: 前端空态体系补全 + 统一空态文案规范

> **先决条件**：在任何 fallback 被删除之前，确保所有受影响的组件有三态保护。

**已有基础**：`frontend/shared/StateViews.tsx` 提供 `LoadingView` / `ErrorView` / `EmptyView` / `StateContainer`。医生端 16 页 + 照护师端 11 页已使用。

#### 统一空态文案规范（产品级要求，全端一致）

> 不同开发写"暂无数据"/"没有记录"/"空"会导致产品体验混乱。**必须统一**。

**EmptyView 标准文案**（按端分类）：

| 端 | 场景 | EmptyView 文案 |
|---|---|---|
| **参保人端** | 健康数据 | "暂无健康数据" |
| | 权益记录 | "暂无权益记录" |
| | 保单/保障 | "暂无保障信息" |
| | 推荐服务 | "暂无推荐服务" |
| | 里程碑进度 | "暂无健康里程碑" |
| | 周报 | "暂无本周健康报告" |
| **医生端** | 患者列表 | "暂无患者数据" |
| | 任务/工单 | "暂无待办任务" |
| | 绩效数据 | "暂无绩效数据" |
| **照护师端** | 照护计划 | "暂无照护计划" |
| | 服务记录 | "暂无服务记录" |
| **管理端** | 通用列表 | "当前无数据（试点阶段）" |
| | 统计/图表 | "暂无统计数据（试点阶段）" |
| | 规则/配置 | "暂未配置" |

**ErrorView 标准文案**：统一格式 `"{XX}加载失败，请刷新重试"`（XX = 页面主题）

**LoadingView 标准文案**：统一格式 `"正在加载{XX}"`

**实现方式**：在 `frontend/shared/StateViews.tsx` 中新增 `EMPTY_MESSAGES` 常量导出，各页面引用而非自行拼写。

#### 参保人端需补空态的组件（当前 0 个使用 StateViews）

检查参保人端所有调用了即将去 fallback 的 API 的组件，逐个确保：
- 接口返回空数组/null → `EmptyView(EMPTY_MESSAGES.patient.xxx)`
- 接口抛错 → `ErrorView("XX加载失败，请刷新重试")`
- 接口加载中 → `LoadingView`

#### 管理端需补空态的页面

- 所有使用 MOCK fallback 的页面组件（`ScoringPage`、`IncentiveSystemPage`、`DiseaseQueuePage`、`LtcApplicationsPage`、`LtcDispatchPage`、`LtcAssessmentPage`、`LtcBenefitsPage` 等）
- 检查它们的数据加载逻辑，确保有 loading/error/empty 三态
- 管理端空态统一带"（试点阶段）"后缀，避免管理员以为系统故障

**改文件**：`frontend/shared/StateViews.tsx`（新增 EMPTY_MESSAGES）+ 受影响的参保人端组件 + 管理端页面组件

### S26-1B: 页面级数据可信度标识体系

> 解决的不只是"展示标记"，而是**防止用户混用不同可信度的数据做决策**。

#### 数据可信度三级（DATA LEVEL）

| 级别 | 代码 | 含义 | 颜色 | 页面角标文案 |
|---|---|---|---|---|
| **REAL** | `real` | 真实业务数据 | 绿色 `emerald` | `真实数据` |
| **SEED** | `seed` | 种子/演示数据 | 蓝色 `blue` | `试点数据` |
| **SIMULATED** | `simulated` | 模拟聚合（结构真实、数据模拟） | 灰色 `slate` | `模拟数据` |

#### 标记粒度：**页面级，不是条目级**

> 每条数据都标太密集，也不实用。**一个页面一个级别**，右上角固定角标。

**新建** `frontend/shared/DataLevelBadge.tsx`：

```typescript
export type DataLevel = 'real' | 'seed' | 'simulated';

const levelConfig: Record<DataLevel, { label: string; bg: string; text: string; border: string }> = {
  real:      { label: '真实数据', bg: 'bg-emerald-50', text: 'text-emerald-600', border: 'border-emerald-200' },
  seed:      { label: '试点数据', bg: 'bg-blue-50',    text: 'text-blue-600',    border: 'border-blue-200' },
  simulated: { label: '模拟数据', bg: 'bg-slate-100',  text: 'text-slate-500',   border: 'border-slate-200' },
};

// 页面级数据可信度角标 — 放在页面右上角
export function DataLevelBadge({ level }: { level: DataLevel }) {
  if (!isSeedMode()) return null; // 生产环境不显示任何标记
  const c = levelConfig[level];
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[10px] font-bold
      ${c.bg} ${c.text} ${c.border} border rounded-lg`}>
      {c.label}
    </span>
  );
}

// 模拟数据页面顶部警告条 — 用于 ProductOps / TaskValue 等页面
export function SimulatedDataBanner({ text = '模拟经营分析（非真实业务数据）' }: { text?: string }) {
  if (!isSeedMode()) return null;
  return (
    <div className="mx-4 mb-3 p-2 bg-slate-50 border border-slate-200 rounded-lg">
      <span className="text-xs text-slate-500 font-bold">{text}</span>
    </div>
  );
}

// 全局判断：当前是否种子/演示环境
export const isSeedMode = () =>
  import.meta.env.VITE_DATA_MODE !== 'production';
```

#### 各页面 DataLevel 分配

| 端 | 页面组 | DataLevel |
|---|---|---|
| **参保人端** | 健康画像、保障、推荐 | `real`（后端真实计算） |
| **参保人端** | 权益/积分 | `seed`（补种子后） |
| **医生端** | 全部页面 | `real`（已无 fallback） |
| **照护师端** | 全部页面 | `real`（已无 fallback） |
| **管理端** | CareGap / 团队 / 随访 / 参保人列表 | `real` |
| **管理端** | 险种产品 / 受众规则 / 专病手册 / 权益 | `seed` |
| **管理端** | Product Ops / Task Value | `simulated` |
| **管理端** | 跨城市运营中心 | `simulated`（保留 mock） |

#### Vite 配置

- `--mode shanghai` 的 `.env.shanghai` 加 `VITE_DATA_MODE=seed`
- 未来生产环境 `VITE_DATA_MODE=production` → 所有角标/警告条不显示

**使用方式**：
- 每个页面组件顶部：`<DataLevelBadge level="seed" />`（放在页面标题旁）
- ProductOps / TaskValue 页面额外加：`<SimulatedDataBanner />`

### S26-1C: 参保人端安全区 fallback 清理（3 处）

去掉种子数据充足的 3 处 fallback：

| API | 改法 |
|---|---|
| `getMyPolicies` | 去 `.catch(() => MOCK_HELD_POLICIES[key])`，页面组件加空态 |
| `getServiceRecommendations` | 去 `.catch(() => [])`（本身已是空数组降级） |
| `completePatientMilestoneStep` | 去 `.catch(() => {})`（让写操作错误冒泡） |

**改文件**：`frontend/api.ts` + 调用方组件

### S26-1D: 参保人端 5 处后端修复

| API | 问题 | 修复 |
|---|---|---|
| `getInsuranceRecs` | `RiskEvalController` 返回裸 List 无 ApiResponse 包装 → doFetch 解析失败 | 修复 Controller 加 `ApiResponse.ok()` 包装 |
| `getWeeklyReport` | 后端 `findAllByOrderByIdAsc()` 加载全部 15+ persona → 前端检测 members > 10 触发 mock 替换 | 修复后端只返回当前用户家庭成员 + DTO 对齐前端结构（补 `memberBreakdown` 字段） |
| `getContextualSummary` | 后端可用但 `scoreDelta` 是 TODO | 直接去 fallback，组件加空态兜底 |
| `getPatientMilestoneProgress` | 后端可用，种子只有 li_father/li_mother 有进度 | 直接去 fallback，其他 persona 返回空进度 → EmptyView |
| `getPatientBenefits` | `benefit_items` / `reward_strategies` 表无种子 | 补 data.sql 种子（3-5 条 benefit_grants） + 去 fallback |

**改文件**：
- `backend/.../risk/RiskEvalController.java` — 修复 ApiResponse 包装
- `backend/.../health/WeeklyReportService.java` — 修复家庭成员过滤 + DTO 对齐
- `backend/src/main/resources/data.sql` — 补 benefit_grants 种子
- `frontend/api.ts` — 去 5 处 fallback
- 参保人端调用方组件 — 补空态

### S26-1E: 照护师端 + 管理端安全区 fallback 清理（25 处）

去掉种子数据充足的 25 处 fallback（照护师 1 + 管理端 24）：

**照护师端**（1 处）：
- `getCaregiverCarePlan` — care_plans 已有种子

**管理端**（24 处）：
- `getPatients`、`getMedContracts`、`getMedChronic` — health_profiles 充足
- `getCareGapSummary`、`getCareGapInstances`、`getCareGapEngineInstances`、`getCareGapEngineSummary` — care_gap_instances 充足
- `getCareGapDefs`、`getCareGapDef`、`getCareGapProfiles` — care_gap_defs 充足
- `getAudienceTags`、`getPathwayTasks`、`getEnrollees`、`getResidentSettlements` — 各表充足
- `getDoctors`、`getPharmacists`、`getSupervisors`、`getCareWorkers`、`getTeamCompositions` — 团队表充足
- `getMedRules`、`getServiceRules`、`getLtcApplications`、`getLtcCaregivers`、`getMedKpi` — 各表充足

**关键**：每去一处 fallback，同时检查调用方页面组件是否有空态保护，没有就补上。

**改文件**：`frontend/caregiver/api.ts` + `frontend/admin/api.ts` + 受影响的管理端页面组件

---

## S26-2: 管理端真实化 + 标识体系上线（再上）

> **前置**：S26-1 验证通过（安全区无回归）

### S26-2A: 管理端补种子数据 + 去 fallback

| API 组 | 需补种子的表 | 行数估算 | 后端 Controller |
|---|---|---|---|
| **险种产品** | `insurance_products` + coverages | ~30 行（3 HGI + 4 商保 = 7 产品） | `InsuranceAdminController` ✅ |
| **受众规则** | `audience_rules` | ~10 行 | `InsuranceAdminController` ✅ |
| **权益/积分** | `benefit_grants` + `point_accounts` | ~10 行 | `AdminBenefitController` ✅ |
| **专病手册** | disease 相关表（benefit_items / reward_strategies / benefit_matrix） | ~40 行（HTN + DM 两病种） | `AdminDiseaseController` ✅ |
| **参保人详情** | 无需补表，检查后端 DTO 对齐前端 `MOCK_DETAIL` 结构 | 可能需要补字段 | `AdminEnrolleeController` ✅ |
| **仪表盘统计** | service-stats / payment-forecast 聚合已有，种子源表稍稀疏 | 补 ~10 行 doctor_settlements 多样性 | `AdminDashboardController` ✅ |

**种子数据规则**：
- 所有种子行加注释标记 `-- [SEED]`
- 种子数据按**演示最小集**，不追求 mock 全量
- 同时写 `data.sql`（H2）和 `V70__seed_insurance_benefit_data.sql`（Flyway/MySQL）

**改文件**：
- `backend/src/main/resources/data.sql`
- `backend/src/main/resources/db/migration/V70__seed_insurance_benefit_data.sql`（新建）
- `frontend/admin/api.ts` — 去对应 fallback
- 受影响的管理端页面组件 — 加空态 + DataLevelBadge(seed)

### S26-2B: 管理端补后端端点

#### ProductOps / TaskValue：定位为 MOCK 2.0（结构真实 + 数据模拟）

> **核心认知**：这些端点的数据来源仍是种子数据，不是真实业务流水。调 SQL 聚合种子表 ≠ 真实经营分析。
> **正确定位**：S26 阶段 = "演示用 BI"，不是"经营分析系统"。后续接入真实数据再升级为 REAL。

| API 组 | 端点 | 方案 |
|---|---|---|
| **Product Ops**（5 端点） | `/admin/product-ops/funnel`、`source-attribution`、`tag-matrix`、`revenue-trend`、`funnel-residents` | 新建 `ProductOpsController`，从已有表聚合（health_profiles + member_policies + hgi_scores），返回结构对齐前端 mock。**MOCK 2.0 定位** |
| **Task Value**（3 端点） | `/admin/task-value/scatter`、`claims-comparison`、`combination-effects` | 新建 `TaskValueController`，聚合 followup_tasks + doctor_settlements。**同 MOCK 2.0** |
| **家医工单** | 前端 `getMedWorkOrders` 用 `Promise.resolve(MOCK)` | 改调已有 `/admin/workorders` 端点 + 前端重构 |
| **续保工单** | 前端 `getRenewalWorkorders` 用 `Promise.resolve(MOCK)` | `AdminWorkOrderController` 扩展 renewal 查询方法 |

**ProductOps / TaskValue 后端返回结构**（必须包含 trustLevel）：
```json
{
  "code": 0,
  "data": { ... },
  "meta": {
    "dataSource": "simulated_aggregation",
    "trustLevel": "LOW",
    "note": "基于种子数据的模拟聚合，非真实业务数据"
  }
}
```

**前端处理规则**：
- 收到 `meta.dataSource === "simulated_aggregation"` 时：
  - 页面角标：`<DataLevelBadge level="simulated" />`
  - 页面顶部警告条：`<SimulatedDataBanner text="模拟经营分析（非真实业务数据）" />`
- `trustLevel: "LOW"` 意味着：**这些数据不能用于任何业务决策，只用于验证页面功能和交互流程**

**改文件**：
- `backend/.../admin/ProductOpsController.java`（新建）
- `backend/.../admin/TaskValueController.java`（新建）
- `backend/.../admin/AdminWorkOrderController.java`（扩展）
- `frontend/admin/api.ts`

### S26-2C: 跨城市运营中心 — 保留 mock + 统一标记

> 跨城市是未来功能。当前只有上海单城市，构造虚假多城市数据比保留 mock 更不诚实。

3 处 `Promise.resolve(MOCK_*)` 保留不动：
- `getCityProjects` → `MOCK_CITY_PROJECTS`
- `getCrossCityKpi` → `MOCK_CROSS_CITY_KPI`
- `getOperationalSnapshot` → `MOCK_OPERATIONAL_SNAPSHOTS`

**改动**：
1. 页面角标：`<DataLevelBadge level="simulated" />`
2. 页面顶部警告条：
```tsx
<SimulatedDataBanner text="跨城市数据为演示模式 · 当前仅上海试点有真实数据" />
```

**同样保留不动的**：
- `getUpgradeProgress` / `getPolicyDetail`（参保人端保险深层功能）
- `WcBenefitsPage`（WC 子系统无后端）

---

## 不做（明确排除）

| 项 | 原因 |
|---|---|
| 跨城市运营中心真实化 | 单城市试点，多城市数据是虚假的 |
| 种子数据做到 mock 同等规模 | 种子只需覆盖演示场景 |
| `getUpgradeProgress` / `getPolicyDetail` | 保险产品深层功能，S26 范围外 |
| `WcBenefitsPage` | WC 子系统无后端基础设施 |
| 生产环境数据迁移 | S26 只处理 H2 种子 + Flyway 种子 |

---

## 执行依赖关系

```
S26-1A (空态体系)  ──→ S26-1C (参保人安全区)
                   ──→ S26-1E (照护师+管理端安全区)
S26-1B (演示标识)  ──→ S26-2A (管理端种子标记)
S26-1D (参保人修复) ── 独立，可与 1C/1E 并行
        ↓ S26-1 验证通过
S26-2A (管理端种子)  ──→ S26-2B (管理端端点)
S26-2C (跨城市标记)  ── 独立
```

---

## 文件改动清单

### S26-1（先做）

| # | 任务 | 文件 | 改动 | 新/改 |
|---|---|---|---|---|
| 1 | S26-1A | `frontend/shared/StateViews.tsx` | 新增 EMPTY_MESSAGES 统一文案常量 | 改 |
| 2 | S26-1A | 参保人端受影响组件（多个） | 补三态 + 引用 EMPTY_MESSAGES | 改 |
| 3 | S26-1A | 管理端受影响页面（多个） | 补三态 + 管理端空态带"（试点阶段）" | 改 |
| 4 | S26-1B | `frontend/shared/DataLevelBadge.tsx` | 页面级数据可信度组件（REAL/SEED/SIMULATED）+ SimulatedDataBanner + isSeedMode() | 新建 |
| 5 | S26-1B | `.env.shanghai` | 加 `VITE_DATA_MODE=seed` | 改 |
| 6 | S26-1C | `frontend/api.ts` | 去 3 处安全 fallback | 改 |
| 7 | S26-1D | `RiskEvalController.java` | 修复 ApiResponse 包装 | 改 |
| 8 | S26-1D | `WeeklyReportService.java` | 修复家庭成员过滤 + DTO 对齐 | 改 |
| 9 | S26-1D | `data.sql` | 补 benefit_grants 种子 | 改 |
| 10 | S26-1D | `frontend/api.ts` | 去 5 处参保人 fallback | 改（同 #6） |
| 11 | S26-1E | `frontend/caregiver/api.ts` | 去 1 处 fallback | 改 |
| 12 | S26-1E | `frontend/admin/api.ts` | 去 24 处安全 fallback | 改 |

### S26-2（再做）

| # | 任务 | 文件 | 改动 | 新/改 |
|---|---|---|---|---|
| 13 | S26-2A | `data.sql` | 补 insurance_products / audience_rules / disease 相关种子 | 改 |
| 14 | S26-2A | `V70__seed_insurance_benefit_data.sql` | Flyway 种子 | 新建 |
| 15 | S26-2A | `frontend/admin/api.ts` | 去对应 fallback + 加 DataLevelBadge | 改 |
| 16 | S26-2B | `ProductOpsController.java` | 5 个聚合端点 + meta.dataSource + trustLevel:LOW | 新建 |
| 17 | S26-2B | `TaskValueController.java` | 3 个聚合端点 + meta.dataSource + trustLevel:LOW | 新建 |
| 18 | S26-2B | `AdminWorkOrderController.java` | 扩展 renewal 查询 | 改 |
| 19 | S26-2B | `frontend/admin/api.ts` | getMedWorkOrders 改调真实端点 | 改（同 #15） |
| 20 | S26-2B | 管理端 ProductOps / TaskValue 页面组件 | 加 SimulatedDataBanner + DataLevelBadge(simulated) | 改 |
| 21 | S26-2C | 运营中心页面组件 | 加跨城市演示标记 + DataLevelBadge(simulated) | 改 |

---

## 预期效果

| 指标 | S25 后 | S26-1 后 | S26-2 后 |
|---|---|---|---|
| HYBRID（有 fallback） | 65 处 | **~33 处** | **~5 处**（跨城市 3 + 升级/保单 2） |
| 纯 MOCK（无 API） | 1 处 | 1 处 | **1 处**（WcBenefitsPage） |
| REAL（无 fallback） | ~90 处 | **~122 处** | **~150 处** |
| 空态覆盖率 | 医生+照护师 | + **参保人 + 管理端安全区** | + **管理端全量** |
| 空态文案规范 | 各端自由文案 | **EMPTY_MESSAGES 统一文案** | 全覆盖 |
| 数据可信度标识 | 无 | **DataLevelBadge + isSeedMode()** | + **SIMULATED 角标 + SimulatedDataBanner** |
| 用户可区分数据级别 | ❌ | ✅ REAL vs SEED | ✅ + SIMULATED（MOCK 2.0）|

---

## 验证

### S26-1 验证

```bash
# 1. 编译
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q

# 2. 启动 H2
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 8

# 3. 前端 build 回归
cd /Users/qq.huang/COPY-practice/frontend && npx vite build --mode shanghai

# 4. 四端登录回归
cd /Users/qq.huang/COPY-practice
for CRED in '{"phone":"13900139000","password":"admin123"}' \
            '{"phone":"13700137000","password":"doctor123"}' \
            '{"phone":"13600136000","password":"care123"}' \
            '{"phone":"13800138000","password":"demo123"}'; do
  echo "--- Login: $CRED ---"
  curl -s http://localhost:8080/api/v1/auth/login \
    -H 'Content-Type: application/json' -d "$CRED" | python3 -c "
import sys,json; d=json.load(sys.stdin).get('data',{}); print('name:', d.get('name'), '| role:', d.get('role'))
"
done

# 5. 验证参保人端修复
PAT_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13800138000","password":"demo123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

# 5a. insuranceRecs 返回 ApiResponse 格式（不再 500）
curl -s "http://localhost:8080/api/v1/health/li_mother/insurance-recs" \
  -H "Authorization: Bearer $PAT_TOKEN" | python3 -c "
import sys,json; d=json.load(sys.stdin); print('code:', d.get('code'), 'has_data:', d.get('data') is not None)
"

# 5b. weeklyReport 只返回家庭成员（≤5人）
curl -s "http://localhost:8080/api/v1/health/li_main/weekly-report" \
  -H "Authorization: Bearer $PAT_TOKEN" | python3 -c "
import sys,json; d=json.load(sys.stdin).get('data', {})
print('members:', len(d.get('members', [])))
"

# 6. 验证管理端安全区不白屏
ADMIN_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

# 6a. patients 返回数据
curl -s "http://localhost:8080/api/v1/admin/patients" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; data=json.load(sys.stdin).get('data', []); print('patients:', len(data))
"

# 6b. caregap defs 返回数据
curl -s "http://localhost:8080/api/v1/admin/caregap/defs" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; data=json.load(sys.stdin).get('data', []); print('gap defs:', len(data))
"

# 7. Grep 确认 fallback 减少
cd /Users/qq.huang/COPY-practice/frontend
echo "--- .catch MOCK count ---"
grep -r '\.catch.*MOCK\|Promise\.resolve.*MOCK' api.ts caregiver/api.ts admin/api.ts 2>/dev/null | wc -l
```

### S26-2 验证（S26-1 通过后再跑）

```bash
# 补充验证种子数据
ADMIN_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

# 险种产品
curl -s "http://localhost:8080/api/v1/admin/insurance/products" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; data=json.load(sys.stdin).get('data', [])
print('insurance products:', len(data))
"

# 受众规则
curl -s "http://localhost:8080/api/v1/admin/insurance/rules" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; data=json.load(sys.stdin).get('data', [])
print('audience rules:', len(data))
"

# 专病规则手册
curl -s "http://localhost:8080/api/v1/admin/disease/rulebooks" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; data=json.load(sys.stdin).get('data', [])
print('disease rulebooks:', len(data))
for r in data[:3]:
    print(f\"  {r.get('diseaseCode')}: benefits={len(r.get('benefitItems',[]))}\")
"

# Product Ops 新端点
curl -s "http://localhost:8080/api/v1/admin/product-ops/funnel" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; d=json.load(sys.stdin)
print('code:', d.get('code'), 'dataSource:', d.get('meta',{}).get('dataSource'))
"

# 最终 fallback 计数
cd /Users/qq.huang/COPY-practice/frontend
echo "--- Final .catch MOCK + Promise.resolve(MOCK) count ---"
grep -rc '\.catch.*MOCK\|Promise\.resolve.*MOCK' api.ts caregiver/api.ts admin/api.ts 2>/dev/null
```

### Walk-through（芹芹人工验证）

#### S26-1

| # | 检查项 | 预期 |
|---|---|---|
| 1 | 参保人端首页 summary 正常显示 | 真实数据或空态提示，不白屏 |
| 2 | 参保人端 insuranceRecs 不报错 | 推荐列表或空态 |
| 3 | 参保人端 weeklyReport 只显示家庭成员 | ≤5 人，不触发 mock 替换 |
| 4 | 管理端 CareGap 页正常 | 种子数据正常展示 |
| 5 | 管理端团队管理页正常 | 3 医生 + 1 照护师正常 |
| 6 | 管理端随访监控页正常 | 种子任务数据正常 |
| 7 | 医生端/照护师端无回归 | 已无 fallback，不受影响 |

#### S26-2

| # | 检查项 | 预期 |
|---|---|---|
| 1 | 管理端险种产品页有数据 | 7 个产品 + 蓝色角标 `试点数据` |
| 2 | 管理端受众规则页有数据 | 10 条规则 + 蓝色角标 `试点数据` |
| 3 | 管理端专病手册页有数据 | HTN + DM 两病种 + 蓝色角标 `试点数据` |
| 4 | 管理端 Product Ops 有数据 | 聚合图表 + 灰色角标 `模拟数据` + 顶部警告条 `模拟经营分析（非真实业务数据）` |
| 5 | 管理端跨城市页标记清晰 | 灰色角标 `模拟数据` + `跨城市数据为演示模式 · 当前仅上海试点有真实数据` |
| 6 | 无数据场景不白屏 | EmptyView("当前无数据（试点阶段）") 而非崩溃 |
| 7 | 真实数据页面有绿色角标 | CareGap/团队等页面：绿色 `真实数据` |
| 8 | 三种颜色角标不混淆 | 绿（真实）/蓝（种子）/灰（模拟）三色一眼可辨 |
| 9 | 种子环境标识生效 | `isSeedMode() === true` → 所有角标可见 |
