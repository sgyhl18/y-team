# 三端业务闭环 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 打通照护师→医生→参保人→管理端三个业务断点，使用 localStorage 桥接实现跨应用实时状态共享。

**Architecture:** 纯前端 MVP，三端共享同域 localStorage；断点1（P11→医生红任务）、断点2（医生指令→照护师按角色路由）、断点3（LTC申请→管理端→医生评估）顺序实现。无后端改动。

**Tech Stack:** React 18 + TypeScript + Tailwind CSS + Vite（端口3000）。`localStorage` 作为跨应用消息总线。

**Design doc:** `docs/plans/2026-03-02-cross-app-business-loop-design.md`

---

## 重要上下文

- **开发服务器：** `localhost:3000`（`frontend/` 目录下 `npm run dev`）
- **三端入口：** `localhost:3000`（参保人）、`localhost:3000/doctor.html`（医生）、`localhost:3000/caregiver.html`（照护师）、`localhost:3000/admin.html`（管理端）
- **照护师 TodayTab 文件：** `caregiver/pages/P01_TodayTab.tsx`（注意不是 P01_Today.tsx）
- **管理端正确路径：** `frontend/admin/pages/LtcApplicationsPage.tsx`（不是 admin-frontend/）
- **共享配置：** `frontend/shared/aiPersonaConfig.ts`
- **照护师 App 已有：** role selector UI 位置在 `caregiver/App.tsx` login 表单区域

---

## Task 1：断点1 - P11异常上报写localStorage + 医生端读取注入红任务

**Files:**
- Modify: `caregiver/pages/P11_IncidentReport.tsx`（在 handleSubmit 中写 localStorage）
- Modify: `doctor/App.tsx`（启动时读取 localStorage 并注入红任务）

### Step 1：在 P11_IncidentReport.tsx 的 handleSubmit 中写 localStorage

找到 `handleSubmit` 函数（当前逻辑：设 submitted=true，toast，2秒后跳 TODAY）。

在 `setSubmitted(true)` 之前插入以下代码：

```typescript
// 写入 localStorage 供医生端读取
const pendingIncidents: any[] = JSON.parse(
  localStorage.getItem('gryby_pending_incidents') || '[]'
);
pendingIncidents.push({
  id: `inc_${Date.now()}`,
  clientName: '王奶奶',  // hardcoded for demo (current order)
  clientId: 'c1',
  orderId: 'o1',
  symptom: description || incidentType || '异常事件',
  severity: severity === '危急' ? 'urgent' : 'warning',
  timestamp: new Date().toISOString(),
  reportedBy: '陈照护师',
});
localStorage.setItem('gryby_pending_incidents', JSON.stringify(pendingIncidents));
```

### Step 2：在 doctor/App.tsx 中读取并注入红任务

在 `doctor/App.tsx` 中找到 `MOCK_TASKS` 数组定义，改为用 `useState` 初始化，并在 useEffect 中读取 localStorage：

首先确认 MOCK_TASKS 的类型定义（来自 `doctor/types.ts` 的 Task interface：`id, residentId, taskNo, type, title, reason, deadline, status, triggerSource, createdAt`）。

在 `doctor/App.tsx` 中：

**1）** 将 `MOCK_TASKS` 从模块级常量改为 useState 初始值（如果尚未是 state，则添加 state）：

```typescript
const [tasks, setTasks] = useState<Task[]>(MOCK_TASKS);
```

如果 App.tsx 已经有 tasks state 直接使用；如果没有，把 MOCK_TASKS 放入 useState。

**2）** 添加 useEffect 读取 localStorage（在已有 useEffect 之后添加）：

```typescript
useEffect(() => {
  const raw = localStorage.getItem('gryby_pending_incidents');
  if (!raw) return;
  const incidents: any[] = JSON.parse(raw);
  if (incidents.length === 0) return;

  const newTasks: Task[] = incidents.map((inc) => ({
    id: inc.id,
    residentId: 'r1', // 王奶奶对应 r1
    taskNo: `INC-${Date.now()}`,
    type: '红' as const,
    title: `[异常上报] ${inc.clientName} - ${inc.symptom}`,
    reason: `照护师 ${inc.reportedBy} 上报：${inc.symptom}（${inc.severity === 'urgent' ? '危急' : '警告'}）`,
    deadline: '1小时内',
    status: '待处理' as const,
    triggerSource: 'INCIDENT_REPORT',
    createdAt: inc.timestamp,
  }));

  setTasks((prev) => [...newTasks, ...prev]);
  localStorage.removeItem('gryby_pending_incidents'); // 读取后清空防重复
}, []);
```

**3）** 确保 `renderPage()` 中 TaskCenter 等页面使用的是 `tasks` state 而非 MOCK_TASKS 常量。

### Step 3：手动验证（无单元测试框架）

1. 打开 `localhost:3000/caregiver.html` → 登录 → 进入任意订单 → 进入P11异常上报
2. 填写事件类型+描述 → 点「提交上报」
3. 打开浏览器DevTools → Application → localStorage → 确认 `gryby_pending_incidents` 有数据
4. 打开 `localhost:3000/doctor.html` → 登录进入
5. 进入任务队列 → 确认有 `[异常上报] 王奶奶 -` 开头的红任务
6. 刷新医生端 → 确认任务不重复（localStorage 已被清空）

### Step 4：Commit

```bash
cd /Users/qq.huang/GRYBY/frontend
git add caregiver/pages/P11_IncidentReport.tsx doctor/App.tsx
git commit -m "feat: 断点1 - P11异常上报 → 医生端红任务 localStorage 桥接"
```

---

## Task 2：断点2 Part A - 照护师端角色选择 + Today页医生指令通知条

**Files:**
- Modify: `caregiver/App.tsx`（登录表单区新增角色选择）
- Modify: `caregiver/pages/P01_TodayTab.tsx`（今日页顶部新增医生指令通知条）

### Step 1：caregiver/App.tsx 添加角色选择

在 App.tsx 的 state 区域添加：

```typescript
const [caregiverRole, setCaregiverRole] = useState<'护理员' | '药师'>('护理员');
```

在 `handleLogin` 成功后（setLoggedIn(true) 之前）添加：
```typescript
localStorage.setItem('gryby_caregiver_role', caregiverRole);
```

在登录表单 JSX 中（手机号输入框上方或下方），添加角色选择：

```tsx
{/* 角色选择 */}
<div className="mb-4">
  <label className="text-xs font-bold text-slate-500 mb-2 block">我的角色</label>
  <div className="grid grid-cols-2 gap-2">
    {(['护理员', '药师'] as const).map((role) => (
      <button
        key={role}
        type="button"
        onClick={() => setCaregiverRole(role)}
        className={`py-2.5 rounded-xl text-sm font-bold border transition-colors ${
          caregiverRole === role
            ? 'bg-emerald-50 border-emerald-400 text-emerald-700'
            : 'bg-white border-slate-200 text-slate-500'
        }`}
      >
        {role}
      </button>
    ))}
  </div>
</div>
```

同时将 `caregiverRole` 通过 props 传给需要的子页面，或让子页面直接读 localStorage。

### Step 2：P01_TodayTab.tsx 添加医生指令通知条

在文件顶部 import 区域添加：
```typescript
import { Sparkles, ChevronDown, ChevronUp } from 'lucide-react';
```

在组件函数内添加 state：
```typescript
const [doctorInstruction, setDoctorInstruction] = useState<any>(null);
const [instructionExpanded, setInstructionExpanded] = useState(false);
```

添加 useEffect 读取 localStorage：
```typescript
useEffect(() => {
  const raw = localStorage.getItem('gryby_doctor_instructions');
  if (!raw) return;
  const instruction = JSON.parse(raw);
  // 根据角色过滤
  const myRole = localStorage.getItem('gryby_caregiver_role') || '护理员';
  if (instruction.targetRole === 'all' || instruction.targetRole === myRole) {
    setDoctorInstruction(instruction);
  }
}, []);
```

在组件 JSX return 的最顶部（订单列表之前）插入通知条：
```tsx
{/* 医生指令通知条 */}
{doctorInstruction && (
  <div className="mx-4 mt-3 bg-indigo-50 border border-indigo-200 rounded-2xl overflow-hidden">
    <button
      onClick={() => setInstructionExpanded(p => !p)}
      className="w-full flex items-center gap-2 p-3"
    >
      <Sparkles className="w-4 h-4 text-indigo-500 shrink-0" />
      <div className="flex-1 text-left">
        <span className="text-xs font-black text-indigo-700">医生新指令</span>
        <span className="text-[10px] text-indigo-500 ml-2">{doctorInstruction.patientName}</span>
      </div>
      {instructionExpanded
        ? <ChevronUp className="w-4 h-4 text-indigo-400" />
        : <ChevronDown className="w-4 h-4 text-indigo-400" />
      }
    </button>
    {instructionExpanded && (
      <div className="px-3 pb-3 border-t border-indigo-100">
        <pre className="text-[10px] text-slate-700 whitespace-pre-wrap mt-2 leading-relaxed font-sans">
          {doctorInstruction.draftPlan}
        </pre>
        {doctorInstruction.suggestedActions?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {doctorInstruction.suggestedActions.map((action: string) => (
              <span key={action} className="px-2 py-0.5 bg-indigo-100 text-indigo-700 text-[10px] font-bold rounded-lg">
                {action}
              </span>
            ))}
          </div>
        )}
      </div>
    )}
  </div>
)}
```

### Step 3：手动验证

1. 打开 `localhost:3000/caregiver.html`
2. 登录表单出现「我的角色」选择（护理员/药师）
3. 选择「护理员」登录
4. 手动在 DevTools localStorage 写入测试数据：
   ```javascript
   localStorage.setItem('gryby_doctor_instructions', JSON.stringify({
     patientName: '王大爷', draftPlan: '测试计划\n1.核实用药',
     suggestedActions: ['核实用药', '安排家访'], targetRole: 'all', timestamp: new Date().toISOString()
   }))
   ```
5. 刷新照护师端 → 今日页顶部出现「医生新指令」蓝色通知条
6. 点击展开 → 看到 draftPlan 内容 + chips
7. 切换角色为「药师」登录 → `targetRole: '护理员'` 指令不显示

### Step 4：Commit

```bash
git add caregiver/App.tsx caregiver/pages/P01_TodayTab.tsx
git commit -m "feat: 断点2a - 照护师角色选择 + 今日页医生指令通知条"
```

---

## Task 3：断点2 Part B - 医生P4写指令到localStorage

**Files:**
- Modify: `doctor/pages/P4_TaskRedProcess.tsx`（「使用此方案」按钮同时写 localStorage）

### Step 1：理解当前「使用此方案」按钮

在 P4_TaskRedProcess.tsx 中找到「使用此方案」按钮（约第260行）：
```tsx
<button onClick={() => setAiDraftOpen(false)} className="...">使用此方案</button>
```

### Step 2：添加 localStorage 写入逻辑

在文件顶部添加辅助函数（在组件函数之外）：

```typescript
const PHARMACIST_ACTIONS = ['用药建议', '血压血糖监测', '送药上门'];
const NURSE_ACTIONS = ['核实用药', '安排家访', '指导复测', '建议复诊', '健康宣教'];
const EXCLUDED_ACTIONS = ['调整用药方案', '转专科会诊']; // 专科权限，不推送

function resolveTargetRole(actions: string[]): '护理员' | '药师' | 'all' {
  const filtered = actions.filter(a => !EXCLUDED_ACTIONS.includes(a));
  const hasPharmacist = filtered.some(a => PHARMACIST_ACTIONS.includes(a));
  const hasNurse = filtered.some(a => NURSE_ACTIONS.includes(a));
  if (hasPharmacist && !hasNurse) return '药师';
  if (hasNurse && !hasPharmacist) return '护理员';
  return 'all';
}
```

将「使用此方案」按钮的 onClick 改为：

```tsx
onClick={() => {
  setAiDraftOpen(false);
  // 写入 localStorage 供照护师端读取
  const filteredActions = (aiSummary?.suggestedActions ?? [])
    .filter(a => !EXCLUDED_ACTIONS.includes(a));
  const instruction = {
    patientName: aiSummary?.patientContext?.split('，')[0] ?? '患者',
    residentId: residentId,
    draftPlan: draftText,
    suggestedActions: filteredActions,
    targetRole: resolveTargetRole(filteredActions),
    doctorName: '张医生',
    timestamp: new Date().toISOString(),
  };
  localStorage.setItem('gryby_doctor_instructions', JSON.stringify(instruction));
}}
```

需要在 EXCLUDED_ACTIONS 的使用处引用上面定义的常量。

### Step 3：手动验证

1. 打开 `localhost:3000/doctor.html`
2. 进入任意红任务 → P4 步骤2 → 点开「AI 起草随访计划」→ 点击「使用此方案」
3. DevTools → localStorage → 确认 `gryby_doctor_instructions` 有数据
4. 确认 `targetRole` 字段根据 suggestedActions 正确判断
5. 打开照护师端今日页 → 确认通知条显示

### Step 4：Commit

```bash
git add doctor/pages/P4_TaskRedProcess.tsx
git commit -m "feat: 断点2b - 医生「使用此方案」写指令到localStorage（按角色过滤）"
```

---

## Task 4：断点3 Part A - 参保人端 LTC 申请入口

**Files:**
- Modify: `components/HealthTab.tsx`（管理责任人区域或底部新增 LTC 申请入口）

### Step 1：找到合适的插入位置

在 HealthTab.tsx 中找到「管理责任人」或「服务计划」区域（`showNursingPlan` 相关 JSX）。在该卡片底部添加 LTC 申请 CTA。

### Step 2：添加 LTC 申请入口 + 简易表单

在 HealthTab 组件 state 区域添加：
```typescript
const [showLtcApply, setShowLtcApply] = useState(false);
const [ltcDescription, setLtcDescription] = useState('');
const [ltcSubmitted, setLtcSubmitted] = useState(false);
```

在「管理责任人」卡片或底部合适位置添加入口按钮：
```tsx
{/* LTC 长护险申请入口 - 仅 li_father 或高龄参保人显示 */}
{(persona === 'li_father') && (
  <div className="mx-4 mt-3">
    {!ltcSubmitted ? (
      <button
        onClick={() => setShowLtcApply(true)}
        className="w-full py-3 bg-purple-50 border border-purple-200 text-purple-700 rounded-2xl text-xs font-bold flex items-center justify-center gap-2"
      >
        <span>申请长护险评估</span>
        <span className="text-[10px] bg-purple-100 px-2 py-0.5 rounded-full">长期护理险</span>
      </button>
    ) : (
      <div className="p-3 bg-purple-50 border border-purple-200 rounded-2xl text-center">
        <p className="text-xs font-bold text-purple-700">申请已提交，等待管理端受理</p>
        <p className="text-[10px] text-purple-500 mt-0.5">预计1-3个工作日内联系您</p>
      </div>
    )}
  </div>
)}
```

添加申请弹窗（在 return JSX 末尾，toast 之前）：
```tsx
{/* LTC 申请弹窗 */}
{showLtcApply && (
  <div className="fixed inset-0 bg-black/50 z-[200] flex items-end">
    <div className="w-full bg-white rounded-t-3xl p-6">
      <h3 className="text-sm font-black text-slate-900 mb-4">申请长护险评估</h3>
      <div className="space-y-3 mb-4">
        <div>
          <label className="text-[10px] text-slate-500 font-bold block mb-1">失能情况描述</label>
          <textarea
            value={ltcDescription}
            onChange={e => setLtcDescription(e.target.value)}
            placeholder="请描述日常生活中的困难（如行走、进食、洗澡等）"
            rows={3}
            className="w-full text-xs text-slate-700 border border-slate-200 rounded-xl p-3 resize-none focus:outline-none focus:border-purple-300"
          />
        </div>
        <div className="p-3 bg-slate-50 rounded-xl text-[10px] text-slate-500">
          <p>• 申请提交后，管理人员将在1-3个工作日内联系您</p>
          <p>• 专业评估医生将上门完成失能等级评定</p>
          <p>• 符合条件可享受长护险护理服务</p>
        </div>
      </div>
      <div className="flex gap-3">
        <button
          onClick={() => setShowLtcApply(false)}
          className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-2xl text-sm font-bold"
        >
          取消
        </button>
        <button
          onClick={() => {
            // 写入 localStorage
            const application = {
              id: `ltc_${Date.now()}`,
              applicantName: '李大爷',
              applicantAge: 78,
              mainDisability: ltcDescription || '行动不便，日常需要协助',
              underlyingDiseases: ['高血压', '脑梗后遗症'],
              applyDate: new Date().toISOString(),
              status: 'pending',
            };
            localStorage.setItem('gryby_ltc_application', JSON.stringify(application));
            setShowLtcApply(false);
            setLtcSubmitted(true);
          }}
          className="flex-1 py-3 bg-purple-600 text-white rounded-2xl text-sm font-bold"
        >
          提交申请
        </button>
      </div>
    </div>
  </div>
)}
```

### Step 3：手动验证

1. 打开 `localhost:3000` → 切换到「李大爷」persona（li_father）
2. 进入「健康」Tab → 找到「申请长护险评估」入口按钮
3. 点击 → 弹出申请表单 → 填写描述 → 提交
4. DevTools localStorage 确认 `gryby_ltc_application` 有数据
5. 按钮变为「申请已提交」状态

### Step 4：Commit

```bash
git add components/HealthTab.tsx
git commit -m "feat: 断点3a - 参保人端 LTC 长护险申请入口"
```

---

## Task 5：断点3 Part B - 管理端 LtcApplicationsPage 读取 + 派单写回

**Files:**
- Modify: `admin/pages/LtcApplicationsPage.tsx`（读取 localStorage 申请 + 派单写回）

### Step 1：在 LtcApplicationsPage 添加 localStorage 读取

在组件 state 区域添加：
```typescript
const [localApplication, setLocalApplication] = useState<any>(null);
const [showDispatchModal, setShowDispatchModal] = useState(false);
const [selectedDoctor, setSelectedDoctor] = useState('');
const [dispatched, setDispatched] = useState(false);
```

添加 useEffect：
```typescript
useEffect(() => {
  const raw = localStorage.getItem('gryby_ltc_application');
  if (raw) {
    setLocalApplication(JSON.parse(raw));
  }
}, []);
```

### Step 2：在申请列表顶部显示新申请通知条

在列表渲染前插入（当 localApplication 存在时）：
```tsx
{localApplication && !dispatched && (
  <div className="mb-4 p-4 bg-purple-50 border border-purple-200 rounded-xl">
    <div className="flex items-center justify-between mb-2">
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 bg-purple-500 rounded-full animate-pulse" />
        <span className="text-xs font-black text-purple-800">新申请（来自参保人端）</span>
      </div>
      <span className="text-[10px] text-purple-500">
        {new Date(localApplication.applyDate).toLocaleString('zh-CN')}
      </span>
    </div>
    <div className="space-y-1 text-[10px] text-purple-700 mb-3">
      <p><span className="font-bold">申请人：</span>{localApplication.applicantName}，{localApplication.applicantAge}岁</p>
      <p><span className="font-bold">失能描述：</span>{localApplication.mainDisability}</p>
      <p><span className="font-bold">基础疾病：</span>{localApplication.underlyingDiseases?.join('、')}</p>
    </div>
    <div className="flex gap-2">
      <button
        onClick={() => {
          localStorage.removeItem('gryby_ltc_application');
          setLocalApplication(null);
        }}
        className="flex-1 py-2 bg-white border border-slate-200 text-slate-600 text-[10px] font-bold rounded-lg"
      >
        驳回
      </button>
      <button
        onClick={() => setShowDispatchModal(true)}
        className="flex-1 py-2 bg-purple-600 text-white text-[10px] font-bold rounded-lg"
      >
        受理并派单
      </button>
    </div>
  </div>
)}
```

### Step 3：添加派单弹窗

在组件 JSX 末尾添加：
```tsx
{showDispatchModal && (
  <div className="fixed inset-0 bg-black/50 z-[200] flex items-center justify-center p-6">
    <div className="bg-white rounded-2xl p-6 w-full max-w-sm">
      <h3 className="text-sm font-black text-slate-900 mb-4">派单评估医生</h3>
      <div className="space-y-2 mb-4">
        {DOCTOR_OPTIONS.map(doc => (
          <button
            key={doc.id ?? doc.name}
            onClick={() => setSelectedDoctor(doc.name)}
            className={`w-full p-3 rounded-xl border text-left transition-colors ${
              selectedDoctor === doc.name
                ? 'bg-purple-50 border-purple-400'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="text-xs font-bold text-slate-800">{doc.name}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              当前负荷：{doc.load ?? doc.currentLoad ?? '—'} / 完成率：{doc.completionRate ?? '—'}
            </div>
          </button>
        ))}
      </div>
      <div className="flex gap-3">
        <button
          onClick={() => setShowDispatchModal(false)}
          className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl text-sm font-bold"
        >
          取消
        </button>
        <button
          disabled={!selectedDoctor}
          onClick={() => {
            if (!selectedDoctor) return;
            // 写入 localStorage 供医生端读取
            const task = {
              id: `ltc_assess_${Date.now()}`,
              applicantName: localApplication.applicantName,
              applicantAge: localApplication.applicantAge,
              mainDisability: localApplication.mainDisability,
              underlyingDiseases: localApplication.underlyingDiseases,
              assignedDoctor: selectedDoctor,
              dispatchedAt: new Date().toISOString(),
            };
            localStorage.setItem('gryby_ltc_assessment_task', JSON.stringify(task));
            localStorage.removeItem('gryby_ltc_application');
            setLocalApplication(null);
            setShowDispatchModal(false);
            setDispatched(true);
          }}
          className="flex-1 py-3 bg-purple-600 text-white rounded-xl text-sm font-bold disabled:opacity-40"
        >
          确认派单
        </button>
      </div>
    </div>
  </div>
)}
```

注意：`DOCTOR_OPTIONS` 字段名需要与文件中实际字段匹配（先 Read 文件确认 `load` 还是 `currentLoad`）。

### Step 4：手动验证

1. 从参保人端提交 LTC 申请（Task 4）
2. 打开 `localhost:3000/admin.html` → 长护服务中心 → 申请单管理
3. 顶部出现紫色新申请通知条
4. 点「受理并派单」→ 弹窗选择医生 → 确认
5. DevTools 确认 `gryby_ltc_assessment_task` 有数据，`gryby_ltc_application` 已清空

### Step 5：Commit

```bash
git add admin/pages/LtcApplicationsPage.tsx
git commit -m "feat: 断点3b - 管理端受理LTC申请 + 评估派单写回localStorage"
```

---

## Task 6：断点3 Part C - 医生端 LTC 评估页面 + 评分表

**Files:**
- Modify: `doctor/types.ts`（新增 PageId.LTC_ASSESSMENT）
- Create: `doctor/pages/P_LtcAssessment.tsx`（国家医保局长护险评分表）
- Modify: `doctor/App.tsx`（读取 localStorage + 注入黄任务 + 路由新页面）

### Step 1：doctor/types.ts 新增 PageId

在 PageId enum 末尾添加：
```typescript
LTC_ASSESSMENT = 'LTC_ASSESSMENT',
```

### Step 2：创建 P_LtcAssessment.tsx

```typescript
import React, { useState, useEffect } from 'react';
import { PageId } from '../types';
import { ChevronLeft, CheckCircle2 } from 'lucide-react';

interface Props {
  onNavigate: (page: PageId, params?: any) => void;
}

// 国家医保局 Barthel 指数评定表（ADL）
const ADL_ITEMS = [
  { id: 'eating',     label: '进食',     options: [{ score: 15, desc: '自理' }, { score: 10, desc: '需部分帮助' }, { score: 5, desc: '需大量帮助' }, { score: 0, desc: '完全依赖' }] },
  { id: 'grooming',   label: '修饰',     options: [{ score: 5, desc: '独立完成' }, { score: 0, desc: '需要帮助' }] },
  { id: 'bathing',    label: '洗澡',     options: [{ score: 5, desc: '独立完成' }, { score: 0, desc: '需要帮助' }] },
  { id: 'dressing',   label: '穿衣',     options: [{ score: 10, desc: '自理' }, { score: 5, desc: '需部分帮助' }, { score: 0, desc: '完全依赖' }] },
  { id: 'bowel',      label: '大便控制', options: [{ score: 10, desc: '可控制' }, { score: 5, desc: '偶有失禁' }, { score: 0, desc: '完全失禁' }] },
  { id: 'bladder',    label: '小便控制', options: [{ score: 10, desc: '可控制' }, { score: 5, desc: '偶有失禁' }, { score: 0, desc: '完全失禁' }] },
  { id: 'toilet',     label: '如厕',     options: [{ score: 10, desc: '自理' }, { score: 5, desc: '需部分帮助' }, { score: 0, desc: '完全依赖' }] },
  { id: 'transfer',   label: '床椅转移', options: [{ score: 15, desc: '自理' }, { score: 10, desc: '需少量帮助' }, { score: 5, desc: '需大量帮助' }, { score: 0, desc: '完全依赖' }] },
  { id: 'mobility',   label: '平地行走', options: [{ score: 15, desc: '独立行走' }, { score: 10, desc: '需少量帮助' }, { score: 5, desc: '使用轮椅' }, { score: 0, desc: '完全依赖' }] },
  { id: 'stairs',     label: '上下楼梯', options: [{ score: 10, desc: '自理' }, { score: 5, desc: '需帮助' }, { score: 0, desc: '无法完成' }] },
];

const COGNITIVE_ITEMS = [
  { id: 'orientation', label: '时间/地点定向' },
  { id: 'memory',      label: '近期记忆' },
  { id: 'execution',   label: '执行指令能力' },
];

function getDisabilityLevel(totalScore: number): { level: string; color: string; care: string } {
  if (totalScore >= 60) return { level: '无需长护（不符合申请条件）', color: 'text-emerald-600', care: '—' };
  if (totalScore >= 40) return { level: '轻度失能', color: 'text-amber-600', care: '一级护理' };
  if (totalScore >= 20) return { level: '中度失能', color: 'text-orange-600', care: '二级护理' };
  return { level: '重度失能', color: 'text-red-600', care: '三级护理' };
}

const LtcAssessment: React.FC<Props> = ({ onNavigate }) => {
  const [application, setApplication] = useState<any>(null);
  const [adlScores, setAdlScores] = useState<Record<string, number>>({});
  const [cogScores, setCogScores] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const raw = localStorage.getItem('gryby_ltc_assessment_task');
    if (raw) setApplication(JSON.parse(raw));
  }, []);

  const adlTotal = Object.values(adlScores).reduce((sum, v) => sum + v, 0);
  const cogTotal = Object.values(cogScores).reduce((sum, v) => sum + v, 0);
  const result = getDisabilityLevel(adlTotal);

  const handleSubmit = () => {
    localStorage.removeItem('gryby_ltc_assessment_task');
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="flex flex-col h-full items-center justify-center bg-slate-50 p-8 text-center">
        <div className="w-20 h-20 bg-purple-100 rounded-full flex items-center justify-center mb-4">
          <CheckCircle2 size={36} className="text-purple-600" />
        </div>
        <h3 className="text-lg font-black text-slate-900 mb-2">评估已提交</h3>
        <p className="text-xs text-slate-500 mb-6">评估结论已记录，将通知申请人及管理端</p>
        <button
          onClick={() => onNavigate(PageId.TASK_CENTER)}
          className="px-6 py-3 bg-purple-600 text-white rounded-2xl text-sm font-bold"
        >
          返回任务中心
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto pb-24">
      {/* Header */}
      <div className="bg-white px-4 py-3 border-b border-slate-100 flex items-center gap-3">
        <button onClick={() => onNavigate(PageId.TASK_CENTER)}>
          <ChevronLeft size={20} className="text-slate-600" />
        </button>
        <div>
          <h2 className="text-sm font-black text-slate-900">长护险评估</h2>
          {application && (
            <p className="text-[10px] text-slate-400">
              {application.applicantName}，{application.applicantAge}岁 · {application.assignedDoctor}
            </p>
          )}
        </div>
      </div>

      {/* 申请背景 */}
      {application && (
        <div className="mx-4 mt-4 p-4 bg-purple-50 border border-purple-200 rounded-2xl">
          <p className="text-[10px] font-black text-purple-600 mb-1">申请背景</p>
          <p className="text-[10px] text-purple-700">{application.mainDisability}</p>
          <p className="text-[10px] text-purple-500 mt-1">基础疾病：{application.underlyingDiseases?.join('、')}</p>
        </div>
      )}

      {/* ADL 评分表 */}
      <div className="mx-4 mt-4 bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">
          日常生活能力（ADL）评估
        </p>
        <div className="space-y-4">
          {ADL_ITEMS.map((item) => (
            <div key={item.id}>
              <p className="text-xs font-bold text-slate-700 mb-1.5">{item.label}</p>
              <div className="grid grid-cols-2 gap-1.5">
                {item.options.map((opt) => (
                  <button
                    key={opt.score}
                    onClick={() => setAdlScores(prev => ({ ...prev, [item.id]: opt.score }))}
                    className={`py-2 px-2 rounded-xl text-[10px] font-bold border transition-colors text-left ${
                      adlScores[item.id] === opt.score
                        ? 'bg-blue-50 border-blue-400 text-blue-700'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <span className="font-black">{opt.score}分</span> {opt.desc}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between items-center">
          <span className="text-xs font-bold text-slate-600">ADL 总分</span>
          <span className="text-xl font-black text-slate-900">{adlTotal} <span className="text-xs font-normal text-slate-400">/ 100</span></span>
        </div>
      </div>

      {/* 认知能力评估 */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">认知能力评估</p>
        <div className="space-y-2">
          {COGNITIVE_ITEMS.map((item) => (
            <div key={item.id} className="flex items-center justify-between">
              <span className="text-xs text-slate-700">{item.label}</span>
              <div className="flex gap-1.5">
                {[2, 1, 0].map((score) => (
                  <button
                    key={score}
                    onClick={() => setCogScores(prev => ({ ...prev, [item.id]: score }))}
                    className={`w-8 h-8 rounded-lg text-xs font-bold border transition-colors ${
                      cogScores[item.id] === score
                        ? 'bg-blue-50 border-blue-400 text-blue-700'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}
                  >
                    {score}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 评估结论 */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border-l-4 border-l-purple-400 border border-slate-100 shadow-sm p-4">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">评估结论</p>
        <p className={`text-sm font-black ${result.color}`}>{result.level}</p>
        {result.care !== '—' && (
          <p className="text-[10px] text-slate-500 mt-1">建议护理等级：{result.care}</p>
        )}
      </div>

      {/* 提交按钮 */}
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-[390px] bg-white border-t border-slate-100 p-4">
        <button
          onClick={handleSubmit}
          disabled={Object.keys(adlScores).length < ADL_ITEMS.length}
          className="w-full py-4 bg-purple-600 text-white rounded-2xl font-bold text-sm disabled:opacity-40"
        >
          提交评估结论
        </button>
      </div>
    </div>
  );
};

export default LtcAssessment;
```

### Step 3：doctor/App.tsx 添加 LTC 评估任务读取 + 路由

**1）** 在 useEffect（localStorage 读取区域，断点1 已添加的 useEffect 之后或同一个内）添加：

```typescript
// 读取 LTC 评估派单任务
const ltcRaw = localStorage.getItem('gryby_ltc_assessment_task');
if (ltcRaw) {
  const ltcTask = JSON.parse(ltcRaw);
  const newLtcTask: Task = {
    id: ltcTask.id,
    residentId: 'r1', // 李大爷对应居民
    taskNo: `LTC-${Date.now()}`,
    type: '黄' as const,
    title: `[长护评估] ${ltcTask.applicantName}`,
    reason: `管理端派单，失能描述：${ltcTask.mainDisability}`,
    deadline: '3个工作日内',
    status: '待处理' as const,
    triggerSource: 'LTC_ASSESSMENT',
    createdAt: ltcTask.dispatchedAt,
  };
  setTasks(prev => {
    const exists = prev.some(t => t.id === ltcTask.id);
    return exists ? prev : [newLtcTask, ...prev];
  });
  // 不清空 localStorage，让评估页面也能读取申请信息
}
```

**2）** 在 `renderPage()` switch 中添加：
```typescript
case PageId.LTC_ASSESSMENT:
  return <LtcAssessment onNavigate={navigateTo} />;
```

**3）** 在文件顶部 import 中添加：
```typescript
import LtcAssessment from './pages/P_LtcAssessment';
```

**4）** 在 backMap 中添加：
```typescript
[PageId.LTC_ASSESSMENT]: PageId.TASK_CENTER,
```

**5）** 在任务中心（TaskCenter / TaskDetail）的 `[长护评估]` 任务点击处理中，将点击操作路由到 `PageId.LTC_ASSESSMENT`：
- 找到任务列表点击的 navigate 调用，确认 triggerSource === 'LTC_ASSESSMENT' 时跳转 LTC_ASSESSMENT
- 或直接让 TASK_DETAIL 页面的「处理」按钮检测 title 包含「长护评估」时跳转

### Step 4：手动验证完整链路

1. 参保人端（li_father）→ 申请 LTC → DevTools 确认 `gryby_ltc_application`
2. 管理端 → 申请单管理 → 受理并派单（选择医生）→ `gryby_ltc_assessment_task` 写入
3. 医生端 → 刷新 → 任务队列出现黄色 `[长护评估] 李大爷`
4. 点击任务 → 进入 P_LtcAssessment 评估页
5. 逐项填写 ADL 评分 → 底部显示总分 + 失能等级
6. 提交 → 成功页

### Step 5：Commit

```bash
git add doctor/types.ts doctor/pages/P_LtcAssessment.tsx doctor/App.tsx
git commit -m "feat: 断点3c - 医生端 LTC 长护险评估页面（国家医保局评分表）"
```

---

## 验收标准

### 断点1 ✅
- [ ] 照护师 P11 提交 → localStorage 写入
- [ ] 医生端刷新 → 红任务出现
- [ ] 医生端再刷新 → 任务不重复（localStorage 已清空）

### 断点2 ✅
- [ ] 照护师登录时可选角色（护理员/药师）
- [ ] 医生「使用此方案」→ localStorage 写入（带 targetRole）
- [ ] 照护师今日页显示通知条（role 匹配时）
- [ ] 「调整用药方案」不出现在推送 actions 中

### 断点3 ✅
- [ ] 参保人（li_father）看到「申请长护险评估」入口
- [ ] 提交申请 → localStorage 写入
- [ ] 管理端显示新申请 → 受理派单 → 写回 localStorage
- [ ] 医生端出现黄色 `[长护评估]` 任务
- [ ] 进入评估页 → 10项 ADL 评分 + 3项认知评估
- [ ] 实时计算总分 + 自动判定失能等级
- [ ] 提交后 → 成功页
