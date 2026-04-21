# S36: 管理端 MOCK 常量清除 — 分批消灭假数据

> **日期**: 2026-04-12 | **前置**: S32（抽屉/子面板真实化已完成）
> **目标**: 清除管理端残留的 MOCK_ 常量，分死代码删除 → seed 页面接 API → api.ts 内部常量逐步清理三阶段推进。
> **原则**: simulated 页面不动；seed 页面优先接已有 API；无后端 API 的标注"暂无数据"。

---

## 现状盘点（基于代码实查 2026-04-12）

### api.ts 中 46 个 MOCK_* 常量

| # | 常量名 | 行号 | 导出？ | 被页面引用？ | 状态 |
|---|---|---|---|---|---|
| 1 | `MOCK_PATIENTS` | 141 | 否 | 否 | api 内部 fallback |
| 2 | `MOCK_COMMERCIAL_PRODUCTS` | 678 | 否 | 否 | api 内部 fallback |
| 3 | `MOCK_LTC_CAREGIVERS` | 750 | 否 | 否 | api 内部 fallback |
| 4 | `MOCK_INSURANCE_PRODUCTS` | 1028 | 否 | 否 | api 内部 fallback |
| 5 | `MOCK_AUDIENCE_RULES` | 1644 | 否 | 否 | api 内部 fallback |
| 6 | `MOCK_AUDIENCE_TAGS` | 1750 | 否 | 否 | api 内部 fallback |
| 7 | `MOCK_PATHWAY_TASKS` | 2086 | 是 | 否 | 无外部引用，去 export |
| 8 | `MOCK_SERVICE_STATS` | 2170 | 否 | 否 | api 内部 fallback |
| 9 | `MOCK_PAYMENT_FORECAST` | 2202 | 否 | 否 | api 内部 fallback |
| 10 | `MOCK_DOCTORS` | 2241 | 否 | 否 | api 内部 fallback |
| 11 | `MOCK_MED_CONTRACTS` | 2371 | 否 | 否 | api 内部 fallback |
| 12 | `MOCK_MED_CHRONIC` | 2391 | 否 | 否 | api 内部 fallback |
| 13 | `MOCK_MED_WORKORDERS` | 2411 | 否 | 否 | api 内部 fallback |
| 14 | `MOCK_CAREGAP_INSTANCES` | 2432 | 否 | 否 | api 内部 fallback |
| 15 | `MOCK_CAREGAP_SUMMARY` | 2442 | 否 | 否 | api 内部 fallback |
| 16 | `MOCK_MED_KPI` | 2449 | 否 | 否 | api 内部 fallback |
| 17 | `MOCK_MED_RULES` | 2455 | 否 | 否 | api 内部 fallback |
| 18 | `MOCK_ENROLLEES` | 2738 | 否 | 否 | api 内部 fallback |
| 19 | `MOCK_DETAIL_LI_MOTHER` | 2790 | 否 | 否 | api 内部 fallback |
| 20 | `MOCK_DETAIL` | 2978 | 否 | 否 | api 内部 fallback |
| 21 | `MOCK_CITY_PROJECTS` | 3131 | 是 | 否 | 无外部引用，去 export |
| 22 | `MOCK_CROSS_CITY_KPI` | 3162 | 否 | 否 | api 内部 fallback |
| 23 | `MOCK_OPERATIONAL_SNAPSHOTS` | 3175 | 否 | 否 | api 内部 fallback |
| 24 | `MOCK_CAREGAP_DEFS` | 3295 | 否 | 否 | api 内部 fallback |
| 25 | `MOCK_CAREGAP_PROFILES` | 3446 | 否 | 否 | api 内部 fallback |
| 26 | `MOCK_CAREGAP_ENGINE_INSTANCES` | 3453 | 否 | 否 | api 内部 fallback |
| 27 | `MOCK_CAREGAP_ENGINE_SUMMARY` | 3518 | 否 | 否 | api 内部 fallback |
| 28 | `MOCK_FUNNEL` | 3729 | 否 | 否 | api 内部 fallback |
| 29 | `MOCK_SOURCE_ATTRIBUTION` | 3736 | 否 | 否 | api 内部 fallback |
| 30 | `MOCK_TAG_CONVERSION` | 3743 | 否 | 否 | api 内部 fallback |
| 31 | `MOCK_REVENUE_TREND` | 3758 | 否 | 否 | api 内部 fallback |
| 32 | `MOCK_FUNNEL_RESIDENTS` | 3767 | 否 | 否 | api 内部 fallback |
| 33 | `MOCK_SCATTER` | 3775 | 否 | 否 | api 内部 fallback |
| 34 | `MOCK_CLAIMS_COMPARISON` | 3791 | 否 | 否 | api 内部 fallback |
| 35 | `MOCK_COMBINATION_EFFECTS` | 3800 | 否 | 否 | api 内部 fallback |
| 36 | `MOCK_PHARMACISTS` | 3904 | 否 | 否 | api 内部 fallback |
| 37 | `MOCK_SUPERVISORS` | 3913 | 否 | 否 | api 内部 fallback |
| 38 | `MOCK_CARE_WORKERS` | 3920 | 否 | 否 | api 内部 fallback |
| 39 | `MOCK_TEAM_COMPOSITIONS` | 3929 | 否 | 否 | api 内部 fallback |
| 40 | `MOCK_SERVICE_RULES` | 4073 | 否 | 否 | api 内部 fallback |
| 41 | `MOCK_APPOINTMENTS_ENRICHED` | 4151 | 否 | 否 | api 内部 fallback |
| 42 | `MOCK_DISEASE_RULEBOOKS` | 4316 | 是 | 否 | 无外部引用，去 export |
| 43 | `MOCK_GRANTS` | 6023 | 否 | 否 | api 内部 fallback |
| 44 | `MOCK_ACCOUNTS` | 6032 | 否 | 否 | api 内部 fallback |
| 45 | `MOCK_CARE_PACKAGES` | 6098 | 是 | LtcServiceItemsPage | 唯一被页面 import 的 |
| 46 | `MOCK_RENEWAL_WORKORDERS` | 6746 | 是 | 否 | 无外部引用，去 export |

### 页面内 MOCK_ 常量（定义在页面文件中，非 api.ts）

| 常量 | 页面文件 | 用法 | PAGE_LEVELS |
|---|---|---|---|
| `MOCK_RULES` | PaymentLedgerPage.tsx:27 | useState 初始化 | `seed` |
| `MOCK_CAREGAP_PERF` | PaymentLedgerPage.tsx:33 | 直接渲染，无 API | `seed` |
| `MOCK_APPS` | LtcApplicationsPage.tsx:27 | **死代码**（已用 []） | `seed` |
| `MOCK_DATA` | AppointmentsPage.tsx:54 | useState + .catch fallback | `seed` |
| `MOCK_TASKS` | LtcAssessmentPage.tsx:98 | **死代码**（已用 []） | `real` |
| `MOCK_PATIENTS` | MilestoneTrackerPage.tsx:73 | ?? fallback | 未标注 |
| `MOCK_VERSIONS` | MedRulesPage.tsx:113 | 直接渲染，无 API | `seed` |
| `MOCK_AFFECTED_RESIDENTS` | MedRulesPage.tsx:194 | 直接渲染，无 API | `seed` |
| `MOCK_BENEFITS` | wc/WcBenefitsPage.tsx:27 | useState 初始化 | **`simulated`** |
| `MOCK_SYNC_LOGS` | CityConfigPage.tsx:77 | 直接渲染，无 API | `seed` |

---

## 执行计划

### 第一阶段：死代码删除（零风险）

| # | 文件 | 改动 | 说明 |
|---|---|---|---|
| 1 | `LtcAssessmentPage.tsx` | 删除 L98-569 的 `MOCK_TASKS` 常量定义（~470行） | 已确认无引用（仅出现在注释中） |
| 2 | `LtcApplicationsPage.tsx` | 删除 L27 的 `MOCK_APPS` 常量定义 | state 已用 `useState([])` |
| 3 | `frontend/admin/api.ts` | 4 处 `export const MOCK_*` 去掉 `export` 关键字 | MOCK_PATHWAY_TASKS(L2086), MOCK_CITY_PROJECTS(L3131), MOCK_DISEASE_RULEBOOKS(L4316), MOCK_RENEWAL_WORKORDERS(L6746) — 无外部消费者 |

### 第二阶段：seed 页面接 API

> 以下页面 PAGE_LEVELS 标为 `seed`，应该有后端 API 可接。如无 API，改为 `useState([])` + EmptyView。

| # | 页面 | 当前 MOCK 用法 | 改动 |
|---|---|---|---|
| 4 | `PaymentLedgerPage.tsx` | `MOCK_RULES` useState + `MOCK_CAREGAP_PERF` 直接渲染 | 检查是否有 `/admin/payment/*` API；有则接入；无则 useState([]) + EmptyView |
| 5 | `MedRulesPage.tsx` | `MOCK_VERSIONS` + `MOCK_AFFECTED_RESIDENTS` 直接渲染 | 检查是否有规则版本 API；有则接入；无则 EmptyView("暂无版本数据") |
| 6 | `CityConfigPage.tsx` | `MOCK_SYNC_LOGS` 直接渲染 | 同步日志无后端 API → EmptyView("暂无同步记录") |
| 7 | `AppointmentsPage.tsx` | `MOCK_DATA` useState + .catch fallback | 已有 API 调用，只需：useState([]) 替换 useState(MOCK_DATA)；.catch 改为 .catch(() => []) |
| 8 | `LtcServiceItemsPage.tsx` | 导入 `MOCK_CARE_PACKAGES` 直接渲染 | 检查是否有 `/admin/ltc/care-packages` API；有则接入；无则 EmptyView |
| 9 | `MilestoneTrackerPage.tsx` | `MOCK_PATIENTS` ?? fallback | 已有 API，改为：去掉 ?? MOCK_PATIENTS，API 空时返回 [] |

### 第三阶段：api.ts 内部 fallback 清理

> 41 个非导出常量作为 fetcher 函数的 `.catch` fallback 返回。清理策略：
> - 对应后端 API 已稳定的 → `.catch(() => [])` 替换 `.catch(() => MOCK_*)` → 删除常量
> - 对应后端 API 不存在的 → 保留 fallback（标为 simulated/seed）
> - 逐批清理，每批验证 `npx vite build` 零错误

**本 Sprint 不做第三阶段**（工作量大，需逐个确认 API 状态）。仅做第一、二阶段。

### 不做

| 项 | 原因 |
|---|---|
| `wc/WcBenefitsPage.tsx` MOCK_BENEFITS | PAGE_LEVELS = simulated，工伤模块暂不处理 |
| Dashboard 488 数据点 | 需完整 AdminStatsService 聚合，单独规划 |
| api.ts 41 个内部 fallback | 第三阶段，需逐个确认后端 API 就绪 |

---

## 依赖关系

```
第一阶段（独立，纯删除）：
  #1 LtcAssessmentPage 死代码 ── 独立
  #2 LtcApplicationsPage 死代码 ── 独立
  #3 api.ts 去 export ── 独立

第二阶段（可并行，但建议逐页）：
  #4 PaymentLedgerPage ── 独立
  #5 MedRulesPage ── 独立
  #6 CityConfigPage ── 独立
  #7 AppointmentsPage ── 独立
  #8 LtcServiceItemsPage ── 独立（需确认 MOCK_CARE_PACKAGES 的 api.ts export 在 #3 后处理）
  #9 MilestoneTrackerPage ── 独立
```

---

## 关键文件

```
frontend/admin/api.ts                              — #3 去 export + 第三阶段
frontend/admin/pages/LtcAssessmentPage.tsx          — #1 删 470 行死代码
frontend/admin/pages/LtcApplicationsPage.tsx        — #2 删死代码
frontend/admin/pages/PaymentLedgerPage.tsx           — #4
frontend/admin/pages/MedRulesPage.tsx                — #5
frontend/admin/pages/CityConfigPage.tsx              — #6
frontend/admin/pages/AppointmentsPage.tsx            — #7
frontend/admin/pages/LtcServiceItemsPage.tsx         — #8
frontend/admin/pages/MilestoneTrackerPage.tsx        — #9
frontend/shared/StateViews.tsx                       — EmptyView 组件（已有，直接用）
```

---

## 验证

```bash
# 前端构建（最关键 — 0 errors）
cd frontend && npx vite build --mode shanghai

# 无 TypeScript 类型错误
npx tsc --noEmit

# grep 确认死代码已删
grep -n "MOCK_TASKS" frontend/admin/pages/LtcAssessmentPage.tsx  # 应无结果
grep -n "MOCK_APPS" frontend/admin/pages/LtcApplicationsPage.tsx  # 应无结果

# grep 确认 export 已移除
grep -n "export const MOCK_PATHWAY_TASKS" frontend/admin/api.ts   # 应无结果
grep -n "export const MOCK_CITY_PROJECTS" frontend/admin/api.ts   # 应无结果

# 回归测试
python3 Backlog/test-harness/s29_smoke_test.py
```

### Walk-through

| # | 检查项 | 预期 |
|---|---|---|
| 1 | `npx vite build --mode shanghai` | 0 errors |
| 2 | LtcAssessmentPage 正常加载 | 无白屏，API 数据正常展示 |
| 3 | LtcApplicationsPage 正常加载 | 无白屏 |
| 4 | PaymentLedgerPage | 无 MOCK 数据闪现；有 API 的显示真数据，无 API 的显示 EmptyView |
| 5 | MedRulesPage | 版本区/影响居民区 → EmptyView 或真数据 |
| 6 | CityConfigPage 同步日志 | EmptyView("暂无同步记录") |
| 7 | AppointmentsPage | API 失败时不显示假数据 |
| 8 | LtcServiceItemsPage | 服务包区真数据或 EmptyView |
| 9 | MilestoneTrackerPage | 无 ?? fallback 到假数据 |

---

## 完成标准

- [ ] 死代码 MOCK_TASKS (470行) + MOCK_APPS 已删除
- [ ] api.ts 4 个无引用 export 已移除
- [ ] 6 个 seed 页面不再用 MOCK_ 作为 useState 初始值或直接渲染
- [ ] `npx vite build --mode shanghai` 零错误
- [ ] 无页面白屏
