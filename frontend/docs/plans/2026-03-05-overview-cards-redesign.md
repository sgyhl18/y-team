# Overview Cards Visual Redesign + 本周保障行动 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 修复三张卡片视觉层级失衡问题，并在"本周焦点"卡片中加入基于受众规则的保障产品推荐区，使 H 分和 P 分均有行动入口。

**Architecture:** 纯前端改动，无后端涉及。`api.ts` 新增 `InsuranceRec` 接口和 `MOCK_INS_RECS` mock 数据（productCode 与 V30 对齐，为未来管理端联动预留字段）；`OverviewTabV2.tsx` 修改三张卡片样式并插入保障推荐区。

**Tech Stack:** React, TypeScript, Tailwind CSS

---

## Task 1：三张卡片视觉层级重构

**Files:**
- Modify: `frontend/components/OverviewTabV2.tsx`

### 1.1 今日提醒卡片加蓝色渐变底

找到今日提醒卡片外层 div（约第 316 行）：
```tsx
<div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
```
替换为：
```tsx
<div className="bg-gradient-to-br from-blue-50/90 to-indigo-50/70 rounded-2xl border border-blue-100 shadow-sm overflow-hidden">
```

同时将卡片内 Bell 图标和标题颜色加深，找到（约第 319–322 行）：
```tsx
<div className="px-4 pt-3 pb-1 flex items-center gap-1.5">
  <Bell className="w-3.5 h-3.5 text-gray-400" />
  <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">今日提醒</span>
</div>
```
替换为：
```tsx
<div className="px-4 pt-3 pb-1 flex items-center gap-1.5">
  <Bell className="w-3.5 h-3.5 text-blue-500" />
  <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest">今日提醒</span>
</div>
```

### 1.2 本周焦点任务子卡片去掉填充色

找到任务子卡片（约第 467 行）：
```tsx
className={`rounded-xl border-l-4 ${color.border} ${color.bg} p-3`}
```
替换为（去掉 `${color.bg}`，统一用极浅灰底）：
```tsx
className={`rounded-xl border-l-4 ${color.border} bg-gray-50 p-3`}
```

### 1.3 90天挑战：全月日历 → 近14天横条

找到 90天挑战卡片内"本月打卡"区块（约第 613–661 行），删除整个 `{(() => { const today = new Date(); ... return ( <div> ... </div> ); })()}` 块，替换为：

```tsx
{/* 近14天打卡记录 */}
{(() => {
  const today = new Date();
  const completedDays = Math.min(challenge.day, today.getDate());
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - 13 + i);
    const isToday  = i === 13;
    // 过去的天（i < 13），判断是否在已打卡天数范围内
    const isDone   = !isToday && (13 - i) <= completedDays;
    return { label: d.getDate(), isToday, isDone };
  });
  return (
    <div className="mt-2 mb-1">
      <p className="text-[9px] text-gray-400 mb-1.5">近14天打卡</p>
      <div className="flex gap-0.5">
        {days.map((d, i) => (
          <div
            key={i}
            className={`flex-1 h-6 flex items-center justify-center rounded text-[8px] font-bold
              ${d.isToday ? 'bg-orange-400 text-white ring-1 ring-orange-200' :
                d.isDone  ? 'bg-emerald-400 text-white' :
                            'bg-gray-100 text-gray-300'}`}
          >
            {d.isDone ? '✓' : d.label}
          </div>
        ))}
      </div>
    </div>
  );
})()}
```

同时删除原来的"本月打卡"文字标签（`<p className="text-[9px] text-gray-400 mb-1.5">本月打卡</p>` 以及周头 `一二三四五六日` 那行），已包含在新代码里。

**Step: 在浏览器中确认三张卡片层级：今日提醒蓝底最突出，本周焦点白底内敛，90天挑战横条简洁。**

---

## Task 2：api.ts 新增 InsuranceRec 类型 + Mock 数据

**Files:**
- Modify: `frontend/api.ts`

找到 `export const completeTask` 那行（约第 572 行）的上方，在 `TaskData` 接口结束后插入：

```typescript
// ─── 保障产品推荐（本周保障行动，与 V30 productCode 对齐）──────────────────
// 规则依据：frontend/rules/05-insurance-rules.md + frontend/rules/06-insurance-products.md
// ⚠️ productCode 枚举值对应 V30 migration，不可自行修改
export interface InsuranceRec {
  productCode: string;           // 对应 insurance_products.product_code
  productName: string;
  badge: string;                 // 角标文字，如"新团险"
  tagline: string;               // 一句话产品定位
  gapDesc: string;               // 当前保障缺口说明
  pScoreGain: number;            // P 分提升量（0 = 用 pScoreAfter）
  pScoreAfter?: number;          // 若投保后 P 分直接到达某值，填此字段
  theme: 'blue' | 'sky' | 'emerald' | 'violet' | 'orange' | 'indigo';
  actionLabel: string;
}

// 各 persona 的保障推荐（与上海受众规则对齐，productCode 待管理端联动后由规则引擎提供）
export const MOCK_INS_RECS: Record<string, InsuranceRec[]> = {
  li_main: [
    {
      productCode: 'SH_XINBAO',
      productName: '沪新保',
      badge: '新团险',
      tagline: '灵活就业者首选补充医疗险，含住院+门特',
      gapDesc: '当前医保外住院自付缺口尚未覆盖',
      pScoreGain: 0,
      pScoreAfter: 100,
      theme: 'blue',
      actionLabel: '去投保',
    },
  ],
  li_wife: [
    {
      productCode: 'SH_HIGH_END',
      productName: '高端医疗险（上海版）',
      badge: '高端医疗险',
      tagline: '覆盖好医好药，含特需门诊及特药',
      gapDesc: '高端诊疗及原研药自费风险未覆盖',
      pScoreGain: 12,
      theme: 'violet',
      actionLabel: '去了解',
    },
  ],
  li_child: [
    {
      productCode: 'SH_ERBAO',
      productName: '沪儿保',
      badge: '少儿惠民保',
      tagline: '儿童门急诊及住院专属补充险',
      gapDesc: '儿童门急诊高频自付风险偏高',
      pScoreGain: 7,
      theme: 'sky',
      actionLabel: '去投保',
    },
    {
      productCode: 'SH_HUYANIBAO',
      productName: '护眼保',
      badge: '少儿专病险',
      tagline: '青少年近视防控专项保障',
      gapDesc: '视力问题高发期，暂无专项保障',
      pScoreGain: 4,
      theme: 'violet',
      actionLabel: '去了解',
    },
  ],
  li_father: [
    {
      productCode: 'SH_LTC_CARE_PLUS',
      productName: '补充护理服务包',
      badge: '照护补充',
      tagline: '长护给付外自费照护项目覆盖',
      gapDesc: '长护险给付外自费照护成本缺口',
      pScoreGain: 5,
      theme: 'orange',
      actionLabel: '去了解',
    },
  ],
  li_mother: [
    {
      productCode: 'SH_DONGBAO',
      productName: '沪动保',
      badge: '运动健康险',
      tagline: '运动达标即享保障减免',
      gapDesc: '慢病管理激励型保障缺口',
      pScoreGain: 9,
      theme: 'emerald',
      actionLabel: '去投保',
    },
  ],
};
```

**Step: 确认无 TypeScript 报错（`cd frontend && npx tsc --noEmit 2>&1 | grep "api.ts"`，期望无输出）**

---

## Task 3：OverviewTabV2.tsx 加入"本周保障行动"区

**Files:**
- Modify: `frontend/components/OverviewTabV2.tsx`

### 3.1 更新 import

找到：
```tsx
import { getOverview, completeTask, TaskData } from '../api';
```
替换为：
```tsx
import { getOverview, completeTask, TaskData, InsuranceRec, MOCK_INS_RECS } from '../api';
```

### 3.2 在组件内计算 insRecs

在 `const activeTasks = ...` 那行（约第 175 行）之后插入：
```tsx
const insRecs: InsuranceRec[] = MOCK_INS_RECS[persona] ?? [];
```

### 3.3 在本周焦点卡片末尾插入"本周保障行动"区

找到本周焦点卡片的最后关闭 `</div>`（约第 585 行 `</div>` 关闭 `bg-white rounded-2xl...`），**在它前面**、在已完成任务列表之后插入：

```tsx
{/* ── 本周保障行动（P 分提升入口）──────────────────────────── */}
{insRecs.length > 0 && (
  <div className="mt-4">
    <div className="flex items-center gap-2 mb-3">
      <div className="flex-1 h-px bg-gray-100" />
      <div className="flex items-center gap-1 shrink-0">
        <Shield className="w-3 h-3 text-indigo-400" />
        <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest">本周保障行动</span>
      </div>
      <div className="flex-1 h-px bg-gray-100" />
    </div>
    <div className="space-y-2">
      {insRecs.map(rec => (
        <div
          key={rec.productCode}
          className="rounded-xl border-l-4 border-l-indigo-400 bg-indigo-50/50 p-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <div className="mb-0.5">
                <span className="inline-block text-[9px] font-black bg-indigo-100 text-indigo-600 px-1.5 py-0.5 rounded">
                  {rec.badge}
                </span>
              </div>
              <p className="text-[13px] font-black text-gray-900 leading-snug">{rec.productName}</p>
              <p className="text-[10px] text-gray-500 mt-0.5">{rec.gapDesc}</p>
            </div>
            <div className="shrink-0">
              {rec.pScoreAfter != null ? (
                <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded-full whitespace-nowrap">
                  投保后 P 分达 {rec.pScoreAfter}
                </span>
              ) : (
                <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded-full whitespace-nowrap">
                  P 分 +{rec.pScoreGain}
                </span>
              )}
            </div>
          </div>
          <div className="mt-2.5 flex justify-end">
            <button
              onClick={() => onNavigate('guarantee')}
              className="px-3 py-1.5 text-white text-[11px] font-black rounded-lg bg-indigo-500 active:bg-indigo-600 transition-colors"
            >
              {rec.actionLabel}
            </button>
          </div>
        </div>
      ))}
    </div>
  </div>
)}
```

> ⚠️ 注意插入位置：在 `activeTasks.length > 0` 的主 JSX 分支里，保障行动区紧跟已完成任务列表之后，在 `</div>` 关闭外层 `space-y-2.5` 之前。如果是"全部完成"状态分支，同样在其末尾插入（或只在有未完成任务时显示，视觉更一致）。

**最简实现：** 将保障行动区放在卡片**外层最后**，即健康任务部分 `{activeTasks.length > 0 ? (...) : (...)}` 整体结束后，保障行动始终显示（不依赖任务完成状态）：

找到：
```tsx
        </div>

      </div>

      {/* ── D: 90天健康达标挑战（独立卡片）
```
即 `</div>` 关闭本周焦点卡片 (`bg-white rounded-2xl border border-gray-100 shadow-sm p-4`) 之前的那个位置，插入上方保障行动区代码。

**Step: 验证五个 persona 均显示正确推荐产品**

| Persona | 应显示 |
|---|---|
| li_main | 沪新保（P 分达 100） |
| li_wife | 高端医疗险（P 分 +12） |
| li_child | 沪儿保 + 护眼保 |
| li_father | 补充护理服务包（P 分 +5） |
| li_mother | 沪动保（P 分 +9） |

**Step: TypeScript 检查**
```bash
cd frontend && npx tsc --noEmit 2>&1 | grep -E "OverviewTabV2|InsuranceRec|api\.ts"
```
期望：无输出（或仅有与本改动无关的已有报错）

---

## 改动范围总结

| 文件 | 改动 |
|---|---|
| `frontend/components/OverviewTabV2.tsx` | 今日提醒蓝底 + 任务卡去填充色 + 90天14天条 + 保障行动区 |
| `frontend/api.ts` | 新增 `InsuranceRec` 接口 + `MOCK_INS_RECS` export |

不涉及：后端代码、其他 Tab、admin/doctor/caregiver 子应用、任何规则 MD 文件。
