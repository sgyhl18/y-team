const BASE = (import.meta.env.VITE_API_BASE_URL as string) || 'http://localhost:8080';
const TOKEN_KEY = 'admin_token';

// ── Auth ─────────────────────────────────────────────────────────────────────

export async function adminLogin(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '13700137000', password: 'doctor123' }),
    });
    const json = await res.json();
    if (json.code === 200 && json.data?.accessToken) {
      localStorage.setItem(TOKEN_KEY, json.data.accessToken);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function req<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem(TOKEN_KEY);
  const res = await fetch(`${BASE}/api/v1${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(opts.headers ?? {}),
    },
  });
  const json = await res.json();
  if (json.code !== 200) throw new Error(json.msg || 'API error');
  return json.data as T;
}

// ── Types ─────────────────────────────────────────────────────────────────────

export interface OverviewData {
  totalTasks: number;
  completedTasks: number;
  completionRate: number;
  pendingConfirm: number;
  confirmedSvcs: number;
  approvedSvcs: number;
  totalReferrals: number;
  patientsCovered: number;
  overdueCount: number;
}

export interface TrendPoint {
  date: string;
  taskCount: number;
  serviceCount: number;
}

export interface DoctorStat {
  doctorKey: string;
  name: string;
  title: string;
  department: string;
  totalTasks: number;
  completed: number;
  completionRate: number;
  overdue: number;
  referrals: number;
  confirmedServices: number;
  breakdown: {
    red:    { total: number; completed: number };
    yellow: { total: number; completed: number };
    blue:   { total: number; completed: number };
  };
}

export interface ServiceRecord {
  id: number;
  followupTaskId: number;
  patientKey: string;
  patientName: string;
  doctorKey: string;
  doctorName: string;
  serviceSummary: string | null;
  patientConfirmed: boolean;
  patientConfirmTime: string | null;
  approvalStatus: string;
  approvedAt: string | null;
  createdAt: string;
}

export interface PatientSummary {
  personaKey: string;
  name: string;
  age: number;
  gender: string;
  insuranceType: string;
  chronicCount: number;
  hScore: number;
  pScore: number;
  totalScore: number;
  riskLevel: string;
  monthlyServices: number;
  isLtcEligible: boolean;
}

// ── API calls ─────────────────────────────────────────────────────────────────

export const getOverview    = () => req<OverviewData>('/admin/stats/overview');
export const getTrend       = (days = 30) => req<TrendPoint[]>(`/admin/stats/trend?days=${days}`);
export const getDoctorList  = () => req<DoctorStat[]>('/admin/doctors');
export const getServiceList = (status = '') => req<ServiceRecord[]>(`/admin/services?status=${status}`);
export const approveService = (id: number) => req<Record<string, unknown>>(`/admin/services/${id}/approve`, { method: 'PATCH' });
export const rejectService  = (id: number) => req<Record<string, unknown>>(`/admin/services/${id}/reject`, { method: 'PATCH' });
export const getPatientList = () => req<PatientSummary[]>('/admin/patients');

// ── Service Recommendation Rules ──────────────────────────────────────────────

export interface ServiceRule {
  id: number;
  triggerScenario: string;
  triggerCondition: string | null;
  serviceName: string;
  serviceType: 'paid_link' | 'internal_page' | 'inquiry' | 'free';
  shortDesc: string | null;
  detailDesc: string | null;
  priceHint: string | null;
  linkUrl: string | null;
  internalPage: string | null;
  socialProofCount: number;
  avgRating: number;
  priority: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ServiceRuleInput = Omit<ServiceRule, 'id' | 'createdAt' | 'updatedAt'>;

export const getServiceRules  = () => req<ServiceRule[]>('/admin/service-rules');
export const createServiceRule = (body: ServiceRuleInput) =>
  req<ServiceRule>('/admin/service-rules', { method: 'POST', body: JSON.stringify(body) });
export const updateServiceRule = (id: number, body: ServiceRuleInput) =>
  req<ServiceRule>(`/admin/service-rules/${id}`, { method: 'PUT', body: JSON.stringify(body) });
export const toggleServiceRule = (id: number) =>
  req<{ id: number; active: boolean }>(`/admin/service-rules/${id}/toggle`, { method: 'PATCH' });
export const deleteServiceRule = (id: number) =>
  fetch(`${(import.meta.env.VITE_API_BASE_URL as string) || 'http://localhost:8080'}/api/v1/admin/service-rules/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${localStorage.getItem('admin_token') ?? ''}` },
  });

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
  chronicTags: string[];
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
  evidenceComplete: number;
  careGapId: string | null;
  createdAt: string;
}

export interface CareGapInstance {
  instanceId: string;
  residentName: string;
  residentId: string;
  gapCode: string;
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

// ── Mock Data ──────────────────────────────────────────────────────────────────

const MOCK_CONTRACTS: MedContract[] = [
  { contractId: 'C2024001', residentName: '李建国', gender: '男', age: 67, idMasked: '310***1234', phoneMasked: '138***8888', teamName: '和平里家医团队', doctorName: '张医生', status: 'ACTIVE', signType: 'RENEW', validFrom: '2025-01-01', validTo: '2025-12-31', tags: ['老年', '慢病'], riskColor: 'RED', lastServiceDate: '2026-02-10' },
  { contractId: 'C2024002', residentName: '王秀英', gender: '女', age: 72, idMasked: '310***5678', phoneMasked: '139***9999', teamName: '和平里家医团队', doctorName: '张医生', status: 'ACTIVE', signType: 'NEW', validFrom: '2025-03-01', validTo: '2026-02-28', tags: ['老年'], riskColor: 'YELLOW', lastServiceDate: '2026-01-20' },
  { contractId: 'C2024003', residentName: '陈大明', gender: '男', age: 55, idMasked: '310***9012', phoneMasked: '136***7777', teamName: '控江路家医团队', doctorName: '李医生', status: 'PENDING', signType: 'NEW', validFrom: '2026-03-01', validTo: '2027-02-28', tags: ['慢病'], riskColor: 'BLUE', lastServiceDate: null },
  { contractId: 'C2024004', residentName: '赵美丽', gender: '女', age: 61, idMasked: '310***3456', phoneMasked: '137***6666', teamName: '控江路家医团队', doctorName: '李医生', status: 'SUSPENDED', signType: 'RENEW', validFrom: '2025-06-01', validTo: '2026-05-31', tags: ['孕产'], riskColor: 'YELLOW', lastServiceDate: '2025-12-01' },
  { contractId: 'C2024005', residentName: '刘明华', gender: '男', age: 58, idMasked: '310***7890', phoneMasked: '135***5555', teamName: '大桥街道家医团队', doctorName: '陈医生', status: 'ACTIVE', signType: 'RENEW', validFrom: '2025-04-01', validTo: '2026-03-31', tags: ['慢病', '老年'], riskColor: 'RED', lastServiceDate: '2026-02-15' },
  { contractId: 'C2024006', residentName: '孙雅云', gender: '女', age: 45, idMasked: '310***2345', phoneMasked: '138***4444', teamName: '大桥街道家医团队', doctorName: '陈医生', status: 'EXPIRED', signType: 'NEW', validFrom: '2024-01-01', validTo: '2024-12-31', tags: [], riskColor: 'BLUE', lastServiceDate: '2024-11-20' },
];

const MOCK_CHRONIC: ChronicPatient[] = [
  { residentId: 'R001', residentName: '李建国', gender: '男', age: 67, teamName: '和平里家医团队', doctorName: '张医生', chronicTags: ['HTN', 'DM'], riskColor: 'RED', lastBpSbp: 158, lastBpDbp: 96, bpControlFlag: false, lastHba1c: 8.2, hba1cControlFlag: false, gapDueCount: 4, gapOverdueCount: 2, gapClosed30d: 1, contractStatus: 'ACTIVE', lostFollowupFlag: false },
  { residentId: 'R002', residentName: '王秀英', gender: '女', age: 72, teamName: '和平里家医团队', doctorName: '张医生', chronicTags: ['HTN'], riskColor: 'YELLOW', lastBpSbp: 138, lastBpDbp: 85, bpControlFlag: true, lastHba1c: null, hba1cControlFlag: null, gapDueCount: 2, gapOverdueCount: 0, gapClosed30d: 2, contractStatus: 'ACTIVE', lostFollowupFlag: false },
  { residentId: 'R003', residentName: '陈大明', gender: '男', age: 55, teamName: '控江路家医团队', doctorName: '李医生', chronicTags: ['DM'], riskColor: 'YELLOW', lastBpSbp: null, lastBpDbp: null, bpControlFlag: null, lastHba1c: 7.1, hba1cControlFlag: true, gapDueCount: 3, gapOverdueCount: 1, gapClosed30d: 2, contractStatus: 'PENDING', lostFollowupFlag: false },
  { residentId: 'R004', residentName: '张国强', gender: '男', age: 63, teamName: '控江路家医团队', doctorName: '李医生', chronicTags: ['HTN', 'DM'], riskColor: 'RED', lastBpSbp: 172, lastBpDbp: 102, bpControlFlag: false, lastHba1c: 9.5, hba1cControlFlag: false, gapDueCount: 6, gapOverdueCount: 4, gapClosed30d: 0, contractStatus: 'ACTIVE', lostFollowupFlag: true },
  { residentId: 'R005', residentName: '刘明华', gender: '男', age: 58, teamName: '大桥街道家医团队', doctorName: '陈医生', chronicTags: ['HTN'], riskColor: 'RED', lastBpSbp: 165, lastBpDbp: 98, bpControlFlag: false, lastHba1c: null, hba1cControlFlag: null, gapDueCount: 3, gapOverdueCount: 2, gapClosed30d: 1, contractStatus: 'ACTIVE', lostFollowupFlag: false },
];

const MOCK_WORKORDERS: MedWorkOrder[] = [
  { woId: 'WO2026001', woType: 'FOLLOWUP', residentName: '李建国', residentId: 'R001', teamName: '和平里家医团队', doctorName: '张医生', priority: 'URGENT', windowFrom: '2026-02-28 09:00', windowTo: '2026-02-28 11:00', status: 'IN_PROGRESS', evidenceComplete: 60, careGapId: 'CG001', createdAt: '2026-02-27' },
  { woId: 'WO2026002', woType: 'REFERRAL', residentName: '张国强', residentId: 'R004', teamName: '控江路家医团队', doctorName: '李医生', priority: 'URGENT', windowFrom: '2026-02-28 14:00', windowTo: '2026-02-28 16:00', status: 'PENDING_ACCEPT', evidenceComplete: 0, careGapId: null, createdAt: '2026-02-28' },
  { woId: 'WO2026003', woType: 'ARCHIVE', residentName: '陈大明', residentId: 'R003', teamName: '控江路家医团队', doctorName: '李医生', priority: 'ROUTINE', windowFrom: '2026-03-01 10:00', windowTo: '2026-03-01 12:00', status: 'PENDING_ACCEPT', evidenceComplete: 0, careGapId: null, createdAt: '2026-02-28' },
  { woId: 'WO2026004', woType: 'EDU', residentName: '王秀英', residentId: 'R002', teamName: '和平里家医团队', doctorName: '张医生', priority: 'ROUTINE', windowFrom: '2026-03-03 15:00', windowTo: '2026-03-03 16:00', status: 'DONE', evidenceComplete: 100, careGapId: null, createdAt: '2026-02-25' },
  { woId: 'WO2026005', woType: 'CAREGAP', residentName: '李建国', residentId: 'R001', teamName: '和平里家医团队', doctorName: '张医生', priority: 'ROUTINE', windowFrom: '2026-03-05 09:00', windowTo: '2026-03-05 11:00', status: 'PENDING_ACCEPT', evidenceComplete: 0, careGapId: 'CG002', createdAt: '2026-02-28' },
  { woId: 'WO2026006', woType: 'RETURN', residentName: '刘明华', residentId: 'R005', teamName: '大桥街道家医团队', doctorName: '陈医生', priority: 'URGENT', windowFrom: '2026-02-29 08:00', windowTo: '2026-02-29 10:00', status: 'IN_PROGRESS', evidenceComplete: 30, careGapId: null, createdAt: '2026-02-27' },
];

const MOCK_CAREGAP_INSTANCES: CareGapInstance[] = [
  { instanceId: 'CG001', residentName: '李建国', residentId: 'R001', gapCode: 'HTN_BP', gapName: '血压随访（高血压）', dueDate: '2026-02-15', status: 'OVERDUE', teamName: '和平里家医团队', closedAt: null },
  { instanceId: 'CG002', residentName: '李建国', residentId: 'R001', gapCode: 'DM_HBA1C', gapName: 'HbA1c检测（糖尿病）', dueDate: '2026-02-28', status: 'DUE', teamName: '和平里家医团队', closedAt: null },
  { instanceId: 'CG003', residentName: '张国强', residentId: 'R004', gapCode: 'HTN_BP', gapName: '血压随访（高血压）', dueDate: '2026-01-20', status: 'OVERDUE', teamName: '控江路家医团队', closedAt: null },
  { instanceId: 'CG004', residentName: '张国强', residentId: 'R004', gapCode: 'DM_HBA1C', gapName: 'HbA1c检测（糖尿病）', dueDate: '2026-01-10', status: 'OVERDUE', teamName: '控江路家医团队', closedAt: null },
  { instanceId: 'CG005', residentName: '王秀英', residentId: 'R002', gapCode: 'HTN_BP', gapName: '血压随访（高血压）', dueDate: '2026-02-20', status: 'CLOSED', teamName: '和平里家医团队', closedAt: '2026-02-20' },
  { instanceId: 'CG006', residentName: '陈大明', residentId: 'R003', gapCode: 'DM_LIPID', gapName: '血脂检测（糖尿病）', dueDate: '2026-02-25', status: 'OVERDUE', teamName: '控江路家医团队', closedAt: null },
  { instanceId: 'CG007', residentName: '刘明华', residentId: 'R005', gapCode: 'HTN_BP', gapName: '血压随访（高血压）', dueDate: '2026-02-10', status: 'OVERDUE', teamName: '大桥街道家医团队', closedAt: null },
];

const MOCK_CAREGAP_SUMMARY: CareGapSummary[] = [
  { gapCode: 'HTN_BP',    gapName: '血压随访',   totalDue: 45, overdue: 12, closedThisMonth: 33, closeRate: 73 },
  { gapCode: 'DM_HBA1C',  gapName: 'HbA1c检测', totalDue: 38, overdue: 18, closedThisMonth: 20, closeRate: 53 },
  { gapCode: 'DM_LIPID',  gapName: '血脂检测',   totalDue: 32, overdue: 9,  closedThisMonth: 23, closeRate: 72 },
  { gapCode: 'DM_FUNDUS', gapName: '眼底检查',   totalDue: 28, overdue: 16, closedThisMonth: 12, closeRate: 43 },
];

const MOCK_KPI: KpiTeamStat[] = [
  { teamId: 'T1', teamName: '和平里家医团队',   effectiveContractCount: 312, effectiveContractRate: 87, followupCoverageRate: 78, careGapCloseRate: 65, htnControlRate: 62, dmControlRate: 54, referralCloseRate: 88, satisfactionScore: 4.6 },
  { teamId: 'T2', teamName: '控江路家医团队',   effectiveContractCount: 287, effectiveContractRate: 81, followupCoverageRate: 71, careGapCloseRate: 58, htnControlRate: 57, dmControlRate: 49, referralCloseRate: 82, satisfactionScore: 4.4 },
  { teamId: 'T3', teamName: '大桥街道家医团队', effectiveContractCount: 265, effectiveContractRate: 76, followupCoverageRate: 68, careGapCloseRate: 61, htnControlRate: 59, dmControlRate: 51, referralCloseRate: 79, satisfactionScore: 4.3 },
];

const MOCK_RULES: MedRuleConfig[] = [
  { id: 1, category: 'CARE_GAP', code: 'HTN_BP_Q1',      name: '高血压血压随访（季度）',  configJson: '{"frequency":"QUARTERLY","overdueDays":14,"closeCondition":"BP_RECORDED"}',           active: true,  updatedAt: '2026-01-15' },
  { id: 2, category: 'CARE_GAP', code: 'DM_HBA1C_Q3',    name: '糖尿病HbA1c（季度）',    configJson: '{"frequency":"QUARTERLY","overdueDays":14,"closeCondition":"LAB_HBA1C"}',             active: true,  updatedAt: '2026-01-15' },
  { id: 3, category: 'CARE_GAP', code: 'DM_LIPID_ANNUAL', name: '糖尿病血脂（年度）',      configJson: '{"frequency":"ANNUAL","overdueDays":30,"closeCondition":"LAB_LIPID"}',               active: true,  updatedAt: '2026-01-15' },
  { id: 4, category: 'KPI',      code: 'EFFECTIVE_CONTRACT_B', name: '有效签约口径B',     configJson: '{"condition":"ACTIVE_AND_SERVICE_GTE_1","excludeRules":["DECEASED","RELOCATED"]}',  active: true,  updatedAt: '2026-02-01' },
  { id: 5, category: 'SOP',      code: 'FOLLOWUP_HTN',   name: '高血压随访SOP',           configJson: '{"requiredFields":["bp_sbp","bp_dbp","medication_compliance","symptoms"],"evidenceRequired":["SIGN"]}', active: true, updatedAt: '2026-01-20' },
];

// ── 医疗服务中心 API 函数 ─────────────────────────────────────────────────────

export const getMedContracts = (): Promise<MedContract[]> =>
  req<MedContract[]>('/admin/med/contracts').catch(() => MOCK_CONTRACTS);

export const getMedChronic = (): Promise<ChronicPatient[]> =>
  req<ChronicPatient[]>('/admin/med/chronic').catch(() => MOCK_CHRONIC);

export const getMedWorkOrders = (type: MedWorkOrder['woType'] | '' = ''): Promise<MedWorkOrder[]> =>
  req<MedWorkOrder[]>(`/admin/med/workorders${type ? `?type=${type}` : ''}`).catch(() =>
    type ? MOCK_WORKORDERS.filter(w => w.woType === type) : MOCK_WORKORDERS
  );

export const getCareGapSummary = (): Promise<CareGapSummary[]> =>
  req<CareGapSummary[]>('/admin/med/caregap/summary').catch(() => MOCK_CAREGAP_SUMMARY);

export const getCareGapInstances = (status = ''): Promise<CareGapInstance[]> =>
  req<CareGapInstance[]>(`/admin/med/caregap/instances${status ? `?status=${status}` : ''}`).catch(() =>
    status ? MOCK_CAREGAP_INSTANCES.filter(g => g.status === status) : MOCK_CAREGAP_INSTANCES
  );

export const getMedKpi = (): Promise<KpiTeamStat[]> =>
  req<KpiTeamStat[]>('/admin/med/kpi/teams').catch(() => MOCK_KPI);

export const getMedRules = (): Promise<MedRuleConfig[]> =>
  req<MedRuleConfig[]>('/admin/med/rules').catch(() => MOCK_RULES);

export const updateMedRule = (id: number, body: Partial<MedRuleConfig>): Promise<MedRuleConfig> =>
  req<MedRuleConfig>(`/admin/med/rules/${id}`, { method: 'PATCH', body: JSON.stringify(body) })
    .catch(() => ({ ...(MOCK_RULES.find(r => r.id === id) ?? MOCK_RULES[0]), ...body } as MedRuleConfig));

// ── Phase 2-4 新增类型 ───────────────────────────────────────────────────────

// B: 参保人档案
export interface Member {
  memberId: string;
  name: string;
  gender: string;
  age: number;
  idMasked: string;
  phoneMasked: string;
  insuranceType: string;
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
  slaRemaining: number;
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
  gapScore: number;
  recommendedAction: string;
}

export interface InsuranceProduct {
  productId: string;
  productName: string;
  insurer: string;
  category: string;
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
  tagCategory: string;
  criteria: string;
  memberCount: number;
  active: boolean;
}

export interface HealthTask {
  taskId: string;
  taskName: string;
  category: string;
  points: number;
  frequency: string;
  targetTags: string[];
  active: boolean;
  completionRate: number;
}

// ── Phase 2-4 Mock Data ──────────────────────────────────────────────────────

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

const MOCK_FAMILY_UNITS: FamilyUnit[] = [
  { unitId: 'F001', primaryMember: '李建国', memberCount: 2, members: [{ memberId: 'M001', name: '李建国', relation: '本人', age: 67 }, { memberId: 'M002', name: '王秀英', relation: '配偶', age: 72 }], hgiAvg: 60, coverageProducts: ['城镇职工医保'] },
  { unitId: 'F002', primaryMember: '陈大明', memberCount: 2, members: [{ memberId: 'M003', name: '陈大明', relation: '本人', age: 55 }, { memberId: 'M004', name: '赵美丽', relation: '配偶', age: 45 }], hgiAvg: 81, coverageProducts: ['城乡居民医保','城镇职工医保','商业险'] },
  { unitId: 'F003', primaryMember: '张国强', memberCount: 2, members: [{ memberId: 'M005', name: '张国强', relation: '本人', age: 63 }, { memberId: 'M006', name: '刘明华', relation: '兄弟', age: 58 }], hgiAvg: 51, coverageProducts: ['城乡居民医保','城镇职工医保'] },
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

// ── Phase 2-4 API 函数 ────────────────────────────────────────────────────────

export const getMembers = (): Promise<Member[]> =>
  req<Member[]>('/admin/members').catch(() => MOCK_MEMBERS);

export const getHgiIndex = (): Promise<HgiIndexRecord[]> =>
  req<HgiIndexRecord[]>('/admin/members/hgi-index').catch(() => MOCK_HGI_INDEX);

export const getFamilyUnits = (): Promise<FamilyUnit[]> =>
  req<FamilyUnit[]>('/admin/members/families').catch(() => MOCK_FAMILY_UNITS);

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
