# S46: 照护师端 D1-03 真实化（mock → 真实 API）

> **日期**: 2026-04-12 | **状态**: 待执行
> **类型**: 前端真实化改造（中风险，单端多页面）
> **前置**: S43 完成（Agent 基建 + 埋点）、S44 完成（事件总线）、S45 完成（快照 + mock 清理）
> **对应台账**: D1-03（照护师端 ~54 处假数据系统性真实化）
> **目标**: 把 caregiver 端所有"MOCK 作数据源"的页面切到真实后端 API；保留类型安全；不补新功能
> **核心原则**: 后端数据与 API 已就位（实查确认），不改后端业务语义；前端改造分 4 类模式按性质处理

## ⚠️ 本期性质声明（质变节点）

S46 不是一个普通的清理 Sprint。之前的 S37~S45 都在改后端引擎 / 审计 / 事件 / 数据底座，**用户侧完全看不到**。S46 是第一次**把真实数据直接暴露给一线使用者（照护师）**，系统从"演示态"跨入"现实态"，风险等级高于前 9 个 Sprint。

这意味着任何一个"看起来像 bug 但其实是真实数据稀疏"的问题，都会被照护师误判为系统故障。所以本期有 3 条**全局硬约束**（适用于每一个改动的页面，不只是"风险清单"里提到的）。

---

## 🔒 全局硬约束（3 条，每页都必须遵守）

### 约束 1：ID 体系统一 — 禁止 mock 字符串 id 渗入真实流程

**问题**：MOCK_ORDERS 使用 `'o1' / 'o2' / 'o3'` 字符串 id，真实 API 使用 `home_visit_records.id`（数字）和 `patientKey`（如 `li_father`）。如果 P01 传 mock id 给 P03，P03 调 `getVisitDetail('o1')` 必然 404。

**规则**：

1. **路由参数层**：页面之间跳转只允许传两类 id
   - 数字 id（`visitId: number`）— 对应 `home_visit_records.id`
   - persona key（`patientKey: string`，如 `li_father`）— 对应 `care_plans.patient_key`
   - **禁止**出现 `'o1'`、`'c1'`、`'i1'` 这类 mock 字符串 id
2. **API 请求层**：调用 `getVisitDetail(id)` 等方法时，`id` 必须是 number 类型，TypeScript 必须通过
3. **类型守卫**：在 `types.ts` 里给 `OrderDisplay.id` 明确定义为 `number`，不是 `string | number` 这种宽松类型
4. **落地验证**：S46-F 手动测试环节，点击每一条跳转链路（P01→P03→P04→P06→P07）至少 10 次，覆盖真实 visit id 的 3 条 today + 3 条历史，无 404 / 无类型报错

**为什么这是最高优先级**：这是本期**最容易引入断链 bug 的技术风险**，memory 经验 #9（跨页面传参 id 不匹配断链）直接命中。

---

### 约束 2：三态规范 — 每个页面必须显式处理 loading / empty / error

**问题**：照护师看到一个空白页面时无法区分"我没有工单"还是"系统坏了"。如果某页面在 API 错误时直接白屏或显示 undefined，试点第一天就会变成 P0 事故。

**规则**：每个被本期改动的页面，**必须**在 render 层处理 3 种状态，不能省略：

| 状态 | 触发 | 展示 |
|---|---|---|
| **loading** | API 请求进行中 | 骨架屏或 `StateContainer loading` |
| **empty** | API 成功，返回空数组 / null | 明确文案："暂无今日工单" / "本次访问未配置服务项目" / "暂无服务对象" |
| **error** | API 失败（HTTP 非 2xx / 超时 / 解析失败） | 明确文案："加载失败，请下拉刷新" + 重试按钮 |

**关键**：**empty 和 error 文案必须不同**，否则运营无法区分"真实数据稀疏"和"系统故障"。

**复用资源**：项目已有 `frontend/shared/StateViews` 下的 `StateContainer` + `EMPTY_MESSAGES`（P01_TodayTab 已使用），本期所有改动页面必须复用这一组件，不能自己写空状态。

**验收**：A 档强制项 — 所有改动页面 grep 必须能找到 `StateContainer` 或等价三态处理。

---

### 约束 3：空值用 "—" 占位符，禁止 mock 字段 fallback

**问题**：C 类页面当前用 `visitDetail.patientName ?? MOCK_ORDER.clientName` 这种模式，真实数据字段缺失时会展示 MOCK 的"王奶奶"。这是最隐蔽的"假数据伪装真实数据"。

**规则**：

1. **禁止** `?? MOCK_ORDER.any_field` 模式（全局 grep 后必须为 0）
2. 字符串类字段（姓名、地址、备注等）空值显示为 `"—"`（em dash）
3. 数字类字段（年龄、次数等）空值显示为 `"—"`，**不是** `0`（因为 0 有业务含义）
4. 数组类字段（riskTags、items 等）空值按约束 2 处理（empty 状态组件）
5. 如果某字段真的不能为空（比如 `visit.id`），出现 null 时抛异常而非展示"—"，让错误在 log 里暴露

---

## 现状盘点（已交叉验证 data.sql + 后端 Controller + 前端代码）

### 后端数据层：基本齐全，1 处空洞

| 表 | 实际 seed | 来源 | 影响 |
|---|---|---|---|
| `caregiver_profiles` | 1 条（cg_main/陈慧敏/13600136000） | data.sql L5891 | 登录 + P14/P15 ✅ |
| `care_plans` | 2 条（li_father L5 + li_mother L3） | data.sql L5595 | P12/P13 ✅ |
| `care_plan_actions` | 7 条（4 li_father + 3 li_mother） | data.sql L5601 | P03/P06-P08c ✅ |
| `home_visit_records` | 6 条（3 今日 scheduled + 3 历史 completed） | data.sql L5612 | P01/P02/P03/P04/P05 ✅ |
| `ltc_service_items` | 14 条（S001~S022 全套） | data.sql L5636 | 服务项目菜单 ✅ |
| `ltc_sop_templates` | 7 条（SOP_S004/005/006/013/014/015/020） | data.sql L5654 | SOP 步骤展示 ✅ |
| `visit_action_execution` | 3 条（昨日 li_father 完成的履约） | data.sql L5744 | P06-P08c ✅ |
| `ltc_caregiver_kpi` | 2 条（cg_main 2026-04 settled + pending） | data.sql L6122 | P15 ✅ |
| **`incident_reports`** | **0 条** | — | **P11 本期需补** |

### 后端 API：全部就位

`CaregiverController.java` 已实现的端点（实查 L71~L298）：
- `GET /caregiver/visits` — 今日工单列表
- `GET /caregiver/visits/week` — 本周工单列表
- `GET /caregiver/visits/{id}` — 工单详情
- `POST /caregiver/visits/{id}/executions` — 开始履约
- `PATCH /caregiver/executions/{id}/complete` — 完成履约
- `POST /caregiver/visits/{id}/executions/skip` — 跳过履约
- `PATCH /caregiver/visits/{id}/checkin` — 签到
- `PATCH /caregiver/visits/{id}/complete` — 工单完成
- `POST /caregiver/incidents` — 事件上报
- `GET /caregiver/clients` — 服务对象列表
- `GET /caregiver/me` — 个人中心 + KPI

### 前端 caregiver/api.ts：零 mock，全真实

`frontend/caregiver/api.ts` 291 行，所有函数都走 `caregiverRequest()`，无任何 mock 导出。

### 前端 page 文件 mock 使用（4 类模式，按改造成本排序）

本期盘点结论和 memory `feedback_frontend-mock-usage-patterns.md` 的 4 类模式一致：

| 类 | 模式 | 页面 | 改造动作 |
|---|---|---|---|
| **A** | MOCK 作 typeof 类型参考，已走真实 API | P01_TodayTab, P02_OrderList | 死代码清理：提类型到 types.ts，删 MOCK_X 常量 |
| **B** | MOCK 作实际数据源（`setOrder(MOCK_ORDERS.find(...))`） | P03_OrderDetail, P04_CheckIn, P05_ClientVerify, P13_ClientProfile | 必须切 API：改用 `getVisitDetail` / `getCaregiverClients` |
| **C** | 混合 — API 为主 + MOCK 字段 fallback（`?? MOCK_ORDER.field`） | P07_ServiceItemLife, P08_ServiceItemClinical, P08b/c, P12_ClientList | 逐字段清理 + 加空状态 |
| **D** | **隐式兜底 — API 返回空时静默回退 mock**（最危险） | P06_ServiceControl L235 `items: apiItems.length > 0 ? apiItems : MOCK_ORDER.items` | 改成空状态组件，**禁止 mock 兜底** |
| **E** | 无 mock，已真实化 | P09_CheckOut, P10_OrderComplete, P11_IncidentReport, P14_MeHome, P15_Performance, VisitListPage, VisitDetailPage | 本期不动 |

**⚠️ 重要发现**：P06 的 D 类"隐式兜底"违反 memory `feedback_mock-fallback-pattern.md` 的约定（fallback 应兜底空数组而非 mock 数据）。如果试点时真实数据稀疏，这行会静默展示假数据，无人能发现 — 必须本期修复。

---

## 执行计划（7 步）

**执行顺序原则**：先打通真实数据链路（B1 提类型 → C 切 API → D 修 bug → E 清字段），最后再删 P01/P02 死代码（B2）+ 构建验证（F）。**B1 必须在 C/D/E 之前完成**，因为这些类型被后续页面引用。

顺序：`A → B1 → C → D → E → B2 → F`

### S46-A: 前置数据巡检 + incident_reports seed 补齐

**目标**：修复 P11 事件上报页的数据底座，不动前端。

**改动**：

1. **data.sql 补 incident_reports seed**（位置：data.sql L5618 附近，home_visit_records seed 之后）

   至少 3 条，覆盖不同严重度：
   ```sql
   INSERT INTO incident_reports
     (caregiver_key, client_name, incident_type, severity, incident_time, description, actions_taken, need_support, created_at)
   VALUES
     ('cg_main', '李大爷', '跌倒', 'yellow', DATEADD('DAY', -2, CURRENT_TIMESTAMP),
      '患者从床沿滑落，膝盖轻微擦伤', '协助扶起，清洁伤口，已通知家属', TRUE, DATEADD('DAY', -2, CURRENT_TIMESTAMP)),
     ('cg_main', '王大妈', '血糖异常', 'red', DATEADD('DAY', -5, CURRENT_TIMESTAMP),
      '空腹血糖 15.2mmol/L，明显偏高', '已暂停当次服务，协助就医', TRUE, DATEADD('DAY', -5, CURRENT_TIMESTAMP)),
     ('cg_main', '李大爷', '情绪波动', 'blue', DATEADD('DAY', -7, CURRENT_TIMESTAMP),
      '服务中出现短暂烦躁', '暂停服务，陪同休息，20 分钟后平复', FALSE, DATEADD('DAY', -7, CURRENT_TIMESTAMP));
   ```

2. **巡检 5 张表**：启动后端后 curl 验证每张表的实际条数与预期一致，特别注意 `visit_action_execution` 是否只有 li_father 的数据（这可能导致 P06 切 API 后对 li_mother 的今日访问显示空履约）

**⚠️ 按 memory 经验 #4（种子 4 步验证）执行**：
- `mvn package -pl shared-domain,backend -DskipTests`
- 重启后端后 grep 启动日志：`grep "ScriptStatementFailedException" /tmp/backend.log`
- curl `GET /caregiver/incidents`（如果该端点存在；不存在则 P11 本期只改提交不改列表）
- 确认 INSERT 子查询无 NULL 风险

**验证**：`SELECT count(*) FROM incident_reports` → 3 条

---

### S46-B1: 类型前置提取（不删 MOCK 常量）

**目标**：把 `OrderDisplay` / `OrderItem` / `CaregiverClientDisplay` 类型定义从 P01/P02/P12 的 inline 常量提到 `frontend/caregiver/types.ts`，为后续 C/D/E 步骤提供类型源。**本步骤不删除任何 MOCK 常量**，只加类型文件。

**改动文件**：

1. **新建/扩展 `frontend/caregiver/types.ts`**：
   - `OrderDisplay`：对应 P01_TodayTab.tsx L22-108 的 `MOCK_ORDERS[0]` 结构
   - `OrderItem`：对应其中的 `items[0]` 结构
   - `CaregiverClientDisplay`：对应 P13 的 `MOCK_CLIENTS[0]` 结构
   - **关键**：`OrderDisplay.id` 明确声明为 `number`（不是 string），服从约束 1

2. **P01/P02/P13 类型替换**：
   - `useState<typeof MOCK_ORDERS>([])` → `useState<OrderDisplay[]>([])`
   - `order: typeof MOCK_ORDERS[0]` → `order: OrderDisplay`
   - **保留 MOCK_ORDERS / MOCK_CLIENTS 常量** — 下一步 B2 再删，避免 B1 步骤把改动面搞太大

**验证**：`npx vite build --mode shanghai` 全绿；类型能被后续步骤 import

---

### S46-C: B 类真实化改造 — P03 / P04 / P05 / P13

**目标**：这 4 页**完全依赖 MOCK 作数据源**，必须切 API。

| 页面 | 当前 | 改造后 |
|---|---|---|
| P03_OrderDetail | `setOrder(MOCK_ORDERS.find(o => o.id === orderId))` | `getVisitDetail(Number(orderId)).then(visit => setOrder(visitToOrder(visit)))` |
| P04_CheckIn | 同上 | 同上 + 调 `checkIn(id)` |
| P05_ClientVerify | 同上 | 同上（签到前的确认页） |
| P13_ClientProfile | `setClient(MOCK_CLIENTS.find(...) ?? MOCK_CLIENTS[0])` | `getCaregiverClients().then(list => setClient(list.find(c => c.patientKey === clientKey)))` |

**关键约束**：

1. **ID 类型适配**：MOCK 用字符串 id（`'o1'`、`'c1'`），真实 API 是数字 id (`home_visit_records.id`) 或 persona key（`li_father`）。必须处理 router 传参与 API 参数的转换 — memory 经验 #9（跨页面传参 id 不匹配断链）直接适用。
2. **空状态**：API 返回 null 或 404 时，显示"订单不存在"空状态，**不要 fallback 到 MOCK 第一条**（P13 当前 `?? MOCK_CLIENTS[0]` 这行必须删）
3. **加载态**：使用项目已有的 `StateContainer` 组件（P01 已使用）

**提类型 + 删 MOCK**：每页改完后，类型提到 types.ts 或直接复用 `VisitRecord` / `CaregiverClient`，删除页内 MOCK_X 常量。

**验证**：
- 点击 P01 某个订单进入 P03，能正确展示真实数据
- 点击 P12 某个服务对象进入 P13，能正确展示真实数据
- 手动把 orderId 改成一个不存在的值，确认空状态展示正常（非 crash）

---

### S46-D: D 类隐式兜底修复 — P06_ServiceControl（最高优先级 bug 级修复）

**目标**：修复 memory `feedback_mock-fallback-pattern.md` 违反点 — `items: apiItems.length > 0 ? apiItems : MOCK_ORDER.items`。

**当前行为**：API 返回空 items 数组时（比如今日访问还没创建履约记录），页面静默展示 MOCK 的 3 个硬编码服务项。这是**比纯 mock 更危险的模式**，试点时会让真实数据稀疏的访问看起来"有数据"。

**改造后**：

```tsx
// ❌ 禁止
items: apiItems.length > 0 ? apiItems : MOCK_ORDER.items

// ✅ 正确
items: apiItems  // 允许空数组
```

页面 render 层：
```tsx
{order.items.length === 0 ? (
  <EmptyState message="本次访问未配置服务项目，请联系调度员" />
) : (
  order.items.map(...)
)}
```

**同时处理 P06 的 B 类 mock 依赖**：
- `setOrder(MOCK_ORDERS[orderId ?? 'o1'] ?? MOCK_ORDER)` → `getVisitDetail(Number(visitId)).then(visit => setOrder(visitToOrder(visit)))`
- 删除 MOCK_ORDER 和 MOCK_ORDERS 常量（~80 行）

**验证**：
- 打开 P06，确认显示真实 care_plan_actions 数据
- **关键**：构造一个无 actions 的访问记录（直接操作 DB），确认页面显示空状态而非 mock 3 项

---

### S46-E: C 类混合清理 — P07 / P08 / P08b / P08c / P12

**目标**：这 5 页已经调用了 API（`getVisitDetail` / `getVisitExecutions`），但某些字段仍用 `?? MOCK_ORDER.field` 作默认值。逐字段清理。

**模式示例**（P07_ServiceItemLife L153~155）：
```tsx
// 当前
{
  ...MOCK_ORDER,
  clientName: visitDetail.patientName ?? MOCK_ORDER.clientName,
}

// 改造后：真实数据必须用真实字段，空值用明确占位符
{
  clientName: visitDetail.patientName || '未知服务对象',
  // ...其他字段全部来自 visitDetail 或 action，不 spread MOCK_ORDER
}
```

**P12_ClientList**：确认是 Category C 还是 B — 读代码后选对应方案。

**验证**：
- 每页构造 `visitDetail.patientName = null` 的场景（可直接在 DevTools 断点），确认显示"未知服务对象"而非 MOCK 的"王奶奶"

---

### S46-B2: A 类死代码清理 — 删除 P01 / P02 的 MOCK_ORDERS 常量

**目标**：C/D/E 步骤完成后，P01/P02 已经不再需要 MOCK_ORDERS 作类型源（因为类型已经在 types.ts 里），可以安全删除死代码。

**改动文件**：
- **P01_TodayTab.tsx**：删除 `const MOCK_ORDERS = [...]`（~80 行）
- **P02_OrderList.tsx**：删除 `const MOCK_ORDERS = [...]` + `PHARMACIST_ORDER_WANG` 等相关 mock

**验证**：`vite build` 无新报错；P01/P02 在浏览器打开数据展示不变（本来就是真实 API）

---

### S46-F: 类型统一 + 构建验证 + 回归

**目标**：本期改完所有页面后，做一次性的类型和构建清理。

**动作**：

1. **类型汇总**：把散落在 P01/P02 等地的 `OrderDisplay` / `OrderItem` 类型统一放到 `frontend/caregiver/types.ts`
2. **确认 MOCK_ORDERS / MOCK_CLIENTS / MOCK_ORDER 完全从 caregiver/pages/ 下消失**：
   ```
   grep -r "MOCK_ORDER\|MOCK_CLIENT" frontend/caregiver/pages/
   ```
   预期：0 匹配
3. **构建全绿**：
   - `cd frontend && npx vite build --mode shanghai`
   - `cd frontend && npx vite build --mode beijing`
4. **浏览器回归（手动）**：
   - 照护师端登录 13600136000/care123
   - 覆盖 P01 → P02 → P03 → P04 → P05 → P06 → P07 → P08 → P09（提交）→ P10 → P11（上报）→ P12 → P13 → P14 → P15
   - 特别关注：空状态是否优雅、数据流是否断链、类型是否正确

**验证**：grep 验证 + 两城市构建 + 手动回归 15 页

---

## 本期明确不做

| 不做 | 原因 | 留给 |
|---|---|---|
| 新增照护师端功能 | 本期是真实化，不是加功能 | 后续 Sprint |
| 修改 CaregiverController 业务逻辑 | 后端 API 已就位，不需要改 | — |
| 补超过 1 个表的 seed（除 incident_reports） | 实查确认其他表 seed 足够 | — |
| 优化性能 / 加缓存 | 不是真实化目标 | 后续 |
| VisitListPage / VisitDetailPage（已是 D 类无 mock） | 本来就是真实的 | — |
| 多样化 seed（比如补 li_mother 的 visit_action_execution） | 试点四原则"最小范围"，当前 seed 足以演示 | 试点反馈后补 |

---

## 产出物清单

| 类型 | 文件 | 数量 |
|---|---|---|
| data.sql 修改 | 补 incident_reports 3 条 seed | 1 |
| 前端新建/扩展 | `frontend/caregiver/types.ts`（B1：类型前置提取，`OrderDisplay` / `OrderItem` / `CaregiverClientDisplay`，`id: number`） | 1 |
| 前端修改（B1 类型替换 + B2 删 MOCK） | P01_TodayTab, P02_OrderList | 2 |
| 前端修改（B 类切 API + 空状态） | P03_OrderDetail, P04_CheckIn, P05_ClientVerify, P13_ClientProfile | 4 |
| 前端修改（D 类 bug 修复 + 切 API）| P06_ServiceControl | 1 |
| 前端修改（C 类字段清理 + 三态统一） | P07_ServiceItemLife, P08_ServiceItemClinical, P08b_ServiceItemBP, P08c_ServiceItemRehab, P12_ClientList | 5 |
| **合计** | | ~14 个文件变更 |

---

## 验证清单

```bash
# 1. 后端编译 + seed 验证
mvn compile -pl shared-domain,backend -q
mvn spring-boot:run -Dspring-boot.run.profiles=h2 &
sleep 15
grep "ScriptStatementFailedException\|Failed to execute SQL" /tmp/backend.log
# 预期：无报错

# 2. seed 条数验证
# SELECT count(*) FROM incident_reports; → 3

# 3. API 冒烟（带 caregiver token）
curl -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/v1/caregiver/visits
curl -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/v1/caregiver/clients
curl -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/v1/caregiver/me

# 4. 前端构建（两城市）
cd frontend && npx vite build --mode shanghai
cd frontend && npx vite build --mode beijing

# 5. mock 清零验证
grep -rn "MOCK_ORDER\|MOCK_CLIENT" frontend/caregiver/pages/ || echo "✅ no mock refs"

# 6. 手动回归：15 页全跑一次
```

---

## 验收口径

### A 档（必须完成）

**功能与清理**

1. ✅ incident_reports 至少 3 条 seed（覆盖 yellow/red/blue 三个 severity）
2. ✅ P01/P02 的 MOCK_ORDERS 死代码已删除，类型提取到 `frontend/caregiver/types.ts`
3. ✅ P03/P04/P05/P13 已切到真实 API，空状态优雅（非 MOCK fallback）
4. ✅ P06 的"隐式兜底 bug"已修复（`items: apiItems` 直接赋值，空状态独立处理）
5. ✅ P06 自身的 MOCK_ORDER 数据源也已切 API
6. ✅ P07/P08/P08b/P08c/P12 的 `?? MOCK_ORDER.field` 全部清理
7. ✅ `grep -rn "MOCK_ORDER\|MOCK_CLIENT" frontend/caregiver/pages/` 0 匹配
8. ✅ 两城市 vite build 全绿

**三条硬约束强制验收（本期新增）**

9. ✅ **约束 1（ID 统一）**：`grep -rn "'o[0-9]'\\|'c[0-9]'\\|'i[0-9]'" frontend/caregiver/pages/` 0 匹配；`OrderDisplay.id` 在 types.ts 中严格类型为 `number`；TypeScript 编译无 `string | number` 宽类型
10. ✅ **约束 2（三态规范）**：`grep -l "StateContainer" frontend/caregiver/pages/P0*.tsx` 覆盖所有被改动的页面；每页必须显式处理 loading / empty / error 三态，**empty 和 error 文案不同**
11. ✅ **约束 3（空值占位符）**：`grep -rn "?? MOCK_" frontend/caregiver/` 0 匹配；C 类页面的字符串字段空值统一用 `"—"`
12. ✅ **跳转回归**：手动点击 10 次完整跳转链路 `P01 → P03 → P04 → P05 → P06 → P07/P08*`，覆盖 3 条 today 访问 + 3 条历史访问，无 404 / 无类型报错 / 无白屏
13. ✅ 手动回归 15 页无白屏、无类型报错

### B 档（加分项）

14. ⬜ `VisitListPage` / `VisitDetailPage` 这两个辅助页的 mock 残留检查（预期无）
15. ⬜ P11 事件上报列表查询端点 `GET /caregiver/incidents`（当前策略：上报后跳回 P01，不做页内历史列表，所以本期 B 档不推荐做；如后续试点反馈需要照护师自己看历史再补）
16. ⬜ 为 li_mother 的今日访问补 1 条 visit_action_execution（演示丰富度）

---

## 风险与降级

### 高风险项

| 风险 | 触发条件 | 降级方案 |
|---|---|---|
| P06 改完后空 items 页面体验太差 | 真实 actions 数据稀疏 | 引导用户去 P01/P02，而非 P06 深链进入 |
| ID 类型转换 bug（字符串 ↔ 数字） | P01/P02 传参给 P03/P04/P05 | S46-C 必须在提交前手动测试 10 次点击跳转 |
| P13 客户画像字段不完整 | care_plans 表字段少于 MOCK_CLIENTS | 空字段用"—"占位符，不回退 mock |

### D 类修复的监控要点

P06 的隐式兜底修好后，试点时如果发现某次访问展示"无服务项"，**必须排查**：
- 是 actions 数据真实缺失（正常，显示空状态）
- 还是 API 错误（bug，需要 log）

两种情况靠代码区分不出来，需要运维看后端日志确认。

---

## D1 / L3 台账状态更新（S46 后预期）

| 台账项 | S46 前 | S46 后 |
|---|---|---|
| D1-03 照护师端假数据真实化 | 54 处 mock 引用 | ✅ 清零 |
| D1-04 参保人端 MOCK_UPGRADE_PROGRESS | ✅ S45 已处理 | ✅ |
| D1-02 admin/api.ts MOCK | ~34 个 fallback | 随后续页面真实化清理 |
| P06 隐式兜底 bug（未记录，本期发现） | ❌ 存在 | ✅ 修复 |
| D1 L2 数据真实化 | ~90% | **~94%** |
| D1 L3 业务闭环 | ~90% | ~92%（P11 接通事件上报链路） |

---

## 与后续 Sprint 的关系

- **S47 候选**：D1-01 Dashboard 488 数据点真实化 — 但必须先做 D1-14 指标口径文档（小 Sprint）
- **S48 候选**：D1-09 预约创建 → 提醒任务/消息、D1-07 照护师统计持久化（L3 收尾小包）
- **S49 候选**：D4-05 decision_feedback 前端交互
