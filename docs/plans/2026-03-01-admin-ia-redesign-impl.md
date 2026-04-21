# 管理端侧边栏 IA 重设计 · 第一批实施计划

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 将管理端侧边栏从 12 个混乱分组重组为 5+3 个业务域分组，新增两个骨架页面，纯前端改动零破坏性。

**Architecture:** 仅改动 `Layout.tsx`（重写 NAV_GROUPS）和 `App.tsx`（扩展 AdminPage 类型 + renderPage），新增 `LtcCaregiversPage.tsx` 和 `ProjectServicesPage.tsx` 骨架页。旧页面（WorkOrderPage、LtcDispatchPage、ProductsPage）保留在 renderPage switch 中但不在 NAV_GROUPS 中出现，实现降级而非删除。

**Tech Stack:** React 18 + TypeScript + Tailwind CSS + lucide-react + Vite

**设计文档：** `docs/plans/2026-03-01-admin-ia-redesign-design.md`

---

## Task 1：新建两个骨架页面

**Files:**
- Create: `frontend/admin/pages/LtcCaregiversPage.tsx`
- Create: `frontend/admin/pages/ProjectServicesPage.tsx`

先建页面，后续 Task 才能在 App.tsx import。

### Step 1：创建 LtcCaregiversPage.tsx

内容如下（骨架页，对应后端 `CaregiverController`，数据暂 mock）：

```tsx
// frontend/admin/pages/LtcCaregiversPage.tsx
import React from 'react';
import { UserCog, Phone, Star, Badge } from 'lucide-react';

interface Caregiver {
  id: string;
  name: string;
  phone: string;
  certLevel: '初级' | '中级' | '高级';
  status: '在职' | '休假' | '离职';
  assignedCount: number;
  rating: number;
}

const MOCK_CAREGIVERS: Caregiver[] = [
  { id: 'CG001', name: '陈照护师', phone: '138****0001', certLevel: '中级', status: '在职', assignedCount: 3, rating: 4.8 },
  { id: 'CG002', name: '李护工',   phone: '139****0002', certLevel: '初级', status: '在职', assignedCount: 2, rating: 4.5 },
  { id: 'CG003', name: '王阿姨',   phone: '137****0003', certLevel: '高级', status: '在职', assignedCount: 4, rating: 4.9 },
  { id: 'CG004', name: '张护理',   phone: '136****0004', certLevel: '中级', status: '休假', assignedCount: 0, rating: 4.6 },
];

const certColor = (level: Caregiver['certLevel']) =>
  level === '高级' ? 'bg-purple-100 text-purple-700'
  : level === '中级' ? 'bg-blue-100 text-blue-700'
  : 'bg-gray-100 text-gray-600';

const statusColor = (s: Caregiver['status']) =>
  s === '在职' ? 'bg-green-100 text-green-700'
  : s === '休假' ? 'bg-yellow-100 text-yellow-700'
  : 'bg-red-100 text-red-700';

const LtcCaregiversPage: React.FC = () => (
  <div className="p-8 max-w-5xl mx-auto">
    <div className="flex items-center justify-between mb-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">照护团队管理</h1>
        <p className="text-sm text-gray-500 mt-1">管理照护师资质、分配和绩效</p>
      </div>
      <button className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700">
        + 新增照护师
      </button>
    </div>

    <div className="grid grid-cols-3 gap-4 mb-6">
      {[
        { label: '在职照护师', value: MOCK_CAREGIVERS.filter(c => c.status === '在职').length, color: 'text-green-600' },
        { label: '本月派单总数', value: MOCK_CAREGIVERS.reduce((s, c) => s + c.assignedCount, 0), color: 'text-blue-600' },
        { label: '平均评分', value: (MOCK_CAREGIVERS.reduce((s, c) => s + c.rating, 0) / MOCK_CAREGIVERS.length).toFixed(1), color: 'text-purple-600' },
      ].map(({ label, value, color }) => (
        <div key={label} className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
          <p className="text-sm text-gray-500">{label}</p>
          <p className={`text-3xl font-bold mt-1 ${color}`}>{value}</p>
        </div>
      ))}
    </div>

    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 border-b border-gray-100">
          <tr>
            {['照护师', '联系电话', '资质等级', '当前派单数', '评分', '状态', '操作'].map(h => (
              <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {MOCK_CAREGIVERS.map(c => (
            <tr key={c.id} className="hover:bg-gray-50">
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center">
                    <UserCog className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">{c.name}</p>
                    <p className="text-xs text-gray-400">{c.id}</p>
                  </div>
                </div>
              </td>
              <td className="px-4 py-3 text-gray-600">{c.phone}</td>
              <td className="px-4 py-3">
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${certColor(c.certLevel)}`}>
                  {c.certLevel}
                </span>
              </td>
              <td className="px-4 py-3 text-gray-700">{c.assignedCount} 单</td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                  <span className="text-gray-700">{c.rating}</span>
                </div>
              </td>
              <td className="px-4 py-3">
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColor(c.status)}`}>
                  {c.status}
                </span>
              </td>
              <td className="px-4 py-3">
                <button className="text-blue-600 hover:underline text-xs">查看详情</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

export default LtcCaregiversPage;
```

### Step 2：创建 ProjectServicesPage.tsx

```tsx
// frontend/admin/pages/ProjectServicesPage.tsx
import React from 'react';
import { Package } from 'lucide-react';

const ProjectServicesPage: React.FC = () => (
  <div className="p-8 max-w-4xl mx-auto">
    <h1 className="text-2xl font-bold text-gray-900 mb-2">项目服务包</h1>
    <p className="text-sm text-gray-500 mb-8">配置本城市项目启用的服务包及参数</p>
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-12 flex flex-col items-center text-center">
      <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mb-4">
        <Package className="w-8 h-8 text-blue-400" />
      </div>
      <p className="text-gray-500 text-sm">服务包配置功能开发中</p>
      <p className="text-gray-400 text-xs mt-1">将支持从全局服务目录中选择并配置本城市专属服务包</p>
    </div>
  </div>
);

export default ProjectServicesPage;
```

### Step 3：验证文件存在

```bash
ls frontend/admin/pages/LtcCaregiversPage.tsx frontend/admin/pages/ProjectServicesPage.tsx
```

预期：两个文件都存在，无报错。

### Step 4：提交

```bash
cd /Users/qq.huang/GRYBY
git add frontend/admin/pages/LtcCaregiversPage.tsx frontend/admin/pages/ProjectServicesPage.tsx
git commit -m "feat(admin): add LtcCaregiversPage and ProjectServicesPage skeletons"
```

---

## Task 2：更新 App.tsx（类型 + import + renderPage）

**Files:**
- Modify: `frontend/admin/App.tsx`

### Step 1：扩展 AdminPage 类型

找到 `export type AdminPage =` 这一行（位于 App.tsx:55），将其替换为：

```typescript
export type AdminPage =
  | 'dashboard' | 'patients' | 'appointments' | 'scoring' | 'products' | 'patient-detail'
  | 'workorder' | 'ltc-dispatch' | 'message-push'
  | 'city-config' | 'device-manage' | 'report'
  | 'insurance-products' | 'insurance-rules' | 'audience-tags' | 'pathway-tasks'
  | 'service-dashboard' | 'payment-ledger'
  | 'doctor-teams' | 'data-integration'
  | 'service-rules'
  | 'ltc-service-items' | 'ltc-sop-templates' | 'ltc-risk-rules' | 'ltc-plan-templates' | 'ltc-kpi-rules'
  | 'ltc-applications' | 'ltc-assessment' | 'ltc-benefits' | 'ltc-care-plans' | 'ltc-virtual-teams'
  | 'ltc-orders' | 'ltc-fulfillment' | 'ltc-review' | 'ltc-kpi'
  | 'med-contracts' | 'med-chronic' | 'med-workorders'
  | 'med-caregap' | 'med-monitoring' | 'med-kpi-stats' | 'med-rules'
  | 'enrollees' | 'enrollee-profile'
  // 新增
  | 'project-insurance' | 'project-services' | 'ltc-caregivers';
```

说明：`workorder`、`ltc-dispatch`、`products` 保留在类型中（降级而非删除），新增三个 ID。

### Step 2：新增 import

在 App.tsx 顶部 import 区块末尾（`import EnrolleeProfilePage` 那行后面）添加：

```typescript
import LtcCaregiversPage from './pages/LtcCaregiversPage';
import ProjectServicesPage from './pages/ProjectServicesPage';
```

### Step 3：在 renderPage switch 末尾添加新 case

找到 `case 'med-rules':` 那行后面、`}` 之前，添加：

```typescript
      // 项目产品配置
      case 'project-insurance': return <ProductsPage />;
      case 'project-services':  return <ProjectServicesPage />;
      // 长护服务中心
      case 'ltc-caregivers':    return <LtcCaregiversPage />;
```

注意：`project-insurance` 复用现有 `ProductsPage`（商保产品页面），无需新建组件。

### Step 4：验证 TypeScript 无报错

```bash
cd /Users/qq.huang/GRYBY/frontend
npx tsc --noEmit 2>&1 | head -20
```

预期：无输出（无错误）。若有报错，检查 import 路径和 case 拼写。

### Step 5：提交

```bash
cd /Users/qq.huang/GRYBY
git add frontend/admin/App.tsx
git commit -m "feat(admin): extend AdminPage type with project-insurance, project-services, ltc-caregivers"
```

---

## Task 3：重写 Layout.tsx 中的 NAV_GROUPS

**Files:**
- Modify: `frontend/admin/components/Layout.tsx`

这是核心任务。完整替换 `NAV_GROUPS` 数组和 `activeNav` 函数。

### Step 1：更新 lucide-react 的 import

将文件顶部的 import 替换为（需要新图标 Package、Truck、Award）：

```typescript
import {
  LayoutDashboard, Users, CalendarCheck, LogOut, Activity,
  BookOpen, ShieldCheck, ClipboardList, Heart, MessageSquare,
  MapPin, Cpu, BarChart2, Target, Tags, ListTodo,
  Stethoscope, DollarSign, Database, UserCog, Lightbulb,
  FileText, AlertTriangle, GitBranch, UserCheck, Shield,
  Calendar, Eye, Settings, AlertCircle, Package,
} from 'lucide-react';
```

（新增 `Package`，其余保留）

### Step 2：完整替换 NAV_GROUPS

将 `const NAV_GROUPS: NavGroup[] = [` 到第一个 `];` 之间的全部内容替换为：

```typescript
const NAV_GROUPS: NavGroup[] = [
  // ── 参保人中心 ──────────────────────────────────────────
  {
    groupLabel: '参保人中心',
    items: [
      { key: 'enrollees',    label: '参保人档案',  icon: Users },
      { key: 'patients',     label: 'HGI评分工具', icon: BookOpen },
      { key: 'appointments', label: '预约管理',    icon: CalendarCheck },
    ],
  },
  // ── 家医服务中心（按业务流程排序）────────────────────────
  {
    groupLabel: '家医服务中心',
    items: [
      { key: 'doctor-teams',    label: '家医团队管理', icon: UserCog },       // 建团队
      { key: 'med-contracts',   label: '签约台账',     icon: FileText },      // 定待遇
      { key: 'med-chronic',     label: '慢病名册',     icon: Activity },      // 建档管病
      { key: 'med-workorders',  label: '医疗工单',     icon: ClipboardList }, // 走流程
      { key: 'med-caregap',     label: 'Care Gap看板', icon: AlertCircle },   // 识缺口
      { key: 'message-push',    label: '消息推送',     icon: MessageSquare }, // 触达执行
      { key: 'med-monitoring',  label: '履约监控',     icon: BarChart2 },     // 管质量
      { key: 'med-kpi-stats',   label: 'KPI绩效',      icon: Target },        // 结算考核
      { key: 'med-rules',       label: '医疗规则',     icon: Settings },      // 规则配置
    ],
  },
  // ── 长护服务中心（按业务流程排序）────────────────────────
  {
    groupLabel: '长护服务中心',
    items: [
      { key: 'ltc-caregivers',    label: '照护团队管理', icon: UserCog },       // 建团队
      { key: 'ltc-benefits',      label: '待遇管理',     icon: Shield },        // 定待遇
      { key: 'ltc-applications',  label: '申请单管理',   icon: ClipboardList }, // 走流程
      { key: 'ltc-assessment',    label: '评估管理',     icon: UserCheck },
      { key: 'ltc-care-plans',    label: '护理计划',     icon: Heart },
      { key: 'ltc-virtual-teams', label: '虚拟团队',     icon: Users },
      { key: 'ltc-orders',        label: '履约订单派单', icon: Calendar },      // 执行
      { key: 'ltc-fulfillment',   label: '履约监控',     icon: Activity },      // 管质量
      { key: 'ltc-review',        label: '质控审核',     icon: Eye },
      { key: 'ltc-kpi',           label: '绩效结算',     icon: BarChart2 },     // 结算
    ],
  },
  // ── 运营看板 ────────────────────────────────────────────
  {
    groupLabel: '运营看板',
    items: [
      { key: 'dashboard',        label: '控制台总览', icon: LayoutDashboard },
      { key: 'service-dashboard',label: '服务驾驶舱', icon: Stethoscope },
      { key: 'payment-ledger',   label: '人头费台账', icon: DollarSign },
      { key: 'report',           label: '数据报表',   icon: BarChart2 },
    ],
  },
  // ── 项目产品配置（城市实例专用）──────────────────────────
  {
    groupLabel: '项目产品配置',
    items: [
      { key: 'project-insurance', label: '项目保险产品', icon: ShieldCheck },
      { key: 'project-services',  label: '项目服务包',   icon: Package },
      { key: 'insurance-rules',   label: '触达规则',     icon: Target },
      { key: 'audience-tags',     label: '人群标签库',   icon: Tags },
    ],
  },
  // ── 平台配置（全局库与规则）─────────────────────────────
  {
    groupLabel: '平台配置',
    items: [
      { key: 'insurance-products', label: '保险产品库',   icon: ShieldCheck },
      { key: 'service-rules',      label: '服务推荐规则', icon: Lightbulb },
      { key: 'pathway-tasks',      label: '健康任务库',   icon: ListTodo },
      { key: 'scoring',            label: '评分体系',     icon: BookOpen },
    ],
  },
  {
    groupLabel: '长护配置',
    items: [
      { key: 'ltc-service-items',  label: '服务项目库',   icon: Database },
      { key: 'ltc-sop-templates',  label: 'SOP模板库',    icon: FileText },
      { key: 'ltc-risk-rules',     label: '风险规则库',   icon: AlertTriangle },
      { key: 'ltc-plan-templates', label: '照护方案规则', icon: GitBranch },
      { key: 'ltc-kpi-rules',      label: 'KPI规则配置',  icon: Target },
    ],
  },
  {
    groupLabel: '系统集成',
    items: [
      { key: 'data-integration', label: '数据接口台账', icon: Database },
      { key: 'device-manage',    label: '设备管理',     icon: Cpu },
      { key: 'city-config',      label: '多城市配置',   icon: MapPin },
    ],
  },
];
```

### Step 3：更新 activeNav 函数

将原来的 `activeNav` 替换为（新增 ltc-caregivers 的高亮别名）：

```typescript
const activeNav = (page: AdminPage): AdminPage => {
  if (page === 'patient-detail') return 'patients';
  if (page === 'enrollee-profile') return 'enrollees';
  return page;
};
```

（无需额外改动，ltc-caregivers 是直接路由，不需要别名）

### Step 4：验证页面在浏览器中正常显示

```bash
cd /Users/qq.huang/GRYBY/frontend
npx tsc --noEmit 2>&1 | head -20
```

预期：无 TypeScript 报错。

然后手动打开浏览器访问 `http://localhost:3000/admin.html`，确认：
- 侧边栏显示 5 个主要分组 + 3 个平台配置子分组
- "参保人中心" 有 3 个条目（参保人档案 / HGI评分工具 / 预约管理）
- "家医服务中心" 有 9 个条目，顺序正确
- "长护服务中心" 有 10 个条目，照护团队管理排第一
- "项目产品配置" 有 4 个条目
- 平台配置区有 "平台配置" / "长护配置" / "系统集成" 三个子组
- 点击"照护团队管理"显示新建的骨架页
- 点击"项目服务包"显示 placeholder 页

### Step 5：提交

```bash
cd /Users/qq.huang/GRYBY
git add frontend/admin/components/Layout.tsx
git commit -m "feat(admin): reorganize sidebar into 5 business domains with flow-ordered subitems"
```

---

## Task 4：收尾验证

### Step 1：确认已删除的旧分组名不再出现

```bash
grep -n "P0 运营\|P1 扩展\|系统集成\|医保驾驶舱\|医疗服务管理\|长护模块\|长护履约\|产品配置" \
  /Users/qq.huang/GRYBY/frontend/admin/components/Layout.tsx
```

预期：`系统集成` 仍然出现（作为平台配置的子分组），其余分组名不应再出现。

### Step 2：确认新页面 ID 在 renderPage 中有对应 case

```bash
grep -n "project-insurance\|project-services\|ltc-caregivers" \
  /Users/qq.huang/GRYBY/frontend/admin/App.tsx
```

预期：每个 ID 至少出现 2 次（AdminPage 类型定义中 1 次 + renderPage case 中 1 次）。

### Step 3：最终提交（如有遗漏文件未提交）

```bash
cd /Users/qq.huang/GRYBY
git status
# 若有未提交文件：
git add -p  # 逐块检查后 add
git commit -m "chore(admin): sidebar IA batch-1 final cleanup"
```

---

## PageId 变更速查

| 场景 | 旧行为 | 新行为 |
|------|--------|--------|
| 点击侧边栏"商保产品" | navigate → `products` | 已移除，改为"项目保险产品" → `project-insurance` |
| 点击侧边栏"工单系统" | navigate → `workorder` | 已移除，并入"医疗工单" → `med-workorders` |
| 点击侧边栏"长护派单" | navigate → `ltc-dispatch` | 已移除，并入"履约订单派单" → `ltc-orders` |
| `currentPage === 'products'` | 可访问 | 仍在 AdminPage 类型和 renderPage 中，可编程导航 |
| `currentPage === 'workorder'` | 可访问 | 仍在 AdminPage 类型和 renderPage 中，可编程导航 |
| `currentPage === 'ltc-dispatch'` | 可访问 | 仍在 AdminPage 类型和 renderPage 中，可编程导航 |
