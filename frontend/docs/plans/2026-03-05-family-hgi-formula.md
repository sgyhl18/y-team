# 家庭综合 HGI 公式（方案4：风险管理达标率加权）实现计划

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 用"各成员相对于其R档基准的管理达标率"替换现有简单平均，使家庭HGI能公平反映不同人口结构家庭的健康管理水平，并在前端周报界面做可读性说明。

**Architecture:**
- 公式定义写入 `frontend/rules/03-hgi-r-score.md`（新增第十节）
- 工具函数 + 接口扩展写入 `frontend/api.ts`
- UI 说明卡片写入 `frontend/components/subpages/WeeklyReportPage.tsx`（在大数字下方折叠展开）

**Tech Stack:** TypeScript, React, Tailwind CSS；无新依赖

---

## 核心公式（实施前必读）

```
R_BASELINES = { R0: 88, R1: 80, R2: 68, R3: 56 }
// 含义：该R档人群通过良好健康管理可达到的HGI上限基准

MgmtRate_i = HGI_i / R_BASELINES[R_tier_i]
// 含义：每位成员"实际HGI / 同R档基准"，>1 表示超出预期

FamilyHGI = round( mean(MgmtRate_i) × 75 )
// 含义：75 = 所有成员恰好达到基准时的家庭分；
//       整体超出基准则 >75，低于基准则 <75
FamilyHGI = clamp(FamilyHGI, 0, 100)
```

**用 li 家庭验证（R档见 rules/03-hgi-r-score.md 第八节）：**
| 成员 | HGI | R档 | 基准 | 达标率 |
|---|---|---|---|---|
| 我(li_main) | 81 | R1 | 80 | 1.013 |
| 妻子(li_wife) | 83 | R0 | 88 | 0.943 |
| 父亲(li_father) | 72 | R3 | 56 | **1.286** ← 超出预期 |
| 母亲(li_mother) | 76 | R2 | 68 | **1.118** ← 超出预期 |
| 孩子(li_child) | 92 | R0 | 88 | 1.045 |
| **均值** | — | — | — | **1.081** |
| **FamilyHGI** | — | — | — | **round(1.081×75) = 81** ✓ |

---

## Task 1：更新规则文档

**Files:**
- Modify: `frontend/rules/03-hgi-r-score.md`（在文末追加第十节）

**Step 1: 在文件末尾追加以下内容**

```markdown
---

## 十、家庭综合 HGI 算法（方案4：风险管理达标率加权）

### 设计目标
使不同人口结构的家庭（年轻三口之家 vs 三代同堂）可以公平比较：
评价的不是"你家成员有多健康"，而是"你家成员在各自健康条件下管理得有多好"。

### R 档基准 HGI（R_BASELINES）

| R 档 | 基准值 | 含义 |
|---|---|---|
| R0 | **88** | 低风险人群通过良好健康管理可达到的HGI上限 |
| R1 | **80** | 中低风险人群基准 |
| R2 | **68** | 中高风险（慢病可控）人群基准 |
| R3 | **56** | 高风险（严重慢病）人群基准 |

> 注：基准值依据HGI公式 `H×P×F×r(R)` 推算：R3人群r(R)=0.94，H分受疾病负担拉低，P分受高OOP拉低，综合上限约56分。

### 计算公式

```
MgmtRate_i = HGI_i / R_BASELINES[R_tier_i]
FamilyHGI  = clamp( round( mean(MgmtRate_i) × 75 ), 0, 100 )
```

其中：
- `MgmtRate_i`：第i位成员的管理达标率，>1 表示超出基准预期
- `× 75`：75分对应"所有成员恰好达到基准"的家庭分，与个人HGI量纲保持一致
- `clamp(·, 0, 100)`：防止边界溢出

### 跨家庭对比示例

| 家庭类型 | 简单平均HGI | 方案4 FamilyHGI | 差异说明 |
|---|---|---|---|
| 年轻三口（均R0，HGI ~90） | 90 | 77 | 健康但未完成预防任务，管理率偏低 |
| 三代同堂（含R2/R3老人，老人管理良好） | 72 | 82 | 老人超出基准，体现家庭照护努力 |

### 前端数据结构（memberBreakdown）

每位成员需提供 `rTier`（R档标识 R0/R1/R2/R3）字段，
接口扩展见 `frontend/api.ts WeeklyReportData.familyHgi.memberBreakdown`。

### 冻结约束

- ❌ 禁止修改 R_BASELINES 中四个基准值（需与精算重新核定后才能调整）
- ❌ 禁止将 × 75 系数改为其他值（影响跨周趋势历史数据一致性）
- ❌ 禁止对 MgmtRate_i 做截断（>1 的情况应保留，代表超出预期，是正向激励）
```

**Step 2: 确认文件保存，无需测试**

---

## Task 2：扩展 api.ts 接口 + 添加计算函数 + 更新 mock

**Files:**
- Modify: `frontend/api.ts`

**Step 1: 在 `WeeklyReportData` 的 `familyHgi` 字段中添加 breakdown**

找到：
```typescript
  familyHgi: {
    score: number;
    change: number;
    trend: number[];
    reason: string;
    familyRankPct: number;
    totalFamilies: number;
  };
```

替换为：
```typescript
  familyHgi: {
    score: number;
    change: number;
    trend: number[];
    reason: string;
    familyRankPct: number;
    totalFamilies: number;
    memberBreakdown: {         // 新增：每位成员的达标率明细
      name: string;
      emoji: string;
      hgi: number;
      rTier: 'R0' | 'R1' | 'R2' | 'R3';
      baseline: number;
      mgmtRate: number;        // HGI / baseline，保留3位小数
      label: string;           // '超出预期' | '达标' | '待改善'
    }[];
  };
```

**Step 2: 在文件顶部（exports 之前）添加工具函数**

在 `frontend/api.ts` 中，在第一个 `export` 语句之前插入：

```typescript
// ── 家庭综合 HGI 计算（方案4：风险管理达标率加权）───────────────────────
// 规则文档：frontend/rules/03-hgi-r-score.md 第十节
// ⚠️ 以下基准值为冻结常量，修改需精算重新核定
const R_BASELINES: Record<'R0' | 'R1' | 'R2' | 'R3', number> = {
  R0: 88,
  R1: 80,
  R2: 68,
  R3: 56,
};

export function calcFamilyHgi(
  members: { hgi: number; rTier: 'R0' | 'R1' | 'R2' | 'R3' }[]
): number {
  if (members.length === 0) return 0;
  const avgMgmtRate =
    members.reduce((sum, m) => sum + m.hgi / R_BASELINES[m.rTier], 0) /
    members.length;
  return Math.max(0, Math.min(100, Math.round(avgMgmtRate * 75)));
}

export function buildMemberBreakdown(
  members: { name: string; emoji: string; hgi: number; rTier: 'R0' | 'R1' | 'R2' | 'R3' }[]
) {
  return members.map((m) => {
    const baseline = R_BASELINES[m.rTier];
    const mgmtRate = parseFloat((m.hgi / baseline).toFixed(3));
    const label =
      mgmtRate >= 1.05
        ? '超出预期'
        : mgmtRate >= 0.9
        ? '达标'
        : '待改善';
    return { ...m, baseline, mgmtRate, label };
  });
}
```

**Step 3: 更新 MOCK_WEEKLY_REPORT 中 familyHgi 字段**

找到 `MOCK_WEEKLY_REPORT` 中的 `familyHgi: {` 块，替换为：

```typescript
  familyHgi: {
    score: 81,   // calcFamilyHgi([R1:81, R0:83, R3:72, R2:76, R0:92]) = 81
    change: 3,
    trend: [74, 76, 75, 78, 79, 78, 81],
    reason: '父亲血压稳定达标，母亲用药依从性提升；两位老人健康管理均超出同风险档预期，本周家庭整体状态良好',
    familyRankPct: 73,
    totalFamilies: 4821,
    memberBreakdown: [
      { name: '我',   emoji: '🧑', hgi: 81, rTier: 'R1', baseline: 80, mgmtRate: 1.013, label: '超出预期' },
      { name: '妻子', emoji: '👩', hgi: 83, rTier: 'R0', baseline: 88, mgmtRate: 0.943, label: '达标' },
      { name: '父亲', emoji: '👴', hgi: 72, rTier: 'R3', baseline: 56, mgmtRate: 1.286, label: '超出预期' },
      { name: '母亲', emoji: '👵', hgi: 76, rTier: 'R2', baseline: 68, mgmtRate: 1.118, label: '超出预期' },
      { name: '孩子', emoji: '👦', hgi: 92, rTier: 'R0', baseline: 88, mgmtRate: 1.045, label: '超出预期' },
    ],
  },
```

**Step 4: 验证公式（在浏览器控制台或直接心算）**
```
rates = [81/80, 83/88, 72/56, 76/68, 92/88] = [1.013, 0.943, 1.286, 1.118, 1.045]
avg = 5.405 / 5 = 1.081
FamilyHGI = round(1.081 × 75) = round(81.1) = 81 ✓
```

---

## Task 3：WeeklyReportPage.tsx 添加"计算规则说明"卡片

**Files:**
- Modify: `frontend/components/subpages/WeeklyReportPage.tsx`

**Step 1: 在文件顶部的 import 块中添加 useState**

确认已有 `import React, { useState } from 'react'` 或类似，若只有 `React` 则加上 `useState`。

**Step 2: 在组件内添加 state**

在组件函数体内（JSX return 之前）添加：
```typescript
const [showFormula, setShowFormula] = useState(false);
```

**Step 3: 定位插入点**

找到"同城家庭排名"卡片结束处（`</div>` 关闭 `bg-indigo-50` 的那行），约在第 150 行附近：
```tsx
          <p className="text-[9px] text-indigo-400 mt-1.5">继续完成健康任务，冲击前30%！</p>
          </div>
        </div>   {/* ← 这是家庭综合HGI大卡片的结束 */}
```

在 `</div>` 关闭大卡片之前，在同城排名 `div` 之后插入：

```tsx
          {/* ── 计算规则说明（可折叠） ─────────────────────────── */}
          <div className="mt-3">
            <button
              className="w-full flex items-center justify-between text-[10px] text-indigo-500 font-semibold py-1"
              onClick={() => setShowFormula(f => !f)}
            >
              <span>📐 这个分数怎么算出来的？</span>
              <span className="text-gray-400">{showFormula ? '收起 ▲' : '展开 ▼'}</span>
            </button>

            {showFormula && (
              <div className="mt-2 bg-slate-50 rounded-xl p-3 space-y-2">
                <p className="text-[11px] text-slate-700 leading-relaxed">
                  家庭综合 HGI <strong>不是</strong>简单平均——而是看每位成员在<strong>自己的健康条件下</strong>管理得有多好。
                  患有慢病的父母若能超出同风险档的平均水平，对家庭分的贡献会更大。
                </p>

                {/* 成员达标率明细 */}
                <div className="space-y-1.5">
                  {d.familyHgi.memberBreakdown.map((m, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="text-sm shrink-0">{m.emoji}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-slate-600">{m.name}</span>
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                            m.label === '超出预期'
                              ? 'bg-emerald-100 text-emerald-700'
                              : m.label === '达标'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-orange-100 text-orange-700'
                          }`}>
                            {m.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 mt-0.5">
                          <div className="flex-1 h-1 bg-gray-200 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                m.mgmtRate >= 1.0 ? 'bg-emerald-400' : 'bg-orange-400'
                              }`}
                              style={{ width: `${Math.min(m.mgmtRate * 80, 100)}%` }}
                            />
                          </div>
                          <span className="text-[9px] text-slate-400 shrink-0">
                            {m.hgi}/{m.baseline}分 · {m.rTier}档
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <p className="text-[9px] text-slate-400 pt-1 border-t border-slate-100">
                  计算方式：各成员实际HGI ÷ 同风险档基准 → 取平均达标率 × 75 = 家庭HGI
                </p>
              </div>
            )}
          </div>
```

**Step 4: 确认 TypeScript 类型无报错**

```bash
cd frontend && npx tsc --noEmit
```

期望：无错误输出（或仅有与本改动无关的已有错误）

---

## 改动范围总结

| 文件 | 改动类型 | 说明 |
|---|---|---|
| `frontend/rules/03-hgi-r-score.md` | 追加第十节 | 冻结公式定义 + 基准值 |
| `frontend/api.ts` | 接口扩展 + 新增函数 + mock更新 | calcFamilyHgi + memberBreakdown |
| `frontend/components/subpages/WeeklyReportPage.tsx` | UI新增折叠卡片 | 达标率明细 + 公式说明 |

**不涉及改动：** 后端 Java 代码（HGI 计算目前在前端 mock，后端 hgi domain 为空）；其他规则文档；其他 Tab 页面。
