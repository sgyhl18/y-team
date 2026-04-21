# S21-P1: 试点环境页面收口

> **日期**: 2026-04-10 | **状态**: 与 S21 并行执行
> **类型**: Codex 执行（纯前端，低风险）
> **前置**: 无（独立于 S21 后端任务）
> **目标**: 按试点四原则，隐藏假数据页面 + 删除演示人物混入逻辑

---

## Context

**试点四原则**（芹芹 2026-04-10 确认）：

1. 面向参保人/医生/照护师且影响保障认知、服务执行、临床判断的页面，数据必须真实
2. 给领导/政府/保司看的大屏和报表，非真实口径不进正式试点环境
3. 当前试点按单城市推进，非核心链路模块先收掉
4. API 出错时宁可报错/空态/待重试，不 fallback 到假数据

**本任务**：执行原则 2 和 3 — 隐藏所有假数据页面，收掉非核心模块。

---

## 执行计划（3 项，全部独立可并行）

---

### P1-A: 管理端侧边栏隐藏（Layout.tsx）

**文件**: `frontend/admin/components/Layout.tsx`

**改动**: 在 `NAV_GROUPS` 数组中，注释掉或删除以下条目：

**1. 整组隐藏 — "工伤康复服务中心"（第4组）**

```typescript
// 整组注释：试点不含工伤业务
// {
//   groupLabel: '工伤康复服务中心',
//   items: [ ... wc-case-manager, wc-archives, wc-applications, ... ]
// },
```

**2. 整组隐藏 — "工伤康复配置"（第5组）**

```typescript
// 整组注释：试点不含工伤业务
// {
//   groupLabel: '工伤康复配置',
//   items: [ ... wc-injury-paths, wc-sop-templates, wc-kpi-rules ]
// },
```

**3. "运营看板"组内隐藏 2 项**

从第6组"运营看板"中移除：
- `dashboard`（硬编码大屏，#1）
- `payment-ledger`（硬编码支付台账，#7）

保留：
- `capitation-risk`（如有）
- `benefit-grants`

**4. "家医服务中心"组内隐藏 2 项**

从第2组"家医服务中心"中移除：
- `med-chronic`（假血压趋势，临床红线，#5）
- `message-push`（纯静态页，#13）

**5. "系统集成"组内隐藏 2 项**

从第10组"系统集成"中移除：
- `data-flow-audit`（纯静态页，#13）
- `device-manage`（纯静态页，#13）

**⚠️ 注意**：用注释方式隐藏（不删除代码），方便 demo 环境恢复。每处注释加 `// [PILOT-HIDDEN] 试点隐藏：{原因}`。

---

### P1-B: 参保人端页面隐藏

**涉及文件**:
- `frontend/components/MineTab.tsx`（保单入口）
- `frontend/components/subpages/MyPoliciesPage.tsx`（保单列表→保单详情入口）
- `frontend/App.tsx`（路由）

**改动 1**: `MineTab.tsx` — 隐藏"我的保单"入口

在 MineTab 中，找到触发 `onNavigatePolicyDetail` 的保单行点击事件（line 184 附近），将整个保单列表区域用条件渲染包裹：

```tsx
{/* [PILOT-HIDDEN] 试点隐藏：保单详情为假数据 */}
{/* <div className="..."> ... 保单列表 ... </div> */}
```

或者更安全的做法：保留保单列表展示（因为 `getMyPolicies()` 有真实 API），但**禁用点击跳转到详情页**：

```tsx
// 原：onClick={() => onNavigatePolicyDetail!(product.productCode)}
// 改：onClick 移除，或改为 toast 提示"详情页升级中"
```

**改动 2**: `MyPoliciesPage.tsx` — 隐藏升级进度入口

找到 `onNavigateUpgradeProgress` 的触发按钮，注释掉或隐藏：

```tsx
{/* [PILOT-HIDDEN] 试点隐藏：升级进度为假数据 */}
```

**改动 3**: `App.tsx` — 路由兜底

在 `renderPage()` 的 `case 'policy-detail'` 和 `case 'upgrade-progress'` 中，直接返回一个提示组件而非假数据页面：

```tsx
case 'policy-detail':
case 'upgrade-progress':
  // [PILOT-HIDDEN] 试点隐藏：数据未接通
  return <div className="flex items-center justify-center py-12 text-gray-400 text-sm">功能升级中，敬请期待</div>;
```

---

### P1-C: 管理端演示人物清理（EnrolleesPage）

**文件**: `frontend/admin/api.ts`

**现状**（line 2998-3011）: `getEnrollees()` 函数在 API 返回真实数据后，**强制把 MOCK_ENROLLEES 插到列表最前面**：

```typescript
const mockKeys = new Set(MOCK_ENROLLEES.map(m => m.personaKey));
const backendOnly = patched.filter(e => !mockKeys.has(e.personaKey));
return [...MOCK_ENROLLEES, ...backendOnly];  // mock 永远在最前面
```

**改动**: 删除 mock prepend 逻辑，让 API 返回什么就显示什么：

```typescript
export const getEnrollees = (search?: string): Promise<EnrolleeListItem[]> =>
  adminRequest<EnrolleeListItem[]>(`/admin/enrollees${search ? `?search=${encodeURIComponent(search)}` : ''}`)
    .then(backendList => {
      return (backendList ?? []).map(e => ({
        ...e,
        populationCategory: e.populationCategory || POPULATION_CATEGORY_MAP[e.personaKey] || '',
      }));
    })
    .catch(() => []);  // 失败返回空数组，不返回 mock
```

**同时改 EnrolleesPage.tsx**（line 53）:

```typescript
// 原：useState<EnrolleeListItem[]>(getEnrolleesMock())
// 改：
const [list, setList] = useState<EnrolleeListItem[]>([]);
const [loading, setLoading] = useState(true);
```

**⚠️ 注意**: `MOCK_ENROLLEES` 常量和 `getEnrolleesMock()` 函数不删除（demo 环境可能用），只是不再被正式流程调用。

---

## 执行依赖关系

```
P1-A (管理端侧边栏) ──┐
P1-B (参保人端隐藏)  ──┼── 全部独立，可并行
P1-C (演示人物清理)  ──┘
```

---

## 文件改动清单

| # | 任务 | 文件 | 改动 |
|---|---|---|---|
| 1 | P1-A | `frontend/admin/components/Layout.tsx` | NAV_GROUPS 中注释隐藏 WC 两组 + dashboard + payment-ledger + med-chronic + message-push + data-flow-audit + device-manage |
| 2 | P1-B | `frontend/components/MineTab.tsx` | 禁用保单详情跳转 |
| 3 | P1-B | `frontend/components/subpages/MyPoliciesPage.tsx` | 隐藏升级进度入口 |
| 4 | P1-B | `frontend/App.tsx` | policy-detail + upgrade-progress 路由改为占位提示 |
| 5 | P1-C | `frontend/admin/api.ts` | getEnrollees() 删除 mock prepend，catch 改返回空数组 |
| 6 | P1-C | `frontend/admin/pages/EnrolleesPage.tsx` | 初始状态改为空数组 + loading |

---

## 验证

```bash
# 1. 前端 build（唯一验证：确保不报编译错误）
cd /Users/qq.huang/COPY-practice/frontend && npx vite build --mode shanghai

# 2. 四端登录回归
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

# 3. 人工检查项（Codex 完成后芹芹验证）
# - 管理端侧边栏：工伤两组消失、运营看板只剩 benefit-grants/capitation-risk
# - 管理端侧边栏：家医服务中心无 med-chronic 和 message-push
# - 管理端侧边栏：系统集成无 data-flow-audit 和 device-manage
# - 参保人端：保单行点击无反应或提示"功能升级中"
# - 管理端参保人列表：只显示后端真实数据，无演示人物
```

### P1 页面收口 Walk-through（芹芹人工验证）

> 后端 H2 跑着 + 前端 dev server 跑着，逐项检查。

#### 管理端侧边栏（隐藏确认）

| # | 检查项 | 预期 |
|---|---|---|
| 1 | "工伤康复服务中心"整组 | 侧边栏不可见 |
| 2 | "工伤康复配置"整组 | 侧边栏不可见 |
| 3 | "运营看板"组 | 只剩 benefit-grants 和 capitation-risk，无 dashboard 和 payment-ledger |
| 4 | "家医服务中心"组 | 无 med-chronic（慢病名册）和 message-push（消息推送） |
| 5 | "系统集成"组 | 无 data-flow-audit 和 device-manage，只剩 data-integration 和 city-config |

#### 参保人端（隐藏确认）

| # | 检查项 | 预期 |
|---|---|---|
| 1 | "我的"Tab → 保单行 | 点击不跳转详情，或提示"功能升级中" |
| 2 | 浏览器直接访问 policy-detail | 显示"功能升级中"占位，不显示假保单 |
| 3 | 浏览器直接访问 upgrade-progress | 同上 |

#### 管理端参保人列表（演示人物清理确认）

| # | 检查项 | 预期 |
|---|---|---|
| 1 | 打开"参保人档案"页 | 列表来自后端 API，无"王大妈/李X明/李X国/李X宝"强制置顶 |
| 2 | 搜索一个不存在的名字 | 返回空列表，不返回 MOCK_ENROLLEES |
| 3 | 后端关掉再刷新 | 显示空列表或加载状态，不显示 4 个演示人物 |
