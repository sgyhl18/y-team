# 多城市部署架构 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 在现有管理端基础上，通过 `VITE_MODE=city|central` 环境变量切换两种部署形态——城市实例（现有功能 + 城市标识 + 同步配置）和中央控制台（全新 5 页跨城市总览）。

**Architecture:** 同代码库双模式。`App.tsx` 顶层读取 `import.meta.env.VITE_MODE`，当值为 `central` 时渲染全新的 `CentralLayout` 和中央页面路由；否则渲染现有 `Layout`。城市实例新增 Header 城市标识和同步配置 Tab；中央控制台包含项目总览、跨城市 KPI 看板、运营摘要下钻、城市项目管理 4 个核心页面。

**Tech Stack:** React 18 + TypeScript + Tailwind CSS + lucide-react；全部使用 mock 数据，无后端依赖。

**Design Doc:** `docs/plans/2026-03-01-multi-city-design.md`

**并发拆分（Task 1 完成后，Task 2/3/4 并发执行）：**

| Agent | Tasks | 核心文件 |
|-------|-------|---------|
| Agent-infra | Task 1 | App.tsx + env 文件 |
| Agent-city | Task 2 | Layout.tsx + CityConfigPage.tsx |
| Agent-central-infra | Task 3 | CentralLayout.tsx + api.ts (central types) + ProjectOverviewPage.tsx |
| Agent-central-pages | Task 4 | CrossCityDashboardPage.tsx + OperationalDrilldownPage.tsx + CityManagementPage.tsx |

---

## Task 1: App.tsx 模式检测 + CentralLayout 骨架（Agent-infra 先行）

**Files:**
- Modify: `frontend/admin/App.tsx`
- Create: `frontend/admin/components/CentralLayout.tsx`
- Create: `frontend/.env.city`
- Create: `frontend/.env.central`

### Step 1: 创建环境变量示例文件

**`.env.city`**
```
VITE_MODE=city
VITE_CITY_NAME=上海市
VITE_CITY_CODE=SH
```

**`.env.central`**
```
VITE_MODE=central
```

### Step 2: 创建 CentralLayout 骨架

创建 `frontend/admin/components/CentralLayout.tsx`：

```tsx
import React, { useState } from 'react';
import {
  Globe, BarChart2, Activity, Settings, LogOut,
  Building2, ChevronRight
} from 'lucide-react';

export type CentralPage =
  | 'central-overview'
  | 'central-kpi'
  | 'central-operational'
  | 'central-cities'
  | 'central-settings';

interface CentralLayoutProps {
  currentPage: CentralPage;
  onNavigate: (page: CentralPage) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { key: CentralPage; label: string; icon: React.FC<{ className?: string }> }[] = [
  { key: 'central-overview',     label: '项目总览',     icon: Globe },
  { key: 'central-kpi',          label: '跨城市 KPI',   icon: BarChart2 },
  { key: 'central-operational',  label: '运营摘要',     icon: Activity },
  { key: 'central-cities',       label: '城市项目管理', icon: Building2 },
  { key: 'central-settings',     label: '系统设置',     icon: Settings },
];

const CentralLayout: React.FC<CentralLayoutProps> = ({
  currentPage, onNavigate, onLogout, children
}) => {
  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-56 bg-gray-900 flex flex-col shrink-0">
        {/* Logo */}
        <div className="px-5 py-5 border-b border-gray-700">
          <p className="text-white font-black text-base">HGI · 总部控制台</p>
          <p className="text-gray-400 text-[10px] mt-0.5">跨城市运营中心</p>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-4 px-3 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map(item => {
            const Icon = item.icon;
            const active = currentPage === item.key;
            return (
              <button
                key={item.key}
                onClick={() => onNavigate(item.key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-400 hover:text-white hover:bg-gray-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="p-3 border-t border-gray-700">
          <button
            onClick={onLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 text-sm transition-colors"
          >
            <LogOut className="w-4 h-4" />
            退出登录
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
};

export default CentralLayout;
export type { CentralLayoutProps };
```

### Step 3: 修改 App.tsx 顶层加入模式检测

在 `App.tsx` 中：

1. 在文件顶部（import 区域后），在 `AdminPage` type 的定义后，新增 `CentralPage` 类型和相关 imports：

```tsx
import CentralLayout, { CentralPage } from './components/CentralLayout';

// 懒加载中央页面（先用占位，Task 3/4 实现后替换）
// 暂时用 lazy import 占位
```

2. 在 `App` 组件内（`isLoggedIn` state 之后），加入：

```tsx
const isCentralMode = import.meta.env.VITE_MODE === 'central';
const [centralPage, setCentralPage] = useState<CentralPage>('central-overview');
```

3. 在 `if (!isLoggedIn)` 后，加入 central mode 分支：

```tsx
// Central mode 分支（在 return <Layout ...> 之前）
if (isCentralMode) {
  return (
    <CentralLayout
      currentPage={centralPage}
      onNavigate={setCentralPage}
      onLogout={() => setIsLoggedIn(false)}
    >
      <div className="p-8 text-gray-400">
        中央控制台页面加载中...（{centralPage}）
      </div>
    </CentralLayout>
  );
}
```

### Step 4: 验证 TypeScript 无错误

```bash
cd /Users/qq.huang/GRYBY/frontend
npx tsc --noEmit 2>&1 | grep "admin/"
```

Expected: 无 admin/ 目录下的新增错误。

---

## Task 2: 城市模式改造（Agent-city，Task 1 完成后）

**Files:**
- Modify: `frontend/admin/components/Layout.tsx`
- Modify: `frontend/admin/pages/CityConfigPage.tsx`

### Step 1: Layout.tsx — Header 加入城市标识

在 Layout.tsx 的侧边栏顶部 Logo 区域（当前显示 "HGI 管理平台" 的地方），加入城市名显示：

```tsx
// 在 Logo 区域添加城市标识（从环境变量读取）
const cityName = import.meta.env.VITE_CITY_NAME as string | undefined;

// 在 Logo 文字下方（若有城市名则显示）：
{cityName && (
  <div className="flex items-center gap-1 mt-1">
    <MapPin className="w-3 h-3 text-blue-400" />
    <span className="text-[10px] text-blue-400 font-medium">{cityName} · 医保局</span>
  </div>
)}
```

`MapPin` 已在 Layout.tsx 的 lucide-react import 中，直接可用。

### Step 2: CityConfigPage.tsx — 新增「数据同步」Tab

在现有 `SECTIONS` 数组末尾追加 sync tab：

```tsx
const SECTIONS = [
  { key: 'insurance' as const, label: '医保参数' },
  { key: 'ltc'       as const, label: '长护险' },
  { key: 'diseases'  as const, label: '门慢特病种' },
  { key: 'products'  as const, label: '商保目录' },
  { key: 'sync'      as const, label: '数据同步' },  // 新增
];
```

在 state 声明处修改类型：

```tsx
const [activeSection, setActiveSection] = useState<'insurance' | 'ltc' | 'diseases' | 'products' | 'sync'>('insurance');
```

新增 mock 同步日志数据（在 CITIES 定义前）：

```tsx
interface SyncLog {
  id: number;
  time: string;
  status: 'success' | 'failed' | 'pending';
  recordCount: number;
  duration: number; // ms
}

const MOCK_SYNC_LOGS: SyncLog[] = [
  { id: 1, time: '2026-03-01 02:00:13', status: 'success', recordCount: 1847, duration: 2340 },
  { id: 2, time: '2026-02-29 02:00:08', status: 'success', recordCount: 1832, duration: 2110 },
  { id: 3, time: '2026-02-28 02:00:21', status: 'failed',  recordCount: 0,    duration: 5000 },
  { id: 4, time: '2026-02-27 02:00:15', status: 'success', recordCount: 1819, duration: 1980 },
  { id: 5, time: '2026-02-26 02:00:09', status: 'success', recordCount: 1805, duration: 2050 },
];
```

在展开面板的 section 内容区，加入 `sync` case（紧接 `products` case 之后）：

```tsx
{activeSection === 'sync' && (
  <div className="space-y-4">
    {/* 同步配置 */}
    <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
      <p className="text-sm font-bold text-gray-700">同步配置</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-1.5">中央控制台 API 地址</label>
          <input
            type="text"
            defaultValue="https://central.hgi.com/api/sync"
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-1.5">同步频率</label>
          <select className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400">
            <option>每日凌晨 2:00</option>
            <option>每日凌晨 3:00</option>
            <option>每6小时</option>
          </select>
        </div>
      </div>
      <div>
        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-1.5">API Key</label>
        <div className="flex gap-2">
          <input
            type="password"
            defaultValue="sk-hgi-sh-2026-xxxxxx"
            className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
          <button className="px-3 py-2 border border-gray-200 rounded-lg text-xs text-gray-500 hover:bg-gray-50">重置</button>
        </div>
      </div>
    </div>

    {/* 同步日志 */}
    <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-100">
        <p className="text-sm font-bold text-gray-700">最近同步记录</p>
      </div>
      <table className="w-full text-sm">
        <thead className="bg-gray-50">
          <tr>
            {['时间', '状态', '推送记录数', '耗时'].map(h => (
              <th key={h} className="px-4 py-2.5 text-left text-xs font-bold text-gray-400">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {MOCK_SYNC_LOGS.map(log => (
            <tr key={log.id} className="border-t border-gray-50 hover:bg-gray-50">
              <td className="px-4 py-2.5 text-gray-600 font-mono text-xs">{log.time}</td>
              <td className="px-4 py-2.5">
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                  log.status === 'success' ? 'bg-green-100 text-green-700' :
                  log.status === 'failed'  ? 'bg-red-100 text-red-600' :
                  'bg-yellow-100 text-yellow-700'
                }`}>
                  {log.status === 'success' ? '成功' : log.status === 'failed' ? '失败' : '进行中'}
                </span>
              </td>
              <td className="px-4 py-2.5 text-gray-700">{log.recordCount.toLocaleString()}</td>
              <td className="px-4 py-2.5 text-gray-500 text-xs">{(log.duration / 1000).toFixed(1)}s</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
)}
```

### Step 3: 验证

```bash
cd /Users/qq.huang/GRYBY/frontend
npx tsc --noEmit 2>&1 | grep "admin/"
```

Expected: 无新增错误。

---

## Task 3: 中央控制台基础 + ProjectOverviewPage（Agent-central-infra，Task 1 完成后）

**Files:**
- Modify: `frontend/admin/api.ts`（末尾追加 central 类型和 mock 数据）
- Create: `frontend/admin/pages/central/ProjectOverviewPage.tsx`
- Modify: `frontend/admin/App.tsx`（接入 ProjectOverviewPage）

### Step 1: api.ts 追加 Central 类型和 Mock 数据

在 `api.ts` 文件末尾追加：

```typescript
// ─── Central Console Types ────────────────────────────────────────────────────

export interface CityProject {
  cityCode: string;
  cityName: string;
  province: string;
  status: 'online' | 'offline' | 'warning';
  lastSyncAt: string;
  enrolleeCount: number;
  serviceCompletionRate: number;
  contractValidRate: number;
  careGapCloseRate: number;
  followupCoverageRate: number;
  activeRate: number;
  ltcServiceCount: number;
  openWorkorders: number;
  criticalAlerts: number;
}

export interface CrossCityKpi {
  cityCode: string;
  cityName: string;
  contractValidRate: number;
  followupCoverageRate: number;
  careGapCloseRate: number;
  serviceCompletionRate: number;
  activeRate: number;
  trend: number[]; // 近7天服务完成率
}

export interface OperationalSnapshot {
  cityCode: string;
  cityName: string;
  openWorkorders: number;
  workordersByType: { followup: number; referral: number; ltc: number; other: number };
  criticalAlerts: number;
  warningAlerts: number;
  careGapByType: Array<{ gapName: string; closeRate: number; overdueCount: number }>;
}

// ─── Central Mock Data ─────────────────────────────────────────────────────────

const MOCK_CITY_PROJECTS: CityProject[] = [
  {
    cityCode: 'SH', cityName: '上海市（杨浦区）', province: '上海',
    status: 'online', lastSyncAt: '2026-03-01 02:00',
    enrolleeCount: 1847, serviceCompletionRate: 0.896, contractValidRate: 0.88,
    careGapCloseRate: 0.723, followupCoverageRate: 0.81, activeRate: 0.64,
    ltcServiceCount: 1240, openWorkorders: 23, criticalAlerts: 3,
  },
  {
    cityCode: 'HZ', cityName: '杭州市', province: '浙江',
    status: 'online', lastSyncAt: '2026-03-01 02:05',
    enrolleeCount: 2134, serviceCompletionRate: 0.921, contractValidRate: 0.91,
    careGapCloseRate: 0.756, followupCoverageRate: 0.85, activeRate: 0.71,
    ltcServiceCount: 987, openWorkorders: 15, criticalAlerts: 1,
  },
  {
    cityCode: 'WH', cityName: '武汉市', province: '湖北',
    status: 'warning', lastSyncAt: '2026-02-28 02:00',
    enrolleeCount: 3201, serviceCompletionRate: 0.834, contractValidRate: 0.79,
    careGapCloseRate: 0.621, followupCoverageRate: 0.74, activeRate: 0.58,
    ltcServiceCount: 1560, openWorkorders: 47, criticalAlerts: 8,
  },
  {
    cityCode: 'YY', cityName: '益阳市', province: '湖南',
    status: 'offline', lastSyncAt: '2026-02-25 02:00',
    enrolleeCount: 892, serviceCompletionRate: 0.0, contractValidRate: 0.0,
    careGapCloseRate: 0.0, followupCoverageRate: 0.0, activeRate: 0.0,
    ltcServiceCount: 0, openWorkorders: 0, criticalAlerts: 0,
  },
];

const MOCK_CROSS_CITY_KPI: CrossCityKpi[] = MOCK_CITY_PROJECTS
  .filter(c => c.status !== 'offline')
  .map(c => ({
    cityCode: c.cityCode,
    cityName: c.cityName,
    contractValidRate: c.contractValidRate,
    followupCoverageRate: c.followupCoverageRate,
    careGapCloseRate: c.careGapCloseRate,
    serviceCompletionRate: c.serviceCompletionRate,
    activeRate: c.activeRate,
    trend: [0.87, 0.89, 0.88, 0.90, 0.89, 0.91, c.serviceCompletionRate],
  }));

const MOCK_OPERATIONAL_SNAPSHOTS: OperationalSnapshot[] = [
  {
    cityCode: 'SH', cityName: '上海市（杨浦区）',
    openWorkorders: 23,
    workordersByType: { followup: 12, referral: 5, ltc: 4, other: 2 },
    criticalAlerts: 3, warningAlerts: 11,
    careGapByType: [
      { gapName: '眼底筛查（糖尿病）', closeRate: 0.38, overdueCount: 47 },
      { gapName: 'HbA1c 检测', closeRate: 0.71, overdueCount: 18 },
      { gapName: '血压规律测量', closeRate: 0.84, overdueCount: 9 },
    ],
  },
  {
    cityCode: 'HZ', cityName: '杭州市',
    openWorkorders: 15,
    workordersByType: { followup: 8, referral: 3, ltc: 3, other: 1 },
    criticalAlerts: 1, warningAlerts: 6,
    careGapByType: [
      { gapName: '眼底筛查（糖尿病）', closeRate: 0.52, overdueCount: 31 },
      { gapName: 'HbA1c 检测', closeRate: 0.79, overdueCount: 12 },
      { gapName: '血压规律测量', closeRate: 0.91, overdueCount: 5 },
    ],
  },
  {
    cityCode: 'WH', cityName: '武汉市',
    openWorkorders: 47,
    workordersByType: { followup: 21, referral: 11, ltc: 9, other: 6 },
    criticalAlerts: 8, warningAlerts: 23,
    careGapByType: [
      { gapName: '眼底筛查（糖尿病）', closeRate: 0.29, overdueCount: 98 },
      { gapName: 'HbA1c 检测', closeRate: 0.54, overdueCount: 67 },
      { gapName: '血压规律测量', closeRate: 0.71, overdueCount: 31 },
    ],
  },
];

// ─── Central API Functions ────────────────────────────────────────────────────

export async function getCityProjects(): Promise<CityProject[]> {
  await new Promise(r => setTimeout(r, 300));
  return MOCK_CITY_PROJECTS;
}

export async function getCrossKpi(): Promise<CrossCityKpi[]> {
  await new Promise(r => setTimeout(r, 300));
  return MOCK_CROSS_CITY_KPI;
}

export async function getOperationalSnapshot(cityCode: string): Promise<OperationalSnapshot | undefined> {
  await new Promise(r => setTimeout(r, 200));
  return MOCK_OPERATIONAL_SNAPSHOTS.find(s => s.cityCode === cityCode);
}

export { MOCK_CITY_PROJECTS };
```

### Step 2: 创建 ProjectOverviewPage.tsx

创建 `frontend/admin/pages/central/ProjectOverviewPage.tsx`：

```tsx
import React, { useEffect, useState } from 'react';
import { Globe, RefreshCw, AlertTriangle, CheckCircle, WifiOff, ChevronRight } from 'lucide-react';
import { getCityProjects, CityProject } from '../../api';

const STATUS_CONFIG = {
  online:  { label: '在线', color: 'bg-green-100 text-green-700',  dot: 'bg-green-500' },
  warning: { label: '异常', color: 'bg-amber-100 text-amber-700',   dot: 'bg-amber-500' },
  offline: { label: '离线', color: 'bg-gray-100 text-gray-500',    dot: 'bg-gray-400'  },
};

const KpiBar: React.FC<{ value: number; label: string }> = ({ value, label }) => (
  <div>
    <div className="flex justify-between text-xs mb-1">
      <span className="text-gray-400">{label}</span>
      <span className="font-bold text-gray-700">{value > 0 ? `${(value * 100).toFixed(1)}%` : '—'}</span>
    </div>
    <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
      <div
        className={`h-full rounded-full ${value >= 0.8 ? 'bg-green-500' : value >= 0.6 ? 'bg-amber-500' : 'bg-red-500'}`}
        style={{ width: `${value * 100}%` }}
      />
    </div>
  </div>
);

const ProjectOverviewPage: React.FC = () => {
  const [cities, setCities] = useState<CityProject[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCityProjects().then(data => { setCities(data); setLoading(false); });
  }, []);

  const onlineCount  = cities.filter(c => c.status === 'online').length;
  const warningCount = cities.filter(c => c.status === 'warning').length;
  const totalEnrollees = cities.reduce((s, c) => s + c.enrolleeCount, 0);

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-gray-900">项目总览</h2>
          <p className="text-sm text-gray-400 mt-0.5">各城市实例运行状态与关键指标</p>
        </div>
        <button className="flex items-center gap-1.5 px-4 py-2 border border-gray-200 rounded-xl text-sm text-gray-500 hover:bg-gray-50">
          <RefreshCw className="w-3.5 h-3.5" /> 刷新
        </button>
      </div>

      {/* 汇总卡片 */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: '城市实例', value: cities.length, unit: '个', color: 'text-blue-600' },
          { label: '在线实例', value: onlineCount, unit: '个', color: 'text-green-600' },
          { label: '需关注', value: warningCount, unit: '个', color: 'text-amber-600' },
          { label: '总签约人数', value: totalEnrollees.toLocaleString(), unit: '人', color: 'text-gray-800' },
        ].map(card => (
          <div key={card.label} className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-xs text-gray-400 mb-1">{card.label}</p>
            <p className={`text-2xl font-black ${card.color}`}>
              {card.value}<span className="text-sm font-normal text-gray-400 ml-1">{card.unit}</span>
            </p>
          </div>
        ))}
      </div>

      {/* 城市卡片 Grid */}
      {loading ? (
        <div className="text-center py-12 text-gray-400">加载中...</div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {cities.map(city => {
            const s = STATUS_CONFIG[city.status];
            return (
              <div key={city.cityCode} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 hover:shadow-md transition-shadow">
                {/* Header */}
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <p className="font-bold text-gray-900">{city.cityName}</p>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${s.color}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
                        {s.label}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400">{city.province} · 上次同步：{city.lastSyncAt}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-black text-gray-900">{city.enrolleeCount.toLocaleString()}</p>
                    <p className="text-[10px] text-gray-400">签约人数</p>
                  </div>
                </div>

                {/* KPI 进度条 */}
                {city.status !== 'offline' ? (
                  <div className="space-y-2.5">
                    <KpiBar value={city.serviceCompletionRate} label="服务完成率" />
                    <KpiBar value={city.contractValidRate}     label="签约有效率" />
                    <KpiBar value={city.careGapCloseRate}      label="Care Gap 关闭率" />
                  </div>
                ) : (
                  <div className="flex items-center justify-center py-4 text-gray-300 gap-2">
                    <WifiOff className="w-5 h-5" />
                    <span className="text-sm">实例离线，数据暂不可用</span>
                  </div>
                )}

                {/* Footer */}
                {city.status !== 'offline' && (
                  <div className="mt-4 pt-3 border-t border-gray-50 flex items-center justify-between text-xs text-gray-400">
                    <span>
                      {city.criticalAlerts > 0
                        ? <span className="text-red-500 font-bold flex items-center gap-1"><AlertTriangle className="w-3 h-3" />{city.criticalAlerts} 条紧急预警</span>
                        : <span className="text-green-600 flex items-center gap-1"><CheckCircle className="w-3 h-3" />无紧急预警</span>
                      }
                    </span>
                    <span>{city.openWorkorders} 条待处理工单</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ProjectOverviewPage;
```

### Step 3: 接入 App.tsx

在 `App.tsx` 中：

1. 新增 import：
```tsx
import ProjectOverviewPage from './pages/central/ProjectOverviewPage';
```

2. 将 central mode 的占位 div 替换为：
```tsx
if (isCentralMode) {
  const renderCentralPage = () => {
    switch (centralPage) {
      case 'central-overview': return <ProjectOverviewPage />;
      default: return <div className="p-8 text-gray-400">页面开发中...（{centralPage}）</div>;
    }
  };
  return (
    <CentralLayout
      currentPage={centralPage}
      onNavigate={setCentralPage}
      onLogout={() => setIsLoggedIn(false)}
    >
      {renderCentralPage()}
    </CentralLayout>
  );
}
```

### Step 4: 验证

```bash
cd /Users/qq.huang/GRYBY/frontend
npx tsc --noEmit 2>&1 | grep "admin/"
```

Expected: 无新增错误。

---

## Task 4: 中央控制台其余 3 页（Agent-central-pages，Task 3 完成后）

**Files:**
- Create: `frontend/admin/pages/central/CrossCityDashboardPage.tsx`
- Create: `frontend/admin/pages/central/OperationalDrilldownPage.tsx`
- Create: `frontend/admin/pages/central/CityManagementPage.tsx`
- Modify: `frontend/admin/App.tsx`（接入 3 个新页面）

### Step 1: CrossCityDashboardPage.tsx

创建 `frontend/admin/pages/central/CrossCityDashboardPage.tsx`：

**核心内容：**
- 顶部：指标选择 Tab（服务完成率 / 签约有效率 / Care Gap关闭率 / 随访覆盖率 / 活跃参保人比例）
- 主体：城市横向对比表格（城市名 + 指标值 + 颜色进度条 + 城市排名）
- 底部：近7天趋势线（简单数字序列展示，不依赖图表库）
- 数据来源：`getCrossKpi()` from api.ts

```tsx
import React, { useEffect, useState } from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { getCrossKpi, CrossCityKpi } from '../../api';

const KPI_TABS = [
  { key: 'serviceCompletionRate' as const, label: '服务完成率', target: 0.85 },
  { key: 'contractValidRate'     as const, label: '签约有效率', target: 0.85 },
  { key: 'careGapCloseRate'      as const, label: 'Care Gap关闭率', target: 0.70 },
  { key: 'followupCoverageRate'  as const, label: '随访覆盖率', target: 0.80 },
  { key: 'activeRate'            as const, label: '活跃参保人', target: 0.60 },
];

type KpiKey = typeof KPI_TABS[number]['key'];

const CrossCityDashboardPage: React.FC = () => {
  const [kpiData, setKpiData] = useState<CrossCityKpi[]>([]);
  const [activeKpi, setActiveKpi] = useState<KpiKey>('serviceCompletionRate');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCrossKpi().then(data => { setKpiData(data); setLoading(false); });
  }, []);

  const currentTab = KPI_TABS.find(t => t.key === activeKpi)!;
  const sorted = [...kpiData].sort((a, b) => b[activeKpi] - a[activeKpi]);
  const avg = kpiData.length ? kpiData.reduce((s, d) => s + d[activeKpi], 0) / kpiData.length : 0;

  return (
    <div className="p-6 space-y-5">
      <div>
        <h2 className="text-xl font-black text-gray-900">跨城市 KPI 看板</h2>
        <p className="text-sm text-gray-400 mt-0.5">城市横向对比 · 均值 {(avg * 100).toFixed(1)}%</p>
      </div>

      {/* KPI 选择 Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
        {KPI_TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveKpi(tab.key)}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-colors ${
              activeKpi === tab.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 对比表格 */}
      {loading ? (
        <div className="text-center py-12 text-gray-400">加载中...</div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-5 py-3 text-left text-xs font-bold text-gray-400">排名</th>
                <th className="px-5 py-3 text-left text-xs font-bold text-gray-400">城市</th>
                <th className="px-5 py-3 text-left text-xs font-bold text-gray-400">{currentTab.label}</th>
                <th className="px-5 py-3 text-left text-xs font-bold text-gray-400">vs 目标 ({(currentTab.target * 100).toFixed(0)}%)</th>
                <th className="px-5 py-3 text-left text-xs font-bold text-gray-400">近7天趋势</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((city, idx) => {
                const val = city[activeKpi];
                const diff = val - currentTab.target;
                return (
                  <tr key={city.cityCode} className="border-t border-gray-50 hover:bg-gray-50">
                    <td className="px-5 py-3">
                      <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ${
                        idx === 0 ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-500'
                      }`}>{idx + 1}</span>
                    </td>
                    <td className="px-5 py-3 font-bold text-gray-800">{city.cityName}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className={`text-sm font-black ${val >= currentTab.target ? 'text-green-600' : 'text-red-500'}`}>
                          {(val * 100).toFixed(1)}%
                        </span>
                        <div className="w-24 h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${val >= currentTab.target ? 'bg-green-500' : val >= currentTab.target * 0.85 ? 'bg-amber-500' : 'bg-red-500'}`}
                            style={{ width: `${Math.min(val * 100, 100)}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <span className={`flex items-center gap-1 text-xs font-bold ${diff >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                        {diff >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                        {diff >= 0 ? '+' : ''}{(diff * 100).toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-end gap-0.5 h-5">
                        {city.trend.map((t, i) => (
                          <div
                            key={i}
                            className={`w-2 rounded-sm ${t >= currentTab.target ? 'bg-green-400' : 'bg-amber-400'}`}
                            style={{ height: `${Math.max(t * 100 * 0.2, 2)}px` }}
                          />
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="px-5 py-3 bg-gray-50 border-t border-gray-100 flex items-center justify-between text-xs text-gray-400">
            <span>全国平均：<span className="font-bold text-gray-700">{(avg * 100).toFixed(1)}%</span></span>
            <span>目标线：{(currentTab.target * 100).toFixed(0)}%</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default CrossCityDashboardPage;
```

### Step 2: OperationalDrilldownPage.tsx

创建 `frontend/admin/pages/central/OperationalDrilldownPage.tsx`：

**核心内容：**
- 顶部：城市选择器（下拉或城市 Tab）
- 左列：工单数量 by 类型（随访/转诊/长护/其他）+ 预警统计（紧急/一般）
- 右列：Care Gap 关闭率分布表（Gap名 + 进度条 + 逾期数）
- 底部提示："需查看具体工单详情，请进入城市管理端"+ 跳转链接样式按钮
- 数据来源：`getOperationalSnapshot(cityCode)` from api.ts

```tsx
import React, { useEffect, useState } from 'react';
import { AlertTriangle, FileText, ExternalLink } from 'lucide-react';
import { getOperationalSnapshot, OperationalSnapshot, MOCK_CITY_PROJECTS } from '../../api';

const OperationalDrilldownPage: React.FC = () => {
  const cities = MOCK_CITY_PROJECTS.filter(c => c.status !== 'offline');
  const [selectedCode, setSelectedCode] = useState(cities[0]?.cityCode ?? '');
  const [snapshot, setSnapshot] = useState<OperationalSnapshot | undefined>();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedCode) return;
    setLoading(true);
    getOperationalSnapshot(selectedCode).then(data => {
      setSnapshot(data);
      setLoading(false);
    });
  }, [selectedCode]);

  return (
    <div className="p-6 space-y-5">
      <div>
        <h2 className="text-xl font-black text-gray-900">运营摘要下钻</h2>
        <p className="text-sm text-gray-400 mt-0.5">选择城市查看聚合运营数据（不含个人信息）</p>
      </div>

      {/* 城市选择 */}
      <div className="flex gap-2">
        {cities.map(city => (
          <button
            key={city.cityCode}
            onClick={() => setSelectedCode(city.cityCode)}
            className={`px-4 py-2 rounded-xl text-sm font-bold border transition-colors ${
              selectedCode === city.cityCode
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-600 border-gray-200 hover:border-blue-400'
            }`}
          >
            {city.cityName}
          </button>
        ))}
      </div>

      {loading && <div className="text-center py-12 text-gray-400">加载中...</div>}

      {!loading && snapshot && (
        <div className="grid grid-cols-2 gap-4">
          {/* 左：工单 + 预警 */}
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-gray-100 p-4">
              <p className="text-sm font-bold text-gray-700 mb-3">工单分布（共 {snapshot.openWorkorders} 条）</p>
              {Object.entries(snapshot.workordersByType).map(([type, count]) => {
                const labels: Record<string, string> = { followup: '随访', referral: '转诊', ltc: '长护', other: '其他' };
                const pct = Math.round(count / snapshot.openWorkorders * 100);
                return (
                  <div key={type} className="mb-2.5">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-gray-500">{labels[type]}</span>
                      <span className="font-bold text-gray-700">{count} 条 ({pct}%)</span>
                    </div>
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-400 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-white rounded-xl border border-gray-100 p-4">
              <p className="text-sm font-bold text-gray-700 mb-3">预警统计</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-red-50 rounded-xl p-3 text-center">
                  <AlertTriangle className="w-5 h-5 text-red-500 mx-auto mb-1" />
                  <p className="text-2xl font-black text-red-600">{snapshot.criticalAlerts}</p>
                  <p className="text-xs text-red-400">紧急预警</p>
                </div>
                <div className="bg-amber-50 rounded-xl p-3 text-center">
                  <AlertTriangle className="w-5 h-5 text-amber-500 mx-auto mb-1" />
                  <p className="text-2xl font-black text-amber-600">{snapshot.warningAlerts}</p>
                  <p className="text-xs text-amber-400">一般预警</p>
                </div>
              </div>
            </div>
          </div>

          {/* 右：Care Gap */}
          <div className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-sm font-bold text-gray-700 mb-3">Care Gap 关闭率</p>
            <div className="space-y-4">
              {snapshot.careGapByType.map((gap, i) => (
                <div key={i}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-gray-600 font-medium">{gap.gapName}</span>
                    <span className={`font-black ${gap.closeRate >= 0.7 ? 'text-green-600' : gap.closeRate >= 0.5 ? 'text-amber-600' : 'text-red-500'}`}>
                      {(gap.closeRate * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden mb-1">
                    <div
                      className={`h-full rounded-full ${gap.closeRate >= 0.7 ? 'bg-green-500' : gap.closeRate >= 0.5 ? 'bg-amber-500' : 'bg-red-500'}`}
                      style={{ width: `${gap.closeRate * 100}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-gray-400">{gap.overdueCount} 条逾期未关闭</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 下钻提示 */}
      <div className="bg-blue-50 rounded-xl border border-blue-100 p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FileText className="w-5 h-5 text-blue-500" />
          <div>
            <p className="text-sm font-bold text-blue-800">需要查看具体工单或参保人详情？</p>
            <p className="text-xs text-blue-500 mt-0.5">具体工单和参保人数据存储在城市实例内，需进入对应城市管理端查看</p>
          </div>
        </div>
        <button className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700">
          进入城市管理端 <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export default OperationalDrilldownPage;
```

### Step 3: CityManagementPage.tsx

创建 `frontend/admin/pages/central/CityManagementPage.tsx`：

**核心内容：**
- 城市实例列表（表格）：城市名 / 状态 / API endpoint / 最后同步 / 操作（编辑 / 重置Key）
- 新增城市按钮（弹窗表单：城市名 / 省份 / API地址 / 自动生成 API Key）
- 数据来源：`getCityProjects()` from api.ts

```tsx
import React, { useEffect, useState } from 'react';
import { Plus, Key, Edit2, Trash2, Building2, X, Copy } from 'lucide-react';
import { getCityProjects, CityProject } from '../../api';

const STATUS_CONFIG = {
  online:  { label: '在线',  color: 'bg-green-100 text-green-700' },
  warning: { label: '异常',  color: 'bg-amber-100 text-amber-700' },
  offline: { label: '离线',  color: 'bg-gray-100 text-gray-500' },
};

const CityManagementPage: React.FC = () => {
  const [cities, setCities] = useState<CityProject[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCityProjects().then(data => { setCities(data); setLoading(false); });
  }, []);

  const generateApiKey = () => `sk-hgi-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36)}`;

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-gray-900">城市项目管理</h2>
          <p className="text-sm text-gray-400 mt-0.5">注册和管理各城市实例的接入配置</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-1.5 px-4 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" /> 新增城市实例
        </button>
      </div>

      {/* 表格 */}
      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              {['城市', '省份', '状态', '最后同步', 'API Endpoint', '操作'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-bold text-gray-400">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">加载中...</td></tr>
            ) : cities.map(city => {
              const s = STATUS_CONFIG[city.status];
              return (
                <tr key={city.cityCode} className="border-t border-gray-50 hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-gray-400" />
                      <span className="font-bold text-gray-800">{city.cityName}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{city.province}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${s.color}`}>{s.label}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 font-mono text-xs">{city.lastSyncAt}</td>
                  <td className="px-4 py-3">
                    <code className="text-[10px] bg-gray-100 px-2 py-0.5 rounded text-gray-600">
                      https://{city.cityCode.toLowerCase()}.hgi.com/api
                    </code>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg">
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button className="p-1.5 text-gray-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg" title="重置 API Key">
                        <Key className="w-3.5 h-3.5" />
                      </button>
                      <button className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 新增城市 Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-black text-gray-900">新增城市实例</h3>
              <button onClick={() => setShowAddModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              {[
                { label: '城市名称', placeholder: '如：武汉市' },
                { label: '省份', placeholder: '如：湖北' },
                { label: 'API 地址', placeholder: 'https://wh.hgi.com/api' },
              ].map(field => (
                <div key={field.label}>
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-1.5">{field.label}</label>
                  <input
                    type="text"
                    placeholder={field.placeholder}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                </div>
              ))}
              <div>
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-1.5">API Key（自动生成）</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    defaultValue={generateApiKey()}
                    className="flex-1 border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-gray-50 font-mono text-xs text-gray-600"
                  />
                  <button className="px-3 py-2 border border-gray-200 rounded-xl hover:bg-gray-50">
                    <Copy className="w-4 h-4 text-gray-400" />
                  </button>
                </div>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowAddModal(false)} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm font-bold text-gray-500 hover:bg-gray-50">取消</button>
              <button onClick={() => setShowAddModal(false)} className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700">确认新增</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CityManagementPage;
```

### Step 4: 接入 App.tsx — 完善 renderCentralPage

将 `renderCentralPage` 函数更新为完整路由：

```tsx
import CrossCityDashboardPage from './pages/central/CrossCityDashboardPage';
import OperationalDrilldownPage from './pages/central/OperationalDrilldownPage';
import CityManagementPage from './pages/central/CityManagementPage';

// renderCentralPage:
const renderCentralPage = () => {
  switch (centralPage) {
    case 'central-overview':    return <ProjectOverviewPage />;
    case 'central-kpi':         return <CrossCityDashboardPage />;
    case 'central-operational': return <OperationalDrilldownPage />;
    case 'central-cities':      return <CityManagementPage />;
    case 'central-settings':    return <div className="p-8 text-gray-400">系统设置（开发中）</div>;
    default:                    return <div className="p-8 text-gray-400">页面不存在</div>;
  }
};
```

### Step 5: 最终验证

```bash
cd /Users/qq.huang/GRYBY/frontend
npx tsc --noEmit 2>&1 | grep "admin/"
```

Expected: 无新增错误。

---

## 执行顺序

```
Task 1 (Agent-infra)
  ↓ 完成后并发启动
  ├── Task 2 (Agent-city)         — Layout + CityConfigPage
  ├── Task 3 (Agent-central-infra) — api.ts + CentralLayout + ProjectOverviewPage
  └── Task 4 (Agent-central-pages) — 3 中央页面（依赖 Task 3 的 api.ts types，可同步开始）
```

Tasks 3 和 4 可同时开始，因为 Task 4 中的 api.ts imports 在文件创建时已知类型，TypeScript 编译最后统一验证。

---

*实施计划版本：v1.0 | 2026-03-01*
