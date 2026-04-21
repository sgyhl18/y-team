# 评估管理 → 护理计划 数据联动 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 评估质控通过后，自动生成护理计划草稿，两个页面数据完全打通，参保人信息一致（中文姓名+评估编号），无拼音 key。

**Architecture:**
1. localStorage 跨页传参（key: `gryby_ltc_care_plan_draft`），无需后端改动
2. `LtcAssessmentPage.doApprove()` 在动画完成后写入 localStorage
3. `LtcCarePlansPage` mount 时读取 localStorage，调用内联规则引擎生成服务项草稿，注入 CLIENTS

**Tech Stack:** React + TypeScript + Tailwind CSS，localStorage，无外部依赖

---

## 联动数据结构（localStorage key: `gryby_ltc_care_plan_draft`）

```ts
interface CarePlanDraft {
  sourceTaskId: string;       // e.g. "TASK-2024-0219"
  clientName: string;         // "陈大伟"
  clientGender: '男' | '女';
  clientAge: number;
  adlTotal: number;           // 35
  disabilityLevel: string;    // "中度失能"
  careLevel: string;          // "二级护理"
  cogTotal: number;           // 4
  riskFall: boolean;          // true = 跌倒风险红色
  riskPressure: boolean;      // 压疮风险
  riskAspiration: boolean;    // 误吸风险
  assessedAt: string;         // "2025-06-01 14:30"
  qcPassedAt: string;         // ISO string
}
```

---

## Task 1: 扩展 Client interface + 新增 MOCK_CLIENTS 基础数据

**Files:**
- Modify: `frontend/admin/pages/LtcCarePlansPage.tsx:31-75`

**Step 1:** 在 `Client` interface（line 31）加字段：

```ts
interface Client {
  id: string;
  name: string;
  gender: '男' | '女';
  age: number;
  level: string;
  risk: RiskColor;
  status: PlanStatus;
  planVersion: number;
  items: PlanItem[];
  // 新增
  sourceTaskId?: string;      // 来源评估任务编号
  adlTotal?: number;
  disabilityLevel?: string;
  careLevel?: string;
  cogTotal?: number;
  assessedAt?: string;
  qcPassedAt?: string;
}
```

**Step 2:** 将 CLIENTS Mock 中的 id 从拼音改为评估任务 id，name 保持中文，新增 sourceTaskId 等字段：

```ts
const CLIENTS: Client[] = [
  {
    id: 'TASK-2024-0219',
    sourceTaskId: 'TASK-2024-0219',
    name: '陈大伟', gender: '男', age: 73,
    level: 'L3', risk: 'RED', status: 'draft', planVersion: 1,
    adlTotal: 35, disabilityLevel: '中度失能', careLevel: '二级护理',
    cogTotal: 4, assessedAt: '2025-06-01 14:30', qcPassedAt: '2025-06-01 15:00',
    items: WANG_ITEMS,
  },
  {
    id: 'TASK-2024-0386',
    sourceTaskId: 'TASK-2024-0386',
    name: '刘明珠', gender: '女', age: 85,
    level: 'L5/L6', risk: 'ORANGE', status: 'active', planVersion: 2,
    adlTotal: 18, disabilityLevel: '重度失能', careLevel: '三级护理',
    cogTotal: 2, assessedAt: '2025-05-15 10:00', qcPassedAt: '2025-05-15 11:30',
    items: [],
  },
  {
    id: 'TASK-2024-0427',
    sourceTaskId: 'TASK-2024-0427',
    name: '孙大明', gender: '男', age: 79,
    level: 'L4', risk: 'YELLOW', status: 'active', planVersion: 1,
    adlTotal: 28, disabilityLevel: '中度失能', careLevel: '二级护理',
    cogTotal: 5, assessedAt: '2025-04-20 09:00', qcPassedAt: '2025-04-20 10:15',
    items: [],
  },
  {
    id: 'TASK-2024-0498',
    sourceTaskId: 'TASK-2024-0498',
    name: '吴凤英', gender: '女', age: 81,
    level: 'L4', risk: 'ORANGE', status: 'pending_review', planVersion: 1,
    adlTotal: 30, disabilityLevel: '中度失能', careLevel: '二级护理',
    cogTotal: 3, assessedAt: '2025-04-10 14:00', qcPassedAt: '2025-04-10 15:00',
    items: [],
  },
  {
    id: 'TASK-2024-0356',
    sourceTaskId: 'TASK-2024-0356',
    name: '王建国', gender: '男', age: 75,
    level: 'L4', risk: 'RED', status: 'active', planVersion: 2,
    adlTotal: 25, disabilityLevel: '中度失能', careLevel: '二级护理',
    cogTotal: 4, assessedAt: '2025-03-01 10:00', qcPassedAt: '2025-03-01 11:00',
    items: WANG_ITEMS,
  },
  {
    id: 'TASK-2024-0892',
    sourceTaskId: 'TASK-2024-0892',
    name: '李秀英', gender: '女', age: 82,
    level: 'L5/L6', risk: 'ORANGE', status: 'suspended', planVersion: 1,
    adlTotal: 15, disabilityLevel: '重度失能', careLevel: '三级护理',
    cogTotal: 2, assessedAt: '2025-02-20 09:00', qcPassedAt: '2025-02-20 10:00',
    items: [],
  },
];
```

**Step 3:** 同步更新 `selectedId` 初始值（line 173）：
```ts
const [selectedId, setSelectedId] = useState('TASK-2024-0219');
```

**Step 4:** 同步更新 `FILTER_TABS` counts 使其动态计算（line 116），改为从 CLIENTS 派生：
```ts
// 改为在组件内用 useMemo 计算 filterCounts，不再用硬编码 count
```

---

## Task 2: 规则引擎（runSimulation）内联到 LtcCarePlansPage

**Files:**
- Modify: `frontend/admin/pages/LtcCarePlansPage.tsx` — 在 `WANG_ITEMS` 之前插入

**Step 1:** 在 `SERVICE_LIBRARY` 之前插入规则引擎函数：

```ts
interface PlanDraftInput {
  adlTotal: number;
  careLevel: string;       // "一级护理" | "二级护理" | "三级护理"
  cogTotal: number;
  riskFall?: boolean;
  riskPressure?: boolean;
  riskAspiration?: boolean;
}

function generatePlanItems(input: PlanDraftInput): PlanItem[] {
  const items: PlanItem[] = [];

  // R0: 基础模块（所有等级必有）
  items.push(
    { id: 'F01', module: 'F01 基础生活照护',   isHeader: true,  freqType: '每次', freqValue: '-',   duration: 30, role: 'CARE',  billTo: '长护基金', needOrder: false, mandatory: true },
    { id: 'F01a', module: '翻身拍背',           isHeader: false, freqType: '每次', freqValue: '-',   duration: 20, role: 'CARE',  billTo: '长护基金', needOrder: false, mandatory: false },
    { id: 'F01b', module: '进食照护',           isHeader: false, freqType: '每次', freqValue: '-',   duration: 30, role: 'CARE',  billTo: '长护基金', needOrder: false, mandatory: false },
    { id: 'F01c', module: '口腔清洁',           isHeader: false, freqType: '每次', freqValue: '-',   duration: 15, role: 'CARE',  billTo: '长护基金', needOrder: false, mandatory: false },
    { id: 'F03', module: 'F03 居家安全检查',    isHeader: true,  freqType: '每周', freqValue: '≥1',  duration: 20, role: 'CARE',  billTo: '长护基金', needOrder: false, mandatory: true },
    { id: 'F04', module: 'F04 生命体征监测',    isHeader: true,  freqType: '每周', freqValue: '≥1',  duration: 15, role: 'NURSE', billTo: '长护基金', needOrder: false, mandatory: true },
    { id: 'F05', module: 'F05 药物核查',        isHeader: true,  freqType: '每月', freqValue: '1',   duration: 30, role: 'FD',    billTo: '长护基金', needOrder: false, mandatory: true },
  );

  // R1: L4+ 强制模块
  if (input.careLevel === '二级护理' || input.careLevel === '三级护理') {
    items.push(
      { id: 'F13', module: 'F13 月度回顾',      isHeader: true,  freqType: '每月', freqValue: '1', duration: 60, role: 'CARE+FD', billTo: '长护基金', needOrder: false, mandatory: true },
    );
  }
  // R1: L5/L6 强制模块
  if (input.careLevel === '三级护理') {
    items.push(
      { id: 'M21', module: 'M21 重症照护',      isHeader: true,  freqType: '每次', freqValue: '-', duration: 45, role: 'NURSE', billTo: '长护基金', needOrder: true, mandatory: true },
    );
  }

  // R2: 风险附加
  if (input.riskFall) {
    items.push(
      { id: 'R2a', module: 'R2 步态训练（跌倒风险）', isHeader: false, freqType: '每周', freqValue: '2', duration: 30, role: 'PT', billTo: '长护基金', needOrder: true, mandatory: false },
    );
  }
  if (input.riskPressure) {
    items.push(
      { id: 'R2b', module: 'R2 压疮预防护理',   isHeader: false, freqType: '每周', freqValue: '≥3', duration: 25, role: 'NURSE', billTo: '长护基金', needOrder: false, mandatory: false },
    );
  }
  if (input.riskAspiration) {
    items.push(
      { id: 'R2c', module: 'R2 吞咽功能训练',   isHeader: false, freqType: '每周', freqValue: '2', duration: 30, role: 'PT', billTo: '长护基金', needOrder: true, mandatory: false },
    );
  }

  // R2: 认知障碍附加（cogTotal <= 2 = 中重度）
  if (input.cogTotal <= 2) {
    items.push(
      { id: 'R2d', module: 'R2 认知功能训练',   isHeader: false, freqType: '每周', freqValue: '2', duration: 30, role: 'PT', billTo: '长护基金', needOrder: true, mandatory: false },
    );
  }

  return items;
}
```

---

## Task 3: 评估管理页 doApprove 写 localStorage

**Files:**
- Modify: `frontend/admin/pages/LtcAssessmentPage.tsx:783-794`

**Step 1:** 在 `doApprove` 的 interval 完成回调里（step >= genStepsForTask.length 条件成立后），找到对应 task，写 localStorage：

找到这段代码（line ~783）：
```ts
if (step >= genStepsForTask.length) {
  clearInterval(intervalRef.current[id]);
  delete intervalRef.current[id];
  // After steps complete, show the plan panel
  setGeneratingIds(prev => {
    const next = new Set(prev);
    next.delete(id);
    return next;
  });
  setApprovedIds(prev => new Set([...prev, id]));
}
```

改为：
```ts
if (step >= genStepsForTask.length) {
  clearInterval(intervalRef.current[id]);
  delete intervalRef.current[id];
  setGeneratingIds(prev => { const next = new Set(prev); next.delete(id); return next; });
  setApprovedIds(prev => new Set([...prev, id]));

  // 写入 localStorage 供护理计划页消费
  setTasks(prev => {
    const task = prev.find(t => t.id === id);
    if (!task) return prev;
    const ar = task.assessmentResult;
    const draft = {
      sourceTaskId: task.id,
      clientName: task.clientName,
      clientGender: task.clientGender,
      clientAge: task.clientAge,
      adlTotal: ar?.adlTotal ?? 0,
      disabilityLevel: ar?.disabilityLevel ?? '失能等级待定',
      careLevel: ar?.careLevel ?? '二级护理',
      cogTotal: ar?.cogTotal ?? 3,
      riskFall: true,       // 默认：有跌倒风险（可后续从 assessmentResult 扩展）
      riskPressure: false,
      riskAspiration: false,
      assessedAt: ar?.submittedAt ?? '—',
      qcPassedAt: new Date().toLocaleString('zh-CN', { hour12: false }),
    };
    try { localStorage.setItem('gryby_ltc_care_plan_draft', JSON.stringify(draft)); } catch {}
    return prev;
  });
}
```

---

## Task 4: 护理计划页 读取 localStorage 并注入新 Client

**Files:**
- Modify: `frontend/admin/pages/LtcCarePlansPage.tsx` — useEffect（line 189）之前加 localStorage 读取 effect

**Step 1:** 在组件内 `useEffect` 之前（line 189），加新的 useEffect：

```ts
// 读取评估页质控通过后写入的草稿
useEffect(() => {
  try {
    const raw = localStorage.getItem('gryby_ltc_care_plan_draft');
    if (!raw) return;
    const draft = JSON.parse(raw) as {
      sourceTaskId: string; clientName: string; clientGender: '男' | '女';
      clientAge: number; adlTotal: number; disabilityLevel: string;
      careLevel: string; cogTotal: number;
      riskFall?: boolean; riskPressure?: boolean; riskAspiration?: boolean;
      assessedAt: string; qcPassedAt: string;
    };
    // 避免重复注入
    setClients(prev => {
      if (prev.some(c => c.id === draft.sourceTaskId)) return prev;
      const levelMap: Record<string, string> = { '一级护理': 'L2/L3', '二级护理': 'L4', '三级护理': 'L5/L6' };
      const riskMap: Record<string, RiskColor> = { '一级护理': 'YELLOW', '二级护理': 'ORANGE', '三级护理': 'RED' };
      const generatedItems = generatePlanItems({
        adlTotal: draft.adlTotal,
        careLevel: draft.careLevel,
        cogTotal: draft.cogTotal,
        riskFall: draft.riskFall,
        riskPressure: draft.riskPressure,
        riskAspiration: draft.riskAspiration,
      });
      const newClient: Client = {
        id: draft.sourceTaskId,
        sourceTaskId: draft.sourceTaskId,
        name: draft.clientName,
        gender: draft.clientGender,
        age: draft.clientAge,
        level: levelMap[draft.careLevel] ?? 'L4',
        risk: riskMap[draft.careLevel] ?? 'ORANGE',
        status: 'draft',
        planVersion: 1,
        items: generatedItems,
        adlTotal: draft.adlTotal,
        disabilityLevel: draft.disabilityLevel,
        careLevel: draft.careLevel,
        cogTotal: draft.cogTotal,
        assessedAt: draft.assessedAt,
        qcPassedAt: draft.qcPassedAt,
      };
      localStorage.removeItem('gryby_ltc_care_plan_draft');
      return [newClient, ...prev];
    });
    setSelectedId(draft.sourceTaskId);
  } catch { /* ignore */ }
}, []);
```

---

## Task 5: 护理计划页详情面板展示评估来源信息

**Files:**
- Modify: `frontend/admin/pages/LtcCarePlansPage.tsx` — 右侧面板头部卡片

**Step 1:** 找到右侧面板计划头部卡片（`<div className="p-6 space-y-5">` 之后），在计划状态 badge 旁加评估来源信息：

在 client 信息展示区域，加：
```tsx
{client.sourceTaskId && (
  <div className="flex items-center gap-2 mt-1 text-xs text-gray-400">
    <FileText className="w-3.5 h-3.5" />
    <span>来源评估：{client.sourceTaskId}</span>
    {client.assessedAt && <span>· 评估日期：{client.assessedAt}</span>}
    {client.adlTotal !== undefined && (
      <span className="ml-2 px-2 py-0.5 bg-gray-100 rounded-full text-gray-600 font-bold">
        ADL {client.adlTotal}/100 · {client.disabilityLevel}
      </span>
    )}
  </div>
)}
```

---

## Task 6: 生成依据折叠区显示规则引擎输出

**Files:**
- Modify: `frontend/admin/pages/LtcCarePlansPage.tsx` — genBasisOpen 区域（line ~178 以后）

**Step 1:** 找到 `genBasisOpen` 渲染部分，把硬编码文本改为基于 client 数据动态渲染：

```tsx
{genBasisOpen && (
  <div className="mt-3 space-y-2 text-xs text-gray-600">
    <div className="flex items-start gap-2">
      <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 font-black flex items-center justify-center shrink-0 text-[10px]">R0</span>
      <span>基础模板：居家 {client.level}（{client.careLevel ?? '二级护理'}）</span>
    </div>
    <div className="flex items-start gap-2">
      <span className="w-5 h-5 rounded-full bg-green-100 text-green-700 font-black flex items-center justify-center shrink-0 text-[10px]">R1</span>
      <span>强制模块：F01基础照护 · F03居家安全 · F04生命体征 · F05药物核查
        {(client.careLevel === '二级护理' || client.careLevel === '三级护理') && ' · F13月度回顾'}
        {client.careLevel === '三级护理' && ' · M21重症照护'}
      </span>
    </div>
    <div className="flex items-start gap-2">
      <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-700 font-black flex items-center justify-center shrink-0 text-[10px]">R2</span>
      <span>
        风险附加：
        {[
          client.items.some(i => i.id === 'R2a') && '步态训练（跌倒风险）',
          client.items.some(i => i.id === 'R2b') && '压疮预防护理',
          client.items.some(i => i.id === 'R2c') && '吞咽功能训练',
          client.items.some(i => i.id === 'R2d') && '认知功能训练',
        ].filter(Boolean).join(' · ') || '无附加'}
      </span>
    </div>
    {client.cogTotal !== undefined && client.cogTotal <= 2 && (
      <div className="px-3 py-1.5 bg-red-50 rounded-lg text-red-700 font-bold">
        ⚠ 认知评估：{client.cogTotal}/6（中重度障碍）→ 已追加认知功能训练
      </div>
    )}
  </div>
)}
```

---

## Task 7: 更新 getLtcCarePlans API 兜底逻辑（护理计划页）

**Files:**
- Modify: `frontend/admin/pages/LtcCarePlansPage.tsx:189-223`

**Step 1:** 当前后端返回数据时会覆盖整个 clients 列表（line 220: `setClients(mapped)`）。
改为合并模式（同 LtcAssessmentPage 的修复）：

```ts
getLtcCarePlans().then(items => {
  if (!items.length) return;
  // ... mapped 计算不变 ...
  setClients(prev => {
    const existingIds = new Set(prev.map(c => c.id));
    const newFromBackend = mapped.filter(c => !existingIds.has(c.id));
    return newFromBackend.length ? [...prev, ...newFromBackend] : prev;
  });
  // 不再覆盖 selectedId
}).catch(() => {}).finally(() => setLoading(false));
```

---

## 完整测试步骤

1. 启动 dev server：`http://localhost:3003/admin.html`
2. 进入 **长护服务中心 → 评估管理**
3. 选择「陈大伟」（已完成待审），切换到「质控审核」Tab
4. 勾选全部4项质控项，点击「通过 → 激活待遇 + 生成计划」
5. 等待生成动画完成
6. 点击「查看护理计划 →」按钮，或手动导航到 **护理计划**
7. 验证：
   - ✅ 护理计划列表顶部出现「陈大伟」新草稿
   - ✅ 来源评估编号显示 TASK-2024-0219
   - ✅ ADL/失能等级/护理等级正确展示
   - ✅ 服务项目表自动填充规则引擎生成的条目（F01/F03/F04/F05/F13 + 步态训练）
   - ✅ 生成依据折叠区显示 R0/R1/R2 规则链路
   - ✅ 所有姓名均为中文，无拼音 key
