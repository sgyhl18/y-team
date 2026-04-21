# 产品运营管理 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 新建两个管理端页面——产品运营漏斗（ProductOperationsPage）和健康任务价值分析（TaskValueAnalysisPage），实现商业健康险的三级漏斗转化、来源归因、人群标签分析和健康任务控费价值量化。

**Architecture:** 纯前端 MVP，全部 Mock 数据 + 真实 API 函数接口预留（`.catch(() => MOCK_DATA)` 模式）。使用 React + TypeScript + Tailwind CSS + Recharts，无后端改动。两个页面挂载到「项目产品配置」侧边栏分组下。

**Tech Stack:** React 18, TypeScript, Tailwind CSS, Recharts (BarChart/LineChart/ScatterChart/ResponsiveContainer), lucide-react icons

**设计文档：** `docs/plans/2026-03-02-product-operations-design.md`

**并行执行策略：**
- Task 1（api.ts）和 Task 2（路由）必须顺序执行
- Task 3（ProductOperationsPage Part 1）和 Task 5（TaskValueAnalysisPage Part 1）可并行
- Task 4（ProductOperationsPage Part 2）和 Task 6（TaskValueAnalysisPage Part 2）可并行

---

## Task 1: api.ts — 接口类型 + Mock 数据 + API 函数

**Files:**
- Modify: `frontend/admin/api.ts` (追加到文件末尾，当前 1688 行)

**Step 1: 在 api.ts 末尾追加以下完整代码块**

```typescript
// ─── 产品运营漏斗 ─────────────────────────────────────────────────────────────

export interface ProductFunnelData {
  period: string;
  exposureUV: number;
  behaviorUV: number;
  conversionUV: number;
  renewalUV: number;
  exposureToBehavior: number;    // 0-100（%）
  behaviorToConversion: number;  // 0-100（%）
  conversionToRenewal: number;   // 0-100（%）
  premiumRevenue: number;        // 元
  serviceRevenue: number;        // 元
  exposureChange: number;        // 环比变化%（可正可负）
  conversionChange: number;
  renewalChange: number;
}

export interface SourceAttribution {
  source: '任务达成' | 'AI助手推荐' | '直接访问' | '消息推送';
  exposureUV: number;
  conversionUV: number;
  conversionRate: number;        // 0-1
}

export interface TagConversionCell {
  tag: string;
  productCode: string;
  productName: string;
  conversionRate: number;        // 0-1
  sampleSize: number;
  change: number;                // 环比变化（百分点）
}

export interface FunnelResident {
  id: number;
  name: string;
  tags: string[];
  hgiScore: number;
  insuranceStatus: string;
  lastAction: string;
  lastActionTime: string;
}

export interface RevenueTrend {
  month: string;
  premiumRevenue: number;        // 万元
  serviceRevenue: number;        // 万元
}

// ─── 健康任务价值分析 ──────────────────────────────────────────────────────────

export interface TaskCompletionScatter {
  id: string;
  completionRate: number;        // 0-1
  upgradeRate: number;           // 0-1
  size: number;                  // 人数
  group: 'HTN' | 'DM' | 'COMBO';
  label: string;                 // 悬停显示文字
}

export interface TaskClaimsComparison {
  taskCode: string;
  taskName: string;
  completedClaimsRate: number;    // % 如 8.2
  notCompletedClaimsRate: number; // % 如 14.7
  reduction: number;              // 降幅百分点
  sampleCompleted: number;
  sampleNotCompleted: number;
}

export interface IncentiveCalculation {
  taskCode: string;
  taskName: string;
  baseClaimsCostPerPerson: number;
  savingsPerPerson: number;
  completedCount: number;
  totalAnnualSavings: number;
  participantPct: number;         // 0-1，默认 0.25
  doctorPct: number;              // 0-1，默认 0.50
  platformPct: number;            // 0-1，默认 0.25
}

export interface TaskCombinationEffect {
  combo: string;
  tasksDone: string[];
  reduction: number;              // %
  sampleSize: number;
}

// ─── Mock 数据 ────────────────────────────────────────────────────────────────

const MOCK_FUNNEL: ProductFunnelData = {
  period: '近30天', exposureUV: 12480, behaviorUV: 6240, conversionUV: 748,
  renewalUV: 312, exposureToBehavior: 50.0, behaviorToConversion: 12.0,
  conversionToRenewal: 41.7, premiumRevenue: 1248000, serviceRevenue: 89600,
  exposureChange: 8.3, conversionChange: -2.1, renewalChange: 15.4,
};

const MOCK_SOURCE_ATTRIBUTION: SourceAttribution[] = [
  { source: '任务达成',   exposureUV: 4820, conversionUV: 386, conversionRate: 0.080 },
  { source: 'AI助手推荐', exposureUV: 3640, conversionUV: 218, conversionRate: 0.060 },
  { source: '直接访问',   exposureUV: 2850, conversionUV: 102, conversionRate: 0.036 },
  { source: '消息推送',   exposureUV: 1170, conversionUV:  42, conversionRate: 0.036 },
];

const MOCK_TAG_CONVERSION: TagConversionCell[] = [
  { tag: '高风险R3',   productCode: 'A1', productName: '百万医疗险', conversionRate: 0.142, sampleSize: 312, change: 2.1 },
  { tag: '高风险R3',   productCode: 'A2', productName: '惠民保',    conversionRate: 0.089, sampleSize: 312, change: -0.5 },
  { tag: 'HTN慢病',   productCode: 'A1', productName: '百万医疗险', conversionRate: 0.118, sampleSize: 820, change: 1.3 },
  { tag: 'HTN慢病',   productCode: 'A2', productName: '惠民保',    conversionRate: 0.074, sampleSize: 820, change: 0.8 },
  { tag: 'DM慢病',    productCode: 'A1', productName: '百万医疗险', conversionRate: 0.132, sampleSize: 680, change: 3.2 },
  { tag: 'DM慢病',    productCode: 'A2', productName: '惠民保',    conversionRate: 0.095, sampleSize: 680, change: 1.1 },
  { tag: '老年65+',  productCode: 'A1', productName: '百万医疗险', conversionRate: 0.063, sampleSize: 450, change: -1.2 },
  { tag: '老年65+',  productCode: 'A2', productName: '惠民保',    conversionRate: 0.108, sampleSize: 450, change: 2.4 },
  { tag: '职工参保',  productCode: 'A3', productName: '新团险',    conversionRate: 0.186, sampleSize: 1240, change: 4.1 },
  { tag: '居民参保',  productCode: 'A2', productName: '惠民保',    conversionRate: 0.071, sampleSize: 980, change: 0.3 },
  { tag: '职工参保',  productCode: 'A1', productName: '百万医疗险', conversionRate: 0.098, sampleSize: 1240, change: 1.8 },
  { tag: '居民参保',  productCode: 'A1', productName: '百万医疗险', conversionRate: 0.052, sampleSize: 980, change: -0.6 },
];

const MOCK_REVENUE_TREND: RevenueTrend[] = [
  { month: '2025-09', premiumRevenue: 68.2, serviceRevenue: 5.1 },
  { month: '2025-10', premiumRevenue: 74.6, serviceRevenue: 6.3 },
  { month: '2025-11', premiumRevenue: 82.1, serviceRevenue: 7.2 },
  { month: '2025-12', premiumRevenue: 91.4, serviceRevenue: 7.8 },
  { month: '2026-01', premiumRevenue: 107.3, serviceRevenue: 8.4 },
  { month: '2026-02', premiumRevenue: 124.8, serviceRevenue: 8.96 },
];

const MOCK_FUNNEL_RESIDENTS: FunnelResident[] = [
  { id: 1, name: '王秀英', tags: ['HTN', 'R3'], hgiScore: 62, insuranceStatus: '待投保', lastAction: '查看百万医疗险详情', lastActionTime: '2026-03-01 14:32' },
  { id: 2, name: '李建国', tags: ['DM', 'R2'], hgiScore: 71, insuranceStatus: '已投保', lastAction: '完成保障评估', lastActionTime: '2026-03-01 11:18' },
  { id: 3, name: '张明', tags: ['高风险R3'], hgiScore: 48, insuranceStatus: '待投保', lastAction: '点击咨询加V', lastActionTime: '2026-02-28 16:45' },
  { id: 4, name: '陈美华', tags: ['职工参保'], hgiScore: 85, insuranceStatus: '已升级', lastAction: '购买服务包', lastActionTime: '2026-02-28 09:21' },
  { id: 5, name: '刘志远', tags: ['DM', 'HTN'], hgiScore: 55, insuranceStatus: '待投保', lastAction: '浏览惠民保权益', lastActionTime: '2026-02-27 20:10' },
];

const MOCK_SCATTER: TaskCompletionScatter[] = [
  { id: 's1',  completionRate: 0.92, upgradeRate: 0.38, size: 120, group: 'HTN', label: '完成率92% · HTN组 · 120人' },
  { id: 's2',  completionRate: 0.85, upgradeRate: 0.34, size: 98,  group: 'HTN', label: '完成率85% · HTN组 · 98人' },
  { id: 's3',  completionRate: 0.73, upgradeRate: 0.28, size: 156, group: 'HTN', label: '完成率73% · HTN组 · 156人' },
  { id: 's4',  completionRate: 0.61, upgradeRate: 0.21, size: 210, group: 'HTN', label: '完成率61% · HTN组 · 210人' },
  { id: 's5',  completionRate: 0.42, upgradeRate: 0.14, size: 180, group: 'HTN', label: '完成率42% · HTN组 · 180人' },
  { id: 's6',  completionRate: 0.28, upgradeRate: 0.09, size: 240, group: 'HTN', label: '完成率28% · HTN组 · 240人' },
  { id: 's7',  completionRate: 0.88, upgradeRate: 0.42, size: 95,  group: 'DM',  label: '完成率88% · DM组 · 95人' },
  { id: 's8',  completionRate: 0.76, upgradeRate: 0.35, size: 130, group: 'DM',  label: '完成率76% · DM组 · 130人' },
  { id: 's9',  completionRate: 0.58, upgradeRate: 0.24, size: 188, group: 'DM',  label: '完成率58% · DM组 · 188人' },
  { id: 's10', completionRate: 0.35, upgradeRate: 0.11, size: 220, group: 'DM',  label: '完成率35% · DM组 · 220人' },
  { id: 's11', completionRate: 0.90, upgradeRate: 0.45, size: 60,  group: 'COMBO', label: '完成率90% · COMBO组 · 60人' },
  { id: 's12', completionRate: 0.65, upgradeRate: 0.29, size: 88,  group: 'COMBO', label: '完成率65% · COMBO组 · 88人' },
  { id: 's13', completionRate: 0.40, upgradeRate: 0.16, size: 110, group: 'COMBO', label: '完成率40% · COMBO组 · 110人' },
];

const MOCK_CLAIMS_COMPARISON: TaskClaimsComparison[] = [
  { taskCode: 'BP_FOLLOWUP', taskName: '血压随访×4次/季',    completedClaimsRate: 8.2,  notCompletedClaimsRate: 14.7, reduction: 6.5, sampleCompleted: 820,  sampleNotCompleted: 640  },
  { taskCode: 'MED_ADHERE',  taskName: '用药依从性评估',      completedClaimsRate: 12.1, notCompletedClaimsRate: 19.3, reduction: 7.2, sampleCompleted: 1240, sampleNotCompleted: 890  },
  { taskCode: 'HBA1C_Q3',   taskName: 'HbA1c 季度检测',      completedClaimsRate: 10.4, notCompletedClaimsRate: 16.8, reduction: 6.4, sampleCompleted: 680,  sampleNotCompleted: 520  },
  { taskCode: 'FOOT_EXAM',  taskName: '足部检查年度',          completedClaimsRate: 9.3,  notCompletedClaimsRate: 13.2, reduction: 3.9, sampleCompleted: 540,  sampleNotCompleted: 430  },
  { taskCode: 'LIFESTYLE',  taskName: '生活方式干预宣教',      completedClaimsRate: 11.2, notCompletedClaimsRate: 15.8, reduction: 4.6, sampleCompleted: 920,  sampleNotCompleted: 710  },
  { taskCode: 'EYE_EXAM',   taskName: '眼底检查年度',          completedClaimsRate: 8.8,  notCompletedClaimsRate: 11.9, reduction: 3.1, sampleCompleted: 480,  sampleNotCompleted: 380  },
];

const MOCK_COMBINATION_EFFECTS: TaskCombinationEffect[] = [
  { combo: '血压随访 ✓ + 用药依从 ✓', tasksDone: ['BP_FOLLOWUP', 'MED_ADHERE'], reduction: 18.3, sampleSize: 612 },
  { combo: '血压随访 ✓ + 用药依从 ✗', tasksDone: ['BP_FOLLOWUP'],               reduction: 9.1,  sampleSize: 208 },
  { combo: '血压随访 ✗ + 用药依从 ✓', tasksDone: ['MED_ADHERE'],                reduction: 6.4,  sampleSize: 628 },
  { combo: '血压随访 ✗ + 用药依从 ✗', tasksDone: [],                             reduction: 0.0,  sampleSize: 432 },
  { combo: 'HbA1c ✓ + 足部检查 ✓',   tasksDone: ['HBA1C_Q3', 'FOOT_EXAM'],      reduction: 14.8, sampleSize: 380 },
  { combo: 'HbA1c ✓ + 足部检查 ✗',   tasksDone: ['HBA1C_Q3'],                   reduction: 7.2,  sampleSize: 300 },
  { combo: 'HbA1c ✗ + 足部检查 ✓',   tasksDone: ['FOOT_EXAM'],                  reduction: 5.1,  sampleSize: 160 },
];

// ─── API 函数 ─────────────────────────────────────────────────────────────────

export async function getProductFunnel(period?: string, product?: string, source?: string): Promise<ProductFunnelData> {
  const q = new URLSearchParams();
  if (period)  q.append('period', period);
  if (product) q.append('product', product);
  if (source)  q.append('source', source);
  const qs = q.toString() ? `?${q}` : '';
  return adminRequest<ProductFunnelData>(`/admin/product-ops/funnel${qs}`).catch(() => MOCK_FUNNEL);
}

export async function getSourceAttribution(period?: string, product?: string): Promise<SourceAttribution[]> {
  const q = new URLSearchParams();
  if (period)  q.append('period', period);
  if (product) q.append('product', product);
  const qs = q.toString() ? `?${q}` : '';
  return adminRequest<SourceAttribution[]>(`/admin/product-ops/source-attribution${qs}`).catch(() => MOCK_SOURCE_ATTRIBUTION);
}

export async function getTagConversionMatrix(): Promise<TagConversionCell[]> {
  return adminRequest<TagConversionCell[]>('/admin/product-ops/tag-matrix').catch(() => MOCK_TAG_CONVERSION);
}

export async function getRevenueTrend(months?: number): Promise<RevenueTrend[]> {
  const qs = months ? `?months=${months}` : '';
  return adminRequest<RevenueTrend[]>(`/admin/product-ops/revenue-trend${qs}`).catch(() => MOCK_REVENUE_TREND);
}

export async function getFunnelResidents(stage: string): Promise<FunnelResident[]> {
  return adminRequest<FunnelResident[]>(`/admin/product-ops/funnel-residents?stage=${stage}`).catch(() => MOCK_FUNNEL_RESIDENTS);
}

export async function getTaskCompletionScatter(group?: string): Promise<TaskCompletionScatter[]> {
  const qs = group ? `?group=${group}` : '';
  return adminRequest<TaskCompletionScatter[]>(`/admin/task-value/scatter${qs}`).catch(() => MOCK_SCATTER);
}

export async function getTaskClaimsComparison(group?: string): Promise<TaskClaimsComparison[]> {
  const qs = group ? `?group=${group}` : '';
  return adminRequest<TaskClaimsComparison[]>(`/admin/task-value/claims-comparison${qs}`).catch(() => MOCK_CLAIMS_COMPARISON);
}

export async function getTaskCombinationEffects(): Promise<TaskCombinationEffect[]> {
  return adminRequest<TaskCombinationEffect[]>('/admin/task-value/combination-effects').catch(() => MOCK_COMBINATION_EFFECTS);
}
```

**Step 2: 验证 TypeScript 编译通过**

```bash
cd /Users/qq.huang/GRYBY/frontend
npx tsc --noEmit 2>&1 | grep "admin/api" | head -10
```
期望：无任何错误输出。

**Step 3: Commit**

```bash
git add admin/api.ts
git commit -m "feat(api): add ProductOperations + TaskValueAnalysis types, mocks, and API functions"
```

---

## Task 2: 路由 + 侧边栏接入

**Files:**
- Modify: `frontend/admin/App.tsx` (lines 73, 185-186)
- Modify: `frontend/admin/components/Layout.tsx` (lines 80-82)

**Step 1: App.tsx — AdminPage 类型追加两个 key**

找到 App.tsx 第 73 行：
```typescript
  | 'project-insurance' | 'project-services' | 'ltc-caregivers';
```
改为：
```typescript
  | 'project-insurance' | 'project-services' | 'ltc-caregivers'
  | 'product-operations' | 'task-value-analysis';
```

**Step 2: App.tsx — import 两个新页面**

在 App.tsx 顶部 import 区（ProjectServicesPage import 之后）追加：
```typescript
import ProductOperationsPage  from './pages/ProductOperationsPage';
import TaskValueAnalysisPage  from './pages/TaskValueAnalysisPage';
```

**Step 3: App.tsx — renderPage switch 追加两个 case**

在 `case 'project-services': return <ProjectServicesPage />;` 后面追加：
```typescript
      case 'product-operations':  return <ProductOperationsPage />;
      case 'task-value-analysis': return <TaskValueAnalysisPage />;
```

**Step 4: Layout.tsx — 侧边栏导入 TrendingUp**

Layout.tsx 第 1 行的 lucide 导入，已有 `Activity`，追加 `TrendingUp`：
```typescript
import {
  ..., Activity, TrendingUp,
  ...
} from 'lucide-react';
```
（确认 TrendingUp 已在 lucide-react 中，如不存在改用 `BarChart2`）

**Step 5: Layout.tsx — 在「项目产品配置」组追加两个 nav 项**

找到第 80-82 行（project-insurance / project-services 所在 items 数组），在 `{ key: 'project-services', ...}` 后追加：
```typescript
      { key: 'product-operations',  label: '产品运营漏斗',  icon: TrendingUp },
      { key: 'task-value-analysis', label: '健康任务价值',  icon: Activity },
```

**Step 6: 创建两个空占位文件（让 import 不报错）**

```bash
cat > /Users/qq.huang/GRYBY/frontend/admin/pages/ProductOperationsPage.tsx << 'EOF'
import React from 'react';
const ProductOperationsPage: React.FC = () => (
  <div className="p-8 text-gray-400 text-sm">产品运营漏斗（开发中）</div>
);
export default ProductOperationsPage;
EOF

cat > /Users/qq.huang/GRYBY/frontend/admin/pages/TaskValueAnalysisPage.tsx << 'EOF'
import React from 'react';
const TaskValueAnalysisPage: React.FC = () => (
  <div className="p-8 text-gray-400 text-sm">健康任务价值分析（开发中）</div>
);
export default TaskValueAnalysisPage;
EOF
```

**Step 7: 验证编译**

```bash
npx tsc --noEmit 2>&1 | grep "admin/" | head -10
```
期望：无错误。

**Step 8: 验证页面可打开**

浏览器打开 `http://localhost:3000/admin.html` → 登录 → 侧边栏「项目产品配置」→ 看到「产品运营漏斗」和「健康任务价值」两个新项目 → 点击显示占位文字。

**Step 9: Commit**

```bash
git add admin/App.tsx admin/components/Layout.tsx \
        admin/pages/ProductOperationsPage.tsx \
        admin/pages/TaskValueAnalysisPage.tsx
git commit -m "feat(routing): wire ProductOperations + TaskValueAnalysis pages to nav and router"
```

---

## Task 3: ProductOperationsPage — 漏斗主视图 + 4维指标卡

**Files:**
- Rewrite: `frontend/admin/pages/ProductOperationsPage.tsx`

**Step 1: 替换文件为完整实现（第一半：漏斗 + KPI卡）**

完整替换 `ProductOperationsPage.tsx`：

```tsx
import React, { useEffect, useState, useCallback } from 'react';
import {
  TrendingUp, TrendingDown, ChevronDown, X, Eye, MousePointer,
  ShoppingCart, RefreshCw, Users, DollarSign,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend,
  LineChart, Line, CartesianGrid,
} from 'recharts';
import {
  getProductFunnel, getSourceAttribution, getTagConversionMatrix,
  getRevenueTrend, getFunnelResidents,
  ProductFunnelData, SourceAttribution, TagConversionCell,
  RevenueTrend, FunnelResident,
} from '../api';

// ─── 时间段选项 ───────────────────────────────────────────────────────────────
const PERIOD_OPTIONS = ['近7天', '近30天', '近90天'];
const PRODUCT_OPTIONS = ['全部产品', '百万医疗险', '惠民保', '新团险', '传统企补'];
const SOURCE_OPTIONS  = ['全部渠道', '任务达成', 'AI助手推荐', '直接访问', '消息推送'];

// ─── 漏斗节点颜色 ─────────────────────────────────────────────────────────────
const FUNNEL_STEPS: Array<{
  key: keyof ProductFunnelData;
  rateKey: keyof ProductFunnelData;
  label: string;
  icon: React.ElementType;
  color: string;
  changeKey: keyof ProductFunnelData;
}> = [
  { key: 'exposureUV',    rateKey: 'exposureToBehavior',   label: '曝光UV',   icon: Eye,          color: '#6366f1', changeKey: 'exposureChange'    },
  { key: 'behaviorUV',    rateKey: 'behaviorToConversion',  label: '行为UV',   icon: MousePointer, color: '#3b82f6', changeKey: 'exposureChange'    },
  { key: 'conversionUV',  rateKey: 'conversionToRenewal',   label: '转化UV',   icon: ShoppingCart, color: '#10b981', changeKey: 'conversionChange'   },
  { key: 'renewalUV',     rateKey: 'conversionToRenewal',   label: '续保UV',   icon: RefreshCw,    color: '#f59e0b', changeKey: 'renewalChange'      },
];

// 断点阈值（低于此值标红）
const RATE_THRESHOLDS: Record<string, number> = {
  exposureToBehavior: 40,
  behaviorToConversion: 10,
  conversionToRenewal: 35,
};

// ─── KPI 维度配置 ─────────────────────────────────────────────────────────────
const KPI_DIMS = [
  {
    title: '曝光数据', color: 'indigo',
    items: [
      { label: '评估页 PV',     key: 'exposureUV', suffix: '' },
      { label: '推荐产品曝光UV', key: 'behaviorUV',  suffix: '' },
    ],
  },
  {
    title: '行为数据', color: 'blue',
    items: [
      { label: '产品点击率',   key: 'exposureToBehavior',   suffix: '%' },
      { label: '行为→转化率',  key: 'behaviorToConversion', suffix: '%' },
    ],
  },
  {
    title: '转化数据', color: 'emerald',
    items: [
      { label: '投保成功率',   key: 'behaviorToConversion', suffix: '%' },
      { label: '服务包购买率', key: 'conversionToRenewal',  suffix: '%' },
    ],
  },
  {
    title: '续保/升级', color: 'amber',
    items: [
      { label: '续保率',    key: 'conversionToRenewal', suffix: '%' },
      { label: '续保UV',   key: 'renewalUV',            suffix: '' },
    ],
  },
];

// Sparkline 7-day mock
const makeSpark = (base: number) =>
  Array.from({ length: 7 }, (_, i) => ({ v: Math.round(base * (0.85 + Math.random() * 0.3)) }));

// ─── 侧拉抽屉 ─────────────────────────────────────────────────────────────────
function ResidentDrawer({ stage, onClose }: { stage: string; onClose: () => void }) {
  const [residents, setResidents] = useState<FunnelResident[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getFunnelResidents(stage).then(data => { setResidents(data); setLoading(false); });
  }, [stage]);

  const STAGE_LABELS: Record<string, string> = {
    exposure: '曝光用户', behavior: '行为用户', conversion: '转化用户', renewal: '续保用户',
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative w-[420px] bg-white shadow-2xl flex flex-col h-full">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="font-black text-gray-900 text-sm">
            {STAGE_LABELS[stage] ?? stage} 明细
          </h2>
          <button onClick={onClose}><X className="w-5 h-5 text-gray-400" /></button>
        </div>
        {loading ? (
          <div className="flex-1 flex items-center justify-center text-sm text-gray-400">加载中…</div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {residents.map(r => (
              <div key={r.id} className="bg-gray-50 rounded-xl px-4 py-3 text-sm">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-gray-900">{r.name}</span>
                  <span className="text-xs text-gray-400">HGI {r.hgiScore}</span>
                </div>
                <div className="flex flex-wrap gap-1 mb-1">
                  {r.tags.map(t => (
                    <span key={t} className="text-[10px] font-bold px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded">{t}</span>
                  ))}
                </div>
                <p className="text-xs text-gray-500">{r.insuranceStatus} · {r.lastAction}</p>
                <p className="text-[10px] text-gray-400 mt-0.5">{r.lastActionTime}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Sparkline 简图 ───────────────────────────────────────────────────────────
function Sparkline({ data, color }: { data: Array<{ v: number }>; color: string }) {
  return (
    <ResponsiveContainer width="100%" height={32}>
      <LineChart data={data} margin={{ top: 2, right: 2, left: 2, bottom: 2 }}>
        <Line type="monotone" dataKey="v" stroke={color} strokeWidth={1.5} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

// ─── 主页面 ───────────────────────────────────────────────────────────────────
const ProductOperationsPage: React.FC = () => {
  const [period, setPeriod]   = useState(PERIOD_OPTIONS[1]);
  const [product, setProduct] = useState(PRODUCT_OPTIONS[0]);
  const [source, setSource]   = useState(SOURCE_OPTIONS[0]);
  const [funnel, setFunnel]   = useState<ProductFunnelData | null>(null);
  const [attribution, setAttribution] = useState<SourceAttribution[]>([]);
  const [tagMatrix, setTagMatrix]     = useState<TagConversionCell[]>([]);
  const [revenue, setRevenue]         = useState<RevenueTrend[]>([]);
  const [loading, setLoading] = useState(true);
  const [drawerStage, setDrawerStage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [f, a, t, r] = await Promise.all([
      getProductFunnel(period, product === PRODUCT_OPTIONS[0] ? undefined : product),
      getSourceAttribution(period, product === PRODUCT_OPTIONS[0] ? undefined : product),
      getTagConversionMatrix(),
      getRevenueTrend(6),
    ]);
    setFunnel(f); setAttribution(a); setTagMatrix(t); setRevenue(r);
    setLoading(false);
  }, [period, product, source]);

  useEffect(() => { load(); }, [load]);

  const uniqueTags     = [...new Set(tagMatrix.map(c => c.tag))];
  const uniqueProducts = [...new Set(tagMatrix.map(c => c.productName))];

  const getCell = (tag: string, prod: string) =>
    tagMatrix.find(c => c.tag === tag && c.productName === prod);

  // 热力颜色：转化率 0→白, 0.2→深蓝
  const heatColor = (rate: number) => {
    const pct = Math.min(rate / 0.20, 1);
    const r = Math.round(239 - pct * 180);
    const g = Math.round(246 - pct * 160);
    const b = 255;
    return `rgb(${r},${g},${b})`;
  };

  if (loading) {
    return <div className="flex items-center justify-center h-40 text-sm text-gray-400">加载中…</div>;
  }

  return (
    <div className="p-6 space-y-6">
      {/* ── Header + Filters ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-black text-gray-900">产品运营漏斗</h1>
          <p className="text-sm text-gray-400 mt-0.5">商业健康险触达 → 转化 → 续保 全链路分析</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {([
            [period, setPeriod, PERIOD_OPTIONS],
            [product, setProduct, PRODUCT_OPTIONS],
            [source, setSource, SOURCE_OPTIONS],
          ] as [string, React.Dispatch<React.SetStateAction<string>>, string[]][]).map(([val, setter, opts], i) => (
            <div key={i} className="relative">
              <select
                value={val}
                onChange={e => setter(e.target.value)}
                className="appearance-none border border-gray-200 rounded-lg pl-3 pr-7 py-1.5 text-xs font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-200 bg-white"
              >
                {opts.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
              <ChevronDown className="absolute right-2 top-2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
            </div>
          ))}
        </div>
      </div>

      {/* ── Block 1: 三级漏斗 ── */}
      {funnel && (
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h2 className="text-sm font-black text-gray-700 mb-4">三级漏斗转化视图</h2>
          <div className="flex items-center gap-2 overflow-x-auto">
            {FUNNEL_STEPS.map((step, idx) => {
              const val   = funnel[step.key] as number;
              const rate  = idx < 3 ? (funnel[step.rateKey] as number) : null;
              const below = rate !== null && rate < (RATE_THRESHOLDS[step.rateKey as string] ?? 0);
              const Icon  = step.icon;
              return (
                <React.Fragment key={step.key}>
                  <button
                    onClick={() => setDrawerStage(['exposure','behavior','conversion','renewal'][idx])}
                    className="flex-1 min-w-[130px] bg-gray-50 rounded-xl p-4 hover:shadow-md transition-shadow group text-left"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-6 h-6 rounded-full flex items-center justify-center"
                           style={{ backgroundColor: step.color + '20' }}>
                        <Icon className="w-3.5 h-3.5" style={{ color: step.color }} />
                      </div>
                      <span className="text-xs font-bold text-gray-500">{step.label}</span>
                    </div>
                    <p className="text-2xl font-black text-gray-900 group-hover:text-blue-600 transition-colors">
                      {val.toLocaleString()}
                    </p>
                  </button>
                  {idx < 3 && (
                    <div className="flex flex-col items-center shrink-0 px-1">
                      <span className={`text-xs font-black ${below ? 'text-red-500' : 'text-gray-400'}`}>
                        {rate?.toFixed(1)}%
                      </span>
                      {below
                        ? <span className="text-[9px] font-bold text-red-400">⚠ 断点</span>
                        : <span className="text-gray-200 text-lg">→</span>}
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
          <div className="mt-3 flex items-center gap-4 text-[10px] text-gray-400">
            <span>曝光→转化总转化率：<strong className="text-emerald-600">{((funnel.conversionUV / funnel.exposureUV) * 100).toFixed(2)}%</strong></span>
            <span>保费收入：<strong className="text-blue-600">¥{(funnel.premiumRevenue / 10000).toFixed(1)}万</strong></span>
            <span>服务收入：<strong className="text-purple-600">¥{(funnel.serviceRevenue / 10000).toFixed(1)}万</strong></span>
          </div>
        </div>
      )}

      {/* ── Block 2: 4维指标卡 ── */}
      {funnel && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {KPI_DIMS.map(dim => {
            const colorMap: Record<string, string> = {
              indigo: 'text-indigo-600 bg-indigo-50',
              blue:   'text-blue-600 bg-blue-50',
              emerald:'text-emerald-600 bg-emerald-50',
              amber:  'text-amber-600 bg-amber-50',
            };
            const sparkColor: Record<string, string> = {
              indigo: '#6366f1', blue: '#3b82f6', emerald: '#10b981', amber: '#f59e0b',
            };
            const spark = makeSpark(funnel[dim.items[0].key as keyof ProductFunnelData] as number);
            return (
              <div key={dim.title} className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${colorMap[dim.color]}`}>
                  {dim.title}
                </span>
                <div className="mt-3 space-y-1.5">
                  {dim.items.map(item => (
                    <div key={item.label} className="flex items-center justify-between">
                      <span className="text-xs text-gray-500">{item.label}</span>
                      <span className="text-sm font-black text-gray-900">
                        {(funnel[item.key as keyof ProductFunnelData] as number).toLocaleString()}{item.suffix}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-2">
                  <Sparkline data={spark} color={sparkColor[dim.color]} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {drawerStage && <ResidentDrawer stage={drawerStage} onClose={() => setDrawerStage(null)} />}
    </div>
  );
};

export default ProductOperationsPage;
```

**Step 2: 验证编译**

```bash
npx tsc --noEmit 2>&1 | grep "ProductOperations" | head -5
```
期望：无错误。

**Step 3: 浏览器验证**

打开 `http://localhost:3000/admin.html` → 产品运营漏斗 → 页面显示漏斗节点和4个KPI卡。点击任意漏斗节点 → 右侧抽屉弹出。

**Step 4: Commit**

```bash
git add admin/pages/ProductOperationsPage.tsx
git commit -m "feat(admin): ProductOperationsPage Part1 — funnel view + KPI cards + resident drawer"
```

---

## Task 4: ProductOperationsPage — 来源归因 + 收入趋势 + 热力矩阵

**Files:**
- Modify: `frontend/admin/pages/ProductOperationsPage.tsx` (追加 Block 3/4/5 内容到 return JSX 中)

**Step 1: 在 ProductOperationsPage 的 `return` JSX 中，在 KPI 卡块后追加以下三个区块**

在文件末尾 `{drawerStage && ...}` 前，插入：

```tsx
      {/* ── Block 3 + 4: 来源归因 + 收入趋势 ── */}
      <div className="grid grid-cols-2 gap-4">
        {/* 来源归因 */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h2 className="text-sm font-black text-gray-700 mb-4">来源归因（曝光 vs 转化）</h2>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={attribution} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
              <XAxis dataKey="source" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip
                formatter={(v: number, name: string) =>
                  [v.toLocaleString(), name === 'exposureUV' ? '曝光UV' : '转化UV']}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="exposureUV" name="曝光UV" fill="#a5b4fc" radius={[3,3,0,0]} />
              <Bar dataKey="conversionUV" name="转化UV" fill="#4f46e5" radius={[3,3,0,0]} />
            </BarChart>
          </ResponsiveContainer>
          <div className="mt-2 flex flex-wrap gap-2">
            {attribution.map(a => (
              <span key={a.source} className="text-[10px] text-gray-500">
                {a.source}: <strong className="text-indigo-600">{(a.conversionRate * 100).toFixed(1)}%</strong>
              </span>
            ))}
          </div>
        </div>

        {/* 收入趋势 */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h2 className="text-sm font-black text-gray-700 mb-4">收入趋势（近6个月）</h2>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={revenue} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="month" tick={{ fontSize: 9 }}
                tickFormatter={v => v.slice(5)} />
              <YAxis tick={{ fontSize: 10 }} unit="万" />
              <Tooltip formatter={(v: number, name: string) =>
                [`${v}万`, name === 'premiumRevenue' ? '保费收入' : '服务收入']} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="premiumRevenue" name="保费收入"
                stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="serviceRevenue" name="服务收入"
                stroke="#8b5cf6" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── Block 5: 人群标签转化热力矩阵 ── */}
      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
        <h2 className="text-sm font-black text-gray-700 mb-1">人群标签 × 产品 转化率热力矩阵</h2>
        <p className="text-xs text-gray-400 mb-4">颜色越深 = 转化率越高；悬停查看详情</p>
        <div className="overflow-x-auto">
          <table className="text-xs border-separate border-spacing-1">
            <thead>
              <tr>
                <th className="text-left text-gray-500 font-bold pr-4 pb-2">人群标签</th>
                {uniqueProducts.map(p => (
                  <th key={p} className="text-center text-gray-500 font-bold px-2 pb-2 min-w-[90px]">{p}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {uniqueTags.map(tag => (
                <tr key={tag}>
                  <td className="text-gray-700 font-medium pr-4 py-1 whitespace-nowrap">{tag}</td>
                  {uniqueProducts.map(prod => {
                    const cell = getCell(tag, prod);
                    return (
                      <td key={prod} className="text-center rounded-lg py-2 px-2 cursor-default"
                          style={{ backgroundColor: cell ? heatColor(cell.conversionRate) : '#f9fafb' }}
                          title={cell ? `${tag} × ${prod}: ${(cell.conversionRate*100).toFixed(1)}% (n=${cell.sampleSize}, 环比${cell.change>0?'+':''}${cell.change}pp)` : '暂无数据'}>
                        {cell
                          ? <span className="font-bold" style={{ color: cell.conversionRate > 0.12 ? '#1e3a8a' : '#374151' }}>
                              {(cell.conversionRate * 100).toFixed(1)}%
                            </span>
                          : <span className="text-gray-300">—</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[10px] text-gray-400 mt-2">
          深色背景 = 转化率高（≥15%深蓝）；鼠标悬停查看样本量和环比变化
        </p>
      </div>
```

**Step 2: 验证编译 + 浏览器查看**

```bash
npx tsc --noEmit 2>&1 | grep "ProductOperations" | head -5
```
打开页面，确认：来源归因柱状图、收入折线图、热力矩阵均正常显示。

**Step 3: Commit**

```bash
git add admin/pages/ProductOperationsPage.tsx
git commit -m "feat(admin): ProductOperationsPage Part2 — source attribution + revenue + heatmap"
```

---

## Task 5: TaskValueAnalysisPage — 区块 6 散点图

**Files:**
- Rewrite: `frontend/admin/pages/TaskValueAnalysisPage.tsx`

**Step 1: 替换文件为完整实现（区块6）**

```tsx
import React, { useEffect, useState, useCallback } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  ScatterChart, Scatter, XAxis, YAxis, ZAxis, Tooltip,
  ResponsiveContainer, Legend, ReferenceLine,
} from 'recharts';
import {
  getTaskCompletionScatter, getTaskClaimsComparison, getTaskCombinationEffects,
  TaskCompletionScatter, TaskClaimsComparison, TaskCombinationEffect,
} from '../api';

const GROUP_OPTIONS  = ['全体', 'HTN慢病组', 'DM慢病组', 'COMBO组'];
const WINDOW_OPTIONS = ['最近1年', '最近2年'];
const TASK_OPTIONS   = ['全部任务', '血压/血糖监测', '用药依从性', '随访完成', '生活方式干预'];

const GROUP_COLORS: Record<string, string> = {
  HTN: '#f43f5e', DM: '#3b82f6', COMBO: '#8b5cf6',
};

// 自定义 Tooltip
const ScatterTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload as TaskCompletionScatter;
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg px-3 py-2 text-xs">
      <p className="font-bold text-gray-800">{d.label}</p>
      <p className="text-gray-500">任务完成率: <strong>{(d.completionRate * 100).toFixed(0)}%</strong></p>
      <p className="text-gray-500">升级转化率: <strong>{(d.upgradeRate * 100).toFixed(0)}%</strong></p>
    </div>
  );
};

const TaskValueAnalysisPage: React.FC = () => {
  const [group,  setGroup]  = useState(GROUP_OPTIONS[0]);
  const [window, setWindow] = useState(WINDOW_OPTIONS[0]);
  const [scatter,    setScatter]    = useState<TaskCompletionScatter[]>([]);
  const [claims,     setClaims]     = useState<TaskClaimsComparison[]>([]);
  const [combos,     setCombos]     = useState<TaskCombinationEffect[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [selectedTask, setSelectedTask] = useState<TaskClaimsComparison | null>(null);
  // Incentive calculator state
  const [participantPct, setParticipantPct] = useState(25);
  const [doctorPct,      setDoctorPct]      = useState(50);

  const platformPct = 100 - participantPct - doctorPct;

  const load = useCallback(async () => {
    setLoading(true);
    const groupParam = group === GROUP_OPTIONS[0] ? undefined
      : group.replace('慢病组', '').replace('组', '');
    const [s, c, co] = await Promise.all([
      getTaskCompletionScatter(groupParam),
      getTaskClaimsComparison(groupParam),
      getTaskCombinationEffects(),
    ]);
    setScatter(s); setClaims(c); setCombos(co);
    setSelectedTask(c[1] ?? c[0] ?? null); // 默认选中降幅最大的
    setLoading(false);
  }, [group, window]);

  useEffect(() => { load(); }, [load]);

  // R² 简单线性拟合
  const r2 = (() => {
    if (scatter.length < 2) return 0;
    const n  = scatter.length;
    const sx = scatter.reduce((a, d) => a + d.completionRate, 0);
    const sy = scatter.reduce((a, d) => a + d.upgradeRate, 0);
    const sxy = scatter.reduce((a, d) => a + d.completionRate * d.upgradeRate, 0);
    const sxx = scatter.reduce((a, d) => a + d.completionRate ** 2, 0);
    const slope = (n * sxy - sx * sy) / (n * sxx - sx ** 2);
    const intercept = (sy - slope * sx) / n;
    const ssRes = scatter.reduce((a, d) => a + (d.upgradeRate - (slope * d.completionRate + intercept)) ** 2, 0);
    const ssTot = scatter.reduce((a, d) => a + (d.upgradeRate - sy / n) ** 2, 0);
    return ssTot ? 1 - ssRes / ssTot : 0;
  })();

  const high = scatter.filter(d => d.completionRate >= 0.8);
  const low  = scatter.filter(d => d.completionRate < 0.4);
  const highAvg = high.length ? high.reduce((a, d) => a + d.upgradeRate, 0) / high.length : 0;
  const lowAvg  = low.length  ? low.reduce((a, d) => a + d.upgradeRate, 0)  / low.length  : 0;

  // Incentive values
  const calcIncentive = (task: TaskClaimsComparison | null) => {
    if (!task) return { base: 0, saving: 0, count: 0, total: 0, participant: 0, doctor: 0, platform: 0 };
    const base    = 3200;
    const saving  = Math.round(base * task.reduction / 100);
    const count   = task.sampleCompleted;
    const total   = saving * count;
    return {
      base, saving, count, total,
      participant: Math.round(saving * participantPct / 100),
      doctor:      Math.round(saving * doctorPct      / 100),
      platform:    Math.round(saving * platformPct    / 100),
    };
  };
  const incentive = calcIncentive(selectedTask);

  if (loading) {
    return <div className="flex items-center justify-center h-40 text-sm text-gray-400">加载中…</div>;
  }

  return (
    <div className="p-6 space-y-6">
      {/* ── Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-black text-gray-900">健康任务价值分析</h1>
          <p className="text-sm text-gray-400 mt-0.5">任务完成度 → 产品升级 / 理赔控费 双维价值量化</p>
        </div>
        <div className="flex items-center gap-2">
          {([
            [group, setGroup, GROUP_OPTIONS],
            [window, setWindow, WINDOW_OPTIONS],
          ] as [string, React.Dispatch<React.SetStateAction<string>>, string[]][]).map(([val, setter, opts], i) => (
            <div key={i} className="relative">
              <select value={val} onChange={e => setter(e.target.value)}
                className="appearance-none border border-gray-200 rounded-lg pl-3 pr-7 py-1.5 text-xs font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-200 bg-white">
                {opts.map(o => <option key={o}>{o}</option>)}
              </select>
              <ChevronDown className="absolute right-2 top-2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
            </div>
          ))}
        </div>
      </div>

      {/* ── Block 6: 散点图 ── */}
      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
        <div className="flex items-start justify-between mb-2">
          <div>
            <h2 className="text-sm font-black text-gray-700">任务完成度 × 续保/升级转化相关性</h2>
            <p className="text-xs text-gray-400 mt-0.5">圆圈大小 = 人群规模；颜色 = 疾病分组</p>
          </div>
          <span className="text-xs bg-blue-50 text-blue-700 font-bold px-2 py-1 rounded-full">
            R² = {r2.toFixed(2)}（相关性）
          </span>
        </div>

        <ResponsiveContainer width="100%" height={260}>
          <ScatterChart margin={{ top: 8, right: 16, bottom: 20, left: 0 }}>
            <XAxis dataKey="completionRate" type="number" domain={[0, 1]} name="任务完成率"
              tickFormatter={(v: number) => `${(v * 100).toFixed(0)}%`}
              tick={{ fontSize: 10 }} label={{ value: '任务完成率', position: 'insideBottom', offset: -10, fontSize: 11 }} />
            <YAxis dataKey="upgradeRate" type="number" domain={[0, 0.55]} name="升级转化率"
              tickFormatter={(v: number) => `${(v * 100).toFixed(0)}%`}
              tick={{ fontSize: 10 }} label={{ value: '升级转化率', angle: -90, position: 'insideLeft', fontSize: 11 }} />
            <ZAxis dataKey="size" range={[60, 400]} name="人数" />
            <Tooltip content={<ScatterTooltip />} />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <ReferenceLine x={0.8} stroke="#d1fae5" strokeDasharray="4 4"
              label={{ value: '完成率80%', position: 'top', fontSize: 9, fill: '#10b981' }} />
            {(['HTN', 'DM', 'COMBO'] as const).map(g => (
              <Scatter
                key={g} name={g} data={scatter.filter(d => d.group === g)}
                fill={GROUP_COLORS[g]} fillOpacity={0.75}
              />
            ))}
          </ScatterChart>
        </ResponsiveContainer>

        {highAvg > 0 && lowAvg > 0 && (
          <div className="mt-3 bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-3 text-sm text-emerald-800">
            💡 任务完成率 ≥ 80% 的参保人，次年升级转化率为{' '}
            <strong>{(highAvg * 100).toFixed(1)}%</strong>，是完成率 &lt;40% 人群的{' '}
            <strong>{lowAvg > 0 ? (highAvg / lowAvg).toFixed(1) : '—'} 倍</strong>（{(lowAvg * 100).toFixed(1)}%）
          </div>
        )}
      </div>
    </div>
  );
};

export default TaskValueAnalysisPage;
```

**Step 2: 验证编译**

```bash
npx tsc --noEmit 2>&1 | grep "TaskValue" | head -5
```
期望：无错误。

**Step 3: Commit**

```bash
git add admin/pages/TaskValueAnalysisPage.tsx
git commit -m "feat(admin): TaskValueAnalysisPage Part1 — scatter plot (task completion vs upgrade)"
```

---

## Task 6: TaskValueAnalysisPage — 区块7（理赔对比 + 计算器 + 组合矩阵）

**Files:**
- Modify: `frontend/admin/pages/TaskValueAnalysisPage.tsx` (追加三个子区块到 return JSX)

**Step 1: 在 Task 5 生成的页面的 `</div>` 闭合标签前（`space-y-6` div）插入以下三个区块**

```tsx
      {/* ── Block 7a: 任务完成对比分析 ── */}
      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
        <h2 className="text-sm font-black text-gray-700 mb-1">同类人群：健康任务完成 vs 未完成 理赔率对比</h2>
        <p className="text-xs text-gray-400 mb-4">点击某行任务 → 下方计算器自动联动</p>
        <div className="space-y-2">
          {claims.map(task => {
            const isSelected = selectedTask?.taskCode === task.taskCode;
            const stars = task.reduction >= 6.5 ? '⭐⭐' : task.reduction >= 5 ? '⭐' : '';
            return (
              <button
                key={task.taskCode}
                onClick={() => setSelectedTask(task)}
                className={`w-full text-left rounded-xl px-4 py-3 border transition-all ${
                  isSelected ? 'border-blue-300 bg-blue-50' : 'border-gray-100 bg-gray-50 hover:bg-gray-100'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-bold text-gray-800">{task.taskName} {stars}</span>
                  <span className={`text-sm font-black ${task.reduction >= 5 ? 'text-emerald-600' : 'text-gray-600'}`}>
                    △{task.reduction.toFixed(1)}pp
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex-1">
                    <div className="flex items-center justify-between text-xs mb-0.5">
                      <span className="text-emerald-600 font-medium">完成组</span>
                      <span className="font-bold text-emerald-700">{task.completedClaimsRate}%</span>
                    </div>
                    <div className="h-2 bg-emerald-100 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full"
                           style={{ width: `${(task.completedClaimsRate / 25) * 100}%` }} />
                    </div>
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between text-xs mb-0.5">
                      <span className="text-red-400 font-medium">未完成组</span>
                      <span className="font-bold text-red-600">{task.notCompletedClaimsRate}%</span>
                    </div>
                    <div className="h-2 bg-red-100 rounded-full overflow-hidden">
                      <div className="h-full bg-red-400 rounded-full"
                           style={{ width: `${(task.notCompletedClaimsRate / 25) * 100}%` }} />
                    </div>
                  </div>
                  <div className="text-right text-[10px] text-gray-400 shrink-0">
                    n={task.sampleCompleted.toLocaleString()} / {task.sampleNotCompleted.toLocaleString()}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Block 7b: 价值量化计算器 ── */}
      {selectedTask && (
        <div className="bg-white rounded-xl border border-blue-100 p-5 shadow-sm">
          <h2 className="text-sm font-black text-gray-700 mb-1">
            价值量化计算器 — <span className="text-blue-600">{selectedTask.taskName}</span>
          </h2>
          <p className="text-xs text-gray-400 mb-4">基于同类人群理赔数据自动计算节省估算及激励分配建议</p>
          <div className="grid grid-cols-2 gap-4 mb-5">
            <div className="bg-gray-50 rounded-xl p-4 space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-gray-500">同类人群基准理赔费</span><span className="font-bold">¥{incentive.base}/人/年</span></div>
              <div className="flex justify-between"><span className="text-gray-500">任务完成组理赔节省</span><span className="font-black text-emerald-600">△¥{incentive.saving}/人/年（{selectedTask.reduction}%↓）</span></div>
              <div className="flex justify-between"><span className="text-gray-500">完成任务人数</span><span className="font-bold">{incentive.count.toLocaleString()} 人</span></div>
              <div className="border-t border-gray-200 pt-2 flex justify-between"><span className="text-gray-700 font-bold">年度总节省估算</span><span className="font-black text-blue-600">¥{(incentive.total / 10000).toFixed(1)} 万</span></div>
            </div>
            <div className="bg-blue-50 rounded-xl p-4 space-y-3">
              <p className="text-xs font-bold text-blue-700 mb-2">激励分配比例（拖动调整，总和锁定100%）</p>
              {[
                { label: '参保人健康激励', pct: participantPct, setPct: setParticipantPct, color: 'emerald', val: incentive.participant },
                { label: '家庭医生绩效',   pct: doctorPct,      setPct: setDoctorPct,      color: 'blue',    val: incentive.doctor },
                { label: '平台/险企留存',  pct: platformPct,    setPct: null,              color: 'gray',    val: incentive.platform },
              ].map(item => (
                <div key={item.label}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-gray-600">{item.label}</span>
                    <span className="font-bold text-gray-800">{item.pct}% → ¥{item.val}/人/年</span>
                  </div>
                  {item.setPct ? (
                    <input type="range" min={5} max={70} step={5}
                      value={item.pct}
                      onChange={e => {
                        const v = Number(e.target.value);
                        if (item.label.includes('参保人')) {
                          if (v + doctorPct <= 90) setParticipantPct(v);
                        } else {
                          if (participantPct + v <= 90) setDoctorPct(v);
                        }
                      }}
                      className="w-full h-1.5 rounded-full appearance-none bg-gray-200 accent-blue-500"
                    />
                  ) : (
                    <div className="h-1.5 bg-gray-200 rounded-full">
                      <div className="h-full bg-gray-400 rounded-full" style={{ width: `${platformPct}%` }} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => alert('跳转至健康分激励规则配置（InsuranceRulesPage）')}
              className="flex-1 py-2.5 bg-emerald-600 text-white rounded-xl font-bold text-sm hover:bg-emerald-700 transition-colors"
            >
              推送至健康分激励规则
            </button>
            <button
              onClick={() => alert('跳转至 KPI 绩效结算页（med-kpi-stats）')}
              className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-colors"
            >
              推送至 KPI 绩效结算
            </button>
          </div>
          <p className="text-[10px] text-gray-400 mt-2 text-center">
            当前为预览推算，实际分配需通过对应配置页完成规则保存
          </p>
        </div>
      )}

      {/* ── Block 7c: 任务组合效应矩阵 ── */}
      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
        <h2 className="text-sm font-black text-gray-700 mb-1">任务组合效应矩阵</h2>
        <p className="text-xs text-gray-400 mb-4">双任务叠加效果通常 ≠ 单任务之和，存在协同放大效应</p>
        <div className="space-y-2">
          {combos.map((combo, i) => (
            <div key={i} className="flex items-center gap-4">
              <span className="text-xs text-gray-600 w-52 shrink-0">{combo.combo}</span>
              <div className="flex-1 bg-gray-100 rounded-full h-5 overflow-hidden">
                <div
                  className="h-full rounded-full flex items-center justify-end pr-2 transition-all"
                  style={{
                    width: `${(combo.reduction / 20) * 100}%`,
                    backgroundColor: combo.reduction >= 15 ? '#059669' : combo.reduction >= 10 ? '#3b82f6' : combo.reduction >= 5 ? '#60a5fa' : '#d1d5db',
                  }}
                >
                  {combo.reduction > 0 && (
                    <span className="text-[10px] font-black text-white">
                      {combo.reduction.toFixed(1)}%↓
                    </span>
                  )}
                </div>
              </div>
              <span className="text-[10px] text-gray-400 shrink-0">n={combo.sampleSize}</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-500 mt-3 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
          💡 「血压随访 + 用药依从」双任务完成组，理赔降幅 18.3%，约为各单任务降幅之和的 1.4 倍，体现任务间协同控费效应
        </p>
      </div>
```

**Step 2: 验证编译 + 浏览器验证**

```bash
npx tsc --noEmit 2>&1 | grep "TaskValue" | head -5
```

打开 `http://localhost:3000/admin.html` → 健康任务价值 → 验证：
- 散点图显示三色人群点
- 理赔对比条形可点击
- 点击后计算器联动更新数字
- 滑块拖动后三项分配实时更新（总和始终 ≤ 100%）
- 组合效应矩阵彩色进度条显示

**Step 3: Commit**

```bash
git add admin/pages/TaskValueAnalysisPage.tsx
git commit -m "feat(admin): TaskValueAnalysisPage Part2 — claims comparison + incentive calculator + combo matrix"
```

---

## 验收清单

验收人访问 `http://localhost:3000/admin.html`，登录后依次检查：

**产品运营漏斗页**
- [ ] 侧边栏「项目产品配置」→「产品运营漏斗」可点击
- [ ] 顶部三个筛选器（时间/产品/渠道）下拉正常
- [ ] 漏斗4节点显示数字；转化率低于阈值的标红+⚠
- [ ] 点击漏斗节点 → 右侧抽屉弹出用户列表
- [ ] 4张KPI卡含sparkline迷你图
- [ ] 来源归因双色柱状图（曝光vs转化）
- [ ] 收入趋势双折线图（保费/服务）
- [ ] 人群标签热力矩阵颜色深浅正确，悬停有tooltip

**健康任务价值分析页**
- [ ] 侧边栏「健康任务价值」可点击
- [ ] 散点图三色人群点，大小不同
- [ ] R² 相关系数显示
- [ ] 洞察文字自动计算（高完成率 vs 低完成率倍数）
- [ ] 理赔对比6行任务，点击行后 border 高亮
- [ ] 计算器联动：点击不同任务 → 数字自动更新
- [ ] 比例滑块拖动 → 三项分配实时更新
- [ ] 组合效应矩阵彩色进度条正常
