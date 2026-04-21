# 参保人信息中心 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 在管理端新增「参保人信息中心」模块，包含列表页（EnrolleesPage）和档案大页面（EnrolleeProfilePage，6区块+右侧粘性栏），全部使用 mock 数据。

**Architecture:** 新建 2 个页面文件 + api.ts 新增类型段落 + App.tsx/Sidebar.tsx 各增加少量路由和导航项。不修改任何现有页面。3个并发 Agent 分别负责：infra（类型+路由）、list（列表页）、profile（档案大页面）。

**Tech Stack:** React 18 + TypeScript + Tailwind CSS，图标 lucide-react，位于 `/Users/qq.huang/GRYBY/frontend/admin/`

---

## 关键文件路径参考

```
frontend/admin/
├── App.tsx                  ← 路由 switch（增加 enrollees / enrollee-profile case）
├── api.ts                   ← 新增 Enrollee* 类型 + mock 函数（追加在文件末尾）
├── components/
│   └── Sidebar.tsx          ← 侧边栏（顶部新增「参保人信息中心」组）
└── pages/
    ├── EnrolleesPage.tsx    ← 新建：列表页
    └── EnrolleeProfilePage.tsx ← 新建：档案大页面（6区块）
```

---

## Task 1: API 类型 + Mock 数据（Agent-infra 负责 1/3）

**Files:**
- Modify: `frontend/admin/api.ts`（末尾追加，不改动任何现有代码）

**Step 1: 在 api.ts 末尾追加 Enrollee 类型段落**

```typescript
// ─── Enrollee Profile (参保人信息中心) ───────────────────────────────────────

export interface EnrolleeListItem {
  personaKey: string;
  name: string;
  gender: string;
  age: number;
  insuranceType: string;
  insuranceIdMasked: string;
  teamName: string;
  doctorName: string;
  tags: string[];
  isLtcEligible: boolean;
  hgiScore: number;
  hScore: number;
  pScore: number;
  riskLevel: 'R1' | 'R2' | 'R3' | 'R4';
  serviceStatus: '在管' | '暂停' | '已终止';
  lastActivityDate: string;
}

export interface EnrolleeStatusBar {
  paymentStatus: 'clearable' | 'pending' | 'blocked';
  serviceStatus: 'active' | 'suspended' | 'terminated';
  traceStatus: 'pass' | 'warning' | 'fail';
  regulatoryAlertCount: number;
  dataQuality: 'green' | 'yellow' | 'red';
}

export interface EnrolleeCard {
  personaKey: string;
  name: string;
  gender: string;
  birthDate: string;
  idMasked: string;
  mpi: string;
  insuranceRegion: string;
  insuranceType: string;
  address: string;
  communityGrid: string;
  medicalCommunity: string;
  primaryClinic: string;
  teamName: string;
  doctorName: string;
  tags: string[];
  riskLevel: string;
  isLtcEligible: boolean;
  dataQuality: 'green' | 'yellow' | 'red';
  missingDataCount: number;
  lastUpdatedAt: string;
}

export interface EnrolleeHgiOverview {
  hgiScore: number;
  hScore: number;
  pScore: number;
  riskLevel: string;
  dataQuality: 'green' | 'yellow' | 'red';
  missingItems: number;
  trend: number[];
  trendLabels: string[];
  topDrivers: Array<{ rank: number; description: string; impact: number }>;
}

export interface JourneyEvent {
  id: string;
  stageId: 1 | 2 | 3 | 4 | 5 | 6;
  stageName: string;
  eventDate: string;
  eventType:
    | 'archive' | 'followup' | 'referral' | 'admission' | 'discharge'
    | 'lab' | 'exam' | 'medication' | 'prescription' | 'purchase'
    | 'satisfaction' | 'settlement' | 'offpath';
  summary: string;
  institution?: string;
  responsible?: string;
  hasEvidence: boolean;
  ruleAlert?: string;
  linkedSettlement?: string;
  icdCode?: string;
  catalogCode?: string;
  catalogName?: string;
  isOffPath?: boolean;
}

export interface JourneyStage {
  id: 1 | 2 | 3 | 4 | 5 | 6;
  name: string;
  eventCount: number;
  lastEventDate?: string;
  hasAlert: boolean;
}

export interface EnrolleeTask {
  id: string;
  priority: 'high' | 'medium' | 'low';
  title: string;
  deadline: string;
  owner: string;
  source: '规则' | '人工' | 'AI随访';
  stageId: 1 | 2 | 3 | 4 | 5 | 6;
  stageName: string;
  status: 'pending' | 'in_progress' | 'done';
}

export interface BudgetSummary {
  annualBudget: number;
  prepaid: number;
  prepaidRate: number;
  performanceHold: number;
  actualCost: number;
  projectedBalance: number;
  deductionPoints: Array<{ reason: string; amount: number }>;
}

export interface SettlementRecord {
  settlementId: string;
  totalCost: number;
  insurancePaid: number;
  commercialPaid: number;
  selfPay: number;
  outOfPocket: number;
  status: 'ok' | 'reversed' | 'pending';
  createdAt: string;
  fundFlow: Array<{ institution: string; amount: number }>;
}

export interface RiskAlert {
  alertId: string;
  ruleCode: string;
  level: 'warning' | 'critical';
  description: string;
  onHold: boolean;
  slaDeadline: string;
  workOrderId?: string;
}

export interface AuthRecord {
  contractId: string;
  contractStatus: 'active' | 'suspended' | 'expired';
  servicePackage: string;
  faceAuthPassed: boolean;
  faceAuthDate: string;
  authorizations: Array<{
    type: '医保数据' | '药店记录' | '体征数据' | '家医服务';
    status: 'granted' | 'partial' | 'denied';
    note?: string;
  }>;
}

export interface EnrolleeDetail {
  statusBar: EnrolleeStatusBar;
  card: EnrolleeCard;
  hgi: EnrolleeHgiOverview;
  journeyStages: JourneyStage[];
  journeyEvents: JourneyEvent[];
  tasks: EnrolleeTask[];
  budget: BudgetSummary;
  latestSettlement: SettlementRecord;
  riskAlerts: RiskAlert[];
  auth: AuthRecord;
}
```

**Step 2: 追加 mock 函数**

```typescript
// ── Mock data ──────────────────────────────────────────────────────────────

const MOCK_ENROLLEES: EnrolleeListItem[] = [
  {
    personaKey: 'li_mother',
    name: '王X英', gender: '女', age: 65,
    insuranceType: '城镇居民医保', insuranceIdMasked: '310***1961',
    teamName: '张医生家医团队', doctorName: '张X',
    tags: ['高血压', '糖尿病', '在管'],
    isLtcEligible: false,
    hgiScore: 58, hScore: 52, pScore: 41,
    riskLevel: 'R3', serviceStatus: '在管',
    lastActivityDate: '2026-03-05',
  },
  {
    personaKey: 'li_main',
    name: '李X明', gender: '男', age: 38,
    insuranceType: '城镇职工医保', insuranceIdMasked: '310***1988',
    teamName: '张医生家医团队', doctorName: '张X',
    tags: ['在管'],
    isLtcEligible: false,
    hgiScore: 78, hScore: 72, pScore: 58,
    riskLevel: 'R2', serviceStatus: '在管',
    lastActivityDate: '2026-03-01',
  },
  {
    personaKey: 'li_father',
    name: '李X国', gender: '男', age: 70,
    insuranceType: '城镇居民医保', insuranceIdMasked: '310***1956',
    teamName: '张医生家医团队', doctorName: '张X',
    tags: ['脑卒中后遗症', '中度失能', '长护在服'],
    isLtcEligible: true,
    hgiScore: 44, hScore: 38, pScore: 62,
    riskLevel: 'R4', serviceStatus: '在管',
    lastActivityDate: '2026-03-06',
  },
  {
    personaKey: 'li_child',
    name: '李X宝', gender: '男', age: 12,
    insuranceType: '城镇居民医保', insuranceIdMasked: '310***2014',
    teamName: '儿科家医团队', doctorName: '陈X',
    tags: ['在管'],
    isLtcEligible: false,
    hgiScore: 88, hScore: 91, pScore: 72,
    riskLevel: 'R1', serviceStatus: '在管',
    lastActivityDate: '2026-02-28',
  },
];

const MOCK_DETAIL: EnrolleeDetail = {
  statusBar: {
    paymentStatus: 'clearable',
    serviceStatus: 'active',
    traceStatus: 'pass',
    regulatoryAlertCount: 1,
    dataQuality: 'yellow',
  },
  card: {
    personaKey: 'li_mother',
    name: '王X英', gender: '女', birthDate: '1961-04-12',
    idMasked: '310104***1***61',
    mpi: 'HGI-0002',
    insuranceRegion: '上海市', insuranceType: '城镇居民医保',
    address: '杨浦区XX路XX弄XX号',
    communityGrid: '控江路街道第3网格',
    medicalCommunity: '杨浦区医共体',
    primaryClinic: '第三街道社区卫生服务中心',
    teamName: '张医生家医团队', doctorName: '张X',
    tags: ['高血压', '糖尿病', '在管', 'R3'],
    riskLevel: 'R3',
    isLtcEligible: false,
    dataQuality: 'yellow',
    missingDataCount: 3,
    lastUpdatedAt: '2026-03-05 12:00',
  },
  hgi: {
    hgiScore: 58, hScore: 52, pScore: 41, riskLevel: 'R3',
    dataQuality: 'yellow', missingItems: 3,
    trend: [55, 54, 57, 58],
    trendLabels: ['11月', '12月', '1月', '2月'],
    topDrivers: [
      { rank: 1, description: '血压控制不佳（近3次收缩压>145）', impact: -12 },
      { rank: 2, description: '用药依从不足', impact: -8 },
      { rank: 3, description: '保障缺口·院外用药未纳保', impact: -5 },
    ],
  },
  journeyStages: [
    { id: 1, name: '基层首诊', eventCount: 3, lastEventDate: '2026-01-15', hasAlert: false },
    { id: 2, name: '随访',     eventCount: 8, lastEventDate: '2026-02-28', hasAlert: false },
    { id: 3, name: '转诊',     eventCount: 1, lastEventDate: '2026-03-01', hasAlert: false },
    { id: 4, name: '上级诊疗', eventCount: 5, lastEventDate: '2026-03-05', hasAlert: true  },
    { id: 5, name: '回转购药', eventCount: 4, lastEventDate: '2026-03-06', hasAlert: false },
    { id: 6, name: '结算',     eventCount: 2, lastEventDate: '2026-03-06', hasAlert: false },
  ],
  journeyEvents: [
    {
      id: 'evt-012', stageId: 5, stageName: '回转购药', eventDate: '2026-03-07',
      eventType: 'followup', summary: '用药随访·依从提醒，满意度 5/5',
      responsible: 'AI随访', hasEvidence: true,
    },
    {
      id: 'evt-011', stageId: 5, stageName: '回转购药', eventDate: '2026-03-06',
      eventType: 'purchase', summary: 'H-SPD 扫码取药',
      institution: 'XX连锁大药房', hasEvidence: true,
    },
    {
      id: 'evt-010', stageId: 5, stageName: '回转购药', eventDate: '2026-03-06',
      eventType: 'prescription', summary: '处方流转 RX-2026-4471，审方 PASS',
      responsible: '王药师', hasEvidence: true,
    },
    {
      id: 'evt-009', stageId: 5, stageName: '回转购药', eventDate: '2026-03-06',
      eventType: 'archive', summary: '回转接续·家医接收出院方案',
      institution: '第三街道社区卫生服务中心', responsible: '张X', hasEvidence: true,
    },
    {
      id: 'evt-008', stageId: 4, stageName: '上级诊疗', eventDate: '2026-03-05',
      eventType: 'satisfaction', summary: '出院后回访满意度：4/5',
      responsible: 'AI随访', hasEvidence: true,
    },
    {
      id: 'evt-007', stageId: 4, stageName: '上级诊疗', eventDate: '2026-03-05',
      eventType: 'discharge', summary: '出院小结·高血压Ⅲ期，病情稳定，建议回转社区康复',
      institution: '杨浦区中心医院', responsible: '李XX',
      icdCode: 'I10', hasEvidence: true,
      linkedSettlement: 'SET-2026-991',
    },
    {
      id: 'evt-006', stageId: 4, stageName: '上级诊疗', eventDate: '2026-03-04',
      eventType: 'medication', summary: '抗菌药使用·XX，审方 PASS',
      institution: '杨浦区中心医院', responsible: '药剂师',
      hasEvidence: true, ruleAlert: 'ABX-005命中',
      catalogCode: 'J01CA04', catalogName: '阿莫西林',
    },
    {
      id: 'evt-005', stageId: 4, stageName: '上级诊疗', eventDate: '2026-03-03',
      eventType: 'exam', summary: '胸部CT，互认：是，结果：无明显异常',
      institution: '杨浦区中心医院', hasEvidence: true,
    },
    {
      id: 'evt-004', stageId: 4, stageName: '上级诊疗', eventDate: '2026-03-03',
      eventType: 'lab', summary: '血常规/肝肾功，异常 2 项',
      institution: '杨浦区中心医院', hasEvidence: true,
    },
    {
      id: 'evt-003', stageId: 4, stageName: '上级诊疗', eventDate: '2026-03-02',
      eventType: 'admission', summary: '入院记录·主诉/既往史/初步诊断',
      institution: '杨浦区中心医院', responsible: '李XX', hasEvidence: true,
    },
    {
      id: 'evt-002b', stageId: 1, stageName: '基层首诊', eventDate: '2026-02-25',
      eventType: 'offpath', summary: '自行前往三甲门诊·未经转诊',
      institution: '瑞金医院', hasEvidence: false, isOffPath: true,
    },
    {
      id: 'evt-002', stageId: 3, stageName: '转诊', eventDate: '2026-03-01',
      eventType: 'referral', summary: '转诊申请·社区→总院，高血压急症',
      institution: '第三街道社区卫生服务中心', responsible: '张X', hasEvidence: true,
    },
    {
      id: 'evt-001c', stageId: 2, stageName: '随访', eventDate: '2026-02-20',
      eventType: 'followup', summary: '血压随访·158/95 超标，已触发家医预警',
      responsible: '张X', hasEvidence: true,
    },
    {
      id: 'evt-001b', stageId: 2, stageName: '随访', eventDate: '2026-01-20',
      eventType: 'followup', summary: '定期随访·血压趋势评估，用药依从核查',
      responsible: '张X', hasEvidence: true,
    },
    {
      id: 'evt-001', stageId: 1, stageName: '基层首诊', eventDate: '2026-01-15',
      eventType: 'archive', summary: '慢病签约建档·高血压+糖尿病，制定管理方案',
      institution: '第三街道社区卫生服务中心', responsible: '张X', hasEvidence: true,
    },
    {
      id: 'evt-006b', stageId: 6, stageName: '结算', eventDate: '2026-03-06',
      eventType: 'settlement', summary: '结算单 SET-2026-991·总费用 ¥3,500',
      hasEvidence: true, linkedSettlement: 'SET-2026-991',
    },
  ],
  tasks: [
    {
      id: 'T-001', priority: 'high', title: '出院后7日随访', deadline: '2026-03-12',
      owner: '张X', source: '规则', stageId: 4, stageName: '上级诊疗', status: 'pending',
    },
    {
      id: 'T-002', priority: 'medium', title: '处方外配取药确认', deadline: '2026-03-08',
      owner: '王药师', source: '人工', stageId: 5, stageName: '回转购药', status: 'pending',
    },
    {
      id: 'T-003', priority: 'low', title: 'HbA1c 复查提醒', deadline: '2026-04-01',
      owner: 'AI随访', source: '规则', stageId: 2, stageName: '随访', status: 'pending',
    },
  ],
  budget: {
    annualBudget: 4000, prepaid: 3600, prepaidRate: 0.9,
    performanceHold: 400, actualCost: 3500, projectedBalance: 100,
    deductionPoints: [
      { reason: '随访完成率未达标', amount: -80 },
      { reason: 'Care Gap 未关闭', amount: -40 },
    ],
  },
  latestSettlement: {
    settlementId: 'SET-2026-991',
    totalCost: 3500, insurancePaid: 2800, commercialPaid: 0,
    selfPay: 650, outOfPocket: 50,
    status: 'ok', createdAt: '2026-03-06',
    fundFlow: [
      { institution: '基层卫生院', amount: 120 },
      { institution: '杨浦区中心医院', amount: 3500 },
      { institution: '合作药店', amount: 240 },
      { institution: '家医绩效', amount: 50 },
    ],
  },
  riskAlerts: [
    {
      alertId: 'ALT-001', ruleCode: 'R-ABX-005', level: 'warning',
      description: '住院期间抗菌药使用未完整填写适应症',
      onHold: false, slaDeadline: '2026-03-05 18:00',
      workOrderId: 'WO-2026-1234',
    },
  ],
  auth: {
    contractId: 'CON-20260115', contractStatus: 'active',
    servicePackage: 'PKG-BASE-01',
    faceAuthPassed: true, faceAuthDate: '2026-01-15',
    authorizations: [
      { type: '医保数据', status: 'granted' },
      { type: '药店记录', status: 'granted' },
      { type: '体征数据', status: 'partial', note: '体征设备未绑定' },
      { type: '家医服务', status: 'granted' },
    ],
  },
};

export const getEnrollees = (): Promise<EnrolleeListItem[]> =>
  Promise.resolve(MOCK_ENROLLEES);

export const getEnrolleeDetail = (_key: string): Promise<EnrolleeDetail> =>
  Promise.resolve(MOCK_DETAIL);
```

**Step 3: TypeScript 验证**

```bash
cd /Users/qq.huang/GRYBY/frontend
npx tsc --noEmit 2>&1 | grep "api.ts"
# 期望：无输出（零错误）
```

---

## Task 2: App.tsx + Sidebar.tsx 路由接线（Agent-infra 负责 2/3）

**Files:**
- Modify: `frontend/admin/App.tsx`
- Modify: `frontend/admin/components/Sidebar.tsx`（如不存在则在 App.tsx 内联导航）

**Step 1: 在 App.tsx 的 PageId 联合类型中追加**

找到这行（约第49行）：
```typescript
| 'dashboard' | 'patients' | 'appointments' | ...
```
追加：
```typescript
| 'enrollees' | 'enrollee-profile'
```

**Step 2: 在 App.tsx 的 renderPage() switch 中追加**

找到 `case 'patients':` 这一块，在其前面追加：

```typescript
case 'enrollees':
  return (
    <EnrolleesPage
      onSelect={(key) => { setSelectedPersona(key); setCurrentPage('enrollee-profile'); }}
    />
  );
case 'enrollee-profile':
  return (
    <EnrolleeProfilePage
      personaKey={selectedPersona ?? 'li_mother'}
      onBack={() => setCurrentPage('enrollees')}
      onNavigate={setCurrentPage}
    />
  );
```

> 注意：`selectedPersona` 状态若不存在，需在 App.tsx 顶部 useState 区域添加：
> `const [selectedPersona, setSelectedPersona] = useState<string | null>(null);`

**Step 3: 在 App.tsx 顶部 import 区追加**

```typescript
import EnrolleesPage from './pages/EnrolleesPage';
import EnrolleeProfilePage from './pages/EnrolleeProfilePage';
```

**Step 4: 在 Sidebar.tsx 中新增顶部导航组**

找到侧边栏导航项数组，在最顶部（dashboard 之前）插入新分组：

```typescript
// 参保人信息中心（独立置顶组）
{ id: 'enrollees', label: '参保人档案', icon: Users, group: '参保人信息中心' },
```

（具体写法参考文件内现有分组结构，保持风格一致）

**Step 5: TypeScript 验证**

```bash
npx tsc --noEmit 2>&1 | grep "App.tsx\|Sidebar"
# 期望：无输出
```

---

## Task 3: EnrolleesPage.tsx（Agent-list 负责）

**Files:**
- Create: `frontend/admin/pages/EnrolleesPage.tsx`

**设计要点：**
- Props: `{ onSelect: (personaKey: string) => void }`
- 数据：`useEffect` 调用 `getEnrollees()`
- 布局：搜索栏 + 筛选器行 + 表格 + 分页

**完整结构：**

```tsx
import React, { useEffect, useState } from 'react';
import { Search, Users, Shield, ChevronRight, AlertTriangle } from 'lucide-react';
import { getEnrollees, EnrolleeListItem } from '../api';

// 风险等级配色
const riskColor = (r: string) => ({
  R1: 'bg-green-100 text-green-700',
  R2: 'bg-blue-100 text-blue-700',
  R3: 'bg-amber-100 text-amber-700',
  R4: 'bg-red-100 text-red-700',
}[r] ?? 'bg-gray-100 text-gray-600');

// HGI分进度条
const ScoreBar = ({ score, color }: { score: number; color: string }) => (
  <div className="flex items-center gap-1.5">
    <div className="w-16 bg-gray-100 rounded-full h-1.5 overflow-hidden">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${score}%` }} />
    </div>
    <span className="text-xs font-bold text-gray-700 w-6">{score}</span>
  </div>
);

interface Props { onSelect: (key: string) => void; }

const EnrolleesPage: React.FC<Props> = ({ onSelect }) => {
  const [list, setList] = useState<EnrolleeListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterRisk, setFilterRisk] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  useEffect(() => {
    getEnrollees().then(d => { setList(d); setLoading(false); });
  }, []);

  const filtered = list.filter(e => {
    const q = search.toLowerCase();
    const matchSearch = !q || e.name.toLowerCase().includes(q)
      || e.insuranceIdMasked.includes(q);
    const matchRisk = !filterRisk || e.riskLevel === filterRisk;
    const matchStatus = !filterStatus || e.serviceStatus === filterStatus;
    return matchSearch && matchRisk && matchStatus;
  });

  return (
    <div className="p-6 space-y-4">
      {/* 页头 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" />
            参保人档案
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">以参保人为主索引，查看个人健康保障全档案</p>
        </div>
        <span className="text-sm text-gray-400">共 {filtered.length} 人</span>
      </div>

      {/* 搜索+筛选 */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm"
            placeholder="姓名 / 参保号"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
          value={filterRisk}
          onChange={e => setFilterRisk(e.target.value)}
        >
          <option value="">全部风险等级</option>
          {['R1', 'R2', 'R3', 'R4'].map(r => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
        <select
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
        >
          <option value="">全部服务状态</option>
          {['在管', '暂停', '已终止'].map(s => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {/* 表格 */}
      {loading ? (
        <div className="text-center py-12 text-gray-400">加载中…</div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                {['参保人', '险种·参保号', '归属团队', '标签', 'HGI', 'H/P 分', '风险', '服务状态', '最近活动', ''].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(e => (
                <tr
                  key={e.personaKey}
                  className="hover:bg-blue-50 cursor-pointer transition-colors"
                  onClick={() => onSelect(e.personaKey)}
                >
                  <td className="px-4 py-3">
                    <div className="font-semibold text-gray-900">{e.name}</div>
                    <div className="text-xs text-gray-400">{e.gender}  {e.age}岁</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-gray-700">{e.insuranceType}</div>
                    <div className="text-xs text-gray-400">{e.insuranceIdMasked}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-gray-700">{e.teamName}</div>
                    <div className="text-xs text-gray-400">{e.doctorName}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {e.tags.map(t => (
                        <span key={t} className="px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded text-xs">{t}</span>
                      ))}
                      {e.isLtcEligible && (
                        <span className="px-1.5 py-0.5 bg-purple-100 text-purple-600 rounded text-xs">长护</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-lg font-black ${e.hgiScore >= 75 ? 'text-green-600' : e.hgiScore >= 55 ? 'text-amber-500' : 'text-red-500'}`}>
                      {e.hgiScore}
                    </span>
                  </td>
                  <td className="px-4 py-3 space-y-1">
                    <ScoreBar score={e.hScore} color="bg-blue-400" />
                    <ScoreBar score={e.pScore} color="bg-emerald-400" />
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${riskColor(e.riskLevel)}`}>
                      {e.riskLevel}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                      e.serviceStatus === '在管' ? 'bg-green-100 text-green-700' :
                      e.serviceStatus === '暂停' ? 'bg-amber-100 text-amber-700' :
                      'bg-gray-100 text-gray-500'
                    }`}>
                      {e.serviceStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-400">{e.lastActivityDate}</td>
                  <td className="px-4 py-3">
                    <button className="flex items-center gap-1 text-blue-600 hover:text-blue-800 text-xs font-medium">
                      查看档案 <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default EnrolleesPage;
```

**Step 2: TypeScript 验证**

```bash
npx tsc --noEmit 2>&1 | grep "EnrolleesPage"
# 期望：无输出
```

---

## Task 4: EnrolleeProfilePage.tsx（Agent-profile 负责）

**Files:**
- Create: `frontend/admin/pages/EnrolleeProfilePage.tsx`

**Props:**
```typescript
interface Props {
  personaKey: string;
  onBack: () => void;
  onNavigate: (page: string) => void;
}
```

**内部 State:**
```typescript
const [detail, setDetail] = useState<EnrolleeDetail | null>(null);
const [loading, setLoading] = useState(true);
const [activeStage, setActiveStage] = useState<number | null>(null); // null=全部
const [eventTypeFilter, setEventTypeFilter] = useState<string>('all');
const [expandedSettlement, setExpandedSettlement] = useState(false);
```

**布局骨架（sticky top bar + 2列）：**

```tsx
<div className="min-h-screen bg-gray-50">
  {/* 区块0：顶部固定条 */}
  <div className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm px-6 py-3 flex items-center justify-between">
    {/* 左：5个状态芯片 */}
    {/* 右：操作按钮组 */}
  </div>

  <div className="flex gap-6 px-6 py-6">
    {/* 左侧 70% */}
    <div className="flex-1 min-w-0 space-y-6">
      {/* 区块1：个人主索引卡 */}
      {/* 区块2：HGI 健康保障总览 */}
      {/* 区块3：健康医疗全旅程 */}
      {/* 区块4：当前服务与任务 */}
      {/* 区块5：保障与费用 */}
      {/* 区块6：授权与签约 */}
    </div>

    {/* 右侧 30%，sticky */}
    <div className="w-72 shrink-0">
      <div className="sticky top-20 space-y-4">
        {/* A. 预算摘要 */}
        {/* B. 结算摘要 */}
        {/* C. 监管预警 */}
      </div>
    </div>
  </div>
</div>
```

**区块3旅程核心逻辑（Stepper 是过滤器，不是进度条）：**

```tsx
// 过滤事件
const visibleEvents = detail.journeyEvents.filter(e => {
  const stageMatch = activeStage === null || e.stageId === activeStage;
  const typeMatch = eventTypeFilter === 'all' || e.eventType === eventTypeFilter;
  return stageMatch && typeMatch;
});

// 路径外事件：isOffPath=true，显示橙色「路径外⚠」chip
// 规则预警事件：ruleAlert 非空，显示红色预警chip
// 结算关联：linkedSettlement 非空，显示「→结算」链接
```

**事件类型中文映射：**
```typescript
const EVENT_TYPE_LABEL: Record<string, { label: string; color: string }> = {
  archive:      { label: '建档',    color: 'bg-gray-100 text-gray-600' },
  followup:     { label: '随访',    color: 'bg-blue-100 text-blue-700' },
  referral:     { label: '转诊',    color: 'bg-purple-100 text-purple-700' },
  admission:    { label: '入院',    color: 'bg-red-100 text-red-600' },
  discharge:    { label: '出院',    color: 'bg-green-100 text-green-700' },
  lab:          { label: '检验',    color: 'bg-cyan-100 text-cyan-700' },
  exam:         { label: '检查',    color: 'bg-sky-100 text-sky-700' },
  medication:   { label: '用药',    color: 'bg-orange-100 text-orange-700' },
  prescription: { label: '处方',    color: 'bg-amber-100 text-amber-700' },
  purchase:     { label: '购药',    color: 'bg-lime-100 text-lime-700' },
  satisfaction: { label: '满意度',  color: 'bg-pink-100 text-pink-700' },
  settlement:   { label: '结算',    color: 'bg-emerald-100 text-emerald-700' },
  offpath:      { label: '路径外⚠', color: 'bg-orange-100 text-orange-700' },
};
```

**Step 2: TypeScript 验证**

```bash
npx tsc --noEmit 2>&1 | grep "EnrolleeProfilePage"
# 期望：无输出
```

---

## Task 5: 整合验证

**Step 1: 全量 TypeScript 检查**

```bash
cd /Users/qq.huang/GRYBY/frontend
npx tsc --noEmit 2>&1 | grep -E "admin/pages/Enrollee|admin/api.ts|admin/App.tsx"
# 期望：无输出（零新增错误）
```

**Step 2: 确认 mock 数据覆盖**
- 列表页：4个参保人，覆盖 R1/R2/R3/R4 四个风险等级
- 档案页：li_mother，旅程事件16条，含路径外1条、规则预警1条、满意度1条

---

## 并发执行分配

| Agent | Tasks | 文件 |
|-------|-------|------|
| Agent-infra | Task 1 + Task 2 | `api.ts` + `App.tsx` + `Sidebar.tsx` |
| Agent-list   | Task 3          | `EnrolleesPage.tsx` |
| Agent-profile | Task 4         | `EnrolleeProfilePage.tsx` |
| （主线程）   | Task 5          | 整合 TypeScript 验证 |

> Agent-list 和 Agent-profile 依赖 Task 1（类型定义），需等 Agent-infra 完成 api.ts 类型段落后再并发执行，或在 prompt 中内嵌完整类型定义（推荐）。

---

*实施计划版本：v1.0 | 2026-03-01*
