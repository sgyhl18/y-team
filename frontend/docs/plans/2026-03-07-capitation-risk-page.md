# 签约人头费风险调节页面 (CapitationRiskPage) Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Create a new `CapitationRiskPage.tsx` for Shanghai's 门诊+长护签约人头费风险调节 model, implementing the full budget algorithm from the 杨浦人头费测算 spec.

**Architecture:** Pure frontend page with local mock data (no backend). Three-tab layout: parameter configuration (BaseRate + risk factor tables + normalization params + CareCoordFee), interactive team budget calculator (both factor-breakdown input and resulting RiskWeight display, real-time Budget output), and historical monthly ledger. Page is added to the `运营看板` nav group, alongside existing `PaymentLedgerPage`. New page type `'capitation-risk'` added to `AdminPage` union.

**Tech Stack:** React + TypeScript + Tailwind CSS, lucide-react icons, no new dependencies.

---

## Background: Algorithm

```
Budget_T_month = Σᵢ (BaseRate[groupᵢ] × RiskWeight_i) + CareCoordFee_T

RawWeight_i   = w_age × w_hosp × w_dx × (w_ltc if LTC group, else 1)
RiskWeight_i  = RawWeight_i / AvgRawWeight[group]     // district normalization

CareCoordFee_T = FixedTeamFee + fee_HR×N_HR + fee_LTC×N_LTC + fee_task×N_task
N_task         = (N_HR×0.6) + (N_LTC×1.0) + (N_total×0.1) + (N_LTC×0.05)
```

Four population groups (2×2 matrix):

| | 高危 HR | 长护 LTC |
|---|---|---|
| 职工 EMP | EMP_HR: ¥900/人/月 | EMP_LTC: ¥2400/人/月 |
| 居民 RES | RES_HR: ¥700/人/月 | RES_LTC: ¥2000/人/月 |

Risk factor lookup tables:
- `w_age`: 60-69→0.90, 70-74→1.00, 75-79→1.10, 80-84→1.25, 85+→1.45
- `w_hosp`: 0次→1.00, 1次→1.25, 2+次→1.55
- `w_dx`: 0命中→1.00, 1→1.15, 2+→1.30
- `w_ltc` (LTC groups only): L2-3→1.00, L4→1.15, L5-6→1.35

District normalization (mock, batch-calculated):
- EMP_HR avg: 1.59 | RES_HR avg: 1.59 | EMP_LTC avg: 2.41 | RES_LTC avg: 2.54

CareCoordFee params (mock): FixedTeamFee=25000/月, fee_HR=20元/人/月, fee_LTC=80元/人/月, fee_task=10元/任务

---

## Task 1: Add Types and Mock Data to `admin/api.ts`

**Files:**
- Modify: `frontend/admin/api.ts`

**Step 1: Read the tail of api.ts to find the insertion point**

Read `frontend/admin/api.ts` from line 1 to find the last export. We will append after the last export.

**Step 2: Add types and mock data**

At the **end** of `frontend/admin/api.ts`, append the following block:

```typescript
// ─────────────────────────────────────────────────────────────────────────────
// 签约人头费风险调节（上海专属）
// ─────────────────────────────────────────────────────────────────────────────

export type CapGroupKey = 'EMP_HR' | 'RES_HR' | 'EMP_LTC' | 'RES_LTC';

export interface CapBaseRate {
  groupKey: CapGroupKey;
  label: string;
  baseRate: number;       // 元/人/月
  isLtc: boolean;
}

export interface CapAgeWeight    { ageRange: string; weight: number; }
export interface CapHospWeight   { hospTimes: string; weight: number; }
export interface CapDxWeight     { dxCount: string; weight: number; }
export interface CapLtcWeight    { ltcLevel: string; weight: number; }

export interface CapNormParams {
  groupKey: CapGroupKey;
  avgRawWeight: number;   // district-level average raw weight (batch-calculated, read-only)
  updatedAt: string;
}

export interface CapCareCoordParams {
  fixedTeamFee: number;   // 元/月 固定团队费
  feePerHR: number;       // 元/人/月 高危管理费
  feePerLTC: number;      // 元/人/月 长护管理费
  feePerTask: number;     // 元/任务 任务完成费
}

/** One row in the team budget calculator */
export interface CapTeamGroup {
  groupKey: CapGroupKey;
  label: string;
  count: number;           // 人数
  // Factor inputs (all averages for this group)
  avgAgeWeight: number;    // w_age (user inputs directly or picks from dropdown)
  avgHospWeight: number;   // w_hosp
  avgDxWeight: number;     // w_dx
  avgLtcWeight: number;    // w_ltc (ignored for non-LTC groups, set to 1)
}

export interface CapMonthlyRecord {
  id: number;
  teamName: string;
  yearMonth: string;       // "2026-01"
  groups: {
    groupKey: CapGroupKey;
    count: number;
    riskWeight: number;
    subBudget: number;
  }[];
  careCoordFee: number;
  totalBudget: number;
}

// ── Mock data ────────────────────────────────────────────────────────────────

export const CAP_BASE_RATES: CapBaseRate[] = [
  { groupKey: 'EMP_HR',  label: '职工·高危',   baseRate: 900,  isLtc: false },
  { groupKey: 'RES_HR',  label: '居民·高危',   baseRate: 700,  isLtc: false },
  { groupKey: 'EMP_LTC', label: '职工·长护',   baseRate: 2400, isLtc: true  },
  { groupKey: 'RES_LTC', label: '居民·长护',   baseRate: 2000, isLtc: true  },
];

export const CAP_AGE_WEIGHTS: CapAgeWeight[] = [
  { ageRange: '60–69岁', weight: 0.90 },
  { ageRange: '70–74岁', weight: 1.00 },
  { ageRange: '75–79岁', weight: 1.10 },
  { ageRange: '80–84岁', weight: 1.25 },
  { ageRange: '85岁+',   weight: 1.45 },
];

export const CAP_HOSP_WEIGHTS: CapHospWeight[] = [
  { hospTimes: '0次',  weight: 1.00 },
  { hospTimes: '1次',  weight: 1.25 },
  { hospTimes: '2次+', weight: 1.55 },
];

export const CAP_DX_WEIGHTS: CapDxWeight[] = [
  { dxCount: '0个病种命中', weight: 1.00 },
  { dxCount: '1个病种命中', weight: 1.15 },
  { dxCount: '2+病种命中',  weight: 1.30 },
];

export const CAP_LTC_WEIGHTS: CapLtcWeight[] = [
  { ltcLevel: 'L2–L3级', weight: 1.00 },
  { ltcLevel: 'L4级',    weight: 1.15 },
  { ltcLevel: 'L5–L6级', weight: 1.35 },
];

export const CAP_NORM_PARAMS: CapNormParams[] = [
  { groupKey: 'EMP_HR',  avgRawWeight: 1.59, updatedAt: '2026-03-01' },
  { groupKey: 'RES_HR',  avgRawWeight: 1.59, updatedAt: '2026-03-01' },
  { groupKey: 'EMP_LTC', avgRawWeight: 2.41, updatedAt: '2026-03-01' },
  { groupKey: 'RES_LTC', avgRawWeight: 2.54, updatedAt: '2026-03-01' },
];

export const CAP_CARE_COORD_PARAMS: CapCareCoordParams = {
  fixedTeamFee: 25000,
  feePerHR: 20,
  feePerLTC: 80,
  feePerTask: 10,
};

export const CAP_DEFAULT_TEAM_GROUPS: CapTeamGroup[] = [
  { groupKey: 'EMP_HR',  label: '职工·高危',  count: 120, avgAgeWeight: 1.10, avgHospWeight: 1.25, avgDxWeight: 1.15, avgLtcWeight: 1.00 },
  { groupKey: 'RES_HR',  label: '居民·高危',  count: 280, avgAgeWeight: 1.25, avgHospWeight: 1.00, avgDxWeight: 1.15, avgLtcWeight: 1.00 },
  { groupKey: 'EMP_LTC', label: '职工·长护',  count: 35,  avgAgeWeight: 1.35, avgHospWeight: 1.55, avgDxWeight: 1.30, avgLtcWeight: 1.15 },
  { groupKey: 'RES_LTC', label: '居民·长护',  count: 62,  avgAgeWeight: 1.45, avgHospWeight: 1.25, avgDxWeight: 1.30, avgLtcWeight: 1.35 },
];

export const CAP_MONTHLY_RECORDS: CapMonthlyRecord[] = [
  {
    id: 1, teamName: '杨浦区家医1号团队', yearMonth: '2026-01',
    groups: [
      { groupKey: 'EMP_HR',  count: 118, riskWeight: 0.86, subBudget:  91476 },
      { groupKey: 'RES_HR',  count: 276, riskWeight: 0.94, subBudget: 181776 },
      { groupKey: 'EMP_LTC', count: 34,  riskWeight: 0.83, subBudget:  67728 },
      { groupKey: 'RES_LTC', count: 61,  riskWeight: 1.05, subBudget: 128100 },
    ],
    careCoordFee: 55970,
    totalBudget:  525050,
  },
  {
    id: 2, teamName: '杨浦区家医1号团队', yearMonth: '2026-02',
    groups: [
      { groupKey: 'EMP_HR',  count: 120, riskWeight: 0.87, subBudget:  93960 },
      { groupKey: 'RES_HR',  count: 280, riskWeight: 0.95, subBudget: 186200 },
      { groupKey: 'EMP_LTC', count: 35,  riskWeight: 0.84, subBudget:  70560 },
      { groupKey: 'RES_LTC', count: 62,  riskWeight: 1.06, subBudget: 131440 },
    ],
    careCoordFee: 56910,
    totalBudget:  539070,
  },
  {
    id: 3, teamName: '杨浦区家医1号团队', yearMonth: '2026-03',
    groups: [
      { groupKey: 'EMP_HR',  count: 122, riskWeight: 0.88, subBudget:  96624 },
      { groupKey: 'RES_HR',  count: 283, riskWeight: 0.96, subBudget: 189936 },
      { groupKey: 'EMP_LTC', count: 35,  riskWeight: 0.85, subBudget:  71400 },
      { groupKey: 'RES_LTC', count: 64,  riskWeight: 1.07, subBudget: 136960 },
    ],
    careCoordFee: 58030,
    totalBudget:  552950,
  },
];
```

**Step 3: Verify**

Run: `cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit 2>&1 | head -30`
Expected: no new errors (pre-existing errors from other files are OK — we only care about errors in api.ts).

**Step 4: Commit**

```bash
cd /Users/qq.huang/GRYBY
git add frontend/admin/api.ts
git commit -m "feat: add CapitationRisk types and mock data to admin/api.ts"
```

---

## Task 2: Create CapitationRiskPage.tsx — Tab 1 (Parameter Configuration)

**Files:**
- Create: `frontend/admin/pages/CapitationRiskPage.tsx`

**Step 1: Create the file with Tab 1 content**

Create `frontend/admin/pages/CapitationRiskPage.tsx` with the complete implementation below. This establishes the page shell, tab navigation, and Tab 1 (parameter configuration).

```tsx
// frontend/admin/pages/CapitationRiskPage.tsx
import React, { useState } from 'react';
import {
  Settings, Calculator, FileText, RefreshCw, Info,
  ChevronDown,
} from 'lucide-react';
import {
  CAP_BASE_RATES, CAP_AGE_WEIGHTS, CAP_HOSP_WEIGHTS, CAP_DX_WEIGHTS,
  CAP_LTC_WEIGHTS, CAP_NORM_PARAMS, CAP_CARE_COORD_PARAMS,
  CAP_DEFAULT_TEAM_GROUPS, CAP_MONTHLY_RECORDS,
  CapGroupKey, CapTeamGroup, CapCareCoordParams,
} from '../api';

// ── helpers ──────────────────────────────────────────────────────────────────

function fmt(n: number, digits = 0) {
  return n.toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

const GROUP_COLORS: Record<CapGroupKey, { bg: string; text: string; border: string }> = {
  EMP_HR:  { bg: 'bg-blue-50',   text: 'text-blue-700',   border: 'border-blue-200' },
  RES_HR:  { bg: 'bg-teal-50',   text: 'text-teal-700',   border: 'border-teal-200' },
  EMP_LTC: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
  RES_LTC: { bg: 'bg-rose-50',   text: 'text-rose-700',   border: 'border-rose-200' },
};

// ── Tab 1: 参数配置 ────────────────────────────────────────────────────────────

function Tab1Config({ onCareCoordChange, careCoordParams }: {
  onCareCoordChange: (p: CapCareCoordParams) => void;
  careCoordParams: CapCareCoordParams;
}) {
  const normParams = CAP_NORM_PARAMS;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-gray-900">参数配置</h2>
        <p className="text-sm text-gray-500 mt-0.5">人头费基础费率、风险权重映射表及协调管理费参数配置</p>
      </div>

      {/* Section A: BaseRate 4-quadrant */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
          <Settings className="w-4 h-4 text-blue-500" />
          基础费率（元/人/月）
        </h3>
        <div className="grid grid-cols-2 gap-4">
          {CAP_BASE_RATES.map(r => {
            const c = GROUP_COLORS[r.groupKey];
            return (
              <div key={r.groupKey} className={`rounded-xl border p-4 ${c.bg} ${c.border}`}>
                <p className={`text-xs font-medium mb-1 ${c.text}`}>{r.label}</p>
                <p className={`text-3xl font-black ${c.text}`}>¥{fmt(r.baseRate)}</p>
                <p className="text-xs text-gray-500 mt-1">元/人/月</p>
              </div>
            );
          })}
        </div>
        <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg flex gap-2">
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-700">基础费率由区医保局年度预算文件确定，如需修改请联系系统管理员更新配置。</p>
        </div>
      </div>

      {/* Section B: Risk factor tables (4 tables in 2x2 grid) */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-4">风险权重映射表</h3>
        <div className="grid grid-cols-2 gap-6">
          {/* w_age */}
          <div>
            <p className="text-xs font-semibold text-gray-600 mb-2">年龄权重 (w_age)</p>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-1 font-medium text-gray-500">年龄区间</th>
                  <th className="text-right py-1 font-medium text-gray-500">权重值</th>
                </tr>
              </thead>
              <tbody>
                {CAP_AGE_WEIGHTS.map(w => (
                  <tr key={w.ageRange} className="border-b border-gray-50">
                    <td className="py-1.5 text-gray-700">{w.ageRange}</td>
                    <td className="py-1.5 text-right font-mono font-semibold text-blue-700">{w.weight.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* w_hosp */}
          <div>
            <p className="text-xs font-semibold text-gray-600 mb-2">住院次数权重 (w_hosp)</p>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-1 font-medium text-gray-500">住院次数</th>
                  <th className="text-right py-1 font-medium text-gray-500">权重值</th>
                </tr>
              </thead>
              <tbody>
                {CAP_HOSP_WEIGHTS.map(w => (
                  <tr key={w.hospTimes} className="border-b border-gray-50">
                    <td className="py-1.5 text-gray-700">{w.hospTimes}</td>
                    <td className="py-1.5 text-right font-mono font-semibold text-teal-700">{w.weight.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* w_dx */}
          <div>
            <p className="text-xs font-semibold text-gray-600 mb-2">病种命中权重 (w_dx)</p>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-1 font-medium text-gray-500">命中病种数</th>
                  <th className="text-right py-1 font-medium text-gray-500">权重值</th>
                </tr>
              </thead>
              <tbody>
                {CAP_DX_WEIGHTS.map(w => (
                  <tr key={w.dxCount} className="border-b border-gray-50">
                    <td className="py-1.5 text-gray-700">{w.dxCount}</td>
                    <td className="py-1.5 text-right font-mono font-semibold text-purple-700">{w.weight.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* w_ltc */}
          <div>
            <p className="text-xs font-semibold text-gray-600 mb-2">
              长护等级权重 (w_ltc)
              <span className="text-gray-400 font-normal ml-1">仅长护分组适用</span>
            </p>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-1 font-medium text-gray-500">长护等级</th>
                  <th className="text-right py-1 font-medium text-gray-500">权重值</th>
                </tr>
              </thead>
              <tbody>
                {CAP_LTC_WEIGHTS.map(w => (
                  <tr key={w.ltcLevel} className="border-b border-gray-50">
                    <td className="py-1.5 text-gray-700">{w.ltcLevel}</td>
                    <td className="py-1.5 text-right font-mono font-semibold text-rose-700">{w.weight.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Section C: Normalization params (read-only, batch-calculated) */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-gray-700">区级标准化基准值（批量计算，只读）</h3>
          <span className="text-xs text-gray-400 flex items-center gap-1">
            <RefreshCw className="w-3 h-3" />
            上次更新：{normParams[0]?.updatedAt}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-3">
          {normParams.map(n => {
            const c = GROUP_COLORS[n.groupKey];
            const label = CAP_BASE_RATES.find(r => r.groupKey === n.groupKey)?.label ?? n.groupKey;
            return (
              <div key={n.groupKey} className={`rounded-xl border p-3 text-center ${c.bg} ${c.border}`}>
                <p className="text-xs text-gray-500 mb-1">{label}</p>
                <p className={`text-xl font-black font-mono ${c.text}`}>{n.avgRawWeight.toFixed(2)}</p>
                <p className="text-[10px] text-gray-400 mt-0.5">均值原始权重</p>
              </div>
            );
          })}
        </div>
        <div className="mt-3 p-3 bg-gray-50 border border-gray-200 rounded-lg flex gap-2">
          <Info className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
          <p className="text-xs text-gray-500">
            标准化基准值 = 该分组全区签约人平均原始风险权重（RawWeight = w_age × w_hosp × w_dx × w_ltc）。
            系统每月1日自动重跑批量计算，不可手动修改。
          </p>
        </div>
      </div>

      {/* Section D: CareCoordFee params (editable) */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-4">协调管理费参数（可配置）</h3>
        <div className="grid grid-cols-2 gap-4">
          {([
            ['固定团队费', 'fixedTeamFee', '元/月', '团队每月固定行政协调费用'],
            ['高危管理费', 'feePerHR',    '元/人/月', '高危签约人每月管理费'],
            ['长护管理费', 'feePerLTC',   '元/人/月', '长护签约人每月管理费'],
            ['任务激励费', 'feePerTask',  '元/任务',  '每完成一项有效健康任务的奖励'],
          ] as [string, keyof CapCareCoordParams, string, string][]).map(([label, key, unit, desc]) => (
            <div key={key} className="space-y-1">
              <label className="text-xs text-gray-500">{label}</label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400">¥</span>
                <input
                  type="number"
                  value={careCoordParams[key]}
                  onChange={e => onCareCoordChange({ ...careCoordParams, [key]: Number(e.target.value) })}
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-blue-300"
                />
                <span className="text-xs text-gray-400 whitespace-nowrap">{unit}</span>
              </div>
              <p className="text-[10px] text-gray-400">{desc}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-700">
          <p className="font-medium mb-1">协调管理费计算公式</p>
          <code className="block font-mono text-[11px] leading-relaxed">
            CareCoordFee = FixedTeamFee + feePerHR × N_HR + feePerLTC × N_LTC + feePerTask × N_task
          </code>
          <code className="block font-mono text-[11px] mt-1">
            N_task = N_HR×0.6 + N_LTC×1.0 + N_total×0.1 + N_LTC×0.05
          </code>
        </div>
      </div>
    </div>
  );
}

// ── Tab 2 and Tab 3 placeholders (to be completed in Task 3 and 4) ────────────

function Tab2Calculator({ careCoordParams }: { careCoordParams: CapCareCoordParams }) {
  return <div className="p-8 text-gray-400 text-center">计算器（Task 3 实现）</div>;
}

function Tab3Ledger() {
  return <div className="p-8 text-gray-400 text-center">台账（Task 4 实现）</div>;
}

// ── Main Page ─────────────────────────────────────────────────────────────────

const CapitationRiskPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'config' | 'calc' | 'ledger'>('config');
  const [careCoordParams, setCareCoordParams] = useState(CAP_CARE_COORD_PARAMS);

  const tabs = [
    { key: 'config' as const,  label: '参数配置',   icon: Settings },
    { key: 'calc'   as const,  label: '预算测算',   icon: Calculator },
    { key: 'ledger' as const,  label: '月度台账',   icon: FileText },
  ];

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">签约人头费风险调节</h1>
        <p className="text-sm text-gray-500 mt-1">
          上海专属·门诊+长护签约人头费风险调节模型（4分组 × 4因子风险权重）
        </p>
      </div>

      {/* Tab Bar */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              activeTab === key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'config' && (
        <Tab1Config careCoordParams={careCoordParams} onCareCoordChange={setCareCoordParams} />
      )}
      {activeTab === 'calc' && <Tab2Calculator careCoordParams={careCoordParams} />}
      {activeTab === 'ledger' && <Tab3Ledger />}
    </div>
  );
};

export default CapitationRiskPage;
```

**Step 2: Verify TypeScript**

Run: `cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit 2>&1 | head -30`
Expected: No new errors in `CapitationRiskPage.tsx`.

**Step 3: Commit**

```bash
cd /Users/qq.huang/GRYBY
git add frontend/admin/pages/CapitationRiskPage.tsx
git commit -m "feat: CapitationRiskPage Tab1 — parameter configuration (BaseRate, risk factor tables, norm params, CareCoordFee)"
```

---

## Task 3: Implement Tab 2 — Team Budget Calculator

**Files:**
- Modify: `frontend/admin/pages/CapitationRiskPage.tsx`

This task replaces the `Tab2Calculator` placeholder with the full implementation.

**Step 1: Replace Tab2Calculator function**

Find and replace the entire `function Tab2Calculator(...)` placeholder with:

```tsx
// ── Budget calculation pure functions ────────────────────────────────────────

function calcRawWeight(g: CapTeamGroup): number {
  // RawWeight = w_age × w_hosp × w_dx × (w_ltc if LTC)
  const base = CAP_BASE_RATES.find(r => r.groupKey === g.groupKey);
  const isLtc = base?.isLtc ?? false;
  return g.avgAgeWeight * g.avgHospWeight * g.avgDxWeight * (isLtc ? g.avgLtcWeight : 1);
}

function calcRiskWeight(g: CapTeamGroup): number {
  const raw = calcRawWeight(g);
  const norm = CAP_NORM_PARAMS.find(n => n.groupKey === g.groupKey)?.avgRawWeight ?? 1;
  return raw / norm;
}

function calcSubBudget(g: CapTeamGroup): number {
  const baseRate = CAP_BASE_RATES.find(r => r.groupKey === g.groupKey)?.baseRate ?? 0;
  return baseRate * g.count * calcRiskWeight(g);
}

function calcCareCoordFee(groups: CapTeamGroup[], params: CapCareCoordParams): number {
  const nHR  = groups.filter(g => g.groupKey === 'EMP_HR' || g.groupKey === 'RES_HR').reduce((s, g) => s + g.count, 0);
  const nLTC = groups.filter(g => g.groupKey === 'EMP_LTC' || g.groupKey === 'RES_LTC').reduce((s, g) => s + g.count, 0);
  const nTotal = groups.reduce((s, g) => s + g.count, 0);
  const nTask = nHR * 0.6 + nLTC * 1.0 + nTotal * 0.1 + nLTC * 0.05;
  return params.fixedTeamFee + params.feePerHR * nHR + params.feePerLTC * nLTC + params.feePerTask * nTask;
}

// ── Factor weight selector ────────────────────────────────────────────────────

const AGE_OPTIONS   = CAP_AGE_WEIGHTS.map(w => ({ label: w.ageRange, value: w.weight }));
const HOSP_OPTIONS  = CAP_HOSP_WEIGHTS.map(w => ({ label: w.hospTimes, value: w.weight }));
const DX_OPTIONS    = CAP_DX_WEIGHTS.map(w => ({ label: w.dxCount, value: w.weight }));
const LTC_OPTIONS   = CAP_LTC_WEIGHTS.map(w => ({ label: w.ltcLevel, value: w.weight }));

function WeightSelect({ options, value, onChange }: {
  options: { label: string; value: number }[];
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <select
      value={value}
      onChange={e => onChange(Number(e.target.value))}
      className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-300 bg-white"
    >
      {options.map(o => (
        <option key={o.value} value={o.value}>{o.label} ({o.value.toFixed(2)})</option>
      ))}
    </select>
  );
}

// ── Tab2Calculator ────────────────────────────────────────────────────────────

function Tab2Calculator({ careCoordParams }: { careCoordParams: CapCareCoordParams }) {
  const [groups, setGroups] = useState<CapTeamGroup[]>(CAP_DEFAULT_TEAM_GROUPS);

  const updateGroup = (key: CapGroupKey, patch: Partial<CapTeamGroup>) => {
    setGroups(gs => gs.map(g => g.groupKey === key ? { ...g, ...patch } : g));
  };

  const totalBudget = groups.reduce((s, g) => s + calcSubBudget(g), 0) + calcCareCoordFee(groups, careCoordParams);
  const careCoord   = calcCareCoordFee(groups, careCoordParams);
  const nHR         = groups.filter(g => g.groupKey === 'EMP_HR' || g.groupKey === 'RES_HR').reduce((s, g) => s + g.count, 0);
  const nLTC        = groups.filter(g => g.groupKey === 'EMP_LTC' || g.groupKey === 'RES_LTC').reduce((s, g) => s + g.count, 0);
  const nTotal      = groups.reduce((s, g) => s + g.count, 0);
  const nTask       = nHR * 0.6 + nLTC * 1.0 + nTotal * 0.1 + nLTC * 0.05;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-gray-900">预算测算</h2>
        <p className="text-sm text-gray-500 mt-0.5">
          输入各分组人数及风险因子均值，实时计算团队月度预算
        </p>
      </div>

      {/* Group Input Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">分组</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">人数</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">w_age 均值</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">w_hosp 均值</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">w_dx 均值</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">w_ltc 均值</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">原始权重</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">风险权重</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">分组预算</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {groups.map(g => {
              const c = GROUP_COLORS[g.groupKey];
              const base = CAP_BASE_RATES.find(r => r.groupKey === g.groupKey);
              const isLtc = base?.isLtc ?? false;
              const rawW  = calcRawWeight(g);
              const riskW = calcRiskWeight(g);
              const sub   = calcSubBudget(g);

              return (
                <tr key={g.groupKey} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${c.bg} ${c.text}`}>
                      {g.label}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      min={0}
                      value={g.count}
                      onChange={e => updateGroup(g.groupKey, { count: Number(e.target.value) })}
                      className="w-20 border border-gray-200 rounded-lg px-2 py-1.5 text-sm font-mono text-center focus:outline-none focus:ring-2 focus:ring-blue-300"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <WeightSelect
                      options={AGE_OPTIONS}
                      value={g.avgAgeWeight}
                      onChange={v => updateGroup(g.groupKey, { avgAgeWeight: v })}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <WeightSelect
                      options={HOSP_OPTIONS}
                      value={g.avgHospWeight}
                      onChange={v => updateGroup(g.groupKey, { avgHospWeight: v })}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <WeightSelect
                      options={DX_OPTIONS}
                      value={g.avgDxWeight}
                      onChange={v => updateGroup(g.groupKey, { avgDxWeight: v })}
                    />
                  </td>
                  <td className="px-4 py-3">
                    {isLtc ? (
                      <WeightSelect
                        options={LTC_OPTIONS}
                        value={g.avgLtcWeight}
                        onChange={v => updateGroup(g.groupKey, { avgLtcWeight: v })}
                      />
                    ) : (
                      <span className="text-xs text-gray-300 px-2">不适用</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-gray-600">{rawW.toFixed(3)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-blue-700">{riskW.toFixed(3)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-gray-900">¥{fmt(Math.round(sub))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Budget Breakdown */}
      <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border border-blue-200 p-6">
        <h3 className="text-sm font-semibold text-blue-900 mb-4 flex items-center gap-2">
          <Calculator className="w-4 h-4" />
          月度预算汇总
        </h3>
        <div className="space-y-2 mb-4">
          {groups.map(g => {
            const c = GROUP_COLORS[g.groupKey];
            const sub = calcSubBudget(g);
            return (
              <div key={g.groupKey} className="flex items-center justify-between text-sm">
                <span className={`flex items-center gap-2 ${c.text}`}>
                  <span className={`w-2 h-2 rounded-full ${c.bg} border ${c.border}`} />
                  {g.label}（{g.count}人 × ¥{CAP_BASE_RATES.find(r => r.groupKey === g.groupKey)?.baseRate}/人/月 × {calcRiskWeight(g).toFixed(3)}）
                </span>
                <span className="font-semibold text-gray-800">¥{fmt(Math.round(sub))}</span>
              </div>
            );
          })}
          <div className="flex items-center justify-between text-sm border-t border-blue-200 pt-2 mt-2">
            <span className="text-gray-600 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-200 border border-amber-400" />
              协调管理费（固定¥{fmt(careCoordParams.fixedTeamFee)} + HR{nHR}人×¥{careCoordParams.feePerHR} + LTC{nLTC}人×¥{careCoordParams.feePerLTC} + {Math.round(nTask)}任务×¥{careCoordParams.feePerTask}）
            </span>
            <span className="font-semibold text-amber-700">¥{fmt(Math.round(careCoord))}</span>
          </div>
          <div className="flex items-center justify-between text-base font-black border-t border-blue-300 pt-3 mt-2">
            <span className="text-blue-900">月度预算总额</span>
            <span className="text-blue-700 text-2xl">¥{fmt(Math.round(totalBudget))}</span>
          </div>
        </div>
        <div className="bg-white rounded-lg p-3 border border-blue-200 text-xs text-gray-600 font-mono leading-relaxed">
          Budget = Σ(BaseRate × Count × RiskWeight) + CareCoordFee<br/>
          RiskWeight_i = (w_age × w_hosp × w_dx × w_ltc) / AvgRawWeight[group]
        </div>
      </div>
    </div>
  );
}
```

**Step 2: Verify TypeScript**

Run: `cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit 2>&1 | head -30`
Expected: No new errors in `CapitationRiskPage.tsx`.

**Step 3: Commit**

```bash
cd /Users/qq.huang/GRYBY
git add frontend/admin/pages/CapitationRiskPage.tsx
git commit -m "feat: CapitationRiskPage Tab2 — team budget calculator with factor breakdown + real-time RiskWeight"
```

---

## Task 4: Implement Tab 3 — Monthly Ledger

**Files:**
- Modify: `frontend/admin/pages/CapitationRiskPage.tsx`

This task replaces the `Tab3Ledger` placeholder with the full implementation.

**Step 1: Replace Tab3Ledger function**

Find and replace the entire `function Tab3Ledger()` placeholder with:

```tsx
function Tab3Ledger() {
  const records = CAP_MONTHLY_RECORDS;
  const [expandedId, setExpandedId] = useState<number | null>(null);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-gray-900">月度台账</h2>
        <p className="text-sm text-gray-500 mt-0.5">各月实际结算预算，含分组明细及协调管理费拆分</p>
      </div>

      {/* Summary cards */}
      {records.length > 0 && (() => {
        const latest = records[records.length - 1];
        return (
          <div className="grid grid-cols-4 gap-4">
            {latest.groups.map(grp => {
              const base = CAP_BASE_RATES.find(r => r.groupKey === grp.groupKey);
              const c = GROUP_COLORS[grp.groupKey];
              return (
                <div key={grp.groupKey} className={`rounded-xl border p-4 ${c.bg} ${c.border}`}>
                  <p className="text-xs text-gray-500 mb-1">{base?.label ?? grp.groupKey}</p>
                  <p className={`text-xl font-black ${c.text}`}>¥{fmt(Math.round(grp.subBudget))}</p>
                  <p className="text-xs text-gray-500 mt-1">{grp.count}人 · RW {grp.riskWeight.toFixed(2)}</p>
                </div>
              );
            })}
          </div>
        );
      })()}

      {/* Records table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase w-8" />
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">年月</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">团队</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">分组风险预算</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">协调管理费</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">月度合计</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {records.map(rec => {
              const riskBudget = rec.groups.reduce((s, g) => s + g.subBudget, 0);
              const isExpanded = expandedId === rec.id;
              return (
                <React.Fragment key={rec.id}>
                  <tr
                    className="hover:bg-gray-50 cursor-pointer"
                    onClick={() => setExpandedId(isExpanded ? null : rec.id)}
                  >
                    <td className="px-4 py-3 text-gray-400">
                      <ChevronDown className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                    </td>
                    <td className="px-4 py-3 font-semibold text-gray-800">{rec.yearMonth}</td>
                    <td className="px-4 py-3 text-gray-600">{rec.teamName}</td>
                    <td className="px-4 py-3 text-right text-gray-700 font-mono">¥{fmt(Math.round(riskBudget))}</td>
                    <td className="px-4 py-3 text-right text-amber-700 font-mono">¥{fmt(Math.round(rec.careCoordFee))}</td>
                    <td className="px-4 py-3 text-right font-bold text-gray-900">¥{fmt(Math.round(rec.totalBudget))}</td>
                  </tr>
                  {isExpanded && (
                    <tr>
                      <td colSpan={6} className="bg-gray-50 px-8 pb-3 pt-1">
                        <div className="grid grid-cols-4 gap-2">
                          {rec.groups.map(grp => {
                            const base = CAP_BASE_RATES.find(r => r.groupKey === grp.groupKey);
                            const c = GROUP_COLORS[grp.groupKey];
                            return (
                              <div key={grp.groupKey} className={`rounded-lg border px-3 py-2 text-xs ${c.bg} ${c.border}`}>
                                <p className={`font-semibold mb-1 ${c.text}`}>{base?.label}</p>
                                <p className="text-gray-500">{grp.count} 人</p>
                                <p className="text-gray-500">风险权重 {grp.riskWeight.toFixed(3)}</p>
                                <p className={`font-bold mt-1 ${c.text}`}>¥{fmt(Math.round(grp.subBudget))}</p>
                              </div>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
```

**Step 2: Verify TypeScript**

Run: `cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit 2>&1 | head -30`
Expected: No new errors.

**Step 3: Commit**

```bash
cd /Users/qq.huang/GRYBY
git add frontend/admin/pages/CapitationRiskPage.tsx
git commit -m "feat: CapitationRiskPage Tab3 — monthly ledger with expandable group breakdown"
```

---

## Task 5: Wire up Routing and Sidebar Navigation

**Files:**
- Modify: `frontend/admin/App.tsx`
- Modify: `frontend/admin/components/Layout.tsx`

**Step 1: Add `'capitation-risk'` to AdminPage union in App.tsx**

In `frontend/admin/App.tsx`, find the `AdminPage` type definition and add `'capitation-risk'` to it. The type currently ends with `| 'data-flow-audit';`. Change this to:

```typescript
  | 'data-flow-audit'
  | 'capitation-risk';
```

**Step 2: Import and add route in App.tsx**

In `frontend/admin/App.tsx`:

1. After the existing `import PaymentLedgerPage from './pages/PaymentLedgerPage';` line, add:
```typescript
import CapitationRiskPage from './pages/CapitationRiskPage';
```

2. In the `renderPage()` switch, after the `case 'payment-ledger':` line, add:
```typescript
      case 'capitation-risk':    return <CapitationRiskPage />;
```

**Step 3: Add sidebar entry in Layout.tsx**

In `frontend/admin/components/Layout.tsx`, in the `NAV_GROUPS` array, find the `运营看板` group:

```typescript
  {
    groupLabel: '运营看板',
    items: [
      { key: 'dashboard',         label: '控制台总览', icon: LayoutDashboard },
      { key: 'payment-ledger',    label: '人头费台账', icon: DollarSign },
      { key: 'benefit-grants',    label: '权益发放台账', icon: Gift },
    ],
  },
```

Change it to:

```typescript
  {
    groupLabel: '运营看板',
    items: [
      { key: 'dashboard',         label: '控制台总览',    icon: LayoutDashboard },
      { key: 'payment-ledger',    label: '人头费台账',    icon: DollarSign },
      { key: 'capitation-risk',   label: '签约人头费风险调节', icon: Calculator },
      { key: 'benefit-grants',    label: '权益发放台账',  icon: Gift },
    ],
  },
```

Also add `Calculator` to the lucide-react import at the top of `Layout.tsx`. The current import has `DollarSign` — just add `Calculator` to the same import list.

**Step 4: Verify TypeScript**

Run: `cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit 2>&1 | head -40`
Expected: No new TypeScript errors.

**Step 5: Commit**

```bash
cd /Users/qq.huang/GRYBY
git add frontend/admin/App.tsx frontend/admin/components/Layout.tsx
git commit -m "feat: wire CapitationRiskPage into routing and sidebar nav"
```

---

## End-to-End Verification

After all 5 tasks:

```bash
cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit 2>&1 | head -40
```

Expected: Zero new errors (pre-existing errors from other files are acceptable).

Manual smoke test (if dev server available):
- Navigate to 运营看板 → 签约人头费风险调节
- Tab 1: All 4 BaseRate cards visible; 4 weight tables visible; CareCoordFee params editable
- Tab 2: All 4 group rows with dropdowns; changing w_age dropdown updates RiskWeight and Budget in real-time
- Tab 3: 3 monthly records visible; clicking row expands group breakdown

---

## Key Files Summary

```
frontend/admin/api.ts                            ← Task 1: types + mock data
frontend/admin/pages/CapitationRiskPage.tsx      ← Tasks 2-4: new page
frontend/admin/App.tsx                           ← Task 5: routing
frontend/admin/components/Layout.tsx             ← Task 5: sidebar
```
