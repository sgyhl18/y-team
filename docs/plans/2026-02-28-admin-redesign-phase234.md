# Admin Frontend Redesign Phase 2-3-4 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 将 admin-frontend 重构为多项目、多模块的医疗健康管理平台，新增项目切换器、8个业务中心共 25+ 页面。

**Architecture:** 沿用现有 React SPA 模式（无路由），扩展 PageId 至 40+ 值；Sidebar 改为可折叠分区（全局区 + 项目区 + 平台区）；项目切换器置于 Sidebar Header；所有新页面 API 失败时 fallback mock 数据。

**Tech Stack:** React 18 + TypeScript + Tailwind CSS + Recharts + lucide-react，与现有栈完全一致。

---

## 依赖关系

```
Task 0（Foundation）→ Tasks 1-8 全部并行
```

Task 0 必须先完成，它建立所有新 PageId、Sidebar、App.tsx 路由和 api.ts 类型定义。Tasks 1-8 可同时进行，各自只写各自的页面文件，无文件冲突。

---

## Task 0: Foundation — Sidebar 重构 + App.tsx + api.ts

**Files:**
- Modify: `admin-frontend/src/components/Sidebar.tsx` （完全重写）
- Modify: `admin-frontend/src/App.tsx` （追加导入与路由）
- Modify: `admin-frontend/src/api.ts` （追加新类型与 mock）
- Modify: `admin-frontend/src/components/TopBar.tsx` （追加 PAGE_META）
- Create: 25 个占位页面文件

### Step 1: 完全重写 Sidebar.tsx

```tsx
// admin-frontend/src/components/Sidebar.tsx
import React, { useState } from 'react';
import {
  LayoutDashboard, Users, UserSquare2, ClipboardCheck, ListChecks,
  ShieldCheck, FileText, Activity, ClipboardList, AlertCircle,
  BarChart2, Settings, Globe, FolderOpen, HeartPulse, Handshake,
  Wallet, BarChart, SlidersHorizontal, ChevronDown, ChevronRight,
  Building2, Shield, Cpu, MapPin, Lock, BookOpen, Tags, CheckSquare,
  Star, Package, Stethoscope,
} from 'lucide-react';

export type PageId =
  // ── Global ───────────────────────────────────────────────────────────────
  | 'global-workspace' | 'project-mgmt'
  // ── A: 项目概览 ───────────────────────────────────────────────────────────
  | 'overview'
  // ── B: 参保人档案中心 ────────────────────────────────────────────────────
  | 'member-list' | 'member-profile' | 'member-family' | 'hgi-index'
  // ── C: 医疗服务管理中心（已有）──────────────────────────────────────────
  | 'med-contracts' | 'med-chronic' | 'med-workorders'
  | 'med-caregap' | 'med-monitoring' | 'med-kpi' | 'med-rules'
  // ── D: 长护业务管理中心 ──────────────────────────────────────────────────
  | 'ltc-applications' | 'ltc-assessment' | 'ltc-workorders'
  | 'ltc-caregivers' | 'ltc-compliance' | 'ltc-settlement'
  // ── E: 商业健康险服务中心 ────────────────────────────────────────────────
  | 'ins-assessment' | 'ins-products'
  // ── F: 财务与结算中心 ────────────────────────────────────────────────────
  | 'fin-budget' | 'fin-costs' | 'fin-settlement' | 'fin-performance'
  // ── G: 数据与报表 ────────────────────────────────────────────────────────
  | 'report-ops' | 'report-quality' | 'report-reconciliation'
  // ── H: 项目规则配置 ──────────────────────────────────────────────────────
  | 'rule-hgi' | 'rule-population' | 'rule-tasks'
  | 'rule-recommendations' | 'rule-medical' | 'rule-project'
  // ── Platform（超管）─────────────────────────────────────────────────────
  | 'platform-insurance' | 'platform-service' | 'platform-hardware'
  | 'platform-cities' | 'platform-roles'
  // ── 旧页面（保留兼容）───────────────────────────────────────────────────
  | 'dashboard' | 'services' | 'doctors' | 'patients' | 'rules';

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  apiConnected: boolean | null;
}

interface NavItem {
  id: PageId;
  label: string;
  icon: React.ElementType;
}

interface SectionProps {
  title: string;
  badge?: string;
  badgeColor?: string;
  items: NavItem[];
  activePage: PageId;
  onNavigate: (p: PageId) => void;
  defaultOpen?: boolean;
}

const NavBtn: React.FC<{ item: NavItem; active: boolean; onNavigate: (p: PageId) => void }> = ({ item, active, onNavigate }) => (
  <button
    onClick={() => onNavigate(item.id)}
    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-all ${
      active ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
    }`}
  >
    <item.icon className="w-3.5 h-3.5 shrink-0" />
    <span className="text-[11px] font-bold leading-none">{item.label}</span>
  </button>
);

const Section: React.FC<SectionProps> = ({ title, badge, badgeColor = 'bg-blue-500', items, activePage, onNavigate, defaultOpen = false }) => {
  const isActiveSection = items.some(i => i.id === activePage);
  const [open, setOpen] = useState(defaultOpen || isActiveSection);

  return (
    <div className="space-y-0.5">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-800/50 transition-all group"
      >
        {open ? <ChevronDown className="w-3 h-3 text-slate-500 shrink-0" /> : <ChevronRight className="w-3 h-3 text-slate-500 shrink-0" />}
        <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest flex-1 text-left group-hover:text-slate-400">{title}</span>
        {badge && <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-full text-white ${badgeColor}`}>{badge}</span>}
      </button>
      {open && (
        <div className="space-y-0.5 pl-1">
          {items.map(item => <NavBtn key={item.id} item={item} active={activePage === item.id} onNavigate={onNavigate} />)}
        </div>
      )}
    </div>
  );
};

const MOCK_PROJECTS = [
  { id: 'p1', name: '上海杨浦', year: 'HGI·2025' },
  { id: 'p2', name: '上海浦东', year: 'HGI·2025' },
  { id: 'p3', name: '苏州工业园', year: 'HGI·2024' },
];

const Sidebar: React.FC<SidebarProps> = ({ activePage, onNavigate, apiConnected }) => {
  const [currentProject, setCurrentProject] = useState(MOCK_PROJECTS[0]);
  const [projectOpen, setProjectOpen] = useState(false);

  return (
    <div className="w-56 h-screen bg-slate-900 flex flex-col shrink-0 overflow-y-auto relative">
      {/* Logo + Project switcher */}
      <div className="px-4 py-4 border-b border-slate-700 shrink-0">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 bg-blue-500 rounded-lg flex items-center justify-center shrink-0">
            <ShieldCheck className="w-3.5 h-3.5 text-white" />
          </div>
          <div>
            <p className="text-white font-black text-xs leading-none">HGI 管理平台</p>
            <p className="text-slate-500 text-[9px] mt-0.5">v3.0 · 上海</p>
          </div>
        </div>
        {/* Project switcher */}
        <div className="relative">
          <button
            onClick={() => setProjectOpen(o => !o)}
            className="w-full flex items-center justify-between px-2.5 py-2 bg-slate-800 rounded-xl hover:bg-slate-700 transition-all"
          >
            <div className="text-left">
              <p className="text-white text-[11px] font-black leading-none">{currentProject.name}</p>
              <p className="text-slate-400 text-[9px] mt-0.5">{currentProject.year}</p>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${projectOpen ? 'rotate-180' : ''}`} />
          </button>
          {projectOpen && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-slate-800 rounded-xl border border-slate-700 shadow-xl z-50 overflow-hidden">
              {MOCK_PROJECTS.map(p => (
                <button key={p.id} onClick={() => { setCurrentProject(p); setProjectOpen(false); }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 hover:bg-slate-700 transition-all ${p.id === currentProject.id ? 'bg-blue-600/20' : ''}`}>
                  <div className="text-left">
                    <p className={`text-[11px] font-bold ${p.id === currentProject.id ? 'text-blue-400' : 'text-slate-300'}`}>{p.name}</p>
                    <p className="text-slate-500 text-[9px]">{p.year}</p>
                  </div>
                  {p.id === currentProject.id && <div className="w-1.5 h-1.5 rounded-full bg-blue-400" />}
                </button>
              ))}
              <div className="border-t border-slate-700 px-3 py-2">
                <button onClick={() => { onNavigate('project-mgmt'); setProjectOpen(false); }}
                  className="text-[10px] text-slate-400 hover:text-blue-400 font-bold">
                  + 管理所有项目
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-2.5 py-3 space-y-3">
        {/* Global */}
        <Section
          title="全局"
          items={[
            { id: 'global-workspace', label: '跨项目工作台', icon: Globe },
            { id: 'project-mgmt',     label: '项目管理中心', icon: FolderOpen },
          ]}
          activePage={activePage} onNavigate={onNavigate} defaultOpen
        />

        {/* A: Overview */}
        <Section
          title="A · 项目概览"
          badge="驾驶舱" badgeColor="bg-indigo-500"
          items={[{ id: 'overview', label: '综合驾驶舱', icon: LayoutDashboard }]}
          activePage={activePage} onNavigate={onNavigate} defaultOpen
        />

        {/* B: Member */}
        <Section
          title="B · 参保人档案"
          items={[
            { id: 'member-list',    label: '参保人列表',   icon: Users },
            { id: 'member-profile', label: '健康档案详情', icon: UserSquare2 },
            { id: 'member-family',  label: '家庭单元管理', icon: Handshake },
            { id: 'hgi-index',      label: 'HGI 指数管理', icon: Star },
          ]}
          activePage={activePage} onNavigate={onNavigate}
        />

        {/* C: Medical */}
        <Section
          title="C · 医疗服务管理"
          badge="已上线" badgeColor="bg-emerald-600"
          items={[
            { id: 'med-contracts',  label: '签约台账',   icon: FileText },
            { id: 'med-chronic',    label: '慢病名册',   icon: Activity },
            { id: 'med-workorders', label: '医疗工单',   icon: ClipboardList },
            { id: 'med-caregap',    label: 'Care Gap',   icon: AlertCircle },
            { id: 'med-monitoring', label: '履约监控',   icon: BarChart2 },
            { id: 'med-kpi',        label: 'KPI 绩效',   icon: BarChart },
            { id: 'med-rules',      label: '医疗规则',   icon: Settings },
          ]}
          activePage={activePage} onNavigate={onNavigate}
        />

        {/* D: LTC */}
        <Section
          title="D · 长护业务管理"
          items={[
            { id: 'ltc-applications', label: '申请单管理', icon: ClipboardCheck },
            { id: 'ltc-assessment',   label: '评估管理',   icon: Stethoscope },
            { id: 'ltc-workorders',   label: '服务工单',   icon: ClipboardList },
            { id: 'ltc-caregivers',   label: '照护师管理', icon: HeartPulse },
            { id: 'ltc-compliance',   label: '履约核验',   icon: CheckSquare },
            { id: 'ltc-settlement',   label: '结算与支付', icon: Wallet },
          ]}
          activePage={activePage} onNavigate={onNavigate}
        />

        {/* E: Insurance */}
        <Section
          title="E · 商业健康险服务"
          items={[
            { id: 'ins-assessment', label: '参保人保障评估', icon: Shield },
            { id: 'ins-products',   label: '产品匹配推荐',   icon: Package },
          ]}
          activePage={activePage} onNavigate={onNavigate}
        />

        {/* F: Finance */}
        <Section
          title="F · 财务与结算"
          items={[
            { id: 'fin-budget',      label: '预算管理', icon: Wallet },
            { id: 'fin-costs',       label: '费用台账', icon: BarChart2 },
            { id: 'fin-settlement',  label: '结算批次', icon: ClipboardCheck },
            { id: 'fin-performance', label: '绩效发放', icon: Star },
          ]}
          activePage={activePage} onNavigate={onNavigate}
        />

        {/* G: Reports */}
        <Section
          title="G · 数据与报表"
          items={[
            { id: 'report-ops',             label: '运营报表', icon: BarChart },
            { id: 'report-quality',          label: '质控报表', icon: CheckSquare },
            { id: 'report-reconciliation',   label: '对账报表', icon: FileText },
          ]}
          activePage={activePage} onNavigate={onNavigate}
        />

        {/* H: Rules */}
        <Section
          title="H · 项目规则配置"
          items={[
            { id: 'rule-hgi',             label: 'HGI 评分体系',  icon: Star },
            { id: 'rule-population',      label: '人群标签库',    icon: Tags },
            { id: 'rule-tasks',           label: '健康任务库',    icon: CheckSquare },
            { id: 'rule-recommendations', label: '服务推荐规则',  icon: BookOpen },
            { id: 'rule-medical',         label: '医疗规则配置',  icon: Settings },
            { id: 'rule-project',         label: '项目参数配置',  icon: SlidersHorizontal },
          ]}
          activePage={activePage} onNavigate={onNavigate}
        />

        {/* Platform */}
        <Section
          title="平台基础配置"
          badge="超管" badgeColor="bg-slate-600"
          items={[
            { id: 'platform-insurance', label: '保险产品库',   icon: Shield },
            { id: 'platform-service',   label: '服务产品库',   icon: Package },
            { id: 'platform-hardware',  label: '硬件设备管理', icon: Cpu },
            { id: 'platform-cities',    label: '多城市配置',   icon: MapPin },
            { id: 'platform-roles',     label: '角色与权限',   icon: Lock },
          ]}
          activePage={activePage} onNavigate={onNavigate}
        />
      </nav>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-slate-700 shrink-0">
        <div className={`flex items-center gap-1.5 text-[10px] font-bold ${apiConnected ? 'text-emerald-400' : 'text-slate-500'}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${apiConnected ? 'bg-emerald-400' : 'bg-slate-500'}`} />
          {apiConnected === null ? '连接中...' : apiConnected ? 'API 已连接' : '演示模式'}
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
```

### Step 2: 在 api.ts 末尾追加新类型与 mock 数据

```typescript
// ── Phase 2-4 新增类型 ───────────────────────────────────────────────────────

// B: 参保人档案
export interface Member {
  memberId: string;
  name: string;
  gender: string;
  age: number;
  idMasked: string;
  phoneMasked: string;
  insuranceType: string;       // '城镇职工' | '城乡居民'
  hgiScore: number;
  hgiLevel: 'A' | 'B' | 'C' | 'D';
  riskColor: 'RED' | 'YELLOW' | 'BLUE';
  chronicTags: string[];
  familyUnitId: string;
  lastServiceDate: string | null;
  contractStatus: string;
}

export interface FamilyUnit {
  unitId: string;
  primaryMember: string;
  memberCount: number;
  members: { memberId: string; name: string; relation: string; age: number }[];
  hgiAvg: number;
  coverageProducts: string[];
}

export interface HgiIndexRecord {
  memberId: string;
  memberName: string;
  hgiScore: number;
  hgiLevel: 'A' | 'B' | 'C' | 'D';
  hScoreHealth: number;
  gScoreEngagement: number;
  iScoreInsurance: number;
  trend: 'UP' | 'DOWN' | 'FLAT';
  lastUpdated: string;
}

// D: 长护业务
export interface LtcApplication {
  appId: string;
  applicantName: string;
  age: number;
  applyDate: string;
  status: 'PENDING' | 'REVIEWING' | 'APPROVED' | 'REJECTED' | 'CLOSED';
  assessmentLevel: string | null;
  teamName: string | null;
  slaRemaining: number;         // hours
  urgency: 'NORMAL' | 'URGENT';
}

export interface LtcCaregiver {
  caregiverId: string;
  name: string;
  gender: string;
  certLevel: string;
  teamName: string;
  activeOrders: number;
  completionRate: number;
  avgRating: number;
  status: 'AVAILABLE' | 'BUSY' | 'OFF';
}

export interface LtcSettlementBatch {
  batchId: string;
  period: string;
  totalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  status: 'DRAFT' | 'REVIEWING' | 'APPROVED' | 'PAID';
  orderCount: number;
}

// E: 商业健康险
export interface InsuranceAssessment {
  memberId: string;
  memberName: string;
  age: number;
  chronicTags: string[];
  currentProducts: string[];
  coverageGap: string[];
  gapScore: number;             // 0-100, higher = bigger gap
  recommendedAction: string;
}

export interface InsuranceProduct {
  productId: string;
  productName: string;
  insurer: string;
  category: string;             // '重疾险' | '医疗险' | '护理险' | '意外险'
  targetAge: string;
  monthlyPremium: number;
  coverage: string;
  matchScore: number;
  activeUsers: number;
}

// F: 财务
export interface BudgetPool {
  poolId: string;
  poolName: string;
  poolType: 'CAPITATION' | 'OUTPATIENT' | 'LTC' | 'PERFORMANCE';
  totalAmount: number;
  allocatedAmount: number;
  spentAmount: number;
  frozenAmount: number;
  period: string;
}

export interface CostRecord {
  recordId: string;
  category: string;
  subcategory: string;
  teamName: string;
  amount: number;
  date: string;
  status: 'NORMAL' | 'ANOMALY';
}

// G: 报表
export interface ReportSummary {
  reportId: string;
  title: string;
  period: string;
  generatedAt: string;
  status: 'READY' | 'GENERATING';
  downloadUrl: string | null;
}

// H: 规则
export interface PopulationTag {
  tagId: string;
  tagName: string;
  tagCategory: string;          // '慢病' | '风险' | '行为' | '人口学'
  criteria: string;
  memberCount: number;
  active: boolean;
}

export interface HealthTask {
  taskId: string;
  taskName: string;
  category: string;             // '运动' | '饮食' | '监测' | '复诊' | '用药'
  points: number;
  frequency: string;
  targetTags: string[];
  active: boolean;
  completionRate: number;
}

// ── Mock Data ────────────────────────────────────────────────────────────────

const MOCK_MEMBERS: Member[] = [
  { memberId: 'M001', name: '李建国', gender: '男', age: 67, idMasked: '310***1234', phoneMasked: '138***8888', insuranceType: '城镇职工', hgiScore: 52, hgiLevel: 'C', riskColor: 'RED', chronicTags: ['HTN','DM'], familyUnitId: 'F001', lastServiceDate: '2026-02-10', contractStatus: 'ACTIVE' },
  { memberId: 'M002', name: '王秀英', gender: '女', age: 72, idMasked: '310***5678', phoneMasked: '139***9999', insuranceType: '城镇职工', hgiScore: 68, hgiLevel: 'B', riskColor: 'YELLOW', chronicTags: ['HTN'], familyUnitId: 'F001', lastServiceDate: '2026-01-20', contractStatus: 'ACTIVE' },
  { memberId: 'M003', name: '陈大明', gender: '男', age: 55, idMasked: '310***9012', phoneMasked: '136***7777', insuranceType: '城乡居民', hgiScore: 74, hgiLevel: 'B', riskColor: 'YELLOW', chronicTags: ['DM'], familyUnitId: 'F002', lastServiceDate: '2026-02-01', contractStatus: 'ACTIVE' },
  { memberId: 'M004', name: '赵美丽', gender: '女', age: 45, idMasked: '310***3456', phoneMasked: '137***6666', insuranceType: '城镇职工', hgiScore: 88, hgiLevel: 'A', riskColor: 'BLUE', chronicTags: [], familyUnitId: 'F002', lastServiceDate: '2026-02-20', contractStatus: 'ACTIVE' },
  { memberId: 'M005', name: '张国强', gender: '男', age: 63, idMasked: '310***7890', phoneMasked: '135***5555', insuranceType: '城乡居民', hgiScore: 41, hgiLevel: 'D', riskColor: 'RED', chronicTags: ['HTN','DM','COPD'], familyUnitId: 'F003', lastServiceDate: '2025-12-15', contractStatus: 'ACTIVE' },
  { memberId: 'M006', name: '刘明华', gender: '男', age: 58, idMasked: '310***2345', phoneMasked: '138***4444', insuranceType: '城镇职工', hgiScore: 61, hgiLevel: 'C', riskColor: 'YELLOW', chronicTags: ['HTN'], familyUnitId: 'F003', lastServiceDate: '2026-02-15', contractStatus: 'ACTIVE' },
];

const MOCK_HGI_INDEX: HgiIndexRecord[] = [
  { memberId: 'M001', memberName: '李建国', hgiScore: 52, hgiLevel: 'C', hScoreHealth: 38, gScoreEngagement: 61, iScoreInsurance: 70, trend: 'DOWN', lastUpdated: '2026-02-28' },
  { memberId: 'M002', memberName: '王秀英', hgiScore: 68, hgiLevel: 'B', hScoreHealth: 62, gScoreEngagement: 74, iScoreInsurance: 68, trend: 'UP',   lastUpdated: '2026-02-28' },
  { memberId: 'M003', memberName: '陈大明', hgiScore: 74, hgiLevel: 'B', hScoreHealth: 70, gScoreEngagement: 78, iScoreInsurance: 75, trend: 'FLAT', lastUpdated: '2026-02-28' },
  { memberId: 'M004', memberName: '赵美丽', hgiScore: 88, hgiLevel: 'A', hScoreHealth: 91, gScoreEngagement: 85, iScoreInsurance: 88, trend: 'UP',   lastUpdated: '2026-02-28' },
  { memberId: 'M005', memberName: '张国强', hgiScore: 41, hgiLevel: 'D', hScoreHealth: 28, gScoreEngagement: 45, iScoreInsurance: 62, trend: 'DOWN', lastUpdated: '2026-02-28' },
];

const MOCK_LTC_APPLICATIONS: LtcApplication[] = [
  { appId: 'LA2026001', applicantName: '李建国', age: 67, applyDate: '2026-02-20', status: 'REVIEWING', assessmentLevel: null, teamName: null, slaRemaining: 18, urgency: 'NORMAL' },
  { appId: 'LA2026002', applicantName: '钱老太', age: 83, applyDate: '2026-02-25', status: 'PENDING', assessmentLevel: null, teamName: null, slaRemaining: 6, urgency: 'URGENT' },
  { appId: 'LA2026003', applicantName: '孙大爷', age: 78, applyDate: '2026-02-10', status: 'APPROVED', assessmentLevel: '重度', teamName: '和平里照护团队', slaRemaining: 0, urgency: 'NORMAL' },
  { appId: 'LA2026004', applicantName: '周阿姨', age: 71, applyDate: '2026-01-28', status: 'REJECTED', assessmentLevel: null, teamName: null, slaRemaining: 0, urgency: 'NORMAL' },
];

const MOCK_LTC_CAREGIVERS: LtcCaregiver[] = [
  { caregiverId: 'CG001', name: '陈照护师', gender: '女', certLevel: '初级', teamName: '和平里照护团队', activeOrders: 3, completionRate: 94, avgRating: 4.8, status: 'BUSY' },
  { caregiverId: 'CG002', name: '林照护师', gender: '女', certLevel: '中级', teamName: '和平里照护团队', activeOrders: 2, completionRate: 97, avgRating: 4.9, status: 'BUSY' },
  { caregiverId: 'CG003', name: '王照护师', gender: '男', certLevel: '初级', teamName: '控江路照护团队', activeOrders: 0, completionRate: 88, avgRating: 4.5, status: 'AVAILABLE' },
  { caregiverId: 'CG004', name: '张照护师', gender: '女', certLevel: '高级', teamName: '控江路照护团队', activeOrders: 4, completionRate: 99, avgRating: 5.0, status: 'BUSY' },
];

const MOCK_LTC_SETTLEMENTS: LtcSettlementBatch[] = [
  { batchId: 'SB2026-02', period: '2026年2月', totalAmount: 285600, paidAmount: 0, pendingAmount: 285600, status: 'DRAFT', orderCount: 238 },
  { batchId: 'SB2026-01', period: '2026年1月', totalAmount: 271400, paidAmount: 271400, pendingAmount: 0, status: 'PAID', orderCount: 226 },
  { batchId: 'SB2025-12', period: '2025年12月', totalAmount: 268900, paidAmount: 268900, pendingAmount: 0, status: 'PAID', orderCount: 221 },
];

const MOCK_INS_ASSESSMENTS: InsuranceAssessment[] = [
  { memberId: 'M001', memberName: '李建国', age: 67, chronicTags: ['HTN','DM'], currentProducts: ['城镇职工医保'], coverageGap: ['护理险','重疾险'], gapScore: 78, recommendedAction: '重点推荐护理险，DM+HTN并发风险高' },
  { memberId: 'M002', memberName: '王秀英', age: 72, chronicTags: ['HTN'], currentProducts: ['城镇职工医保','商业医疗险'], coverageGap: ['护理险'], gapScore: 45, recommendedAction: '补充护理险保障，年龄进入高护理风险区间' },
  { memberId: 'M004', memberName: '赵美丽', age: 45, chronicTags: [], currentProducts: ['城镇职工医保','重疾险'], coverageGap: [], gapScore: 12, recommendedAction: '保障较完善，可考虑补充意外险' },
];

const MOCK_INS_PRODUCTS: InsuranceProduct[] = [
  { productId: 'IP001', productName: '泰康护理宝', insurer: '泰康人寿', category: '护理险', targetAge: '50-75岁', monthlyPremium: 380, coverage: '长护日额300元', matchScore: 95, activeUsers: 1240 },
  { productId: 'IP002', productName: '平安重疾守护', insurer: '平安人寿', category: '重疾险', targetAge: '30-60岁', monthlyPremium: 520, coverage: '确诊赔付50万', matchScore: 82, activeUsers: 3560 },
  { productId: 'IP003', productName: '国寿康惠保', insurer: '中国人寿', category: '医疗险', targetAge: '全年龄', monthlyPremium: 150, coverage: '住院费用100%报销', matchScore: 76, activeUsers: 8920 },
];

const MOCK_BUDGET_POOLS: BudgetPool[] = [
  { poolId: 'BP001', poolName: '门诊统筹预算', poolType: 'OUTPATIENT', totalAmount: 3600000, allocatedAmount: 3200000, spentAmount: 2890000, frozenAmount: 120000, period: '2026年' },
  { poolId: 'BP002', poolName: '人头费预算（签约）', poolType: 'CAPITATION', totalAmount: 1800000, allocatedAmount: 1800000, spentAmount: 1240000, frozenAmount: 0, period: '2026年' },
  { poolId: 'BP003', poolName: '长护保险基金', poolType: 'LTC', totalAmount: 5200000, allocatedAmount: 4800000, spentAmount: 3412000, frozenAmount: 280000, period: '2026年' },
  { poolId: 'BP004', poolName: '绩效奖励池', poolType: 'PERFORMANCE', totalAmount: 800000, allocatedAmount: 600000, spentAmount: 280000, frozenAmount: 0, period: '2026年' },
];

const MOCK_POPULATION_TAGS: PopulationTag[] = [
  { tagId: 'T001', tagName: '高血压患者', tagCategory: '慢病', criteria: '诊断含HTN', memberCount: 312, active: true },
  { tagId: 'T002', tagName: '糖尿病患者', tagCategory: '慢病', criteria: '诊断含DM', memberCount: 287, active: true },
  { tagId: 'T003', tagName: '高风险人群', tagCategory: '风险', criteria: 'HGI<50 OR 红色风险', memberCount: 89, active: true },
  { tagId: 'T004', tagName: '活跃用户', tagCategory: '行为', criteria: '近30天登录≥5次', memberCount: 1245, active: true },
  { tagId: 'T005', tagName: '65岁以上老年', tagCategory: '人口学', criteria: 'age>=65', memberCount: 523, active: true },
  { tagId: 'T006', tagName: '护理险待核定', tagCategory: '风险', criteria: '长护申请状态=PENDING', memberCount: 34, active: true },
];

const MOCK_HEALTH_TASKS: HealthTask[] = [
  { taskId: 'HT001', taskName: '每日血压记录', category: '监测', points: 10, frequency: '每日', targetTags: ['高血压患者'], active: true, completionRate: 68 },
  { taskId: 'HT002', taskName: '每日血糖记录', category: '监测', points: 10, frequency: '每日', targetTags: ['糖尿病患者'], active: true, completionRate: 61 },
  { taskId: 'HT003', taskName: '每日步数达标（6000步）', category: '运动', points: 15, frequency: '每日', targetTags: [], active: true, completionRate: 73 },
  { taskId: 'HT004', taskName: '季度慢病随访完成', category: '复诊', points: 50, frequency: '季度', targetTags: ['高血压患者','糖尿病患者'], active: true, completionRate: 54 },
  { taskId: 'HT005', taskName: '健康宣教视频观看', category: '饮食', points: 5, frequency: '每周', targetTags: [], active: true, completionRate: 82 },
];

// ── API 函数 ───────────────────────────────────────────────────────────────

export const getMembers = (): Promise<Member[]> =>
  req<Member[]>('/admin/members').catch(() => MOCK_MEMBERS);

export const getHgiIndex = (): Promise<HgiIndexRecord[]> =>
  req<HgiIndexRecord[]>('/admin/members/hgi-index').catch(() => MOCK_HGI_INDEX);

export const getFamilyUnits = (): Promise<FamilyUnit[]> =>
  req<FamilyUnit[]>('/admin/members/families').catch(() => []);

export const getLtcApplications = (): Promise<LtcApplication[]> =>
  req<LtcApplication[]>('/admin/ltc/applications').catch(() => MOCK_LTC_APPLICATIONS);

export const getLtcCaregivers = (): Promise<LtcCaregiver[]> =>
  req<LtcCaregiver[]>('/admin/ltc/caregivers').catch(() => MOCK_LTC_CAREGIVERS);

export const getLtcSettlements = (): Promise<LtcSettlementBatch[]> =>
  req<LtcSettlementBatch[]>('/admin/ltc/settlements').catch(() => MOCK_LTC_SETTLEMENTS);

export const getInsuranceAssessments = (): Promise<InsuranceAssessment[]> =>
  req<InsuranceAssessment[]>('/admin/insurance/assessments').catch(() => MOCK_INS_ASSESSMENTS);

export const getInsuranceProducts = (): Promise<InsuranceProduct[]> =>
  req<InsuranceProduct[]>('/admin/insurance/products').catch(() => MOCK_INS_PRODUCTS);

export const getBudgetPools = (): Promise<BudgetPool[]> =>
  req<BudgetPool[]>('/admin/finance/budgets').catch(() => MOCK_BUDGET_POOLS);

export const getPopulationTags = (): Promise<PopulationTag[]> =>
  req<PopulationTag[]>('/admin/rules/population-tags').catch(() => MOCK_POPULATION_TAGS);

export const getHealthTasks = (): Promise<HealthTask[]> =>
  req<HealthTask[]>('/admin/rules/health-tasks').catch(() => MOCK_HEALTH_TASKS);
```

### Step 3: 更新 App.tsx — 追加 25 个新页面导入和路由

读取当前 App.tsx，在现有导入后追加（保留所有已有导入和路由不变）：

**新增 import（追加在现有 import 末尾）：**
```tsx
import Overview         from './pages/Overview';
import MemberList       from './pages/MemberList';
import MemberProfile    from './pages/MemberProfile';
import MemberFamily     from './pages/MemberFamily';
import HgiIndex         from './pages/HgiIndex';
import LtcApplications  from './pages/LtcApplications';
import LtcAssessment    from './pages/LtcAssessment';
import LtcWorkOrders    from './pages/LtcWorkOrders';
import LtcCaregivers    from './pages/LtcCaregivers';
import LtcCompliance    from './pages/LtcCompliance';
import LtcSettlement    from './pages/LtcSettlement';
import InsAssessment    from './pages/InsAssessment';
import InsProducts      from './pages/InsProducts';
import FinBudget        from './pages/FinBudget';
import FinCosts         from './pages/FinCosts';
import FinSettlement    from './pages/FinSettlement';
import FinPerformance   from './pages/FinPerformance';
import ReportOps        from './pages/ReportOps';
import ReportQuality    from './pages/ReportQuality';
import ReportReconciliation from './pages/ReportReconciliation';
import RuleHgi          from './pages/RuleHgi';
import RulePopulation   from './pages/RulePopulation';
import RuleTasks        from './pages/RuleTasks';
import RuleRecommendations from './pages/RuleRecommendations';
import RuleProject      from './pages/RuleProject';
import GlobalWorkspace  from './pages/GlobalWorkspace';
import ProjectMgmt      from './pages/ProjectMgmt';
import PlatformInsurance from './pages/PlatformInsurance';
import PlatformService  from './pages/PlatformService';
import PlatformHardware from './pages/PlatformHardware';
import PlatformCities   from './pages/PlatformCities';
import PlatformRoles    from './pages/PlatformRoles';
```

**新增路由（追加在 `<main>` 中现有路由末尾）：**
```tsx
{page === 'global-workspace'      && <GlobalWorkspace />}
{page === 'project-mgmt'          && <ProjectMgmt />}
{page === 'overview'              && <Overview />}
{page === 'member-list'           && <MemberList />}
{page === 'member-profile'        && <MemberProfile />}
{page === 'member-family'         && <MemberFamily />}
{page === 'hgi-index'             && <HgiIndex />}
{page === 'ltc-applications'      && <LtcApplications />}
{page === 'ltc-assessment'        && <LtcAssessment />}
{page === 'ltc-workorders'        && <LtcWorkOrders />}
{page === 'ltc-caregivers'        && <LtcCaregivers />}
{page === 'ltc-compliance'        && <LtcCompliance />}
{page === 'ltc-settlement'        && <LtcSettlement />}
{page === 'ins-assessment'        && <InsAssessment />}
{page === 'ins-products'          && <InsProducts />}
{page === 'fin-budget'            && <FinBudget />}
{page === 'fin-costs'             && <FinCosts />}
{page === 'fin-settlement'        && <FinSettlement />}
{page === 'fin-performance'       && <FinPerformance />}
{page === 'report-ops'            && <ReportOps />}
{page === 'report-quality'        && <ReportQuality />}
{page === 'report-reconciliation' && <ReportReconciliation />}
{page === 'rule-hgi'              && <RuleHgi />}
{page === 'rule-population'       && <RulePopulation />}
{page === 'rule-tasks'            && <RuleTasks />}
{page === 'rule-recommendations'  && <RuleRecommendations />}
{page === 'rule-project'          && <RuleProject />}
{page === 'platform-insurance'    && <PlatformInsurance />}
{page === 'platform-service'      && <PlatformService />}
{page === 'platform-hardware'     && <PlatformHardware />}
{page === 'platform-cities'       && <PlatformCities />}
{page === 'platform-roles'        && <PlatformRoles />}
```

### Step 4: 更新 TopBar.tsx — 追加新 PAGE_META 条目

```typescript
// 在 PAGE_META 对象中追加（保留所有现有条目）：
'global-workspace':      { title: '跨项目工作台',     desc: '全局视角：各项目运营快照与预警汇总' },
'project-mgmt':          { title: '项目管理中心',     desc: '创建/复制项目，管理项目成员与权限' },
'overview':              { title: '项目概览',         desc: '综合驾驶舱：医保/卫健/保司多视角数据总览' },
'member-list':           { title: '参保人列表',       desc: '所有参保人基础信息、风险等级与服务状态' },
'member-profile':        { title: '健康档案详情',     desc: '参保人全维度连续性健康档案' },
'member-family':         { title: '家庭单元管理',     desc: '家庭成员关联关系与联合保障分析' },
'hgi-index':             { title: 'HGI 指数管理',    desc: 'H/G/I 三维度指数计算、趋势与干预建议' },
'ltc-applications':      { title: '申请单管理',       desc: '长护保险申请受理、评估分派与状态跟踪' },
'ltc-assessment':        { title: '评估管理',         desc: '失能评估任务分派、评估表单与审核复核' },
'ltc-workorders':        { title: '服务工单',         desc: '长护服务工单派单、履约记录与质控' },
'ltc-caregivers':        { title: '照护师管理',       desc: '照护师档案、认证等级、绩效与排班' },
'ltc-compliance':        { title: '履约核验',         desc: 'GPS打卡、服务照片、签收确认核验' },
'ltc-settlement':        { title: '结算与支付',       desc: '长护服务费用结算批次、审核与发放' },
'ins-assessment':        { title: '参保人保障评估',   desc: '保障缺口分析与个性化保障建议' },
'ins-products':          { title: '产品匹配推荐',     desc: '商业健康险产品库与智能匹配推荐' },
'fin-budget':            { title: '预算管理',         desc: '门诊统筹/人头费/长护基金预算分配与执行监控' },
'fin-costs':             { title: '费用台账',         desc: '各类医疗与照护费用明细记录与异常预警' },
'fin-settlement':        { title: '结算批次',         desc: '服务结算批次管理与审核' },
'fin-performance':       { title: '绩效发放',         desc: 'KPI联动绩效核算、申诉处理与发放记录' },
'report-ops':            { title: '运营报表',         desc: '服务量、覆盖率、完成率等运营核心指标报表' },
'report-quality':        { title: '质控报表',         desc: '质控抽检、规则命中、整改追踪报表' },
'report-reconciliation': { title: '对账报表',         desc: '医保对账、保司对账与差异核查' },
'rule-hgi':              { title: 'HGI 评分体系',    desc: 'H/G/I三维权重配置与评分规则管理' },
'rule-population':       { title: '人群标签库',       desc: '标签定义、适用条件与覆盖人群统计' },
'rule-tasks':            { title: '健康任务库',       desc: '任务定义、积分规则与完成率分析' },
'rule-recommendations':  { title: '服务推荐规则',     desc: '场景化服务推荐规则配置与 A/B 测试' },
'rule-medical':          { title: '医疗规则配置',     desc: 'Care Gap 规则、KPI 口径与 SOP 模板管理' },
'rule-project':          { title: '项目参数配置',     desc: '城市/机构/网格划分、服务边界与阈值参数' },
'platform-insurance':    { title: '保险产品库',       desc: '全平台保险产品基础信息维护' },
'platform-service':      { title: '服务产品库',       desc: '全平台服务产品定义、定价与上下架管理' },
'platform-hardware':     { title: '硬件设备管理',     desc: '智能设备型号、绑定状态与固件版本管理' },
'platform-cities':       { title: '多城市配置',       desc: '城市/区县配置、项目模板与参数继承管理' },
'platform-roles':        { title: '角色与权限',       desc: '全平台角色定义、权限矩阵与用户分配' },
// 兼容旧 PageId（原有条目保留不变）
```

### Step 5: 创建所有占位页面（32 个文件）

在 `admin-frontend/src/pages/` 目录下为每个新页面创建最小占位文件，格式统一：
```tsx
import React from 'react';
const XxxPage: React.FC = () => <div className="p-6 text-gray-400 text-sm">XXX — 开发中...</div>;
export default XxxPage;
```

需要创建的文件列表：
Overview.tsx, MemberList.tsx, MemberProfile.tsx, MemberFamily.tsx, HgiIndex.tsx,
LtcApplications.tsx, LtcAssessment.tsx, LtcWorkOrders.tsx, LtcCaregivers.tsx, LtcCompliance.tsx, LtcSettlement.tsx,
InsAssessment.tsx, InsProducts.tsx,
FinBudget.tsx, FinCosts.tsx, FinSettlement.tsx, FinPerformance.tsx,
ReportOps.tsx, ReportQuality.tsx, ReportReconciliation.tsx,
RuleHgi.tsx, RulePopulation.tsx, RuleTasks.tsx, RuleRecommendations.tsx, RuleProject.tsx,
GlobalWorkspace.tsx, ProjectMgmt.tsx,
PlatformInsurance.tsx, PlatformService.tsx, PlatformHardware.tsx, PlatformCities.tsx, PlatformRoles.tsx

### Step 6: 验证编译

```bash
cd /Users/qq.huang/GRYBY/admin-frontend && npx tsc --noEmit 2>&1
```

期望：零错误零警告。

---

## Task 1: Module A — 综合驾驶舱 Overview（4-Tab）

**Agent 负责文件：** `admin-frontend/src/pages/Overview.tsx`

### 实现规格

4个 Tab（综合运营 / 医保监管 / 卫健机构 / 保司视角），默认显示综合运营。

**综合运营 Tab：**
- 8个KPI卡：今日工单完成率、签约人数、Care Gap关闭率、长护申请待办、预算执行率、照护师在岗率、HGI平均指数、满意度
- 折线图（近30天工单趋势，复用 `getTrend`）
- 柱状图（各团队完成率分布，复用 `getDoctorList`）

**医保监管 Tab：**
- 门诊统筹执行进度（进度条）
- 人头费执行情况
- 服务质控通过率
- 转诊闭环率

**卫健/机构 Tab：**
- 签约覆盖率
- 慢病管理达标率（HTN/DM）
- Care Gap整体关闭率
- 随访覆盖率

**保司视角 Tab：**
- HGI指数分布（A/B/C/D级人数）
- 高风险人群占比
- 参保人健康改善趋势
- 商业险覆盖缺口人数

所有数据复用现有 `getOverview()`、`getTrend()`、`getDoctorList()`、`getMedKpi()`、`getBudgetPools()`、`getMembers()` API，各 Tab 对应数据 lazy 加载。

---

## Task 2: Module B — 参保人档案中心（4 页）

**Agent 负责文件：**
- `admin-frontend/src/pages/MemberList.tsx`
- `admin-frontend/src/pages/MemberProfile.tsx`
- `admin-frontend/src/pages/MemberFamily.tsx`
- `admin-frontend/src/pages/HgiIndex.tsx`

### MemberList.tsx 规格

列表 + 搜索 + 筛选（风险颜色/保险类型/慢病标签/HGI等级）。

**统计卡（4个）：** 总人数 / 高风险(RED) / 慢病患者 / HGI-D级预警

**表格字段：** 姓名/性别/年龄 | 保险类型 | HGI指数(带等级徽章) | 风险颜色 | 慢病标签 | 最近服务日期 | 签约状态 | 操作（查看档案/生成工单）

### MemberProfile.tsx 规格

单人完整健康档案视图（假设 URL param = memberId，用 mock 展示第一条数据）。

**分区：**
- 基础信息卡（照片占位 + 基本信息）
- HGI 指数卡（H/G/I三维雷达图 + 历史趋势）
- 慢病档案（诊断/用药/关键指标时序）
- Care Gap 面板（应做/逾期/已关闭）
- 服务记录时间轴（最近5条工单）
- 保险保障分析（现有保险 + 缺口提示）

### MemberFamily.tsx 规格

家庭单元列表（每个 FamilyUnit 展开显示成员）。

**表格：** 家庭ID | 主要成员 | 成员数 | HGI均值 | 保障覆盖 | 操作

### HgiIndex.tsx 规格

HGI指数管理台账。

**统计卡：** A级人数 / B级人数 / C级人数 / D级人数（红色警示）

**表格：** 姓名 | HGI总分(带等级色) | H分(健康) | G分(参与度) | I分(保险) | 趋势箭头 | 更新日期

**底部：** H/G/I 三维权重说明卡片

---

## Task 3: Module D — 长护业务管理中心（6 页）

**Agent 负责文件：**
- `admin-frontend/src/pages/LtcApplications.tsx`
- `admin-frontend/src/pages/LtcAssessment.tsx`
- `admin-frontend/src/pages/LtcWorkOrders.tsx`
- `admin-frontend/src/pages/LtcCaregivers.tsx`
- `admin-frontend/src/pages/LtcCompliance.tsx`
- `admin-frontend/src/pages/LtcSettlement.tsx`

### LtcApplications.tsx 规格

参考医疗侧 MedContracts 模式，使用 `getLtcApplications()`。

**状态徽章：** PENDING(待受理)/REVIEWING(评估中)/APPROVED(已批准)/REJECTED(已驳回)/CLOSED(已关闭)

**表格：** 申请ID | 申请人 | 年龄 | 申请日期 | 紧急度 | 状态 | SLA剩余时间（红色预警<12h）| 操作（受理/分派/驳回）

### LtcAssessment.tsx 规格

评估任务管理。Mock 数据内联（无需新 API）：4条评估任务，状态含：待评估/评估中/待审核/已通过。

**字段：** 任务ID | 申请人 | 评估类型 | 指派评估师 | 预约时间 | 状态 | 评估结论(失能等级) | 操作

### LtcWorkOrders.tsx 规格

复用 MedWorkOrders 的 UI 模式，工单类型改为长护服务类型。Mock 数据内联（5条工单）。

**工单类型：** 入户生活照护 / 入户基础护理 / 专项护理 / 康复护理

### LtcCaregivers.tsx 规格

使用 `getLtcCaregivers()`。

**状态徽章：** AVAILABLE(空闲)/BUSY(服务中)/OFF(休息)

**表格：** 照护师 | 性别 | 认证级别 | 所属团队 | 在办工单数 | 完成率(进度条) | 评分(★) | 状态 | 操作

### LtcCompliance.tsx 规格

履约核验看板。Mock 数据内联（最近5条需核验工单）。

**字段：** 工单ID | 照护师 | 服务对象 | 服务类型 | GPS状态（已打卡/异常）| 签收状态 | 照片数量 | 操作（通过/驳回）

### LtcSettlement.tsx 规格

使用 `getLtcSettlements()`。

**批次卡片（非表格，卡片列表）：** 批次ID | 结算周期 | 工单数 | 总金额 | 已付/待付 | 状态（Draft/Reviewing/Approved/Paid）| 操作按钮

---

## Task 4: Module E — 商业健康险服务中心（2 页）

**Agent 负责文件：**
- `admin-frontend/src/pages/InsAssessment.tsx`
- `admin-frontend/src/pages/InsProducts.tsx`

### InsAssessment.tsx 规格

使用 `getInsuranceAssessments()`。

**顶部指标卡（3个）：** 总评估人数 / 有保障缺口人数 / 高缺口(gapScore≥70)人数

**表格：** 姓名 | 年龄 | 慢病标签 | 现有保障 | 保障缺口（红色徽章列表）| 缺口评分（进度条）| 建议行动 | 操作（推荐产品）

### InsProducts.tsx 规格

使用 `getInsuranceProducts()`。

**按 category 的 Tab 筛选：** 全部 / 重疾险 / 医疗险 / 护理险 / 意外险

**产品卡片（grid 3列）：** 产品名 | 保司 | 月保费 | 适用年龄 | 保障内容 | 匹配评分(★) | 在用人数 | 操作按钮

---

## Task 5: Module F — 财务与结算中心（4 页）

**Agent 负责文件：**
- `admin-frontend/src/pages/FinBudget.tsx`
- `admin-frontend/src/pages/FinCosts.tsx`
- `admin-frontend/src/pages/FinSettlement.tsx`
- `admin-frontend/src/pages/FinPerformance.tsx`

### FinBudget.tsx 规格

使用 `getBudgetPools()`。

**每个预算池卡片：**
- 池名 + 类型徽章
- 总预算 / 已分配 / 已支出 / 冻结
- 支出进度条（超80%变红）
- 预计耗尽日期

### FinCosts.tsx 规格

费用台账。Mock 数据内联（8条费用记录）。

**字段：** 记录ID | 费用类别 | 子类 | 所属团队 | 金额 | 日期 | 状态（正常/异常预警）

### FinSettlement.tsx 规格

结算批次。Mock 数据内联（3条批次，复用 LTC 结算样式）。

### FinPerformance.tsx 规格

绩效发放。Mock 数据内联（4条发放记录）。

**字段：** 发放批次 | 覆盖周期 | 发放对象（团队/个人）| 绩效基础得分 | 扣分 | 最终金额 | 状态 | 申诉入口

---

## Task 6: Module G — 数据与报表（3 页）

**Agent 负责文件：**
- `admin-frontend/src/pages/ReportOps.tsx`
- `admin-frontend/src/pages/ReportQuality.tsx`
- `admin-frontend/src/pages/ReportReconciliation.tsx`

### 通用规格（3页结构相同）

每页包含：
1. **可用报表列表**（卡片网格）：报表名称 | 覆盖周期 | 生成时间 | 下载按钮（disabled，显示"功能开发中"）
2. **快速筛选**：按时间周期（本月/上月/本季/上季/自定义）
3. **数据摘要**：当前筛选期的关键指标卡（3-4个）

**ReportOps 摘要：** 服务总量 / 完成率 / 新签约 / 满意度

**ReportQuality 摘要：** 质控通过率 / 驳回数 / 问题工单 / 整改完成率

**ReportReconciliation 摘要：** 对账总金额 / 差异数 / 已核实 / 待核查

---

## Task 7: Module H — 项目规则配置（5 页，rule-medical 已有）

**Agent 负责文件：**
- `admin-frontend/src/pages/RuleHgi.tsx`
- `admin-frontend/src/pages/RulePopulation.tsx`
- `admin-frontend/src/pages/RuleTasks.tsx`
- `admin-frontend/src/pages/RuleRecommendations.tsx` （替换 ServiceRulesPage.tsx 功能）
- `admin-frontend/src/pages/RuleProject.tsx`

注意：`rule-medical` → 复用已有 `MedRules.tsx`，App.tsx 中 `{page === 'rule-medical' && <MedRules />}`（Task 0 追加）

### RuleHgi.tsx 规格

HGI 评分体系配置。Mock 数据内联。

**三维权重配置卡（H/G/I）：**
- 当前权重（进度条可视化）
- 各维度下的评分项列表（可展开）
- H分：慢病控制(30%)、生命体征(20%)、体重(15%)、睡眠(10%)、心理(25%)
- G分：APP使用频率(25%)、任务完成率(35%)、随访出勤(25%)、健教参与(15%)
- I分：基础医保(30%)、商业险覆盖(40%)、保障缺口扣分(30%)

### RulePopulation.tsx 规格

使用 `getPopulationTags()`。

**标签卡片（按 category 分组）：** 标签名 | 类别 | 判定条件 | 覆盖人数 | 启用状态开关

### RuleTasks.tsx 规格

使用 `getHealthTasks()`。

**表格 + 可展开详情：** 任务名 | 类别 | 积分 | 频次 | 目标人群 | 完成率(进度条) | 状态 | 操作

### RuleRecommendations.tsx 规格

复用/整合现有 `ServiceRulesPage.tsx` 的功能（`getServiceRules()` API），无需重写，只需创建转发组件：

```tsx
import React from 'react';
import ServiceRulesPage from './ServiceRulesPage';
const RuleRecommendations: React.FC = () => <ServiceRulesPage />;
export default RuleRecommendations;
```

### RuleProject.tsx 规格

项目参数配置。Mock 数据内联。

**分区：**
- 基础参数（项目名称/城市/区县/启动日期/状态）
- 网格划分（街道/社区列表，可展开）
- 服务边界（服务人群范围、地理范围）
- 阈值参数（各种默认值，可编辑的 key-value 列表）

---

## Task 8: Platform + Global 页面（7 页）

**Agent 负责文件：**
- `admin-frontend/src/pages/GlobalWorkspace.tsx`
- `admin-frontend/src/pages/ProjectMgmt.tsx`
- `admin-frontend/src/pages/PlatformInsurance.tsx`
- `admin-frontend/src/pages/PlatformService.tsx`
- `admin-frontend/src/pages/PlatformHardware.tsx`
- `admin-frontend/src/pages/PlatformCities.tsx`
- `admin-frontend/src/pages/PlatformRoles.tsx`

### GlobalWorkspace.tsx 规格

跨项目汇总看板。

**项目卡片组（grid）：**
- 上海杨浦 / 上海浦东 / 苏州工业园 各一张卡片
- 每卡：签约人数 / 工单完成率 / 预算执行率 / 风险预警数
- 底部：汇总全局指标条

### ProjectMgmt.tsx 规格

项目管理列表。Mock 数据内联（3个项目）。

**表格：** 项目名 | 城市 | 启动日期 | 签约规模 | 项目状态 | 成员数 | 操作（进入/复制/归档）

**顶部按钮：** 新建项目 / 从模板创建

### PlatformInsurance / PlatformService / PlatformHardware 规格

产品/设备库通用列表模式（3页结构相似）：搜索 + 分类Tab + 表格（名称/供应商/状态/操作）。

### PlatformCities.tsx 规格

城市/区县层级列表。Mock 数据：3城市 × 3区县。

**树形展示（左侧城市列表 + 右侧区县详情）**。

### PlatformRoles.tsx 规格

角色权限矩阵。Mock 角色：超管/项目管理员/医疗运营/长护运营/财务/只读。

**权限矩阵表格（角色 × 模块，✓/✗ 显示）**。

---

## 验收标准

1. `npx tsc --noEmit` 零错误
2. `npm run dev` 启动正常，全部 ~40 个菜单项可点击
3. 项目切换器下拉可切换项目（名称变化）
4. 折叠/展开 Section 正常工作
5. 每个页面显示真实 mock 数据（非"开发中..."占位）
6. 所有 API 失败时 fallback mock 数据
