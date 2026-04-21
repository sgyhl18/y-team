# S52 P4: 家医端 + 居民端 V2.2 表单改造（Codex 独立执行）

> **日期**: 2026-04-16
> **类型**: Codex 独立执行 — **中型前端任务**
> **评分**: 4/10（涉及 UI 状态 + 新字段接线，无业务规则判断）
> **前置**: commit `f9d42985`（S52 P2 完成）+ `5b4f7ebc`（手册 V2.2.1）
> **总父计划**: `Backlog/codex-tasks/s52-referral-rules-v22.md`
> **上下文**: `docs/转诊员操作手册-V2.2.md`（尤其第 3 节车道映射 + 第 8 节 consult_mode）

---

## ⚠️ 关键约束（开工前必读）

### 1. 不要碰的文件（P0/P1/P2/P3 锁定，动了就 revert）

**后端**（P0/P1/P2 已合入）：
- ❌ `backend/src/main/resources/db/migration/V122__referral_v22_rules.sql`
- ❌ `backend/src/main/resources/db/migration/V123__gastro_clinic_pilot_seed.sql`
- ❌ 任何 `backend/src/main/java/com/hgi/healtharchive/domain/crossend/**`
- ❌ 任何 `backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/**`

**管理端**（P3 由 Claude 并行执行）：
- ❌ `frontend/admin/**`（不要碰，避免合并冲突）

### 2. 本次只改 4 个文件

- ✏️ `frontend/doctor/api.ts` — 扩展 `CreateReferralReq` 类型
- ✏️ `frontend/doctor/pages/P20_ReferralCreate.tsx` — 家医发起转诊表单新字段
- ✏️ `frontend/api.ts` — 扩展 `ReferralData` 类型
- ✏️ `frontend/components/subpages/ReferralStatusPage.tsx` — 居民端 consult_mode 标签 + 红通标识

### 3. Codex 执行后人工 audit 义务

feedback #26 教训：Codex 涉业务规则 30% 出错率。本任务**不涉及业务规则判断**（全是表单 UI + 字段透传），但仍需：
- Claude 人工 Read 每个改动的 `.tsx` 和 `.ts` 文件
- `npx tsc --noEmit` 类型检查通过
- 浏览器打开家医端和居民端手测创建红通转诊的完整流程（至少红通 + 绿色 2 个场景）

---

## 任务清单（4 项）

### T1: 扩展 `frontend/doctor/api.ts` 的 `CreateReferralReq` 类型

**文件**: `frontend/doctor/api.ts`（约 line 635-646）

**当前状态**：
```typescript
export interface CreateReferralReq {
  patientKey: string;
  mode: 'referral' | 'escalate' | 'delegate';
  targetName?: string;
  targetRole?: string;
  targetInstitution?: string;
  targetDepartment?: string;
  suggestedSpecialistName?: string;
  isRedFlag?: boolean;
  urgency: string;
  reason: string;
}
```

**改动**：增加 4 个字段（全部可选，保留旧 `urgency` 做兼容）：

```typescript
export interface CreateReferralReq {
  patientKey: string;
  mode: 'referral' | 'escalate' | 'delegate';
  targetName?: string;
  targetRole?: string;
  targetInstitution?: string;
  targetDepartment?: string;
  suggestedSpecialistName?: string;
  isRedFlag?: boolean;
  // V2.2 新字段
  urgencyLevel?: 'ROUTINE' | 'URGENT' | 'CRITICAL';
  consultMode?: 'OFFLINE' | 'REMOTE' | 'ADVICE';
  followupRequired?: boolean;
  urgency: string;   // legacy 保留，后端已做映射
  reason: string;
}
```

同时扩展 `ApiReferral` 接口（约 line 648-661）增加回显用字段：

```typescript
export interface ApiReferral {
  id: number;
  referralNo: string;
  patientKey: string;
  mode: string;
  targetName: string;
  targetRole: string;
  targetDepartment?: string | null;
  suggestedSpecialistName?: string | null;
  assignedSpecialistName?: string | null;
  urgency: string;
  // V2.2 回显字段
  urgencyLevel?: string | null;
  isRedFlag?: boolean | null;
  lane?: string | null;
  consultMode?: string | null;
  consultSlaHours?: number | null;
  followupRequired?: boolean | null;
  status: string;
  createdAt: string;
}
```

---

### T2: 家医端 `P20_ReferralCreate.tsx` 新字段

**文件**: `frontend/doctor/pages/P20_ReferralCreate.tsx`

**现状**：目前只有 `urgency`（三档 urgent/normal/routine）+ `isRedFlag`（checkbox），**没有** `consultMode` 也**没有** `followupRequired`。

**改动**（按顺序）：

#### T2.1 替换 `urgencyOptions` 常量

**位置**：line 42-46

**当前**：
```typescript
const urgencyOptions = [
  { id: 'urgent', label: '紧急（24h内）', color: 'text-red-600 bg-red-50 border-red-200' },
  { id: 'normal', label: '普通（3天内）', color: 'text-amber-600 bg-amber-50 border-amber-200' },
  { id: 'routine', label: '常规（7天内）', color: 'text-blue-600 bg-blue-50 border-blue-200' },
];
```

**替换为**：
```typescript
const urgencyLevelOptions = [
  { id: 'CRITICAL', label: '危急（红通，24h）', color: 'text-red-700 bg-red-50 border-red-300', hint: '自动进入红色快速通道，宁多进勿漏' },
  { id: 'URGENT',   label: '紧急（黄色，48h）', color: 'text-amber-600 bg-amber-50 border-amber-200', hint: '时效紧急但临床风险不高' },
  { id: 'ROUTINE',  label: '常规（绿色，72h）', color: 'text-blue-600 bg-blue-50 border-blue-200', hint: '标准可预约路径' },
];

const consultModeOptions = [
  { id: 'OFFLINE', label: '线下转诊', desc: '患者到院面诊' },
  { id: 'REMOTE',  label: '远程会诊', desc: '视频/电话会诊，≤24h 响应' },
  { id: 'ADVICE',  label: '专家建议（A&G）', desc: '书面咨询意见，≤48h 回复' },
];
```

#### T2.2 修改 state 初始值和字段

**位置**：line 80-86

**当前**：
```typescript
const [urgency, setUrgency] = useState('normal');
const [isRedFlag, setIsRedFlag] = useState(false);
```

**替换为**：
```typescript
// V2.2 新字段 — 紧急度（时间优先级）和红旗（临床高风险）独立维度
const [urgencyLevel, setUrgencyLevel] = useState<'ROUTINE' | 'URGENT' | 'CRITICAL'>('ROUTINE');
const [isRedFlag, setIsRedFlag] = useState(false);
const [consultMode, setConsultMode] = useState<'OFFLINE' | 'REMOTE' | 'ADVICE'>('OFFLINE');
const [followupRequired, setFollowupRequired] = useState(false);
```

#### T2.3 修改 `handleSubmit` 的 `createReferral` 调用

**位置**：line 92-111

**当前**：
```typescript
createReferral({
  patientKey,
  mode: (mode === 'referral' || mode === 'escalate' || mode === 'delegate') ? mode : 'referral',
  targetName: mode === 'referral' ? targetDepartment : (member?.name ?? ''),
  // ...
  isRedFlag: mode === 'referral' ? isRedFlag : undefined,
  urgency,
  reason,
})
```

**替换为**：
```typescript
createReferral({
  patientKey,
  mode: (mode === 'referral' || mode === 'escalate' || mode === 'delegate') ? mode : 'referral',
  targetName: mode === 'referral' ? targetDepartment : (member?.name ?? ''),
  targetRole: mode === 'referral' ? 'referral_center' : (member?.role ?? ''),
  targetInstitution: mode === 'referral' ? '医共体转诊中心' : (member?.institution ?? ''),
  targetDepartment: mode === 'referral' ? targetDepartment : undefined,
  suggestedSpecialistName: mode === 'referral' ? suggestedSpecialistName || undefined : undefined,
  isRedFlag: mode === 'referral' ? isRedFlag : undefined,
  // V2.2 新字段（仅 referral 模式下生效）
  urgencyLevel: mode === 'referral' ? urgencyLevel : undefined,
  consultMode: mode === 'referral' ? consultMode : undefined,
  followupRequired: mode === 'referral' ? followupRequired : undefined,
  // legacy 保留：从新 urgencyLevel 映射回旧 urgency，后端兼容期有效
  urgency: urgencyLevel === 'URGENT' || urgencyLevel === 'CRITICAL' ? 'urgent' : 'normal',
  reason,
})
```

#### T2.4 修改 UI — 紧急度块改为新的三档

**位置**：line 209-224（"紧急程度"卡片）

**当前**：
```tsx
<div className="mx-4 mt-3 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">紧急程度</p>
  <div className="flex gap-2">
    {urgencyOptions.map(o => (
      <button ... onClick={() => setUrgency(o.id)} ... >
        {o.label}
      </button>
    ))}
  </div>
</div>
```

**替换为**（纵向排列，显示副文案）：
```tsx
{mode === 'referral' && (
  <div className="mx-4 mt-3 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">
      紧急程度（时间优先级，与红旗独立）
    </p>
    <div className="space-y-2">
      {urgencyLevelOptions.map(o => (
        <button
          key={o.id}
          onClick={() => setUrgencyLevel(o.id as 'ROUTINE' | 'URGENT' | 'CRITICAL')}
          className={`w-full py-3 px-3 rounded-xl text-left border transition-all ${
            urgencyLevel === o.id ? o.color : 'bg-slate-50 border-slate-100 text-slate-500'
          }`}
        >
          <div className="text-[11px] font-black">{o.label}</div>
          <div className="text-[9px] mt-0.5 opacity-80">{o.hint}</div>
        </button>
      ))}
    </div>
  </div>
)}
```

**注意**：非 `referral` 模式下不显示此块。

#### T2.5 新增 consult_mode 卡片

**位置**：紧接 T2.4 的卡片之后（"紧急程度" 和 "转诊原因" 之间）

**新增**：
```tsx
{mode === 'referral' && (
  <div className="mx-4 mt-3 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">会诊方式</p>
    <div className="space-y-2">
      {consultModeOptions.map(o => (
        <button
          key={o.id}
          onClick={() => setConsultMode(o.id as 'OFFLINE' | 'REMOTE' | 'ADVICE')}
          className={`w-full py-2.5 px-3 rounded-xl text-left border transition-all ${
            consultMode === o.id
              ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
              : 'bg-slate-50 border-slate-100 text-slate-500'
          }`}
        >
          <div className="flex items-center gap-2">
            <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
              consultMode === o.id ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300'
            }`}>
              {consultMode === o.id && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
            </div>
            <span className="text-[11px] font-black">{o.label}</span>
          </div>
          <div className="text-[9px] mt-0.5 ml-6 opacity-80">{o.desc}</div>
        </button>
      ))}
    </div>
    <p className="text-[9px] text-slate-400 mt-2">
      注：选"专家建议（A&G）"不影响后续转线下，专家建议后若需线下，系统会自动转为线下转诊。
    </p>
  </div>
)}
```

#### T2.6 新增 followupRequired 复选框

**位置**：紧接 T2.5 卡片之后

**新增**：
```tsx
{mode === 'referral' && (
  <div className="mx-4 mt-3">
    <label className={`flex items-start gap-3 rounded-2xl border px-4 py-3 ${
      followupRequired ? 'border-emerald-200 bg-emerald-50' : 'border-slate-200 bg-white'
    }`}>
      <input
        type="checkbox"
        checked={followupRequired}
        onChange={e => setFollowupRequired(e.target.checked)}
        className="mt-0.5"
      />
      <div>
        <p className={`text-xs font-black ${followupRequired ? 'text-emerald-700' : 'text-slate-700'}`}>
          需要基层接续管理
        </p>
        <p className={`text-[10px] mt-1 leading-relaxed ${followupRequired ? 'text-emerald-600' : 'text-slate-500'}`}>
          专科完成后将自动生成一张 7 天内的基层随访任务给您。不勾选则视为"专科持续管理"路径，
          仅信息回传不派单。
        </p>
      </div>
    </label>
  </div>
)}
```

---

### T3: 扩展 `frontend/api.ts` 的 `ReferralData` 接口

**文件**: `frontend/api.ts`（约 line 1310-1337）

**改动**：增加 V2.2 新字段：

```typescript
export interface ReferralData {
  id: number;
  referralNo: string;
  patientKey: string;
  mode: string;
  targetName: string | null;
  targetRole: string | null;
  targetDepartment?: string | null;
  targetServiceId?: number | null;
  suggestedSpecialistName?: string | null;
  assignedSpecialistName?: string | null;
  urgency: string;
  // V2.2 新字段（全部可选，后端已落地于 V122）
  urgencyLevel?: string | null;
  isRedFlag?: boolean | null;
  consultMode?: string | null;
  consultSlaHours?: number | null;
  followupRequired?: boolean | null;
  // 已有字段
  status: string;
  lane?: string | null;
  coordinatorNote?: string | null;
  triageResult?: string | null;
  appointmentTime?: string | null;
  appointmentLocation?: string | null;
  specialistReportJson?: string | null;
  specialistReportReceivedAt?: string | null;
  gpFollowupScheduled?: boolean | null;
  referralBackDate?: string | null;
  referralBackNote?: string | null;
  patientNotified?: boolean | null;
  nextStepAcknowledged?: boolean | null;
  nextStepAcknowledgedAt?: string | null;
  createdAt: string;
}
```

---

### T4: 居民端 `ReferralStatusPage.tsx` 显示 consult_mode + fast-track 标识

**文件**: `frontend/components/subpages/ReferralStatusPage.tsx`

#### T4.1 新增两个 label 映射常量

**位置**：在 `STATUS_COLOR` 常量之后（约 line 62）

**新增**：
```typescript
const CONSULT_MODE_LABEL: Record<string, string> = {
  OFFLINE: '线下转诊',
  REMOTE: '远程会诊',
  ADVICE: '专家建议中',
};

const CONSULT_MODE_COLOR: Record<string, string> = {
  OFFLINE: 'bg-blue-50 text-blue-700 border-blue-200',
  REMOTE: 'bg-purple-50 text-purple-700 border-purple-200',
  ADVICE: 'bg-indigo-50 text-indigo-700 border-indigo-200',
};
```

#### T4.2 在"转诊中心状态"卡片内追加 consult_mode 展示

**位置**：找到 `<div className="mt-3 grid grid-cols-2 gap-3">` 所在的卡片（显示"当前状态 / 目标科室 / 协调备注 / 患者确认"4 格），在其**下方**追加一个独立小块。

**新增**（放在 4 格 grid 之后、闭合当前卡片 div 之前）：
```tsx
{ref?.consultMode && (
  <div className={`mt-3 rounded-xl border px-3 py-2.5 flex items-center justify-between ${
    CONSULT_MODE_COLOR[ref.consultMode] ?? 'bg-slate-50 border-slate-200'
  }`}>
    <div>
      <p className="text-[9px] font-bold opacity-70">会诊方式</p>
      <p className="text-xs font-black mt-0.5">
        {CONSULT_MODE_LABEL[ref.consultMode] ?? ref.consultMode}
      </p>
    </div>
    {ref?.lane === 'RED' && (
      <span className="text-[9px] font-black px-2 py-1 rounded-full bg-rose-100 text-rose-700 border border-rose-200">
        🔴 快速通道
      </span>
    )}
    {ref?.lane !== 'RED' && ref?.consultSlaHours && (
      <span className="text-[9px] text-slate-500">
        响应 SLA ≤{ref.consultSlaHours}h
      </span>
    )}
  </div>
)}
```

**注意**：`ref` 变量在这个文件里就是当前活跃 referral 的引用，已存在，直接使用即可。

---

## 统一验证步骤（执行完 T1-T4 后）

### Step 1: 类型检查
```bash
cd /Users/qq.huang/COPY-practice/frontend
npx tsc --noEmit
```

**预期**：不产生**新增**的 TypeScript 报错。注意：项目现有历史报错（admin/pages/wc/... 等）与本次改动无关，可以忽略。**新改动涉及的文件必须干净**。

### Step 2: Vite 构建
```bash
cd /Users/qq.huang/COPY-practice/frontend
npx vite build --mode shanghai 2>&1 | tail -20
```

**预期**：构建成功，无 error。

### Step 3: （可选但推荐）浏览器手测

如果有开发环境可跑起来：
1. 启动 `./start_sh.sh --skip-build`
2. 家医端登录 → 发起转诊 → 确认三档紧急度可选、三种 consult_mode 可选、followupRequired 可勾选
3. 发起一张"危急+红旗"的转诊 → 居民端查看状态页 → 确认"会诊方式"卡片显示 + "🔴 快速通道"标识
4. 发起一张"常规+ADVICE"的转诊 → 居民端确认显示"专家建议中" + "响应 SLA ≤48h"

---

## 提交规范

**commit 消息**（复制到 HEREDOC）：
```
feat(referral): S52 P4 — 家医端+居民端 V2.2 表单字段

T1: frontend/doctor/api.ts 扩展 CreateReferralReq + ApiReferral
    (urgencyLevel / consultMode / followupRequired / lane / consultSlaHours)
T2: frontend/doctor/pages/P20_ReferralCreate.tsx
    - 紧急度 ROUTINE/URGENT/CRITICAL 三选（纵向卡片+副文案）
    - consult_mode 三选一 radio（OFFLINE/REMOTE/ADVICE）
    - followupRequired 独立 checkbox
    - 从新 urgencyLevel 反向映射 legacy urgency 保兼容
T3: frontend/api.ts 扩展 ReferralData 接口（V2.2 新字段全部可选）
T4: frontend/components/subpages/ReferralStatusPage.tsx
    - 转诊中心状态卡片追加 consult_mode 展示
    - RED 车道显示"🔴 快速通道"标识
    - 非 RED 车道显示 consultSlaHours 响应 SLA

验证：
- npx tsc --noEmit 通过（新改动文件无新增错误）
- npx vite build --mode shanghai 构建成功

Co-Authored-By: Codex <noreply@openai.com>
```

**push 前检查**：
- 只有 4 个文件改动（doctor/api.ts + doctor/pages/P20_ReferralCreate.tsx + frontend/api.ts + components/subpages/ReferralStatusPage.tsx）
- 不包含任何 `frontend/admin/**` 改动
- 不包含任何 `backend/**` 改动
- 不包含 `dist/`、`node_modules/`、`target/`、日志等 artifact

---

## 本任务出范围（下一批 P5 处理）

- ❌ 单元测试 / 集成测试 — P5 由 Claude 执行
- ❌ 管理端 ReferralWorkQueuePage 改造 — P3 由 Claude 并行执行
- ❌ 专家填写摘要 iframe — **S53** 独立 Sprint（不在 S52 范围）
- ❌ Visual regression / E2E test

---

## 完成回报模板

Codex 执行完毕后，回报以下信息（请在 HANDOFF.md 追加对应条目）：

1. 改动的文件清单（`git diff --stat` 输出）
2. `npx tsc --noEmit` 输出（证明本次新改动文件无新增错误）
3. `npx vite build --mode shanghai` 最后 10 行
4. 本地 commit hash（push 前确认）
5. 是否做了浏览器手测（做了就写场景，没做就说明原因）

Claude 收到回报后会 Read 每个改动的 `.tsx` / `.ts` 文件做最终 audit，确认无误后批准 push。
