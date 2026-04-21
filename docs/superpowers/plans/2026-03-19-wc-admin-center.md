# 工伤康复服务中心 — 管理端实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在管理端新增「工伤康复服务中心」+ 「工伤康复配置」两个导航分组，共 11 个页面，完全隔离于现有 LTC/医疗系统。

**Architecture:** 方案B子模块隔离 — 新建 `frontend/admin/wc-api.ts`（WC专属类型+mock数据）和 `frontend/admin/pages/wc/`（11个页面），仅对 `App.tsx` 追加类型和路由、对 `Layout.tsx` 追加2个导航分组，`api.ts` 完全不动。

**Tech Stack:** React 19 + TypeScript + Tailwind CSS + Vite，lucide-react 图标，recharts 图表（KPI页），无后端调用（全mock）。

**Spec:** `docs/superpowers/specs/2026-03-19-wc-admin-center-design.md`

**验证命令（每个 Task 完成后执行）：**
```bash
npm run build:shanghai 2>&1 | tail -5
```
预期：`built in Xs` 无 TypeScript error。

---

## 文件结构

### 新建文件
```
frontend/admin/wc-api.ts                          ← Task 0：所有 WC 类型 + mock 数据
frontend/admin/pages/wc/WcArchivesPage.tsx        ← Task 1
frontend/admin/pages/wc/WcWorkerDetailPage.tsx    ← Task 2
frontend/admin/pages/wc/WcApplicationsPage.tsx    ← Task 3
frontend/admin/pages/wc/WcAssessmentPage.tsx      ← Task 4
frontend/admin/pages/wc/WcFollowupPage.tsx        ← Task 5
frontend/admin/pages/wc/WcDispatchPage.tsx        ← Task 6
frontend/admin/pages/wc/WcKpiPage.tsx             ← Task 7
frontend/admin/pages/wc/WcTeamPage.tsx            ← Task 8
frontend/admin/pages/wc/WcInjuryPathsPage.tsx     ← Task 9
frontend/admin/pages/wc/WcSopTemplatesPage.tsx    ← Task 10
frontend/admin/pages/wc/WcKpiRulesPage.tsx        ← Task 11
```

### 修改文件
```
frontend/admin/App.tsx        ← 追加 11 个 wc-* AdminPage 类型 + import + switch case + wcDetailKey state
frontend/admin/components/Layout.tsx  ← 追加 2 个 nav group（工伤康复服务中心 + 工伤康复配置）
```

---

## Task 0：脚手架 — wc-api.ts + stub 页面 + App.tsx + Layout.tsx

**Files:**
- Create: `frontend/admin/wc-api.ts`
- Create: `frontend/admin/pages/wc/` (目录 + 11 个 stub 文件)
- Modify: `frontend/admin/App.tsx`
- Modify: `frontend/admin/components/Layout.tsx`

### Step 0.1：创建 wc-api.ts（完整类型定义 + mock 数据）

创建 `frontend/admin/wc-api.ts`，内容如下：

```typescript
// ─── 枚举：病种（来自 docs/工伤康复规则文档/18-wc-injury-types.md）──────────
export type WcInjuryType =
  | 'TBI' | 'PVS' | 'SCI' | 'PNI' | 'FRACTURE'
  | 'AMPUTATION' | 'HAND' | 'JOINT_SOFT_TISSUE' | 'BURN';

export const WC_INJURY_LABELS: Record<WcInjuryType, string> = {
  TBI: '颅脑损伤', PVS: '植物状态', SCI: '脊髓损伤',
  PNI: '周围神经损伤', FRACTURE: '骨折', AMPUTATION: '截肢',
  HAND: '手外伤', JOINT_SOFT_TISSUE: '关节软组织', BURN: '烧伤',
};

export const WC_INJURY_COLORS: Record<WcInjuryType, string> = {
  TBI: 'bg-red-700 text-red-100',
  PVS: 'bg-purple-800 text-purple-100',
  SCI: 'bg-violet-700 text-violet-100',
  PNI: 'bg-blue-700 text-blue-100',
  FRACTURE: 'bg-orange-700 text-orange-100',
  AMPUTATION: 'bg-rose-700 text-rose-100',
  HAND: 'bg-sky-700 text-sky-100',
  JOINT_SOFT_TISSUE: 'bg-teal-700 text-teal-100',
  BURN: 'bg-amber-700 text-amber-100',
};

// ─── 枚举：伤残分层（来自 19-wc-disability-grades）──────────────────────────
export type WcSeverity = 'HEAVY' | 'MIDDLE' | 'LIGHT' | 'PENDING';

export const WC_SEVERITY_LABELS: Record<WcSeverity, string> = {
  HEAVY: '重度', MIDDLE: '中度', LIGHT: '轻度', PENDING: '待鉴定',
};

export const WC_SEVERITY_COLORS: Record<WcSeverity, string> = {
  HEAVY:   'bg-red-600 text-white',
  MIDDLE:  'bg-amber-600 text-white',
  LIGHT:   'bg-green-600 text-white',
  PENDING: 'bg-slate-600 text-white',
};

// ─── 枚举：当前阶段 ──────────────────────────────────────────────────────────
export type WcStage =
  | '申请受理中' | '评估中' | '计划执行中' | '阶段评定'
  | '末期评定' | '结案' | '照护候选';

// ─── 枚举：复工状态（来自 22-wc-kpi-rules §5）───────────────────────────────
export type WcRtwStatus =
  | 'NOT_EVALUATED' | 'NOT_APPLICABLE' | 'PREPARING' | 'TRIAL'
  | 'RETURNED_ORIGINAL' | 'RETURNED_ADJUSTED' | 'FAILED_RETURN'
  | 'MEDICALLY_NOT_RECOMMENDED';

// ─── 类型：风险标签 ──────────────────────────────────────────────────────────
export type WcRiskLevel = 'red' | 'yellow' | 'green' | 'blue';

export interface WcRiskTag {
  label: string;
  level: WcRiskLevel;
}

// ─── 类型：职工档案 ──────────────────────────────────────────────────────────
export interface WcWorker {
  key: string;
  name: string;
  injuryType: WcInjuryType;
  disabilityGrade: string;   // '1级'–'10级' | '待鉴定'
  severity: WcSeverity;
  stage: WcStage;
  risks: WcRiskTag[];
  // 基本信息
  injuryDate: string;
  accidentType: string;
  employer: string;
  certNo: string;
  dischargeDate: string;
  dischargeHospital: string;
  dischargeDiagnosis: string;
  // 分层溯源
  severitySource: string;
  severityDate: string;
  nextReviewDate: string;
  // 复工状态
  rtwStatus: WcRtwStatus;
}

// ─── Mock：5个 persona（来自 spec §4）────────────────────────────────────────
export const WC_WORKERS: WcWorker[] = [
  {
    key: 'wc_zhang', name: '张建军',
    injuryType: 'SCI', disabilityGrade: '3级', severity: 'HEAVY',
    stage: '计划执行中',
    risks: [
      { label: '压疮', level: 'red' },
      { label: '感染', level: 'yellow' },
      { label: '导尿', level: 'yellow' },
    ],
    injuryDate: '2024-01-15', accidentType: '高空坠落',
    employer: 'XX建设集团', certNo: 'GS-SH-2024-0234',
    dischargeDate: '2024-02-20', dischargeHospital: '上海市第一人民医院',
    dischargeDiagnosis: '颈5完全性脊髓损伤（ASIA-A）',
    severitySource: '「劳动能力鉴定」2024-03-15',
    severityDate: '2024-03-15', nextReviewDate: '2024-06-10',
    rtwStatus: 'MEDICALLY_NOT_RECOMMENDED',
  },
  {
    key: 'wc_liu', name: '刘芳',
    injuryType: 'HAND', disabilityGrade: '8级', severity: 'LIGHT',
    stage: '计划执行中',
    risks: [{ label: '肿胀', level: 'green' }],
    injuryDate: '2024-05-03', accidentType: '机械伤',
    employer: '华东制造有限公司', certNo: 'GS-SH-2024-0567',
    dischargeDate: '2024-05-28', dischargeHospital: '瑞金医院',
    dischargeDiagnosis: '右手多指肌腱断裂修复术后',
    severitySource: '「劳动能力鉴定」2024-07-01',
    severityDate: '2024-07-01', nextReviewDate: '2024-10-01',
    rtwStatus: 'PREPARING',
  },
  {
    key: 'wc_chen', name: '陈大国',
    injuryType: 'TBI', disabilityGrade: '待鉴定', severity: 'PENDING',
    stage: '申请受理中',
    risks: [{ label: '跌倒', level: 'yellow' }],
    injuryDate: '2024-08-11', accidentType: '交通事故',
    employer: '上海运输集团', certNo: 'GS-SH-2024-0891',
    dischargeDate: '2024-09-05', dischargeHospital: '华山医院',
    dischargeDiagnosis: '重度颅脑损伤恢复期',
    severitySource: '「待鉴定」—',
    severityDate: '—', nextReviewDate: '待鉴定后确定',
    rtwStatus: 'NOT_EVALUATED',
  },
  {
    key: 'wc_wang', name: '王秀梅',
    injuryType: 'FRACTURE', disabilityGrade: '7级', severity: 'LIGHT',
    stage: '末期评定',
    risks: [],
    injuryDate: '2023-11-20', accidentType: '高空坠落',
    employer: '绿地建设集团', certNo: 'GS-SH-2023-1102',
    dischargeDate: '2023-12-30', dischargeHospital: '长征医院',
    dischargeDiagnosis: '股骨干骨折术后康复',
    severitySource: '「3月阶段评定」2024-02-28',
    severityDate: '2024-02-28', nextReviewDate: '2024-11-20',
    rtwStatus: 'TRIAL',
  },
  {
    key: 'wc_zhao', name: '赵明',
    injuryType: 'PVS', disabilityGrade: '1级', severity: 'HEAVY',
    stage: '照护候选',
    risks: [
      { label: '压疮', level: 'red' },
      { label: '误吸', level: 'red' },
      { label: '感染', level: 'yellow' },
    ],
    injuryDate: '2023-06-15', accidentType: '高处坠落',
    employer: 'XX建工集团', certNo: 'GS-SH-2023-0623',
    dischargeDate: '2023-09-01', dischargeHospital: '上海交大附属医院',
    dischargeDiagnosis: '弥漫性轴索损伤，植物状态',
    severitySource: '「劳动能力鉴定」2023-10-01',
    severityDate: '2023-10-01', nextReviewDate: '已完成12月末评',
    rtwStatus: 'NOT_APPLICABLE',
  },
];

export function getWcWorker(key: string): WcWorker | undefined {
  return WC_WORKERS.find(w => w.key === key);
}

// ─── 类型：申请单 ─────────────────────────────────────────────────────────────
export type WcAppStatus = '待受理' | '待补材料' | '评估中' | '已入组' | '已驳回' | '已关闭';

export interface WcApplication {
  id: string;
  workerKey: string;
  name: string;
  certNo: string;
  applyDate: string;
  status: WcAppStatus;
  deadlineHours: number | null;  // 48h 倒计时剩余小时数，null=已过
  rejectReason?: string;
}

export const WC_APPLICATIONS: WcApplication[] = [
  { id: 'WCA-2024-0891', workerKey: 'wc_chen', name: '陈大国', certNo: 'GS-SH-2024-0891', applyDate: '2024-09-10', status: '待受理', deadlineHours: 31 },
  { id: 'WCA-2024-0234', workerKey: 'wc_zhang', name: '张建军', certNo: 'GS-SH-2024-0234', applyDate: '2024-02-22', status: '评估中', deadlineHours: null },
  { id: 'WCA-2024-0567', workerKey: 'wc_liu', name: '刘芳', certNo: 'GS-SH-2024-0567', applyDate: '2024-05-30', status: '已入组', deadlineHours: null },
  { id: 'WCA-2023-1102', workerKey: 'wc_wang', name: '王秀梅', certNo: 'GS-SH-2023-1102', applyDate: '2023-12-01', status: '已入组', deadlineHours: null },
  { id: 'WCA-2023-0623', workerKey: 'wc_zhao', name: '赵明', certNo: 'GS-SH-2023-0623', applyDate: '2023-09-05', status: '已入组', deadlineHours: null },
];

// ─── 类型：随访工单 ───────────────────────────────────────────────────────────
export type WcFollowupType = '黄金90天' | '常态随访' | '阶段复评';
export type WcFollowupStatus = '待执行' | '进行中' | '已完成' | '逾期';

export interface WcFollowupOrder {
  id: string;
  workerKey: string;
  workerName: string;
  type: WcFollowupType;
  subLabel: string;  // 如 '14天节点' / '1月随访'
  plannedDate: string;
  status: WcFollowupStatus;
  canMergeWith?: string;  // 可合并的另一个工单 id
  mergeLabel?: string;    // 如 '黄金90天-45天 + 常态-1月'
}

export const WC_FOLLOWUP_ORDERS: WcFollowupOrder[] = [
  { id: 'WCF-001', workerKey: 'wc_zhang', workerName: '张建军', type: '黄金90天', subLabel: '90天节点', plannedDate: '2024-05-20', status: '待执行', canMergeWith: 'WCF-002', mergeLabel: '黄金90天-90天 + 常态-3月' },
  { id: 'WCF-002', workerKey: 'wc_zhang', workerName: '张建军', type: '常态随访', subLabel: '3月随访', plannedDate: '2024-05-22', status: '待执行', canMergeWith: 'WCF-001', mergeLabel: '黄金90天-90天 + 常态-3月' },
  { id: 'WCF-003', workerKey: 'wc_liu', workerName: '刘芳', type: '常态随访', subLabel: '2月随访', plannedDate: '2024-07-28', status: '待执行' },
  { id: 'WCF-004', workerKey: 'wc_wang', workerName: '王秀梅', type: '阶段复评', subLabel: '12月末评', plannedDate: '2024-11-15', status: '进行中' },
  { id: 'WCF-005', workerKey: 'wc_zhang', workerName: '张建军', type: '黄金90天', subLabel: '14天节点', plannedDate: '2024-03-05', status: '已完成' },
  { id: 'WCF-006', workerKey: 'wc_zhang', workerName: '张建军', type: '黄金90天', subLabel: '45天节点', plannedDate: '2024-04-05', status: '已完成' },
];

// ─── 类型：上门派单 ───────────────────────────────────────────────────────────
export type WcDispatchAuthStatus = '待授权' | '已授权待派单' | '已派单';
export type WcDispatchTrigger = '风险触发' | '关键期' | '计划内';

export interface WcDispatchOrder {
  id: string;
  workerKey: string;
  workerName: string;
  serviceCode: string;  // 需授权范围：WC020–WC024、WC038–WC043（重度路径）；⚠️ WC025 例外：远程协同，不需要授权，不走授权列
  serviceName: string;
  trigger: WcDispatchTrigger;
  authStatus: WcDispatchAuthStatus;
  authCode?: string;          // AUTH-XXXX
  authExpireDate?: string;    // 授权后7天有效
  authBasis?: string;
  assigneeName?: string;
  assigneeRole?: string;
  scheduledDate?: string;
}

export const WC_DISPATCH_ORDERS: WcDispatchOrder[] = [
  { id: 'WCD-001', workerKey: 'wc_zhang', workerName: '张建军', serviceCode: 'WC021', serviceName: '导尿护理', trigger: '风险触发', authStatus: '待授权' },
  { id: 'WCD-002', workerKey: 'wc_zhao', workerName: '赵明', serviceCode: 'WC038', serviceName: '重度照护协助', trigger: '计划内', authStatus: '待授权' },
  { id: 'WCD-003', workerKey: 'wc_zhang', workerName: '张建军', serviceCode: 'WC020', serviceName: '上门康复评定', trigger: '关键期', authStatus: '已授权待派单', authCode: 'AUTH-2401', authExpireDate: '2024-05-25', authBasis: '90天节点关键期评定' },
  // WC026 为专项康复类，不在授权要求范围（WC020-WC024 / WC038-WC043），无需 authCode
  { id: 'WCD-004', workerKey: 'wc_liu', workerName: '刘芳', serviceCode: 'WC026', serviceName: '手功能专项训练', trigger: '计划内', authStatus: '已派单', assigneeName: '李康复师', assigneeRole: '康复治疗师', scheduledDate: '2024-07-30 10:00' },
];

// ─── 类型：康复团队成员 ───────────────────────────────────────────────────────
export type WcTeamRole = '康复治疗师' | '护士' | '照护师';

export interface WcTeamMember {
  id: string;
  name: string;
  role: WcTeamRole;
  area: string;
  activeOrders: number;
  status: '在职' | '休假';
}

export const WC_TEAM_MEMBERS: WcTeamMember[] = [
  { id: 'wt1', name: '李康复师', role: '康复治疗师', area: '杨浦区', activeOrders: 3, status: '在职' },
  { id: 'wt2', name: '张护士',   role: '护士',       area: '杨浦区', activeOrders: 2, status: '在职' },
  { id: 'wt3', name: '王照护师', role: '照护师',     area: '杨浦区', activeOrders: 4, status: '在职' },
  { id: 'wt4', name: '陈康复师', role: '康复治疗师', area: '浦东新区', activeOrders: 1, status: '休假' },
  { id: 'wt5', name: '赵护士',   role: '护士',       area: '浦东新区', activeOrders: 0, status: '在职' },
];

// ─── 类型：KPI ────────────────────────────────────────────────────────────────
export interface WcKpiItem {
  code: string;
  name: string;
  group: string;
  current: number;   // 百分比
  target: number;
  trend: '↑' | '↓' | '→';
  // 双口径（仅 KPI04/05/06）
  nodeRate?: number;    // 节点完成率
  orderCount?: number;  // 工单执行量
}

export const WC_KPI_DATA: WcKpiItem[] = [
  { code: 'WCKPI01', name: '48h建档及时率',    group: '入组效率', current: 88, target: 90, trend: '↑' },
  { code: 'WCKPI02', name: '7日评估完成率',    group: '入组效率', current: 92, target: 90, trend: '↑' },
  { code: 'WCKPI03', name: '2工作日报告率',    group: '入组效率', current: 85, target: 90, trend: '↓' },
  { code: 'WCKPI04', name: '黄金90天完成率',   group: '随访执行', current: 91, target: 90, trend: '↑', nodeRate: 91, orderCount: 23 },
  { code: 'WCKPI05', name: '常态随访完成率',   group: '随访执行', current: 87, target: 85, trend: '→', nodeRate: 87, orderCount: 41 },
  { code: 'WCKPI06', name: '阶段评定完成率',   group: '随访执行', current: 78, target: 85, trend: '↓', nodeRate: 78, orderCount: 7 },
  { code: 'WCKPI07', name: '上门授权合规率',   group: '上门履约', current: 100, target: 100, trend: '→' },
  { code: 'WCKPI08', name: '上门服务完成率',   group: '上门履约', current: 94, target: 90, trend: '↑' },
  { code: 'WCKPI09', name: '24h回传及时率',    group: '上门履约', current: 82, target: 90, trend: '↓' },
  { code: 'WCKPI10', name: '风险事件闭环率',   group: '风险闭环', current: 95, target: 95, trend: '→' },
];

// ─── 类型：病种路径配置 ───────────────────────────────────────────────────────
export interface WcInjuryPath {
  injuryType: WcInjuryType;
  summary: string;
  riskPoints: string[];
  defaultServices: string[];   // WC服务项代码
  specialtyServices: string[]; // 病种专项
  defaultTools: string[];      // WCAT代码（核心必配）
  specialtyTools: string[];    // 病种默认专项工具
}

export const WC_INJURY_PATHS: WcInjuryPath[] = [
  { injuryType: 'TBI', summary: '颅脑损伤12月康复路径，重点认知与运动功能恢复', riskPoints: ['跌倒', '认知障碍', '癫痫'], defaultServices: ['WC001','WC002','WC004','WC005'], specialtyServices: ['WC026','WC027','WC028'], defaultTools: ['WCAT01','WCAT04','WCAT08','WCAT17'], specialtyTools: ['WCAT02','WCAT03','WCAT05','WCAT06'] },
  { injuryType: 'SCI', summary: '脊髓损伤12月康复路径，重点功能代偿与并发症管理', riskPoints: ['压疮', '感染', '导尿', '深静脉血栓'], defaultServices: ['WC001','WC002','WC004','WC005'], specialtyServices: ['WC029','WC030','WC031'], defaultTools: ['WCAT01','WCAT04','WCAT08','WCAT17'], specialtyTools: ['WCAT02','WCAT09','WCAT12','WCAT07'] },
  // PVS：§5.4表格core列仅列出WCAT01/07/18，但§7规则5规定WCAT01/04/08/17对所有病种必配不可删；PVS的WCAT07/18为额外必配。
  { injuryType: 'PVS', summary: '植物状态长期照护路径，重点维持生命体征与家属支持', riskPoints: ['压疮', '误吸', '感染', '挛缩'], defaultServices: ['WC001','WC002','WC004','WC005'], specialtyServices: ['WC038','WC039','WC040'], defaultTools: ['WCAT01','WCAT04','WCAT07','WCAT08','WCAT17','WCAT18'], specialtyTools: ['WCAT03','WCAT21'] },
  { injuryType: 'FRACTURE', summary: '骨折术后12月康复路径，重点关节活动度与力量恢复', riskPoints: ['血栓', '关节僵硬'], defaultServices: ['WC001','WC002','WC004','WC005'], specialtyServices: ['WC026','WC032'], defaultTools: ['WCAT01','WCAT04','WCAT08','WCAT17'], specialtyTools: ['WCAT10','WCAT11'] },
  { injuryType: 'HAND', summary: '手外伤12月康复路径，重点精细运动与职业功能恢复', riskPoints: ['肿胀', '肌腱粘连'], defaultServices: ['WC001','WC002','WC004','WC005'], specialtyServices: ['WC033','WC034'], defaultTools: ['WCAT01','WCAT04','WCAT08','WCAT17'], specialtyTools: ['WCAT13','WCAT15','WCAT16'] },
  { injuryType: 'AMPUTATION', summary: '截肢12月康复路径，重点假肢适配与生活重建', riskPoints: ['残端感染', '幻肢痛'], defaultServices: ['WC001','WC002','WC004','WC005'], specialtyServices: ['WC035','WC036'], defaultTools: ['WCAT01','WCAT04','WCAT08','WCAT17'], specialtyTools: ['WCAT10','WCAT14'] },
  { injuryType: 'PNI', summary: '周围神经损伤12月康复路径，重点神经再生与肌力恢复', riskPoints: ['肌肉萎缩', '感觉异常'], defaultServices: ['WC001','WC002','WC004','WC005'], specialtyServices: ['WC026','WC027'], defaultTools: ['WCAT01','WCAT04','WCAT08','WCAT17'], specialtyTools: ['WCAT13','WCAT20'] },
  { injuryType: 'JOINT_SOFT_TISSUE', summary: '关节软组织损伤12月康复路径，重点稳定性与运动功能恢复', riskPoints: ['关节不稳', '肿胀'], defaultServices: ['WC001','WC002','WC004','WC005'], specialtyServices: ['WC026','WC032'], defaultTools: ['WCAT01','WCAT04','WCAT08','WCAT17'], specialtyTools: ['WCAT10','WCAT11','WCAT13'] },
  { injuryType: 'BURN', summary: '烧伤12月康复路径，重点瘢痕管理与关节活动度恢复', riskPoints: ['瘢痕挛缩', '感染', '心理创伤'], defaultServices: ['WC001','WC002','WC004','WC005'], specialtyServices: ['WC037'], defaultTools: ['WCAT01','WCAT04','WCAT08','WCAT17'], specialtyTools: ['WCAT16','WCAT21'] },
];

// ─── 类型：KPI 规则配置 ───────────────────────────────────────────────────────
export interface WcKpiRule {
  code: string;
  name: string;
  numerator: string;
  denominator: string;
  target: number;     // %
  warnYellow: number; // % 低于此值黄色
  warnRed: number;    // % 低于此值红色
  period: '当月' | '滚动30天' | '滚动90天';
}

export const WC_KPI_RULES: WcKpiRule[] = [
  { code: 'WCKPI01', name: '48h建档及时率',  numerator: '48h内完成WC002的人数', denominator: '当期新入组已受理人数', target: 90, warnYellow: 80, warnRed: 70, period: '当月' },
  { code: 'WCKPI02', name: '7日评估完成率',  numerator: '入组7日内完成WC004的人数', denominator: '当期入组人数', target: 90, warnYellow: 80, warnRed: 70, period: '当月' },
  { code: 'WCKPI03', name: '2工作日报告率',  numerator: '评估后2工作日内出具WC005的人数', denominator: '当期完成WC004的人数', target: 90, warnYellow: 80, warnRed: 70, period: '当月' },
  { code: 'WCKPI04', name: '黄金90天完成率', numerator: '已关闭黄金90天计划节点数', denominator: '应完成黄金90天节点数', target: 90, warnYellow: 80, warnRed: 70, period: '滚动90天' },
  { code: 'WCKPI05', name: '常态随访完成率', numerator: '已完成常态随访节点数', denominator: '应完成常态随访节点数', target: 85, warnYellow: 75, warnRed: 65, period: '当月' },
  { code: 'WCKPI06', name: '阶段评定完成率', numerator: '按期完成WC009阶段评定节点数', denominator: '应完成阶段评定节点数', target: 85, warnYellow: 75, warnRed: 65, period: '当月' },
  { code: 'WCKPI07', name: '上门授权合规率', numerator: '带有效授权的上门工单数', denominator: '已完成上门工单数', target: 100, warnYellow: 95, warnRed: 90, period: '当月' },
  { code: 'WCKPI08', name: '上门服务完成率', numerator: '已完成的上门工单数', denominator: '已排班且到期的上门工单数', target: 90, warnYellow: 80, warnRed: 70, period: '当月' },
  { code: 'WCKPI09', name: '24h回传及时率',  numerator: '24h内回传的服务记录数', denominator: '全部已完成服务记录数', target: 90, warnYellow: 80, warnRed: 70, period: '当月' },
  { code: 'WCKPI10', name: '风险事件闭环率', numerator: '已闭环风险事件数', denominator: '当期新增风险事件数', target: 95, warnYellow: 85, warnRed: 75, period: '当月' },
];
```

- [ ] **Step 0.1**：将以上内容写入 `frontend/admin/wc-api.ts`

### Step 0.2：创建 pages/wc/ 目录和 11 个 stub 文件

每个 stub 文件格式统一：

```typescript
// frontend/admin/pages/wc/WcArchivesPage.tsx（其余10个同理，改文件名和组件名）
import React from 'react';
const WcArchivesPage: React.FC = () => (
  <div className="p-8 text-slate-400 text-sm">工伤职工档案（开发中）</div>
);
export default WcArchivesPage;
```

- [ ] **Step 0.2**：创建 `frontend/admin/pages/wc/` 目录，写入以下 11 个 stub：
  - `WcArchivesPage.tsx`
  - `WcWorkerDetailPage.tsx`（props: `{ workerKey: string; onBack: () => void }`）
  - `WcApplicationsPage.tsx`
  - `WcAssessmentPage.tsx`
  - `WcFollowupPage.tsx`
  - `WcDispatchPage.tsx`
  - `WcKpiPage.tsx`
  - `WcTeamPage.tsx`
  - `WcInjuryPathsPage.tsx`
  - `WcSopTemplatesPage.tsx`
  - `WcKpiRulesPage.tsx`

### Step 0.3：修改 App.tsx

在 `frontend/admin/App.tsx` 中做 4 处改动：

**① AdminPage union type（在 `'capitation-risk'` 后追加）：**
```typescript
  | 'wc-archives' | 'wc-worker-detail' | 'wc-applications'
  | 'wc-assessment' | 'wc-followup' | 'wc-dispatch'
  | 'wc-kpi' | 'wc-team'
  | 'wc-injury-paths' | 'wc-sop-templates' | 'wc-kpi-rules';
```

**② import 追加（在最后一个 import 后）：**
```typescript
import WcArchivesPage      from './pages/wc/WcArchivesPage';
import WcWorkerDetailPage  from './pages/wc/WcWorkerDetailPage';
import WcApplicationsPage  from './pages/wc/WcApplicationsPage';
import WcAssessmentPage    from './pages/wc/WcAssessmentPage';
import WcFollowupPage      from './pages/wc/WcFollowupPage';
import WcDispatchPage      from './pages/wc/WcDispatchPage';
import WcKpiPage           from './pages/wc/WcKpiPage';
import WcTeamPage          from './pages/wc/WcTeamPage';
import WcInjuryPathsPage   from './pages/wc/WcInjuryPathsPage';
import WcSopTemplatesPage  from './pages/wc/WcSopTemplatesPage';
import WcKpiRulesPage      from './pages/wc/WcKpiRulesPage';
```

**③ state 追加（在 `selectedEnrollee` 行后）：**
```typescript
const [wcDetailKey, setWcDetailKey] = useState<string>('');
```

**④ switch case 追加（在最后一个 `case` 前）：**
```typescript
      // 工伤康复服务中心
      case 'wc-archives':
        return <WcArchivesPage onSelect={(key) => { setWcDetailKey(key); setCurrentPage('wc-worker-detail'); }} />;
      case 'wc-worker-detail':
        return <WcWorkerDetailPage workerKey={wcDetailKey} onBack={() => setCurrentPage('wc-archives')} />;
      case 'wc-applications':   return <WcApplicationsPage />;
      case 'wc-assessment':     return <WcAssessmentPage />;
      case 'wc-followup':       return <WcFollowupPage />;
      case 'wc-dispatch':       return <WcDispatchPage />;
      case 'wc-kpi':            return <WcKpiPage />;
      case 'wc-team':           return <WcTeamPage />;
      // 工伤康复配置
      case 'wc-injury-paths':   return <WcInjuryPathsPage />;
      case 'wc-sop-templates':  return <WcSopTemplatesPage />;
      case 'wc-kpi-rules':      return <WcKpiRulesPage />;
```

- [ ] **Step 0.3**：按以上说明修改 `App.tsx`

### Step 0.4：修改 Layout.tsx

在 `frontend/admin/components/Layout.tsx` 中，在 `长护服务中心` group 之后、`运营看板` group 之前，插入以下两个新 group：

```typescript
  // ── 工伤康复服务中心 ──────────────────────────────────────
  {
    groupLabel: '工伤康复服务中心',
    items: [
      { key: 'wc-archives',      label: '工伤职工档案',   icon: Users },
      { key: 'wc-applications',  label: '申请受理管理',   icon: ClipboardList },
      { key: 'wc-assessment',    label: '评估管理',        icon: UserCheck },
      { key: 'wc-followup',      label: '随访工单管理',   icon: Phone },
      { key: 'wc-dispatch',      label: '上门派单管理',   icon: MapPin },
      { key: 'wc-kpi',           label: 'KPI 看板',        icon: BarChart2 },
      { key: 'wc-team',          label: '康复团队管理',   icon: UserCog },
    ],
  },
  // ── 工伤康复配置 ───────────────────────────────────────────
  {
    groupLabel: '工伤康复配置',
    items: [
      { key: 'wc-injury-paths',  label: '病种路径库',     icon: GitBranch },
      { key: 'wc-sop-templates', label: 'SOP 模板库',     icon: FileText },
      { key: 'wc-kpi-rules',     label: 'KPI 规则配置',   icon: Target },
    ],
  },
```

检查 Layout.tsx 顶部 import，在现有 lucide-react 导入行末尾补上 `Phone`（随访工单图标）。`Users`、`MapPin`、`BarChart2`、`UserCog`、`ClipboardList`、`UserCheck`、`GitBranch`、`FileText`、`Target` 均已存在，仅 `Phone` 需要新增。

- [ ] **Step 0.4**：按以上说明修改 `Layout.tsx`

### Step 0.5：验证脚手架编译通过

- [ ] **Step 0.5**：运行验证命令

```bash
cd /Users/qq.huang/COPY-practice/.worktrees/ltc-rehab/frontend && npm run build:shanghai 2>&1 | tail -10
```

预期：`built in Xs`，无 TypeScript error。

- [ ] **Step 0.6**：提交

```bash
cd /Users/qq.huang/COPY-practice/.worktrees/ltc-rehab && git add frontend/admin/wc-api.ts frontend/admin/pages/wc/ frontend/admin/App.tsx frontend/admin/components/Layout.tsx && git commit -m "feat(wc): Task 0 — 脚手架：wc-api.ts + 11 stub 页面 + App/Layout 接入"
```

---

## Task 1：WcArchivesPage — 工伤职工档案列表

**Files:**
- Modify: `frontend/admin/pages/wc/WcArchivesPage.tsx`

**Props 签名（同时更新 stub）：**
```typescript
interface Props { onSelect: (key: string) => void; }
```

**页面结构：**
- 顶部标题行 + 筛选栏（主病种 ▼ / 伤残等级 ▼ / 系统分层 ▼ / 当前阶段 ▼ / 风险颜色 ▼）
- 表格：姓名 / 主病种 badge / 伤残等级 / 系统分层色块 / 当前阶段 / 风险标签 / 操作「查看」
- 点击姓名或「查看」→ 调用 `onSelect(worker.key)`
- 「照护候选」阶段用蓝色🔵标志

**关键代码片段：**

```typescript
// 筛选逻辑
const filtered = WC_WORKERS.filter(w => {
  if (filterInjury && w.injuryType !== filterInjury) return false;
  if (filterSeverity && w.severity !== filterSeverity) return false;
  if (filterStage && w.stage !== filterStage) return false;
  return true;
});

// 风险标签渲染
const RISK_DOTS: Record<WcRiskLevel, string> = {
  red: '🔴', yellow: '🟡', green: '🟢', blue: '🔵'
};
```

- [ ] **Step 1.1**：实现完整 WcArchivesPage（含筛选 + 表格）
- [ ] **Step 1.2**：`npm run build:shanghai` 通过
- [ ] **Step 1.3**：提交

```bash
git add frontend/admin/pages/wc/WcArchivesPage.tsx && git commit -m "feat(wc): Task 1 — WcArchivesPage 档案列表"
```

---

## Task 2：WcWorkerDetailPage — 档案详情（4 Tab）

**Files:**
- Modify: `frontend/admin/pages/wc/WcWorkerDetailPage.tsx`

**Props：** `{ workerKey: string; onBack: () => void }`

**页面结构：**

顶部 Header（所有 Tab 共享）：
- `← 返回列表` 按钮（调 `onBack`）
- 姓名 / 主病种 badge / 伤残等级 / 系统分层色块
- 活跃风险标签行
- 若 severity === 'PENDING'：黄色提示条
- 若 stage === '照护候选'：蓝色 Banner + 「提交转介」/「暂不转介」按钮

Tab 1 — 基本信息：
- 工伤认定信息卡（认定日期/事故类型/用工单位/认定文号）
- 出院小结摘要（出院诊断/出院日期/主诊医院）
- 病种路径卡（主病种高亮 + 路径摘要 + 风险重点）
- 伤残等级与分层卡（法定等级/系统分层/生效来源/生效日期/下次复评节点）

Tab 2 — 康复计划（时间轴 mock）：
- 12个月时间轴节点（已完成✓ / 进行中→ / 待做○ / 逾期⚠️）
- 通用底座区块（WC001–WC011，WC001/002/004/005 高亮为必经项）
- 病种特色服务区块

Tab 3 — 评估记录（表格）：
- 顶部卡片：下次阶段评定节点 + 距今天数
- 工具结果表：WCAT代码 / 工具名 / 评估维度 / 基线等级 / 最新等级 / 趋势 ↑↓→
- 点击展开：原始分值 + 评估日期 + 评估结论

Tab 4 — 服务记录（时间轴）：
- 混合展示随访记录和上门记录
- 类型图标：📞随访 / 🚗上门
- 上门记录额外显示授权编号

- [ ] **Step 2.1**：实现 Header + Tab 框架（4个 Tab 标签，点击切换）
- [ ] **Step 2.2**：实现 Tab 1（基本信息，4张卡片）
- [ ] **Step 2.3**：实现 Tab 2（康复计划，时间轴 + 服务项区块）
- [ ] **Step 2.4**：实现 Tab 3（评估记录，工具结果表 + 展开详情）
- [ ] **Step 2.5**：实现 Tab 4（服务记录时间轴）
- [ ] **Step 2.6**：`npm run build:shanghai` 通过
- [ ] **Step 2.7**：提交

```bash
git add frontend/admin/pages/wc/WcWorkerDetailPage.tsx && git commit -m "feat(wc): Task 2 — WcWorkerDetailPage 4-Tab 详情页"
```

---

## Task 3：WcApplicationsPage — 申请受理管理

**Files:**
- Modify: `frontend/admin/pages/wc/WcApplicationsPage.tsx`

**状态机（来自 spec §5.3）：**
- 待受理 →[受理]→ 评估中 / →[驳回]→ 已驳回 / →[补材料]→ 待补材料
- 待补材料 →[材料完整]→ 待受理 / →[超期]→ 已关闭
- 评估中 →[评估完成+WC005]→ 已入组 / →[驳回]→ 已驳回

**页面结构：**
- Tab 状态切换：待受理 / 评估中 / 已入组 / 已驳回
- 表格列：申请编号 / 姓名 / 工伤认定文号 / 申请日期 / 48h倒计时 / 状态 / 操作
- 48h 倒计时：`deadlineHours <= 24` 红色警告
- 操作按钮：受理 / 驳回（填原因 modal）/ 补材料

**关键代码片段：**

```typescript
const DeadlineBadge: React.FC<{ hours: number | null }> = ({ hours }) => {
  if (hours === null) return null;
  const isUrgent = hours <= 24;
  return (
    <span className={`text-xs font-mono px-2 py-0.5 rounded ${isUrgent ? 'bg-red-900 text-red-300' : 'bg-slate-700 text-slate-300'}`}>
      {hours}h 剩余{isUrgent ? ' ⚠️' : ''}
    </span>
  );
};
```

- [ ] **Step 3.1**：实现完整 WcApplicationsPage（状态 Tab + 表格 + 操作 modal）
- [ ] **Step 3.2**：`npm run build:shanghai` 通过
- [ ] **Step 3.3**：提交

```bash
git add frontend/admin/pages/wc/WcApplicationsPage.tsx && git commit -m "feat(wc): Task 3 — WcApplicationsPage 申请受理管理"
```

---

## Task 4：WcAssessmentPage — 评估管理

**Files:**
- Modify: `frontend/admin/pages/wc/WcAssessmentPage.tsx`

**状态 Tab：** 待评估（7日倒计时）/ 评估中 / 报告已出 / 阶段复评

**核心：评估工单面板（点击「开始评估」弹出）**

装配矩阵（来自 spec §5.4，严格使用 docs/工伤康复规则文档/21-wc-assessment-tools.md 中数据）：

```typescript
// 核心必配（不可删）
const CORE_TOOLS = ['WCAT01', 'WCAT04', 'WCAT08', 'WCAT17'];
// HEAVY 额外必配
const HEAVY_EXTRA = ['WCAT18'];

// 按病种默认专项工具（来自 spec §5.4 表格）
const DISEASE_DEFAULT_TOOLS: Record<WcInjuryType, string[]> = {
  TBI:               ['WCAT02', 'WCAT03', 'WCAT05', 'WCAT06'],
  PVS:               ['WCAT03', 'WCAT21'],
  SCI:               ['WCAT09', 'WCAT12', 'WCAT07'],
  PNI:               ['WCAT13', 'WCAT20'],
  FRACTURE:          ['WCAT10', 'WCAT11'],
  AMPUTATION:        ['WCAT10', 'WCAT14'],
  HAND:              ['WCAT13', 'WCAT15', 'WCAT16'],
  JOINT_SOFT_TISSUE: ['WCAT10', 'WCAT11', 'WCAT13'],
  BURN:              ['WCAT16', 'WCAT21'],
};
```

**调频触发 Banner（满足任一条件时展示）：**
- 主功能工具等级提升 ≥ 1档（改善）
- 主功能工具等级降低 ≥ 1档（下降）
- 风险工具从低→中/低→高
- WCAT18 结论 = 高风险
- WCAT19 等级变化 ≥ 1档

- [ ] **Step 4.1**：实现状态 Tab + 工单列表（含7日倒计时）
- [ ] **Step 4.2**：实现评估工单面板 modal（工具装配 + 结果填写 + 调频 Banner）
- [ ] **Step 4.3**：`npm run build:shanghai` 通过
- [ ] **Step 4.4**：提交

```bash
git add frontend/admin/pages/wc/WcAssessmentPage.tsx && git commit -m "feat(wc): Task 4 — WcAssessmentPage 评估管理+WCAT工具面板"
```

---

## Task 5：WcFollowupPage — 随访工单管理

**Files:**
- Modify: `frontend/admin/pages/wc/WcFollowupPage.tsx`

**筛选 Tab：** 黄金90天 / 常态随访 / 阶段复评 / 全部

**合并规则（来自 spec §5.5）：**
- 触发条件：同一职工、计划日期相差 ≤ 7天的黄金90天节点与常态随访节点并存
- UI：黄底「可合并」标签
- 「完成随访」时：多选节点列表，可一次关闭多个

```typescript
// 合并检测
const getMergeInfo = (order: WcFollowupOrder) => {
  if (!order.canMergeWith) return null;
  const pair = WC_FOLLOWUP_ORDERS.find(o => o.id === order.canMergeWith);
  if (!pair) return null;
  const diff = Math.abs(new Date(order.plannedDate).getTime() - new Date(pair.plannedDate).getTime());
  const days = diff / (1000 * 60 * 60 * 24);
  return days <= 7 ? order.mergeLabel : null;
};
```

- [ ] **Step 5.1**：实现筛选 Tab + 工单列表（含合并标签）
- [ ] **Step 5.2**：实现「完成随访」modal（填写记录 + 多选关闭节点）
- [ ] **Step 5.3**：`npm run build:shanghai` 通过
- [ ] **Step 5.4**：提交

```bash
git add frontend/admin/pages/wc/WcFollowupPage.tsx && git commit -m "feat(wc): Task 5 — WcFollowupPage 随访工单+合并逻辑"
```

---

## Task 6：WcDispatchPage — 上门派单管理

**Files:**
- Modify: `frontend/admin/pages/wc/WcDispatchPage.tsx`

**视觉框架**参考 `frontend/admin/pages/LtcDispatchPage.tsx`（三列看板），数据来自 `wc-api.ts`，完全独立。

**三列看板：**

| 列 | 内容 |
|---|---|
| 待授权 | 触发来源标签 🔴风险触发 / 🟡关键期 / 🔵计划内 + 「确认授权」展开面板 |
| 已授权待派单 | 授权编号 AUTH-XXXX / 有效期倒计时（7天）/ 「派单」按钮 |
| 已派单 | 执行人姓名+角色 / 预约时间 |

**授权面板（inline 展开）：**
- 填写授权依据（文字输入）
- 点击「确认授权」→ 生成 AUTH-XXXX 编号 + 设置有效期 7天 → 移至第二列

**派单面板（modal）：**
- 按角色筛选执行人（从 `WC_TEAM_MEMBERS` 拉取，`status === '在职'` 才可选）
- 选人 + 填写预约时间 → 「确认派单」→ 移至第三列

⚠️ **WC025 例外**：serviceCode === 'WC025' 的工单不走授权列，直接在「已授权待派单」列出现（或跳过授权步骤）。授权列仅显示 WC020–WC024 和 WC038–WC043 的工单。

- [ ] **Step 6.1**：实现三列看板布局 + 数据渲染（WC025 工单不进待授权列）
- [ ] **Step 6.2**：实现授权流程（inline 面板 → 生成授权编号 AUTH-XXXX）
- [ ] **Step 6.3**：实现派单流程（modal → 执行人按角色筛选，仅显示 status==='在职' 的成员）
- [ ] **Step 6.4**：`npm run build:shanghai` 通过
- [ ] **Step 6.5**：提交

```bash
git add frontend/admin/pages/wc/WcDispatchPage.tsx && git commit -m "feat(wc): Task 6 — WcDispatchPage 三列派单看板"
```

---

## Task 7：WcKpiPage — KPI 看板

**Files:**
- Modify: `frontend/admin/pages/wc/WcKpiPage.tsx`

**4 组指标卡（共 10 张）：** 入组效率(01-03) / 随访执行(04-06) / 上门履约(07-09) / 风险闭环(10)

**每张卡片字段：**
- 指标名 / 当期值(%) / 目标值(%) / 趋势 ↑↓→ / 告警色

```typescript
const getKpiColor = (current: number, target: number): 'green' | 'yellow' | 'red' => {
  if (current >= target) return 'green';
  if (current >= target - 10) return 'yellow';
  return 'red';
};

const KPI_COLOR_CLASSES = {
  green:  'border-green-600 bg-green-900/20',
  yellow: 'border-amber-500 bg-amber-900/20',
  red:    'border-red-600 bg-red-900/20',
};
```

**双口径展示**（KPI04/05/06 卡片底部小字）：
```
节点完成率 91% / 工单执行 23单
```

- [ ] **Step 7.1**：实现完整 WcKpiPage（4组 + recharts 可选趋势图）
- [ ] **Step 7.2**：`npm run build:shanghai` 通过
- [ ] **Step 7.3**：提交

```bash
git add frontend/admin/pages/wc/WcKpiPage.tsx && git commit -m "feat(wc): Task 7 — WcKpiPage KPI看板（双口径）"
```

---

## Task 8：WcTeamPage — 康复团队管理

**Files:**
- Modify: `frontend/admin/pages/wc/WcTeamPage.tsx`

**表格列：** 姓名 / 角色（彩色badge）/ 负责区域 / 当前工单数 / 状态（在职/休假）

角色颜色：康复治疗师→紫色 / 护士→蓝色 / 照护师→绿色

```typescript
const ROLE_COLORS: Record<WcTeamRole, string> = {
  '康复治疗师': 'bg-purple-700 text-purple-100',
  '护士':       'bg-blue-700 text-blue-100',
  '照护师':     'bg-green-700 text-green-100',
};
```

- [ ] **Step 8.1**：实现完整 WcTeamPage 表格
- [ ] **Step 8.2**：`npm run build:shanghai` 通过
- [ ] **Step 8.3**：提交

```bash
git add frontend/admin/pages/wc/WcTeamPage.tsx && git commit -m "feat(wc): Task 8 — WcTeamPage 康复团队管理"
```

---

## Task 9：WcInjuryPathsPage — 病种路径库（可编辑）

**Files:**
- Modify: `frontend/admin/pages/wc/WcInjuryPathsPage.tsx`

**结构：** 9条固定记录（对应9个病种），不可新增/删除

**列表行：** 病种 badge / 路径摘要（前40字）/ 风险标签数 / 默认服务项数 / 「编辑」按钮

**编辑抽屉（右侧侧边栏 slide-over）：**
- 路径摘要（`<textarea>`）
- 风险标签（tag 输入：输入后按 Enter 添加，点击标签可删除）
- 病种特色服务项（WC服务项代码多选 checkbox，标注通用底座 vs 病种加配）

```typescript
// 本地编辑态，不影响原始数据（mock 环境）
const [editData, setEditData] = useState<WcInjuryPath | null>(null);
const [savedKeys, setSavedKeys] = useState<WcInjuryType[]>([]);

const handleSave = () => {
  if (!editData) return;
  // mock：标记为已保存（展示保存成功 toast）
  setSavedKeys(prev => [...prev, editData.injuryType]);
  setEditData(null);
};
```

- [ ] **Step 9.1**：实现列表 + 编辑抽屉，抽屉包含：
  - 路径摘要（textarea）
  - 风险标签（tag 输入）
  - 病种特色服务项多选（WC代码 checkbox）
  - **默认评估工具装配区块**：WCAT01/04/08/17 显示为锁定（disabled checkbox，标注「核心必配」），专项工具可增减（PVS 额外锁定 WCAT07/WCAT18）
- [ ] **Step 9.2**：`npm run build:shanghai` 通过
- [ ] **Step 9.3**：提交

```bash
git add frontend/admin/pages/wc/WcInjuryPathsPage.tsx && git commit -m "feat(wc): Task 9 — WcInjuryPathsPage 病种路径库可编辑"
```

---

## Task 10：WcSopTemplatesPage — SOP 模板库（可增删改）

**Files:**
- Modify: `frontend/admin/pages/wc/WcSopTemplatesPage.tsx`

**Tab 切换：** 随访 SOP / 上门 SOP

**列表列：** 模板编号 / 模板名称 / 适用病种 / 适用阶段 / 步骤数 / 状态 / 操作（编辑/停用/复制）

**编辑 modal（全页面遮罩）：**
- 基本信息：模板名称 + 适用病种（多选）+ 适用阶段（多选）
- 步骤列表：每步含步骤名称 + 执行要点 + 凭证类型（下拉）
- 步骤可上移/下移（模拟拖拽排序）
- 「新增步骤」按钮
- 底部「保存」/「取消」

**mock 初始数据：** 3–4 条随访 SOP，2条上门 SOP

- [ ] **Step 10.1**：实现列表 Tab + 顶部「+ 新增模板」按钮（打开空白编辑面板，模板编号自动生成如 WCSOP00X）+ 状态切换（启用/停用）+ 复制功能
- [ ] **Step 10.2**：实现编辑 modal（步骤列表 + 上移/下移）
- [ ] **Step 10.3**：`npm run build:shanghai` 通过
- [ ] **Step 10.4**：提交

```bash
git add frontend/admin/pages/wc/WcSopTemplatesPage.tsx && git commit -m "feat(wc): Task 10 — WcSopTemplatesPage SOP模板库"
```

---

## Task 11：WcKpiRulesPage — KPI 规则配置（行内可编辑）

**Files:**
- Modify: `frontend/admin/pages/wc/WcKpiRulesPage.tsx`

**表格（10行固定）：** KPI代码 / 指标名（只读）/ 目标值 / 黄色阈值 / 红色阈值 / 统计周期 / 操作

**行内编辑模式：**
- 点击「编辑」→ 该行数字字段变为 `<input type="number">`，周期变为 `<select>`
- 点击「保存」→ 校验 `target > warnYellow > warnRed`，通过则显示绿色「已保存」badge，失败则显示红色错误提示
- 指标名称和分子/分母定义（展示在 tooltip 或折叠说明区）不可编辑

**底部 Phase 2 说明区（灰显）：**
- 展示 WCKPI11–WCKPI15，注明「Phase 2 启用」，字段灰显不可编辑

```typescript
const validateRule = (rule: WcKpiRule): string | null => {
  if (rule.target <= rule.warnYellow) return '目标值必须大于黄色阈值';
  if (rule.warnYellow <= rule.warnRed) return '黄色阈值必须大于红色阈值';
  return null;
};
```

- [ ] **Step 11.1**：实现完整 WcKpiRulesPage（行内编辑 + 校验 + Phase 2 区块）
- [ ] **Step 11.2**：`npm run build:shanghai` 通过
- [ ] **Step 11.3**：提交

```bash
git add frontend/admin/pages/wc/WcKpiRulesPage.tsx && git commit -m "feat(wc): Task 11 — WcKpiRulesPage KPI规则行内配置"
```

---

## 最终验证

- [ ] 运行完整 build：`cd /Users/qq.huang/COPY-practice/.worktrees/ltc-rehab/frontend && npm run build:shanghai`
- [ ] 启动 dev server：`npm run dev:shanghai`，在浏览器访问，确认侧边栏出现「工伤康复服务中心」和「工伤康复配置」两个新分组
- [ ] 点击各页面，确认无白屏、无 console error
- [ ] 点击「工伤职工档案」→ 点击张建军 → 进入详情页 4 Tab，确认返回按钮正常
- [ ] 最终提交（如有未提交的改动）

