# 医疗服务管理中心 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 在现有 admin-frontend 上扩展 7 个医疗服务管理中心页面（签约台账/慢病名册/医疗工单/Care Gap/履约监控/KPI/规则配置）。

**Architecture:** 沿用现有 App.tsx + Sidebar(PageId union) + pages/ 模式，无路由库。Sidebar 改为两段分组式侧栏；api.ts 扩展新类型与函数，后端未就绪时 fallback mock 数据；4 个 Agent 并行开发独立页面。

**Tech Stack:** React 18, TypeScript, Tailwind CSS, Recharts, lucide-react

---

## Task 0: 基础脚手架（主线程先做，其余 Task 依赖此）

**Files:**
- Modify: `admin-frontend/src/components/Sidebar.tsx`
- Modify: `admin-frontend/src/App.tsx`
- Modify: `admin-frontend/src/api.ts`

### Step 1: 扩展 PageId，添加 7 个医疗页面 ID

在 `Sidebar.tsx` 第 4 行，将 PageId 改为：

```typescript
export type PageId =
  | 'dashboard' | 'services' | 'doctors' | 'patients' | 'rules'
  | 'med-contracts' | 'med-chronic' | 'med-workorders'
  | 'med-caregap'   | 'med-monitoring' | 'med-kpi' | 'med-rules';
```

### Step 2: 改造 Sidebar 为两段分组式

用以下代码替换 `Sidebar.tsx` 全文：

```tsx
import React from 'react';
import {
  LayoutDashboard, ClipboardCheck, Users, UserSquare2, ListChecks,
  ShieldCheck, FileText, Activity, ClipboardList, AlertCircle,
  BarChart2, Settings, BookOpen,
} from 'lucide-react';

export type PageId =
  | 'dashboard' | 'services' | 'doctors' | 'patients' | 'rules'
  | 'med-contracts' | 'med-chronic' | 'med-workorders'
  | 'med-caregap'   | 'med-monitoring' | 'med-kpi' | 'med-rules';

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  apiConnected: boolean | null;
}

const BASE_ITEMS: { id: PageId; label: string; icon: React.ElementType; sub: string }[] = [
  { id: 'dashboard', label: '服务概览',   icon: LayoutDashboard, sub: '统计 & 趋势' },
  { id: 'services',  label: '服务清单',   icon: ClipboardCheck,  sub: '审核 & 支付' },
  { id: 'doctors',   label: '医生团队',   icon: Users,           sub: '绩效管理' },
  { id: 'patients',  label: '患者档案',   icon: UserSquare2,     sub: '健康数据' },
  { id: 'rules',     label: '服务规则',   icon: ListChecks,      sub: '推荐配置' },
];

const MED_ITEMS: { id: PageId; label: string; icon: React.ElementType; sub: string }[] = [
  { id: 'med-contracts',  label: '签约台账',   icon: FileText,       sub: '签约管理' },
  { id: 'med-chronic',    label: '慢病名册',   icon: Activity,       sub: 'HTN / DM' },
  { id: 'med-workorders', label: '医疗工单',   icon: ClipboardList,  sub: '派单 & 履约' },
  { id: 'med-caregap',    label: 'Care Gap',   icon: AlertCircle,    sub: '逾期预警' },
  { id: 'med-monitoring', label: '履约监控',   icon: BarChart2,      sub: '今日看板' },
  { id: 'med-kpi',        label: 'KPI 绩效',   icon: BarChart2,      sub: '团队 & 个人' },
  { id: 'med-rules',      label: '医疗规则',   icon: Settings,       sub: '规则配置' },
];

const NavItem: React.FC<{ item: typeof BASE_ITEMS[0]; active: boolean; onNavigate: (p: PageId) => void }> = ({ item, active, onNavigate }) => (
  <button
    onClick={() => onNavigate(item.id)}
    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all ${
      active ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
    }`}
  >
    <item.icon className="w-4 h-4 shrink-0" />
    <div>
      <p className="text-xs font-bold leading-none">{item.label}</p>
      <p className={`text-[10px] mt-0.5 leading-none ${active ? 'text-blue-200' : 'text-slate-500'}`}>{item.sub}</p>
    </div>
  </button>
);

const Sidebar: React.FC<SidebarProps> = ({ activePage, onNavigate, apiConnected }) => (
  <div className="w-56 h-screen bg-slate-900 flex flex-col shrink-0 overflow-y-auto">
    <div className="px-5 py-5 border-b border-slate-700 shrink-0">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 bg-blue-500 rounded-xl flex items-center justify-center">
          <ShieldCheck className="w-4 h-4 text-white" />
        </div>
        <div>
          <p className="text-white font-black text-sm leading-none">HGI 管理平台</p>
          <p className="text-slate-400 text-[10px] mt-0.5">杨浦区卫健医保监管中心</p>
        </div>
      </div>
    </div>

    <nav className="flex-1 px-3 py-3 space-y-0.5">
      <p className="text-[9px] font-black text-slate-600 uppercase tracking-widest px-3 pb-1 pt-1">基础管理</p>
      {BASE_ITEMS.map(item => <NavItem key={item.id} item={item} active={activePage === item.id} onNavigate={onNavigate} />)}

      <div className="my-2 border-t border-slate-700/50" />
      <p className="text-[9px] font-black text-slate-600 uppercase tracking-widest px-3 pb-1 pt-1">医疗服务中心</p>
      {MED_ITEMS.map(item => <NavItem key={item.id} item={item} active={activePage === item.id} onNavigate={onNavigate} />)}
    </nav>

    <div className="px-4 py-3 border-t border-slate-700 shrink-0">
      <div className={`flex items-center gap-1.5 text-[10px] font-bold ${apiConnected ? 'text-emerald-400' : 'text-slate-500'}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${apiConnected ? 'bg-emerald-400' : 'bg-slate-500'}`} />
        {apiConnected === null ? '连接中...' : apiConnected ? 'API 已连接' : '演示模式'}
      </div>
      <p className="text-slate-600 text-[9px] mt-1 font-bold uppercase tracking-widest">HGI v3.0 · 上海杨浦</p>
    </div>
  </div>
);

export default Sidebar;
```

### Step 3: 在 App.tsx 注册 7 个新页面（先用占位符）

在 `App.tsx` 顶部 import 区域添加：

```tsx
import MedContracts  from './pages/MedContracts';
import MedChronic    from './pages/MedChronic';
import MedWorkOrders from './pages/MedWorkOrders';
import MedCareGap    from './pages/MedCareGap';
import MedMonitoring from './pages/MedMonitoring';
import MedKPI        from './pages/MedKPI';
import MedRules      from './pages/MedRules';
```

在 `<main>` 内追加（紧接现有 5 个 `{page === ...}` 后）：

```tsx
{page === 'med-contracts'  && <MedContracts />}
{page === 'med-chronic'    && <MedChronic />}
{page === 'med-workorders' && <MedWorkOrders />}
{page === 'med-caregap'    && <MedCareGap />}
{page === 'med-monitoring' && <MedMonitoring />}
{page === 'med-kpi'        && <MedKPI />}
{page === 'med-rules'      && <MedRules />}
```

### Step 4: 在 api.ts 添加医疗中心类型与函数

在 `api.ts` 末尾追加：

```typescript
// ── 医疗服务中心 Types ─────────────────────────────────────────────────────────

export interface MedContract {
  contractId: string;
  residentName: string;
  gender: string;
  age: number;
  idMasked: string;
  phoneMasked: string;
  teamName: string;
  doctorName: string;
  status: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'TERMINATED' | 'EXPIRED';
  signType: 'NEW' | 'RENEW' | 'TRANSFER';
  validFrom: string;
  validTo: string;
  tags: string[];
  riskColor: 'RED' | 'YELLOW' | 'BLUE';
  lastServiceDate: string | null;
}

export interface ChronicPatient {
  residentId: string;
  residentName: string;
  gender: string;
  age: number;
  teamName: string;
  doctorName: string;
  chronicTags: string[];      // ['HTN','DM']
  riskColor: 'RED' | 'YELLOW' | 'BLUE';
  lastBpSbp: number | null;
  lastBpDbp: number | null;
  bpControlFlag: boolean | null;
  lastHba1c: number | null;
  hba1cControlFlag: boolean | null;
  gapDueCount: number;
  gapOverdueCount: number;
  gapClosed30d: number;
  contractStatus: string;
  lostFollowupFlag: boolean;
}

export interface MedWorkOrder {
  woId: string;
  woType: 'ARCHIVE' | 'FOLLOWUP' | 'EDU' | 'REFERRAL' | 'RETURN' | 'CAREGAP';
  residentName: string;
  residentId: string;
  teamName: string;
  doctorName: string;
  priority: 'ROUTINE' | 'URGENT';
  windowFrom: string;
  windowTo: string;
  status: 'PENDING_ACCEPT' | 'IN_PROGRESS' | 'PENDING_QC' | 'DONE' | 'REJECTED' | 'CLOSED';
  evidenceComplete: number;   // 0-100
  careGapId: string | null;
  createdAt: string;
}

export interface CareGapInstance {
  instanceId: string;
  residentName: string;
  residentId: string;
  gapCode: string;            // 'HTN_BP' | 'DM_HBA1C' | 'DM_LIPID' | 'DM_FUNDUS'
  gapName: string;
  dueDate: string;
  status: 'DUE' | 'OVERDUE' | 'CLOSED' | 'EXEMPT';
  teamName: string;
  closedAt: string | null;
}

export interface CareGapSummary {
  gapCode: string;
  gapName: string;
  totalDue: number;
  overdue: number;
  closedThisMonth: number;
  closeRate: number;
}

export interface KpiTeamStat {
  teamId: string;
  teamName: string;
  effectiveContractCount: number;
  effectiveContractRate: number;
  followupCoverageRate: number;
  careGapCloseRate: number;
  htnControlRate: number;
  dmControlRate: number;
  referralCloseRate: number;
  satisfactionScore: number;
}

export interface MedRuleConfig {
  id: number;
  category: 'CARE_GAP' | 'KPI' | 'SOP';
  code: string;
  name: string;
  configJson: string;
  active: boolean;
  updatedAt: string;
}

// ── Mock helpers ───────────────────────────────────────────────────────────────

const MOCK_CONTRACTS: MedContract[] = [
  { contractId: 'C2024001', residentName: '李建国', gender: '男', age: 67, idMasked: '310***1234', phoneMasked: '138***8888', teamName: '和平里家医团队', doctorName: '张医生', status: 'ACTIVE', signType: 'RENEW', validFrom: '2025-01-01', validTo: '2025-12-31', tags: ['老年', '慢病'], riskColor: 'RED', lastServiceDate: '2026-02-10' },
  { contractId: 'C2024002', residentName: '王秀英', gender: '女', age: 72, idMasked: '310***5678', phoneMasked: '139***9999', teamName: '和平里家医团队', doctorName: '张医生', status: 'ACTIVE', signType: 'NEW',   validFrom: '2025-03-01', validTo: '2026-02-28', tags: ['老年'], riskColor: 'YELLOW', lastServiceDate: '2026-01-20' },
  { contractId: 'C2024003', residentName: '陈大明', gender: '男', age: 55, idMasked: '310***9012', phoneMasked: '136***7777', teamName: '控江路家医团队', doctorName: '李医生', status: 'PENDING', signType: 'NEW',   validFrom: '2026-03-01', validTo: '2027-02-28', tags: ['慢病'], riskColor: 'BLUE', lastServiceDate: null },
  { contractId: 'C2024004', residentName: '赵美丽', gender: '女', age: 61, idMasked: '310***3456', phoneMasked: '137***6666', teamName: '控江路家医团队', doctorName: '李医生', status: 'SUSPENDED', signType: 'RENEW', validFrom: '2025-06-01', validTo: '2026-05-31', tags: ['孕产'], riskColor: 'YELLOW', lastServiceDate: '2025-12-01' },
];

const MOCK_CHRONIC: ChronicPatient[] = [
  { residentId: 'R001', residentName: '李建国', gender: '男', age: 67, teamName: '和平里家医团队', doctorName: '张医生', chronicTags: ['HTN','DM'], riskColor: 'RED', lastBpSbp: 158, lastBpDbp: 96, bpControlFlag: false, lastHba1c: 8.2, hba1cControlFlag: false, gapDueCount: 4, gapOverdueCount: 2, gapClosed30d: 1, contractStatus: 'ACTIVE', lostFollowupFlag: false },
  { residentId: 'R002', residentName: '王秀英', gender: '女', age: 72, teamName: '和平里家医团队', doctorName: '张医生', chronicTags: ['HTN'], riskColor: 'YELLOW', lastBpSbp: 138, lastBpDbp: 85, bpControlFlag: true, lastHba1c: null, hba1cControlFlag: null, gapDueCount: 2, gapOverdueCount: 0, gapClosed30d: 2, contractStatus: 'ACTIVE', lostFollowupFlag: false },
  { residentId: 'R003', residentName: '陈大明', gender: '男', age: 55, teamName: '控江路家医团队', doctorName: '李医生', chronicTags: ['DM'], riskColor: 'YELLOW', lastBpSbp: null, lastBpDbp: null, bpControlFlag: null, lastHba1c: 7.1, hba1cControlFlag: true, gapDueCount: 3, gapOverdueCount: 1, gapClosed30d: 2, contractStatus: 'PENDING', lostFollowupFlag: false },
  { residentId: 'R004', residentName: '张国强', gender: '男', age: 63, teamName: '控江路家医团队', doctorName: '李医生', chronicTags: ['HTN','DM'], riskColor: 'RED', lastBpSbp: 172, lastBpDbp: 102, bpControlFlag: false, lastHba1c: 9.5, hba1cControlFlag: false, gapDueCount: 6, gapOverdueCount: 4, gapClosed30d: 0, contractStatus: 'ACTIVE', lostFollowupFlag: true },
];

const MOCK_WORKORDERS: MedWorkOrder[] = [
  { woId: 'WO2026001', woType: 'FOLLOWUP', residentName: '李建国', residentId: 'R001', teamName: '和平里家医团队', doctorName: '张医生', priority: 'URGENT', windowFrom: '2026-02-28 09:00', windowTo: '2026-02-28 11:00', status: 'IN_PROGRESS', evidenceComplete: 60, careGapId: 'CG001', createdAt: '2026-02-27' },
  { woId: 'WO2026002', woType: 'REFERRAL', residentName: '张国强', residentId: 'R004', teamName: '控江路家医团队', doctorName: '李医生', priority: 'URGENT', windowFrom: '2026-02-28 14:00', windowTo: '2026-02-28 16:00', status: 'PENDING_ACCEPT', evidenceComplete: 0, careGapId: null, createdAt: '2026-02-28' },
  { woId: 'WO2026003', woType: 'ARCHIVE', residentName: '陈大明', residentId: 'R003', teamName: '控江路家医团队', doctorName: '李医生', priority: 'ROUTINE', windowFrom: '2026-03-01 10:00', windowTo: '2026-03-01 12:00', status: 'PENDING_ACCEPT', evidenceComplete: 0, careGapId: null, createdAt: '2026-02-28' },
  { woId: 'WO2026004', woType: 'EDU', residentName: '王秀英', residentId: 'R002', teamName: '和平里家医团队', doctorName: '张医生', priority: 'ROUTINE', windowFrom: '2026-03-03 15:00', windowTo: '2026-03-03 16:00', status: 'DONE', evidenceComplete: 100, careGapId: null, createdAt: '2026-02-25' },
  { woId: 'WO2026005', woType: 'CAREGAP', residentName: '李建国', residentId: 'R001', teamName: '和平里家医团队', doctorName: '张医生', priority: 'ROUTINE', windowFrom: '2026-03-05 09:00', windowTo: '2026-03-05 11:00', status: 'PENDING_ACCEPT', evidenceComplete: 0, careGapId: 'CG002', createdAt: '2026-02-28' },
];

const MOCK_CAREGAP_INSTANCES: CareGapInstance[] = [
  { instanceId: 'CG001', residentName: '李建国', residentId: 'R001', gapCode: 'HTN_BP', gapName: '血压随访（高血压）', dueDate: '2026-02-15', status: 'OVERDUE', teamName: '和平里家医团队', closedAt: null },
  { instanceId: 'CG002', residentName: '李建国', residentId: 'R001', gapCode: 'DM_HBA1C', gapName: 'HbA1c检测（糖尿病）', dueDate: '2026-02-28', status: 'DUE', teamName: '和平里家医团队', closedAt: null },
  { instanceId: 'CG003', residentName: '张国强', residentId: 'R004', gapCode: 'HTN_BP', gapName: '血压随访（高血压）', dueDate: '2026-01-20', status: 'OVERDUE', teamName: '控江路家医团队', closedAt: null },
  { instanceId: 'CG004', residentName: '张国强', residentId: 'R004', gapCode: 'DM_HBA1C', gapName: 'HbA1c检测（糖尿病）', dueDate: '2026-01-10', status: 'OVERDUE', teamName: '控江路家医团队', closedAt: null },
  { instanceId: 'CG005', residentName: '王秀英', residentId: 'R002', gapCode: 'HTN_BP', gapName: '血压随访（高血压）', dueDate: '2026-02-20', status: 'CLOSED', teamName: '和平里家医团队', closedAt: '2026-02-20' },
  { instanceId: 'CG006', residentName: '陈大明', residentId: 'R003', gapCode: 'DM_LIPID', gapName: '血脂检测（糖尿病）', dueDate: '2026-02-25', status: 'OVERDUE', teamName: '控江路家医团队', closedAt: null },
];

const MOCK_CAREGAP_SUMMARY: CareGapSummary[] = [
  { gapCode: 'HTN_BP',    gapName: '血压随访',         totalDue: 45, overdue: 12, closedThisMonth: 33, closeRate: 73 },
  { gapCode: 'DM_HBA1C',  gapName: 'HbA1c检测',        totalDue: 38, overdue: 18, closedThisMonth: 20, closeRate: 53 },
  { gapCode: 'DM_LIPID',  gapName: '血脂检测',          totalDue: 32, overdue: 9,  closedThisMonth: 23, closeRate: 72 },
  { gapCode: 'DM_FUNDUS', gapName: '眼底检查',          totalDue: 28, overdue: 16, closedThisMonth: 12, closeRate: 43 },
];

const MOCK_KPI: KpiTeamStat[] = [
  { teamId: 'T1', teamName: '和平里家医团队', effectiveContractCount: 312, effectiveContractRate: 87, followupCoverageRate: 78, careGapCloseRate: 65, htnControlRate: 62, dmControlRate: 54, referralCloseRate: 88, satisfactionScore: 4.6 },
  { teamId: 'T2', teamName: '控江路家医团队', effectiveContractCount: 287, effectiveContractRate: 81, followupCoverageRate: 71, careGapCloseRate: 58, htnControlRate: 57, dmControlRate: 49, referralCloseRate: 82, satisfactionScore: 4.4 },
  { teamId: 'T3', teamName: '大桥街道家医团队', effectiveContractCount: 265, effectiveContractRate: 76, followupCoverageRate: 68, careGapCloseRate: 61, htnControlRate: 59, dmControlRate: 51, referralCloseRate: 79, satisfactionScore: 4.3 },
];

const MOCK_RULES: MedRuleConfig[] = [
  { id: 1, category: 'CARE_GAP', code: 'HTN_BP_Q1', name: '高血压血压随访（季度）', configJson: '{"frequency":"QUARTERLY","overdueDays":14,"closeCondition":"BP_RECORDED"}', active: true, updatedAt: '2026-01-15' },
  { id: 2, category: 'CARE_GAP', code: 'DM_HBA1C_Q3', name: '糖尿病HbA1c（季度）', configJson: '{"frequency":"QUARTERLY","overdueDays":14,"closeCondition":"LAB_HBA1C"}', active: true, updatedAt: '2026-01-15' },
  { id: 3, category: 'CARE_GAP', code: 'DM_LIPID_ANNUAL', name: '糖尿病血脂（年度）', configJson: '{"frequency":"ANNUAL","overdueDays":30,"closeCondition":"LAB_LIPID"}', active: true, updatedAt: '2026-01-15' },
  { id: 4, category: 'KPI', code: 'EFFECTIVE_CONTRACT_B', name: '有效签约口径B', configJson: '{"condition":"ACTIVE_AND_SERVICE_GTE_1","excludeRules":["DECEASED","RELOCATED"]}', active: true, updatedAt: '2026-02-01' },
  { id: 5, category: 'SOP', code: 'FOLLOWUP_HTN', name: '高血压随访SOP', configJson: '{"requiredFields":["bp_sbp","bp_dbp","medication_compliance","symptoms"],"evidenceRequired":["SIGN"]}', active: true, updatedAt: '2026-01-20' },
];

// ── 医疗服务中心 API 函数 ─────────────────────────────────────────────────────

export const getMedContracts = () =>
  req<MedContract[]>('/admin/med/contracts').catch(() => MOCK_CONTRACTS);

export const getMedChronic = () =>
  req<ChronicPatient[]>('/admin/med/chronic').catch(() => MOCK_CHRONIC);

export const getMedWorkOrders = (type = '') =>
  req<MedWorkOrder[]>(`/admin/med/workorders${type ? `?type=${type}` : ''}`).catch(() =>
    type ? MOCK_WORKORDERS.filter(w => w.woType === type) : MOCK_WORKORDERS
  );

export const getCareGapSummary = () =>
  req<CareGapSummary[]>('/admin/med/caregap/summary').catch(() => MOCK_CAREGAP_SUMMARY);

export const getCareGapInstances = (status = '') =>
  req<CareGapInstance[]>(`/admin/med/caregap/instances${status ? `?status=${status}` : ''}`).catch(() =>
    status ? MOCK_CAREGAP_INSTANCES.filter(g => g.status === status) : MOCK_CAREGAP_INSTANCES
  );

export const getMedKpi = () =>
  req<KpiTeamStat[]>('/admin/med/kpi/teams').catch(() => MOCK_KPI);

export const getMedRules = () =>
  req<MedRuleConfig[]>('/admin/med/rules').catch(() => MOCK_RULES);

export const updateMedRule = (id: number, body: Partial<MedRuleConfig>) =>
  req<MedRuleConfig>(`/admin/med/rules/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
```

### Step 5: 创建 7 个页面占位符（编译通过用）

为每个新页面创建最小占位文件，后续各 Agent 替换内容：

`admin-frontend/src/pages/MedContracts.tsx` 等 7 个文件，内容均为：
```tsx
import React from 'react';
const MedXxx: React.FC = () => <div className="p-6 text-gray-400">加载中...</div>;
export default MedXxx;
```

---

## Task 1: MedContracts — 签约台账

**Files:**
- Create: `admin-frontend/src/pages/MedContracts.tsx`

### Step 1: 实现签约台账页面

完整代码：

```tsx
import React, { useEffect, useState } from 'react';
import { getMedContracts, MedContract } from '../api';
import { FileText, RefreshCw, Plus } from 'lucide-react';

const STATUS_MAP: Record<MedContract['status'], { label: string; color: string }> = {
  PENDING:    { label: '待生效', color: 'bg-amber-100 text-amber-700' },
  ACTIVE:     { label: '生效中', color: 'bg-emerald-100 text-emerald-700' },
  SUSPENDED:  { label: '已暂停', color: 'bg-orange-100 text-orange-700' },
  TERMINATED: { label: '已解约', color: 'bg-red-100 text-red-700' },
  EXPIRED:    { label: '已到期', color: 'bg-gray-100 text-gray-500' },
};

const SIGN_MAP: Record<MedContract['signType'], string> = {
  NEW: '新签', RENEW: '续签', TRANSFER: '转签',
};

const RISK_DOT: Record<MedContract['riskColor'], string> = {
  RED: 'bg-red-500', YELLOW: 'bg-amber-400', BLUE: 'bg-blue-400',
};

const MedContracts: React.FC = () => {
  const [list, setList] = useState<MedContract[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<MedContract['status'] | ''>('');
  const [search, setSearch] = useState('');

  const load = () => {
    setLoading(true);
    getMedContracts().then(setList).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const filtered = list
    .filter(c => !filter || c.status === filter)
    .filter(c => !search || c.residentName.includes(search) || c.contractId.includes(search));

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-500" /> 签约台账
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">家庭医生签约管理 · 共 {list.length} 条</p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-50">
            <RefreshCw className="w-3.5 h-3.5" /> 刷新
          </button>
          <button className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700">
            <Plus className="w-3.5 h-3.5" /> 新建签约
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
        <input
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder="搜索姓名/签约ID..."
          className="flex-1 text-sm px-3 py-1.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400"
        />
        <select
          value={filter} onChange={e => setFilter(e.target.value as MedContract['status'] | '')}
          className="text-sm px-3 py-1.5 border border-gray-200 rounded-xl focus:outline-none"
        >
          <option value="">全部状态</option>
          {Object.entries(STATUS_MAP).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-5 gap-3">
        {[
          { label: '全部', val: list.length, status: '' },
          { label: '生效中', val: list.filter(c => c.status === 'ACTIVE').length, status: 'ACTIVE' },
          { label: '待生效', val: list.filter(c => c.status === 'PENDING').length, status: 'PENDING' },
          { label: '已暂停', val: list.filter(c => c.status === 'SUSPENDED').length, status: 'SUSPENDED' },
          { label: '已到期', val: list.filter(c => c.status === 'EXPIRED' || c.status === 'TERMINATED').length, status: '' },
        ].map(item => (
          <div key={item.label} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
            <p className="text-2xl font-black text-gray-900">{item.val}</p>
            <p className="text-xs text-gray-400 mt-0.5">{item.label}</p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-40 text-sm text-gray-300">加载中...</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50 text-left">
                {['签约ID','居民','归属团队','签约状态','签约类型','有效期','风险','操作'].map(h => (
                  <th key={h} className="px-4 py-3 text-xs font-black text-gray-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((c, i) => (
                <tr key={c.contractId} className={`border-b border-gray-50 hover:bg-gray-50 ${i % 2 === 0 ? '' : 'bg-gray-50/30'}`}>
                  <td className="px-4 py-3 font-mono text-xs text-gray-500">{c.contractId}</td>
                  <td className="px-4 py-3">
                    <div className="font-bold text-gray-900">{c.residentName}</div>
                    <div className="text-[11px] text-gray-400">{c.gender} · {c.age}岁 · {c.phoneMasked}</div>
                    <div className="flex gap-1 mt-0.5 flex-wrap">
                      {c.tags.map(t => <span key={t} className="text-[10px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded-md">{t}</span>)}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-xs font-bold text-gray-700">{c.teamName}</div>
                    <div className="text-[11px] text-gray-400">{c.doctorName}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-bold px-2 py-1 rounded-lg ${STATUS_MAP[c.status].color}`}>
                      {STATUS_MAP[c.status].label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-600">{SIGN_MAP[c.signType]}</td>
                  <td className="px-4 py-3 text-xs text-gray-500">
                    <div>{c.validFrom}</div>
                    <div>→ {c.validTo}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${RISK_DOT[c.riskColor]}`} />
                      <span className="text-xs text-gray-500">{c.riskColor === 'RED' ? '高风险' : c.riskColor === 'YELLOW' ? '中风险' : '低风险'}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <button className="text-[11px] px-2 py-1 bg-blue-50 text-blue-600 rounded-lg font-bold hover:bg-blue-100">详情</button>
                      {c.status === 'ACTIVE' && <button className="text-[11px] px-2 py-1 bg-amber-50 text-amber-600 rounded-lg font-bold hover:bg-amber-100">续签</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default MedContracts;
```

---

## Task 2: MedChronic — 慢病名册

**Files:**
- Create: `admin-frontend/src/pages/MedChronic.tsx`

```tsx
import React, { useEffect, useState } from 'react';
import { getMedChronic, ChronicPatient } from '../api';
import { Activity, AlertTriangle } from 'lucide-react';

const RISK_STYLE: Record<string, { dot: string; bg: string; text: string; label: string }> = {
  RED:    { dot: 'bg-red-500',    bg: 'bg-red-50',    text: 'text-red-700',    label: '高风险' },
  YELLOW: { dot: 'bg-amber-400',  bg: 'bg-amber-50',  text: 'text-amber-700',  label: '中风险' },
  BLUE:   { dot: 'bg-blue-400',   bg: 'bg-blue-50',   text: 'text-blue-700',   label: '低风险' },
};

const ControlBadge: React.FC<{ ok: boolean | null; value: string | null; unit: string }> = ({ ok, value, unit }) => {
  if (value === null) return <span className="text-xs text-gray-300">暂无</span>;
  return (
    <span className={`text-xs font-bold px-2 py-0.5 rounded-lg ${ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
      {value}{unit}
    </span>
  );
};

const MedChronic: React.FC = () => {
  const [list, setList] = useState<ChronicPatient[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'ALL' | 'HTN' | 'DM'>('ALL');

  useEffect(() => {
    getMedChronic().then(setList).finally(() => setLoading(false));
  }, []);

  const filtered = list.filter(p => tab === 'ALL' || p.chronicTags.includes(tab));
  const overdueCount = list.reduce((s, p) => s + p.gapOverdueCount, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
            <Activity className="w-5 h-5 text-emerald-500" /> 慢病名册
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">高血压 / 糖尿病 患者管理</p>
        </div>
        {overdueCount > 0 && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 rounded-xl">
            <AlertTriangle className="w-4 h-4 text-red-500" />
            <span className="text-xs font-bold text-red-600">{overdueCount} 个 Care Gap 逾期</span>
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: '全部慢病患者', val: list.length, color: 'text-gray-900' },
          { label: '高血压(HTN)', val: list.filter(p => p.chronicTags.includes('HTN')).length, color: 'text-blue-600' },
          { label: '糖尿病(DM)', val: list.filter(p => p.chronicTags.includes('DM')).length, color: 'text-purple-600' },
          { label: 'Care Gap 逾期', val: overdueCount, color: 'text-red-600' },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
            <p className={`text-2xl font-black ${s.color}`}>{s.val}</p>
            <p className="text-xs text-gray-400 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        {(['ALL', 'HTN', 'DM'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-1.5 text-xs font-bold rounded-xl transition-all ${tab === t ? 'bg-blue-600 text-white' : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'}`}>
            {t === 'ALL' ? '全部' : t === 'HTN' ? '高血压' : '糖尿病'}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-40 text-sm text-gray-300">加载中...</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50 text-left">
                {['居民','团队/医生','慢病','风险','血压','HbA1c','Care Gap','操作'].map(h => (
                  <th key={h} className="px-4 py-3 text-xs font-black text-gray-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((p, i) => {
                const rs = RISK_STYLE[p.riskColor];
                return (
                  <tr key={p.residentId} className={`border-b border-gray-50 hover:bg-gray-50 ${i % 2 ? 'bg-gray-50/30' : ''}`}>
                    <td className="px-4 py-3">
                      <div className="font-bold text-gray-900 flex items-center gap-1.5">
                        {p.lostFollowupFlag && <span className="text-[10px] bg-red-100 text-red-600 px-1 rounded font-bold">失访</span>}
                        {p.residentName}
                      </div>
                      <div className="text-[11px] text-gray-400">{p.gender} · {p.age}岁</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs font-bold text-gray-700">{p.teamName}</div>
                      <div className="text-[11px] text-gray-400">{p.doctorName}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        {p.chronicTags.map(t => (
                          <span key={t} className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md ${t === 'HTN' ? 'bg-blue-50 text-blue-600' : 'bg-purple-50 text-purple-600'}`}>{t}</span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-bold px-2 py-1 rounded-lg ${rs.bg} ${rs.text}`}>
                        <span className={`inline-block w-1.5 h-1.5 rounded-full ${rs.dot} mr-1`} />{rs.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <ControlBadge ok={p.bpControlFlag} value={p.lastBpSbp !== null ? `${p.lastBpSbp}/${p.lastBpDbp}` : null} unit="" />
                    </td>
                    <td className="px-4 py-3">
                      <ControlBadge ok={p.hba1cControlFlag} value={p.lastHba1c !== null ? String(p.lastHba1c) : null} unit="%" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs">
                        <span className="font-bold text-gray-700">{p.gapDueCount} 应做</span>
                        {p.gapOverdueCount > 0 && <span className="text-red-500 font-bold ml-1">· {p.gapOverdueCount} 逾期</span>}
                        <div className="text-gray-400 text-[11px]">{p.gapClosed30d} 近30天关闭</div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1 flex-col">
                        <button className="text-[11px] px-2 py-1 bg-blue-50 text-blue-600 rounded-lg font-bold hover:bg-blue-100 whitespace-nowrap">生成随访工单</button>
                        <button className="text-[11px] px-2 py-1 bg-amber-50 text-amber-600 rounded-lg font-bold hover:bg-amber-100 whitespace-nowrap">Care Gap</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default MedChronic;
```

---

## Task 3: MedWorkOrders — 医疗工单

**Files:**
- Create: `admin-frontend/src/pages/MedWorkOrders.tsx`

```tsx
import React, { useEffect, useState } from 'react';
import { getMedWorkOrders, MedWorkOrder } from '../api';
import { ClipboardList, X } from 'lucide-react';

const TYPE_MAP: Record<MedWorkOrder['woType'], { label: string; color: string }> = {
  ARCHIVE:  { label: '建档',   color: 'bg-blue-50 text-blue-600' },
  FOLLOWUP: { label: '随访',   color: 'bg-emerald-50 text-emerald-600' },
  EDU:      { label: '健康教育', color: 'bg-purple-50 text-purple-600' },
  REFERRAL: { label: '转诊',   color: 'bg-orange-50 text-orange-600' },
  RETURN:   { label: '回转',   color: 'bg-teal-50 text-teal-600' },
  CAREGAP:  { label: 'Care Gap', color: 'bg-red-50 text-red-600' },
};

const STATUS_MAP: Record<MedWorkOrder['status'], { label: string; color: string }> = {
  PENDING_ACCEPT: { label: '待接单', color: 'bg-amber-100 text-amber-700' },
  IN_PROGRESS:    { label: '进行中', color: 'bg-blue-100 text-blue-700' },
  PENDING_QC:     { label: '待质控', color: 'bg-purple-100 text-purple-700' },
  DONE:           { label: '已完成', color: 'bg-emerald-100 text-emerald-700' },
  REJECTED:       { label: '已驳回', color: 'bg-red-100 text-red-700' },
  CLOSED:         { label: '已关闭', color: 'bg-gray-100 text-gray-500' },
};

const MedWorkOrders: React.FC = () => {
  const [list, setList] = useState<MedWorkOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<MedWorkOrder['woType'] | ''>('');
  const [selected, setSelected] = useState<MedWorkOrder | null>(null);

  useEffect(() => {
    setLoading(true);
    getMedWorkOrders(typeFilter).then(setList).finally(() => setLoading(false));
  }, [typeFilter]);

  return (
    <div className="space-y-4 relative">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-orange-500" /> 医疗工单
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">建档 / 随访 / 健教 / 转诊 / 回转 工单管理</p>
        </div>
        <button className="text-xs font-bold px-3 py-1.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700">
          + 新建工单
        </button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: '全部工单', val: list.length },
          { label: '待接单', val: list.filter(w => w.status === 'PENDING_ACCEPT').length },
          { label: '进行中', val: list.filter(w => w.status === 'IN_PROGRESS').length },
          { label: '加急', val: list.filter(w => w.priority === 'URGENT').length },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
            <p className="text-2xl font-black text-gray-900">{s.val}</p>
            <p className="text-xs text-gray-400 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Type tabs */}
      <div className="flex gap-2 flex-wrap">
        <button onClick={() => setTypeFilter('')}
          className={`px-3 py-1.5 text-xs font-bold rounded-xl ${!typeFilter ? 'bg-blue-600 text-white' : 'bg-white text-gray-500 border border-gray-200'}`}>
          全部
        </button>
        {Object.entries(TYPE_MAP).map(([k, v]) => (
          <button key={k} onClick={() => setTypeFilter(k as MedWorkOrder['woType'])}
            className={`px-3 py-1.5 text-xs font-bold rounded-xl ${typeFilter === k ? 'bg-blue-600 text-white' : 'bg-white text-gray-500 border border-gray-200'}`}>
            {v.label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-40 text-sm text-gray-300">加载中...</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50 text-left">
                {['工单ID','居民','团队/医生','类型','优先级','时间窗','状态','证据','操作'].map(h => (
                  <th key={h} className="px-4 py-3 text-xs font-black text-gray-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((w, i) => (
                <tr key={w.woId} className={`border-b border-gray-50 hover:bg-gray-50 cursor-pointer ${i % 2 ? 'bg-gray-50/30' : ''}`}
                  onClick={() => setSelected(w)}>
                  <td className="px-4 py-3 font-mono text-xs text-gray-500">{w.woId}</td>
                  <td className="px-4 py-3">
                    <div className="font-bold text-gray-900">{w.residentName}</div>
                    <div className="text-[11px] text-gray-400">{w.residentId}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-xs font-bold text-gray-700">{w.teamName}</div>
                    <div className="text-[11px] text-gray-400">{w.doctorName}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-bold px-2 py-1 rounded-lg ${TYPE_MAP[w.woType].color}`}>{TYPE_MAP[w.woType].label}</span>
                  </td>
                  <td className="px-4 py-3">
                    {w.priority === 'URGENT'
                      ? <span className="text-xs font-bold text-red-600 bg-red-50 px-2 py-1 rounded-lg">加急</span>
                      : <span className="text-xs text-gray-400">常规</span>}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500">
                    <div>{w.windowFrom.slice(0, 10)}</div>
                    <div className="text-[11px] text-gray-400">{w.windowFrom.slice(11, 16)}-{w.windowTo.slice(11, 16)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-bold px-2 py-1 rounded-lg ${STATUS_MAP[w.status].color}`}>{STATUS_MAP[w.status].label}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <div className="flex-1 bg-gray-100 rounded-full h-1.5 w-16">
                        <div className={`h-1.5 rounded-full ${w.evidenceComplete === 100 ? 'bg-emerald-400' : w.evidenceComplete > 0 ? 'bg-amber-400' : 'bg-gray-300'}`}
                          style={{ width: `${w.evidenceComplete}%` }} />
                      </div>
                      <span className="text-[11px] text-gray-400">{w.evidenceComplete}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={e => { e.stopPropagation(); setSelected(w); }}
                      className="text-[11px] px-2 py-1 bg-blue-50 text-blue-600 rounded-lg font-bold hover:bg-blue-100">
                      详情
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Detail Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 flex">
          <div className="flex-1 bg-black/30" onClick={() => setSelected(null)} />
          <div className="w-96 bg-white h-full shadow-2xl overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-black text-gray-900">工单详情</h2>
              <button onClick={() => setSelected(null)} className="p-1 hover:bg-gray-100 rounded-lg">
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <div className="bg-gray-50 rounded-xl p-3 space-y-2">
                <div className="flex justify-between"><span className="text-gray-400">工单ID</span><span className="font-mono text-xs">{selected.woId}</span></div>
                <div className="flex justify-between"><span className="text-gray-400">类型</span><span className={`text-xs font-bold px-2 py-0.5 rounded-lg ${TYPE_MAP[selected.woType].color}`}>{TYPE_MAP[selected.woType].label}</span></div>
                <div className="flex justify-between"><span className="text-gray-400">状态</span><span className={`text-xs font-bold px-2 py-0.5 rounded-lg ${STATUS_MAP[selected.status].color}`}>{STATUS_MAP[selected.status].label}</span></div>
                <div className="flex justify-between"><span className="text-gray-400">优先级</span><span className={selected.priority === 'URGENT' ? 'text-red-600 font-bold text-xs' : 'text-gray-500 text-xs'}>{selected.priority === 'URGENT' ? '加急' : '常规'}</span></div>
              </div>
              <div className="bg-blue-50 rounded-xl p-3 space-y-1.5">
                <p className="text-xs font-black text-blue-700">居民信息</p>
                <div className="flex justify-between text-xs"><span className="text-gray-500">姓名</span><span className="font-bold">{selected.residentName}</span></div>
                <div className="flex justify-between text-xs"><span className="text-gray-500">居民ID</span><span className="font-mono">{selected.residentId}</span></div>
              </div>
              <div className="bg-gray-50 rounded-xl p-3 space-y-1.5">
                <p className="text-xs font-black text-gray-700">执行团队</p>
                <div className="flex justify-between text-xs"><span className="text-gray-500">团队</span><span>{selected.teamName}</span></div>
                <div className="flex justify-between text-xs"><span className="text-gray-500">医生</span><span>{selected.doctorName}</span></div>
              </div>
              <div className="bg-gray-50 rounded-xl p-3 space-y-1.5">
                <p className="text-xs font-black text-gray-700">时间窗</p>
                <div className="text-xs text-gray-600">{selected.windowFrom} → {selected.windowTo}</div>
              </div>
              <div className="bg-gray-50 rounded-xl p-3">
                <p className="text-xs font-black text-gray-700 mb-2">证据完整度</p>
                <div className="flex items-center gap-2">
                  <div className="flex-1 bg-gray-200 rounded-full h-2">
                    <div className={`h-2 rounded-full ${selected.evidenceComplete === 100 ? 'bg-emerald-400' : 'bg-amber-400'}`}
                      style={{ width: `${selected.evidenceComplete}%` }} />
                  </div>
                  <span className="text-xs font-bold text-gray-700">{selected.evidenceComplete}%</span>
                </div>
              </div>
              {selected.careGapId && (
                <div className="bg-red-50 rounded-xl p-3 text-xs">
                  <span className="font-black text-red-700">关联 Care Gap: </span>
                  <span className="text-red-600 font-mono">{selected.careGapId}</span>
                </div>
              )}
            </div>
            <div className="flex gap-2 pt-2">
              <button className="flex-1 py-2 text-xs font-bold bg-blue-600 text-white rounded-xl hover:bg-blue-700">派单/改派</button>
              <button className="flex-1 py-2 text-xs font-bold bg-gray-100 text-gray-600 rounded-xl hover:bg-gray-200">取消工单</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MedWorkOrders;
```

---

## Task 4: MedCareGap — Care Gap 看板

**Files:**
- Create: `admin-frontend/src/pages/MedCareGap.tsx`

```tsx
import React, { useEffect, useState } from 'react';
import { getCareGapSummary, getCareGapInstances, CareGapSummary, CareGapInstance } from '../api';
import { AlertCircle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

const STATUS_MAP: Record<CareGapInstance['status'], { label: string; color: string }> = {
  DUE:     { label: '应做',  color: 'bg-amber-100 text-amber-700' },
  OVERDUE: { label: '逾期',  color: 'bg-red-100 text-red-700' },
  CLOSED:  { label: '已关闭', color: 'bg-emerald-100 text-emerald-700' },
  EXEMPT:  { label: '豁免',  color: 'bg-gray-100 text-gray-500' },
};

const MedCareGap: React.FC = () => {
  const [summary, setSummary] = useState<CareGapSummary[]>([]);
  const [instances, setInstances] = useState<CareGapInstance[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<CareGapInstance['status'] | ''>('OVERDUE');

  useEffect(() => {
    Promise.all([getCareGapSummary(), getCareGapInstances(statusFilter)])
      .then(([s, i]) => { setSummary(s); setInstances(i); })
      .finally(() => setLoading(false));
  }, [statusFilter]);

  const chartData = summary.map(s => ({
    name: s.gapName.slice(0, 6),
    逾期: s.overdue,
    已关闭: s.closedThisMonth,
  }));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-red-500" /> Care Gap 看板
        </h1>
        <p className="text-xs text-gray-400 mt-0.5">慢病检测项逾期预警 · 应做 / 逾期 / 关闭率</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-3">
        {summary.map(s => (
          <div key={s.gapCode} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
            <p className="text-xs font-black text-gray-500 mb-2">{s.gapName}</p>
            <div className="flex items-end justify-between">
              <div>
                <p className="text-xl font-black text-gray-900">{s.closeRate}%</p>
                <p className="text-[10px] text-gray-400">关闭率</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-red-500 font-bold">{s.overdue} 逾期</p>
                <p className="text-[10px] text-gray-400">{s.totalDue} 应做</p>
              </div>
            </div>
            <div className="mt-2 bg-gray-100 rounded-full h-1.5">
              <div className="h-1.5 rounded-full bg-emerald-400" style={{ width: `${s.closeRate}%` }} />
            </div>
          </div>
        ))}
      </div>

      {/* Chart */}
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
        <h2 className="text-sm font-black text-gray-800 mb-4">Care Gap 状态分布</h2>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={chartData} margin={{ left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
            <Bar dataKey="逾期" fill="#ef4444" radius={[4, 4, 0, 0]} />
            <Bar dataKey="已关闭" fill="#10b981" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Instance list */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-gray-100">
          <p className="text-sm font-black text-gray-800">Gap 实例列表</p>
          <div className="flex gap-2">
            {(['', 'DUE', 'OVERDUE', 'CLOSED'] as const).map(s => (
              <button key={s} onClick={() => setStatusFilter(s)}
                className={`px-3 py-1 text-xs font-bold rounded-xl ${statusFilter === s ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'}`}>
                {s === '' ? '全部' : STATUS_MAP[s].label}
              </button>
            ))}
          </div>
        </div>
        {loading ? (
          <div className="flex items-center justify-center h-32 text-sm text-gray-300">加载中...</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 text-left">
                {['居民', '指标项', '截止日期', '状态', '团队', '操作'].map(h => (
                  <th key={h} className="px-4 py-3 text-xs font-black text-gray-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {instances.map((g, i) => (
                <tr key={g.instanceId} className={`border-b border-gray-50 hover:bg-gray-50 ${i % 2 ? 'bg-gray-50/30' : ''}`}>
                  <td className="px-4 py-3 font-bold text-gray-900">{g.residentName}</td>
                  <td className="px-4 py-3 text-xs text-gray-600">{g.gapName}</td>
                  <td className="px-4 py-3 text-xs text-gray-500">{g.dueDate}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-bold px-2 py-1 rounded-lg ${STATUS_MAP[g.status].color}`}>{STATUS_MAP[g.status].label}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500">{g.teamName}</td>
                  <td className="px-4 py-3">
                    {g.status !== 'CLOSED' && (
                      <button className="text-[11px] px-2 py-1 bg-blue-50 text-blue-600 rounded-lg font-bold">生成工单</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default MedCareGap;
```

---

## Task 5: MedMonitoring — 履约监控

**Files:**
- Create: `admin-frontend/src/pages/MedMonitoring.tsx`

```tsx
import React, { useEffect, useState } from 'react';
import { getMedWorkOrders, MedWorkOrder } from '../api';
import { BarChart2, AlertTriangle, CheckCircle2, Clock, XCircle } from 'lucide-react';

const MedMonitoring: React.FC = () => {
  const [orders, setOrders] = useState<MedWorkOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMedWorkOrders().then(setOrders).finally(() => setLoading(false));
  }, []);

  const done    = orders.filter(o => o.status === 'DONE').length;
  const inProg  = orders.filter(o => o.status === 'IN_PROGRESS').length;
  const pending = orders.filter(o => o.status === 'PENDING_ACCEPT').length;
  const urgent  = orders.filter(o => o.priority === 'URGENT' && o.status !== 'DONE' && o.status !== 'CLOSED').length;
  const incomplete = orders.filter(o => o.evidenceComplete < 100 && (o.status === 'DONE' || o.status === 'PENDING_QC')).length;

  const completionRate = orders.length > 0 ? Math.round((done / orders.length) * 100) : 0;

  const anomalies = orders.filter(o =>
    (o.status === 'PENDING_ACCEPT' && o.priority === 'URGENT') ||
    (o.evidenceComplete < 50 && o.status === 'IN_PROGRESS')
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
          <BarChart2 className="w-5 h-5 text-indigo-500" /> 履约监控
        </h1>
        <p className="text-xs text-gray-400 mt-0.5">今日工单完成率 · SLA 预警 · 异常告警</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-5 gap-3">
        {[
          { icon: CheckCircle2, label: '今日完成', val: done, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { icon: Clock, label: '进行中', val: inProg, color: 'text-blue-600', bg: 'bg-blue-50' },
          { icon: Clock, label: '待接单', val: pending, color: 'text-amber-600', bg: 'bg-amber-50' },
          { icon: AlertTriangle, label: '加急未完成', val: urgent, color: 'text-red-600', bg: 'bg-red-50' },
          { icon: XCircle, label: '证据不完整', val: incomplete, color: 'text-orange-600', bg: 'bg-orange-50' },
        ].map(s => (
          <div key={s.label} className={`${s.bg} rounded-2xl p-4 border border-white/50`}>
            <s.icon className={`w-5 h-5 ${s.color} mb-2`} />
            <p className={`text-2xl font-black ${s.color}`}>{s.val}</p>
            <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Completion rate */}
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-black text-gray-800">今日完成率</p>
          <p className="text-2xl font-black text-gray-900">{completionRate}%</p>
        </div>
        <div className="bg-gray-100 rounded-full h-3">
          <div className={`h-3 rounded-full transition-all ${completionRate >= 80 ? 'bg-emerald-400' : completionRate >= 60 ? 'bg-amber-400' : 'bg-red-400'}`}
            style={{ width: `${completionRate}%` }} />
        </div>
        <div className="flex justify-between text-[11px] text-gray-400 mt-1.5">
          <span>0%</span><span>目标 80%</span><span>100%</span>
        </div>
      </div>

      {/* Anomaly list */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-500" />
          <p className="text-sm font-black text-gray-800">异常告警中心</p>
          {anomalies.length > 0 && (
            <span className="ml-auto text-xs font-bold bg-red-500 text-white px-2 py-0.5 rounded-full">{anomalies.length}</span>
          )}
        </div>
        {loading ? (
          <div className="flex items-center justify-center h-32 text-sm text-gray-300">加载中...</div>
        ) : anomalies.length === 0 ? (
          <div className="flex items-center justify-center h-24 text-sm text-gray-300">暂无异常工单</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 text-left">
                {['工单', '居民', '类型', '异常原因', '操作'].map(h => (
                  <th key={h} className="px-4 py-3 text-xs font-black text-gray-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {anomalies.map((o, i) => {
                const reason = o.priority === 'URGENT' && o.status === 'PENDING_ACCEPT'
                  ? '加急工单未接单' : '进行中证据完整度不足50%';
                return (
                  <tr key={o.woId} className={`border-b border-gray-50 ${i % 2 ? 'bg-gray-50/30' : ''}`}>
                    <td className="px-4 py-3 font-mono text-xs text-gray-500">{o.woId}</td>
                    <td className="px-4 py-3 font-bold text-gray-900">{o.residentName}</td>
                    <td className="px-4 py-3 text-xs text-gray-600">{o.woType}</td>
                    <td className="px-4 py-3">
                      <span className="text-xs font-bold bg-red-50 text-red-600 px-2 py-1 rounded-lg">{reason}</span>
                    </td>
                    <td className="px-4 py-3">
                      <button className="text-[11px] px-2 py-1 bg-amber-50 text-amber-600 rounded-lg font-bold">催办</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* All orders table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <p className="px-5 py-3 text-sm font-black text-gray-800 border-b border-gray-100">全部工单列表</p>
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 text-left">
              {['工单ID','居民','类型','优先级','状态','证据完整度'].map(h => (
                <th key={h} className="px-4 py-3 text-xs font-black text-gray-500">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orders.map((o, i) => (
              <tr key={o.woId} className={`border-b border-gray-50 ${i % 2 ? 'bg-gray-50/30' : ''}`}>
                <td className="px-4 py-3 font-mono text-xs text-gray-500">{o.woId}</td>
                <td className="px-4 py-3 font-bold text-gray-900">{o.residentName}</td>
                <td className="px-4 py-3 text-xs text-gray-600">{o.woType}</td>
                <td className="px-4 py-3">
                  {o.priority === 'URGENT'
                    ? <span className="text-xs font-bold text-red-600 bg-red-50 px-2 py-1 rounded-lg">加急</span>
                    : <span className="text-xs text-gray-400">常规</span>}
                </td>
                <td className="px-4 py-3 text-xs text-gray-600">{o.status}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-20 bg-gray-100 rounded-full h-1.5">
                      <div className={`h-1.5 rounded-full ${o.evidenceComplete === 100 ? 'bg-emerald-400' : o.evidenceComplete > 0 ? 'bg-amber-400' : 'bg-gray-300'}`}
                        style={{ width: `${o.evidenceComplete}%` }} />
                    </div>
                    <span className="text-xs text-gray-400">{o.evidenceComplete}%</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default MedMonitoring;
```

---

## Task 6: MedKPI — KPI 绩效

**Files:**
- Create: `admin-frontend/src/pages/MedKPI.tsx`

```tsx
import React, { useEffect, useState } from 'react';
import { getMedKpi, KpiTeamStat } from '../api';
import { BarChart2, TrendingUp } from 'lucide-react';
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer, Tooltip } from 'recharts';

const KpiBar: React.FC<{ label: string; value: number; target: number; unit?: string }> = ({ label, value, target, unit = '%' }) => {
  const pct = Math.min(100, (value / target) * 100);
  const color = pct >= 90 ? 'bg-emerald-400' : pct >= 70 ? 'bg-amber-400' : 'bg-red-400';
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-gray-500">{label}</span>
        <span className="font-black text-gray-900">{value}{unit} <span className="text-gray-300 font-normal">/ {target}{unit}</span></span>
      </div>
      <div className="bg-gray-100 rounded-full h-2">
        <div className={`${color} h-2 rounded-full`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

const MedKPI: React.FC = () => {
  const [teams, setTeams] = useState<KpiTeamStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<KpiTeamStat | null>(null);

  useEffect(() => {
    getMedKpi().then(d => { setTeams(d); setSelected(d[0] ?? null); }).finally(() => setLoading(false));
  }, []);

  const radarData = selected ? [
    { metric: '有效签约', value: selected.effectiveContractRate, fullMark: 100 },
    { metric: '随访覆盖', value: selected.followupCoverageRate, fullMark: 100 },
    { metric: 'Gap关闭', value: selected.careGapCloseRate, fullMark: 100 },
    { metric: '高血压达标', value: selected.htnControlRate, fullMark: 100 },
    { metric: '糖尿病达标', value: selected.dmControlRate, fullMark: 100 },
    { metric: '转诊闭环', value: selected.referralCloseRate, fullMark: 100 },
  ] : [];

  if (loading) return <div className="flex items-center justify-center h-40 text-sm text-gray-300">加载中...</div>;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
          <BarChart2 className="w-5 h-5 text-purple-500" /> KPI 绩效
        </h1>
        <p className="text-xs text-gray-400 mt-0.5">团队绩效指标 · 下钻到居民/工单</p>
      </div>

      {/* Team overview cards */}
      <div className="grid grid-cols-3 gap-3">
        {teams.map(t => (
          <button key={t.teamId} onClick={() => setSelected(t)}
            className={`text-left p-4 rounded-2xl border transition-all ${selected?.teamId === t.teamId ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-gray-100 hover:border-blue-300'}`}>
            <p className={`text-sm font-black ${selected?.teamId === t.teamId ? 'text-white' : 'text-gray-900'}`}>{t.teamName}</p>
            <div className="mt-2 grid grid-cols-2 gap-1 text-xs">
              <div>
                <p className={`font-black text-lg ${selected?.teamId === t.teamId ? 'text-white' : 'text-blue-600'}`}>{t.effectiveContractRate}%</p>
                <p className={selected?.teamId === t.teamId ? 'text-blue-200' : 'text-gray-400'}>有效签约率</p>
              </div>
              <div>
                <p className={`font-black text-lg ${selected?.teamId === t.teamId ? 'text-white' : 'text-emerald-600'}`}>{t.careGapCloseRate}%</p>
                <p className={selected?.teamId === t.teamId ? 'text-blue-200' : 'text-gray-400'}>Gap关闭率</p>
              </div>
            </div>
          </button>
        ))}
      </div>

      {selected && (
        <div className="grid grid-cols-5 gap-4">
          {/* Radar chart */}
          <div className="col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <p className="text-sm font-black text-gray-800 mb-3">{selected.teamName} · 雷达图</p>
            <ResponsiveContainer width="100%" height={220}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="#f0f0f0" />
                <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10 }} />
                <Radar dataKey="value" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.2} />
                <Tooltip contentStyle={{ fontSize: 12 }} formatter={(v: number) => [`${v}%`, '']} />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          {/* KPI detail bars */}
          <div className="col-span-3 bg-white rounded-2xl p-5 shadow-sm border border-gray-100 space-y-4">
            <p className="text-sm font-black text-gray-800">指标详情（目标值）</p>
            <KpiBar label="有效签约率" value={selected.effectiveContractRate} target={90} />
            <KpiBar label="随访覆盖率" value={selected.followupCoverageRate} target={85} />
            <KpiBar label="Care Gap 关闭率" value={selected.careGapCloseRate} target={75} />
            <KpiBar label="高血压达标率" value={selected.htnControlRate} target={70} />
            <KpiBar label="糖尿病达标率" value={selected.dmControlRate} target={65} />
            <KpiBar label="转诊闭环率" value={selected.referralCloseRate} target={85} />
            <div className="pt-2 border-t border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm">
                <TrendingUp className="w-4 h-4 text-amber-500" />
                <span className="font-black text-gray-700">满意度评分</span>
              </div>
              <span className="text-2xl font-black text-amber-500">{selected.satisfactionScore}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MedKPI;
```

---

## Task 7: MedRules — 医疗规则配置

**Files:**
- Create: `admin-frontend/src/pages/MedRules.tsx`

```tsx
import React, { useEffect, useState } from 'react';
import { getMedRules, MedRuleConfig } from '../api';
import { Settings, ChevronDown, ChevronUp } from 'lucide-react';

const CATEGORY_MAP: Record<MedRuleConfig['category'], { label: string; color: string }> = {
  CARE_GAP: { label: 'Care Gap 规则', color: 'bg-red-50 text-red-600' },
  KPI:      { label: 'KPI 口径',     color: 'bg-blue-50 text-blue-600' },
  SOP:      { label: '工单 SOP',     color: 'bg-purple-50 text-purple-600' },
};

const RuleCard: React.FC<{ rule: MedRuleConfig }> = ({ rule }) => {
  const [expanded, setExpanded] = useState(false);
  const parsed = (() => { try { return JSON.parse(rule.configJson); } catch { return {}; } })();

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="flex items-center gap-3 p-4 cursor-pointer" onClick={() => setExpanded(e => !e)}>
        <div className={`text-xs font-bold px-2 py-1 rounded-lg ${CATEGORY_MAP[rule.category].color}`}>
          {CATEGORY_MAP[rule.category].label}
        </div>
        <div className="flex-1">
          <p className="text-sm font-black text-gray-900">{rule.name}</p>
          <p className="text-[11px] text-gray-400 mt-0.5">code: {rule.code} · 更新: {rule.updatedAt}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${rule.active ? 'bg-emerald-400' : 'bg-gray-300'}`} />
          <span className="text-xs text-gray-500">{rule.active ? '启用' : '停用'}</span>
          {expanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
        </div>
      </div>

      {expanded && (
        <div className="border-t border-gray-100 p-4 bg-gray-50 space-y-3">
          <div>
            <p className="text-xs font-black text-gray-500 mb-1">规则配置（JSON）</p>
            <div className="bg-slate-800 rounded-xl p-3">
              <pre className="text-[11px] text-emerald-300 overflow-x-auto">
                {JSON.stringify(parsed, null, 2)}
              </pre>
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button className="text-xs font-bold px-3 py-1.5 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-100">编辑规则</button>
            <button className={`text-xs font-bold px-3 py-1.5 rounded-xl ${rule.active ? 'bg-amber-50 text-amber-600 hover:bg-amber-100' : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'}`}>
              {rule.active ? '停用' : '启用'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const MedRules: React.FC = () => {
  const [rules, setRules] = useState<MedRuleConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [catFilter, setCatFilter] = useState<MedRuleConfig['category'] | ''>('');

  useEffect(() => {
    getMedRules().then(setRules).finally(() => setLoading(false));
  }, []);

  const filtered = rules.filter(r => !catFilter || r.category === catFilter);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
            <Settings className="w-5 h-5 text-slate-500" /> 医疗规则配置中心
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">Care Gap 规则 · KPI 口径 · 工单 SOP</p>
        </div>
        <button className="text-xs font-bold px-3 py-1.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700">
          + 新建规则
        </button>
      </div>

      {/* Category tabs */}
      <div className="flex gap-2">
        <button onClick={() => setCatFilter('')}
          className={`px-3 py-1.5 text-xs font-bold rounded-xl ${!catFilter ? 'bg-slate-700 text-white' : 'bg-white text-gray-500 border border-gray-200'}`}>
          全部 ({rules.length})
        </button>
        {Object.entries(CATEGORY_MAP).map(([k, v]) => (
          <button key={k} onClick={() => setCatFilter(k as MedRuleConfig['category'])}
            className={`px-3 py-1.5 text-xs font-bold rounded-xl ${catFilter === k ? 'bg-slate-700 text-white' : 'bg-white text-gray-500 border border-gray-200'}`}>
            {v.label} ({rules.filter(r => r.category === k).length})
          </button>
        ))}
      </div>

      {/* Rule cards */}
      {loading ? (
        <div className="flex items-center justify-center h-40 text-sm text-gray-300">加载中...</div>
      ) : (
        <div className="space-y-3">
          {filtered.map(r => <RuleCard key={r.id} rule={r} />)}
        </div>
      )}
    </div>
  );
};

export default MedRules;
```

---

## Task 8: 更新 TopBar 支持新页面标题

**Files:**
- Modify: `admin-frontend/src/components/TopBar.tsx`

在 TopBar 的 title map 中追加 7 个新 PageId 对应的中文标题（读取当前文件后按同样模式追加）。

---

## 验收标准

1. `npm run dev` 启动无报错，7 个新菜单项均可点击
2. 每个页面在 API 不可用时正确显示 mock 数据
3. 工单列表点击任意行，侧拉详情抽屉弹出
4. Care Gap 看板显示 4 个指标卡 + 柱状图
5. KPI 页面点击不同团队，雷达图和指标条切换
6. 医疗规则页面可展开/收起规则 JSON
