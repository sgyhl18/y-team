/**
 * HGI Health Archive - API Client
 * All backend API calls are encapsulated here.
 * Falls back gracefully when backend is unavailable (offline/demo mode).
 */

import { Page } from './types';

const BASE_URL = (import.meta as any).env?.VITE_API_BASE_URL || '';
const TOKEN_KEY = 'hgi_access_token';
const TOKEN_PERSONA_KEY = 'hgi_access_token_persona';

const DEMO_PERSONA_CREDENTIALS: Record<string, { phone: string; password: string }> = {
  li_main: { phone: '13800138000', password: 'demo123' },
  li_father: { phone: '13800138011', password: 'demo123' },
  li_mother: { phone: '13800138012', password: 'demo123' },
  li_wife: { phone: '13800138013', password: 'demo123' },
  li_child: { phone: '13800138014', password: 'demo123' },
};

// ─── Token Management ────────────────────────────────────────────────────────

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

export function saveToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_PERSONA_KEY);
}

// ─── Core Fetch Wrapper ──────────────────────────────────────────────────────

async function doFetch<T>(path: string, options: RequestInit, token: string | null): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers as Record<string, string>),
  };
  const res = await fetch(`${BASE_URL}/api/v1${path}`, {
    ...options,
    headers,
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      msg = body.message || body.msg || body.error || msg;
    } catch { /* 非 JSON 响应则保留默认 */ }
    throw new Error(msg);
  }
  const json = await res.json();
  if (json.code !== 200) throw new Error(json.msg || 'API error');
  return json.data as T;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  try {
    return await doFetch<T>(path, options, getToken());
  } catch (err: any) {
    // 401 / 403:token 无效(Spring Security 对无 token/失效 token 返 403 而非 401)
    // 或后端重启后旧 token 失效 — re-login 一次重试
    const msg = err?.message ?? '';
    if (msg.includes('401') || msg.includes('403') || msg.toLowerCase().includes('forbidden') || msg.toLowerCase().includes('unauthorized')) {
      const personaKey = getTokenPersona();
      clearToken();
      try {
        if (personaKey && DEMO_PERSONA_CREDENTIALS[personaKey]) {
          const creds = DEMO_PERSONA_CREDENTIALS[personaKey];
          await login(creds.phone, creds.password);
        } else {
          await login('13800138000', 'demo123');
        }
      } catch {
        throw err; // backend unreachable, surface original error
      }
      return await doFetch<T>(path, options, getToken());
    }
    throw err;
  }
}

// ─── Auth ────────────────────────────────────────────────────────────────────

export interface LoginResponse {
  accessToken: string;
  tokenType: string;
  personaKey: string;
  name: string;
}

export interface EnrollmentCountData {
  activeCount: number;
}

export async function login(phone: string, password: string): Promise<LoginResponse> {
  const res = await fetch(`${BASE_URL}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, password }),
    signal: AbortSignal.timeout(5000),
  });
  const json = await res.json();
  if (json.code === 200) {
    saveToken(json.data.accessToken);
    if (json.data?.personaKey) {
      localStorage.setItem(TOKEN_PERSONA_KEY, json.data.personaKey);
    }
    return json.data as LoginResponse;
  }
  throw new Error(json.msg || 'Login failed');
}

function getTokenPersona(): string | null {
  return localStorage.getItem(TOKEN_PERSONA_KEY);
}

export async function ensurePersonaSession(personaKey: string): Promise<void> {
  const creds = DEMO_PERSONA_CREDENTIALS[personaKey];
  if (!creds) {
    return;
  }
  if (isTokenValid() && getTokenPersona() === personaKey) {
    return;
  }
  clearToken();
  await login(creds.phone, creds.password);
}

export const getEnrollmentCount = (): Promise<EnrollmentCountData> =>
  request<EnrollmentCountData>('/stats/enrollment-count');

// ─── Profiles ────────────────────────────────────────────────────────────────

export interface ProfileData {
  id: number;
  personaKey: string;
  name: string;
  birthDate: string;
  gender: string;
  insuranceType: string;
  phone?: string;
  relation: string;
  isLtcEligible: boolean;
  ltcLevel?: string;
  isChronicDisease: boolean;
}

export const getProfiles = (): Promise<ProfileData[]> =>
  request<ProfileData[]>('/profiles');

export const getProfile = (key: string): Promise<ProfileData> =>
  request<ProfileData>(`/profiles/${key}`);

// ─── Overview ────────────────────────────────────────────────────────────────

export interface OverviewData {
  hScore: number;
  pScore: number;
  total: number;
  label: string;
  tasks: TaskData[];
  populationLayer?: string | null;
  recentIncidents?: RecentIncident[];
  computedAt?: string | null;
  careGapOverdue?: boolean;
  ltcRiskColorRed?: boolean;
}

export const getOverview = (key: string): Promise<OverviewData> =>
  request<OverviewData>(`/overview/${key}`);

// ─── Health ──────────────────────────────────────────────────────────────────

export interface HealthAnalysis {
  hScore: number;
  scoreLabel: string;
  diseases: DiseaseData[];
  systemAbnormalities: string[];
}

export interface DiseasePathwayMilestoneStep {
  id: string;
  name: string;
  status: 'COMPLETED' | 'IN_PROGRESS' | 'UPCOMING';
  completedDate: string | null;
}

export interface DiseasePathwayMilestone {
  id: string;
  name: string;
  status: 'COMPLETED' | 'IN_PROGRESS' | 'UPCOMING';
  completedDate: string | null;
  steps: DiseasePathwayMilestoneStep[];
}

export interface DiseasePathwayData {
  diseaseCode: string | null;
  diseaseName: string;
  tier: string;
  enrolledDate: string | null;
  progressPercent: number;
  currentMilestoneName: string | null;
  milestones: DiseasePathwayMilestone[];
}

export type ChecklistStatus = 'PENDING' | 'COMPLETED';

export interface ServiceChecklistData {
  [itemId: string]: ChecklistStatus;
}

export interface DiseaseData {
  id: number;
  diseaseName: string;
  icdCode: string;
  severity: string;
  description: string;
  systemCategory: string;
}

export interface RadarData {
  diseaseBurden: number;
  recentStability: number;
  medicationAdherence: number;
  followupCompletion: number;
  activeManagement: number;
}

export interface VitalData {
  id: number;
  metricType: string;
  value1: number;
  value2?: number;
  unit: string;
  source: string;
  measuredAt: string;
  trendFactors?: {
    trendDirection: 'UP' | 'DOWN' | 'FLAT';
    latestValue: number;
    compareWithPrevious?: number | null;
    statusBand: 'NORMAL' | 'BORDERLINE' | 'HIGH';
  };
}

export const getHealthAnalysis = (key: string): Promise<HealthAnalysis> =>
  request<HealthAnalysis>(`/health/${key}/analysis`);

export const getHealthRadar = (key: string): Promise<RadarData> =>
  request<RadarData>(`/health/${key}/radar`);

export const getVitals = (key: string, metric: string): Promise<VitalData[]> =>
  request<VitalData[]>(`/health/${key}/vitals/${metric}`);

export interface PdcScoreData {
  pdcRatio: number;
  includedSources: string[];
  calculationNote: string;
  medicationCount?: number;
}

export const getPdcScore = (key: string): Promise<PdcScoreData> =>
  request<PdcScoreData>(`/health/${key}/pdc-score`);

export const recordVital = (key: string, data: Partial<VitalData>): Promise<VitalData> =>
  request<VitalData>(`/health/${key}/vitals`, {
    method: 'POST',
    body: JSON.stringify(data),
  });

export const getManagementTasks = (key: string): Promise<TaskData[]> =>
  request<TaskData[]>(`/health/${key}/management-tasks`);

const MOCK_DISEASE_PATHWAY: Record<string, DiseasePathwayData[]> = {
  li_father: [{
    diseaseCode: 'STROKE_rehab',
    diseaseName: '脑卒中康复管理',
    tier: 'QUEUE',
    enrolledDate: '2026-03-01',
    progressPercent: 50,
    currentMilestoneName: '30天随访与用药连续性',
    milestones: [
      { id: 'MS_ST_01', name: '入组与首次评估', status: 'COMPLETED', completedDate: '2026-03-05', steps: [] },
      { id: 'MS_ST_02', name: '30天随访与用药连续性', status: 'IN_PROGRESS', completedDate: null, steps: [] },
    ],
  }],
  li_mother: [{
    diseaseCode: 'DM_comp',
    diseaseName: '糖尿病管理',
    tier: 'HIGH_RISK',
    enrolledDate: '2026-03-01',
    progressPercent: 45,
    currentMilestoneName: '季度随访与指标达标',
    milestones: [
      { id: 'MS_DM_01', name: '入组评估与方案制定', status: 'COMPLETED', completedDate: '2026-03-10', steps: [] },
      { id: 'MS_DM_02', name: '季度随访与指标达标', status: 'IN_PROGRESS', completedDate: null, steps: [] },
    ],
  }],
};

export const getDiseasePathway = async (personaKey: string): Promise<DiseasePathwayData[]> => {
  try {
    return await request<DiseasePathwayData[]>(`/health/${personaKey}/disease-pathway`);
  } catch {
    return MOCK_DISEASE_PATHWAY[personaKey] ?? [];
  }
};

export const getServiceChecklist = async (personaKey: string): Promise<ServiceChecklistData> => {
  try {
    return await request<ServiceChecklistData>(`/health/${personaKey}/service-checklist`);
  } catch {
    return {};
  }
};

export const updateServiceChecklistItem = (personaKey: string, itemId: string, status: ChecklistStatus): Promise<void> =>
  request<void>(`/health/${personaKey}/service-checklist/${itemId}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });

export interface PatientCareGap {
  id: number;
  gapCode: string;
  gapName: string;
  personaKey: string;
  patientName: string;
  dueDate: string | null;
  anchorDate: string | null;
  status: string;
  riskLevel: string | null;
  teamName: string | null;
  evidenceJson: string | null;
  exemptReason: string | null;
  closedConditionKey: string | null;
}

export const getPatientCareGaps = (key: string): Promise<PatientCareGap[]> =>
  request<PatientCareGap[]>(`/health/${key}/care-gaps`);

// ─── Messages ───────────────────────────────────────────────────────────────

export interface MessageItem {
  id: number;
  conversationKey: string;
  senderType: 'DOCTOR' | 'PATIENT';
  senderKey: string;
  receiverKey: string;
  messageType: 'TEXT' | 'SYSTEM' | 'TASK';
  content: string;
  taskId: number | null;
  status: 'SENT' | 'DELIVERED' | 'READ';
  readAt: string | null;
  createdAt: string;
}

export const getConversation = (conversationKey: string): Promise<MessageItem[]> =>
  request<MessageItem[]>(`/messages/${conversationKey}`);

export const postMessage = (
  conversationKey: string,
  body: {
    senderType: string;
    senderKey: string;
    receiverKey: string;
    content: string;
    messageType?: string;
  }
): Promise<MessageItem> =>
  request<MessageItem>(`/messages/${conversationKey}`, {
    method: 'POST',
    body: JSON.stringify(body),
  });

export const markConversationRead = (conversationKey: string, readerKey: string): Promise<void> =>
  request<void>(`/messages/${conversationKey}/read?readerKey=${encodeURIComponent(readerKey)}`, {
    method: 'PATCH',
  });

// ─── Records ─────────────────────────────────────────────────────────────────

export interface MedicalSummary {
  total: number;
  pool: number;
  account: number;
  cash: number;
}

export interface MedicalRecordData {
  id: number;
  visitDate: string;
  hospitalName: string;
  department: string;
  visitType: string;
  diagnosis: string;
  totalCost: number;
  poolPaid: number;
  accountPaid: number;
  cashPaid: number;
}

export interface MedicalRecordsResponse {
  summary: MedicalSummary;
  records: MedicalRecordData[];
  totalElements: number;
  totalPages: number;
  currentPage: number;
  hasMore: boolean;
}

export interface AnnualBillData {
  year: number;
  totalCost: number;
  poolPaid: number;
  accountPaid: number;
  commercialPaid: number;
  cashPaid: number;
  visits: number;
  admissions: number;
}

export const getAnnualBill = (key: string, year = 2025): Promise<AnnualBillData> =>
  request<AnnualBillData>(`/health/${key}/annual-bill?year=${year}`);

export interface InbodyResultData {
  date: string;
  weight: number;
  bmi: number;
  bodyFat: number;
  muscleMass: number;
  visceral: number;
  bmr: number;
}

export const getInbodyResults = (key: string): Promise<InbodyResultData[]> =>
  request<InbodyResultData[]>(`/health/${key}/inbody`);

export interface LtcRecordData {
  id: number;
  serviceDate: string;
  serviceType: string;
  caregiverName: string;
  durationHours: number;
  fundPaid: number;
  personalPaid: number;
  status: string;
}

export interface LtcQuota {
  totalSessions: number;
  usedSessions: number;
  remainingSessions: number;
  personalPaidTotal: number;
}

export interface LtcRecordsResponse {
  quota: LtcQuota | Record<string, never>;
  records: LtcRecordData[];
  totalElements: number;
  totalPages: number;
  currentPage: number;
  hasMore: boolean;
}

export interface ExamReportData {
  id: number;
  examDate: string;
  source: string;
  summary: string;
  abnormalCount: number;
}

export interface ExamReportsResponse {
  records: ExamReportData[];
  totalElements: number;
  totalPages: number;
  currentPage: number;
  hasMore: boolean;
}

export const getMedicalRecords = (key: string, page = 1, size = 10): Promise<MedicalRecordsResponse> =>
  request<MedicalRecordsResponse>(`/records/${key}/medical?page=${page}&size=${size}`);

export const getLtcRecords = (key: string, page = 1, size = 10): Promise<LtcRecordsResponse> =>
  request<LtcRecordsResponse>(`/records/${key}/ltc?page=${page}&size=${size}`);

export const getExamReports = (key: string, page = 1, size = 10): Promise<ExamReportsResponse> =>
  request<ExamReportsResponse>(`/records/${key}/exams?page=${page}&size=${size}`);

// ─── Guarantee ───────────────────────────────────────────────────────────────

export interface CoverageAnalysisItem {
  code: string;
  name: string;
  premium: number;
  covered: number;
  netBenefit: number;
  recommended: boolean;
}

export interface GuaranteeData {
  pScore: number;
  cashPaid6m: number;
  accountPaid6m: number;
  riskLevel: string;
  drugGap: boolean;
  riskDesc: string;
  heldPolicyCodes: string[];
  coverageAnalysis: CoverageAnalysisItem[];
  oopAbovePi?: number;
}

export const getGuarantee = (key: string): Promise<GuaranteeData> =>
  request<GuaranteeData>(`/guarantee/${key}`);

// ─── Score Explain ────────────────────────────────────────────────────────────

// ─── H 分维度 ─────────────────────────────────────────────────────────────────
// 算法来源：frontend/docs/algorithm/h-score.md
// ⚠️  维度名称和权重不可自行编造，必须对照算法文档
// 患病人群 key: M1(30) / M2(20) / M3_PDC(20) / M3_CHECK(30)
// 健康人群 key: M1(30) / M2(20) / M4(50)
export interface ScoreDimension {
  key: string;
  name: string;
  weight: number;       // percentage weight in H-score (e.g. 30 for M1)
  score: number;        // 0–100 (normalized for display)
  rawScore?: number;    // actual weighted score (e.g. 0–30 for dim A)
  maxScore?: number;    // max possible raw score (e.g. 30 for dim A)
  hasData: boolean;     // true = real data used; false = default/estimated
  dataDesc: string;     // what was found (or not found)
  missingData: string;  // what field is missing (empty string if nothing missing)
  actionHint: string;   // suggestion to improve (empty if nothing to do)
  actionType: string;   // 'appointment' | 'upload_report' | 'exercise' | ''
}

// ─── P 分构成 ─────────────────────────────────────────────────────────────────
// 算法来源：frontend/docs/algorithm/p-score.md
// P = 100 × (1 − 0.7×probDisaster/100 − 0.3×currentOopRatio/100)
// rTier / rCoeff 来自 R 分模型，见 frontend/docs/algorithm/r-score.md
export interface PBreakdown {
  probDisaster: number;       // 灾难性支出概率 0-100 (%)
  expectedOopAmount: number;  // 预期年度自付金额（元）
  currentOopRatio: number;    // 当前自付比例 0-100 (%)
  piThreshold: number;        // 灾难性支出阈值（城市定值，元）
  rTier: 'R0' | 'R1' | 'R2' | 'R3';
  rCoeff: number;             // R0=1.03, R1=1.00, R2=0.97, R3=0.94
  pFormula: string;           // 公式字符串，如 "100×(1−0.7×8%−0.3×28%)=86"
}

export interface ScoreExplainData {
  formulaDesc: string;
  isHealthy: boolean;   // true=健康人群(M1+M2+M4), false=患病人群(M1+M2+M3_PDC+M3_Check)
  hScore: number;
  pScore: number;
  totalScore: number;
  hDimensions: ScoreDimension[];
  pBreakdown: PBreakdown;
}


export const getScoreExplain = (key: string): Promise<ScoreExplainData> =>
  request<ScoreExplainData>(`/health/${key}/score-explain`);

// ─── P-05: 同龄 HGI 占比 peer-rank(brainstorm-decisions.md P-05 最终决策)────
// 后端 TODO: GET /api/v1/health/{userId}/peer-rank?gender=M&ageGroup=60-69
// 返回 { bucketCode, percentile, sampleSize, updatedAt } 4 字段缺一不可
// 固定 12 桶: {M,F} × {5-14, 15-24, 25-44, 45-59, 60-74, 75+}
// 样本 <50 时前端显示"样本不足,仅供参考"

export interface PeerRankData {
  bucketCode: string;      // 如 "M_60-74"
  percentile: number;      // 0-100,表示用户 HGI 在该桶内的百分位
  sampleSize: number;      // 桶内样本量(<50 需标注"样本不足")
  updatedAt: string;       // ISO 8601,"as of" 日期
}

const MOCK_PEER_RANK: Record<string, PeerRankData> = {
  li_main:   { bucketCode: 'M_25-44', percentile: 35, sampleSize: 1820, updatedAt: '2026-04-13T03:00:00Z' },
  li_wife:   { bucketCode: 'F_25-44', percentile: 18, sampleSize: 1964, updatedAt: '2026-04-13T03:00:00Z' },
  li_father: { bucketCode: 'M_60-74', percentile: 72, sampleSize: 2103, updatedAt: '2026-04-13T03:00:00Z' },
  li_mother: { bucketCode: 'F_60-74', percentile: 58, sampleSize: 2291, updatedAt: '2026-04-13T03:00:00Z' },
  li_child:  { bucketCode: 'M_5-14',  sampleSize: 32, percentile: 12, updatedAt: '2026-04-13T03:00:00Z' },  // 样本不足场景
};

export const getPeerRank = async (personaKey: string): Promise<PeerRankData> => {
  try {
    return await request<PeerRankData>(`/health/${personaKey}/peer-rank`);
  } catch {
    return MOCK_PEER_RANK[personaKey] ?? MOCK_PEER_RANK.li_main;
  }
};

export const PEER_RANK_SAMPLE_INSUFFICIENT_THRESHOLD = 50;

// ─── C-05: 紧急联系人 emergency_contacts(brainstorm-decisions.md C-05 最终决策)─
// 存储在 health_profiles.emergency_contacts JSONB 数组
// 最多 3 个,最少 1 个(参保人激活时强制)
// 家医可代填,卫健同步作为可选不覆盖用户已填

export type EmergencyContactRelation = '配偶' | '子女' | '父母' | '其他';

export interface EmergencyContact {
  name: string;
  phone: string;
  relation: EmergencyContactRelation;
  priority: 1 | 2 | 3;
}

const MOCK_EMERGENCY_CONTACTS: Record<string, EmergencyContact[]> = {
  li_main: [
    { name: '李妻', phone: '139-0000-1002', relation: '配偶', priority: 1 },
    { name: '李父', phone: '139-0000-1003', relation: '父母', priority: 2 },
  ],
  li_father: [
    { name: '李健', phone: '139-0000-1001', relation: '子女', priority: 1 },
    { name: '王双控', phone: '139-0000-1004', relation: '配偶', priority: 2 },
  ],
  li_mother: [
    { name: '李健', phone: '139-0000-1001', relation: '子女', priority: 1 },
    { name: '李长护', phone: '139-0000-1003', relation: '配偶', priority: 2 },
  ],
  li_wife: [
    { name: '李健', phone: '139-0000-1001', relation: '配偶', priority: 1 },
  ],
  li_child: [
    { name: '李健', phone: '139-0000-1001', relation: '父母', priority: 1 },
    { name: '李妻', phone: '139-0000-1002', relation: '父母', priority: 2 },
  ],
};

export const getEmergencyContacts = async (personaKey: string): Promise<EmergencyContact[]> => {
  try {
    return await request<EmergencyContact[]>(`/health/${personaKey}/emergency-contacts`);
  } catch {
    return MOCK_EMERGENCY_CONTACTS[personaKey] ?? [];
  }
};

export const updateEmergencyContacts = (personaKey: string, contacts: EmergencyContact[]): Promise<void> =>
  request<void>(`/health/${personaKey}/emergency-contacts`, {
    method: 'PUT',
    body: JSON.stringify({ contacts }),
  });

export interface AppMessageData {
  id: string;
  sender: string;
  topic: string;
  body: string;
  createdAt: string;
  expiresAt: string;
  readAt: string | null;
}

export const getAppMessages = (personaKey: string, unreadOnly = false): Promise<AppMessageData[]> =>
  request<AppMessageData[]>(`/health/${personaKey}/messages?unreadOnly=${unreadOnly}`);

export const markAppMessageRead = (personaKey: string, messageId: string): Promise<void> =>
  request<void>(`/health/${personaKey}/messages/${messageId}/read`, {
    method: 'PATCH',
  });

// ─── Member Policies ─────────────────────────────────────────────────────────

export interface PolicyProductItem {
  productCode: string;
  productName: string;
  productType: string;
  annualPremium: number;
  description: string;
  held: boolean;
}

// 按城市前缀过滤，确保北京/益阳项目只展示本城市保险产品
const CITY_PRODUCT_PREFIX: Record<string, string> = {
  shanghai: 'SH_',
  beijing:  'BJ_',
  yiyang:   'HN_',
};

// Mock fallback：后端不可用时展示各 persona 已投保的产品（held:true）供 demo
const MOCK_HELD_POLICIES: Record<string, PolicyProductItem[]> = {
  li_main: [
    { productCode: 'SH_HIGH_END', productName: '高端医疗险（上海版）', productType: 'enterprise_sup', annualPremium: 3600, description: '特定疾病顶尖医疗资源与创新疗法', held: true },
    { productCode: 'BJ_HIGH_END', productName: '高端医疗险（北京版）', productType: 'enterprise_sup', annualPremium: 3600, description: '特定疾病顶尖医疗资源与创新疗法', held: true },
    { productCode: 'HN_GAODUAN',  productName: '高端医疗险（湖南版）', productType: 'enterprise_sup', annualPremium: 2800, description: '特定疾病顶尖医疗资源与创新疗法', held: true },
  ],
  li_wife: [],
  li_father: [
    { productCode: 'SH_YINBAO',  productName: '专病防治险（上海版）', productType: 'huimin', annualPremium: 299, description: '三高、ADPD、癌症保障，心脑梗住院100%兜底', held: true },
    { productCode: 'BJ_YINBAO',  productName: '专病防治险（北京版）', productType: 'huimin', annualPremium: 299, description: '三高、ADPD、癌症保障，心脑梗住院100%兜底', held: true },
    { productCode: 'HN_YINBAO',  productName: '专病防治险（湖南版）', productType: 'huimin', annualPremium: 249, description: '三高、ADPD、癌症保障，心脑梗住院100%兜底', held: true },
  ],
  li_mother: [
    { productCode: 'SH_YINBAO',  productName: '专病防治险（上海版）', productType: 'huimin', annualPremium: 299, description: '三高、ADPD、癌症保障，心脑梗住院100%兜底', held: true },
    { productCode: 'BJ_YINBAO',  productName: '专病防治险（北京版）', productType: 'huimin', annualPremium: 299, description: '三高、ADPD、癌症保障，心脑梗住院100%兜底', held: true },
    { productCode: 'HN_YINBAO',  productName: '专病防治险（湖南版）', productType: 'huimin', annualPremium: 249, description: '三高、ADPD、癌症保障，心脑梗住院100%兜底', held: true },
  ],
  li_child: [
    { productCode: 'SH_ERBAO',    productName: '沪儿保',              productType: 'huimin', annualPremium: 0,   description: '儿童门急诊及住院专属补充险，免费投保', held: true },
    { productCode: 'BJ_XUEPING',  productName: '升级学平险（北京版）', productType: 'huimin', annualPremium: 79,  description: '在校学生住院意外全保障，仅¥79/年',    held: true },
    { productCode: 'HN_XUEPING',  productName: '升级学平险（湖南版）', productType: 'huimin', annualPremium: 59,  description: '在校学生住院意外全保障，仅¥59/年',    held: true },
  ],
};

export const getMyPolicies = (key: string): Promise<PolicyProductItem[]> =>
  request<PolicyProductItem[]>(`/policies/${key}`)
    .then(products => {
      const prefix = CITY_PRODUCT_PREFIX[CITY_CODE];
      return prefix ? products.filter(p => p.productCode.startsWith(prefix)) : products;
    });

export const addMyPolicy = (key: string, productCode: string): Promise<void> =>
  request<void>(`/policies/${key}/${productCode}`, { method: 'POST' });

export const removeMyPolicy = (key: string, productCode: string): Promise<void> =>
  request<void>(`/policies/${key}/${productCode}`, { method: 'DELETE' });

export const recalculateScore = (key: string): Promise<void> =>
  request<void>(`/hgi/${key}/recalculate`, { method: 'POST' });

// ─── Tasks ───────────────────────────────────────────────────────────────────

// 规则依据：frontend/rules/07-pathway-tasks.md
export interface TaskData {
  id: number;
  personaKey: string;
  title: string;
  description: string;
  taskType: string;       // MONITORING/ASSESSMENT/SCREENING/LAB/FOLLOWUP/EDUCATION/EXERCISE
  frequency: string;      // 每天/每季度/每半年/每年
  unlockPoints: number;   // 完成得健康积分（0=无积分，显示 unlockBenefit）
  unlockBenefit: string;  // 完成解锁健康权益描述
  priority: string;
  actionType: string;
  actionLabel: string;
  completed: boolean;
}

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

export interface InsuranceRecsData {
  recs: InsuranceRec[];
  uncoveredGaps: string[];
  uncoveredGapCount: number;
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

// ─── 北京版保障推荐（与 V39 BJ_COMMERCIAL productCode 对齐）─────────────────
// 规则依据：frontend/shared/city-configs/beijing.ts products 字段（6款产品）
export const MOCK_INS_RECS_BJ: Record<string, InsuranceRec[]> = {
  li_main: [
    {
      productCode: 'BJ_XINTUANXIAN',
      productName: '新团险（北京版）',
      badge: '新团险',
      tagline: '北京政府指导企补产品，最高保额200万元',
      gapDesc: '当前医保外住院及门特自付缺口尚未覆盖',
      pScoreGain: 0,
      pScoreAfter: 100,
      theme: 'blue',
      actionLabel: '去投保',
    },
  ],
  li_wife: [
    {
      productCode: 'BJ_HIGH_END',
      productName: '高端医疗险（北京版）',
      badge: '高端医疗险',
      tagline: '协和、北医三院特需+原研药全覆盖',
      gapDesc: '顶级三甲特需诊疗及原研药自费风险未覆盖',
      pScoreGain: 12,
      theme: 'violet',
      actionLabel: '去了解',
    },
  ],
  li_child: [
    {
      productCode: 'BJ_XUEPING',
      productName: '升级学平险（北京版）',
      badge: '学平险',
      tagline: '在校学生住院意外全保障，仅¥79/年',
      gapDesc: '儿童住院及校内外意外伤害保障缺口',
      pScoreGain: 7,
      theme: 'sky',
      actionLabel: '去投保',
    },
  ],
  li_father: [
    {
      productCode: 'BJ_ZHUANBING',
      productName: '专病防治险（北京版）',
      badge: '专病防治',
      tagline: '脑卒中并发症住院+长护补充双重保障',
      gapDesc: '脑卒中并发症自费及长护给付外缺口',
      pScoreGain: 8,
      theme: 'orange',
      actionLabel: '去了解',
    },
  ],
  li_mother: [
    {
      productCode: 'BJ_ZHUANBING',
      productName: '专病防治险（北京版）',
      badge: '专病防治',
      tagline: '糖尿病+高血压专病用药及并发症全保',
      gapDesc: '慢病专病用药及并发症住院自费缺口',
      pScoreGain: 9,
      theme: 'emerald',
      actionLabel: '去了解',
    },
  ],
};

// ─── 益阳/湖南版保障推荐（与 V38 HN_COMMERCIAL productCode 对齐）────────────
// 规则依据：frontend/shared/city-configs/yiyang.ts products 字段
export const MOCK_INS_RECS_HN: Record<string, InsuranceRec[]> = {
  li_main: [
    {
      productCode: 'HN_FENGDI',
      productName: '年度风险兜底保险（湖南版）',
      badge: '兜底保障',
      tagline: '参保居民年度灾难性自付零负担',
      gapDesc: '当前年度自付超2万元后缺口尚未覆盖',
      pScoreGain: 0,
      pScoreAfter: 100,
      theme: 'blue',
      actionLabel: '去激活',
    },
  ],
  li_wife: [
    {
      productCode: 'HN_HIGH_END',
      productName: '高端医疗险（湖南版）',
      badge: '高端医疗险',
      tagline: '益阳三甲特需+原研药全覆盖',
      gapDesc: '高端诊疗及原研药自费风险未覆盖',
      pScoreGain: 12,
      theme: 'violet',
      actionLabel: '去了解',
    },
  ],
  li_child: [
    {
      productCode: 'HN_XUEPING',
      productName: '升级学平险（湖南版）',
      badge: '学平险',
      tagline: '在校学生住院意外全保障，仅¥59/年',
      gapDesc: '儿童住院及校内外意外伤害保障缺口',
      pScoreGain: 7,
      theme: 'sky',
      actionLabel: '去投保',
    },
  ],
  li_father: [
    {
      productCode: 'HN_ZHUANBING',
      productName: '专病防治险（湖南版）',
      badge: '专病防治',
      tagline: '脑卒中并发症住院+长护补充双重保障',
      gapDesc: '脑卒中并发症自费及长护给付外缺口',
      pScoreGain: 8,
      theme: 'orange',
      actionLabel: '去了解',
    },
  ],
  li_mother: [
    {
      productCode: 'HN_ZHUANBING',
      productName: '专病防治险（湖南版）',
      badge: '专病防治',
      tagline: '糖尿病+高血压专病用药及并发症全保',
      gapDesc: '慢病专病用药及并发症住院自费缺口',
      pScoreGain: 9,
      theme: 'emerald',
      actionLabel: '去了解',
    },
  ],
};

// ─── 失能评估分级（ltcAssessmentTier）——————————————————————————————————————
// li_father 已通过重度失能评估，其余 persona 未评估
export const MOCK_LTC_ASSESSMENT: Record<string, 'SEVERE' | 'MODERATE' | 'MILD' | null> = {
  li_main:   null,
  li_wife:   null,
  li_father: 'SEVERE',
  li_mother: null,
  li_child:  null,
};

// ─── 情境感知摘要（效率模式首页）───────────────────────────────────────────
// 架构说明：前端传 since 时间戳，后端返回时间窗内的错过事项+近期计划+AI叙事

export interface MissedItem {
  id: string;
  personaKey: string;
  personaName: string;
  type: 'care-confirm' | 'task' | 'vital-missing' | 'followup';
  title: string;
  daysAgo: number;
  actionLabel: string;
  actionPage: Page;
}

export interface UpcomingItem {
  id: string;
  personaKey: string;
  personaName: string;
  type: 'appointment' | 'care-service' | 'task-due' | 'followup';
  title: string;
  daysFromNow: number;
  dateLabel: string;
}

export interface ContextualTrend {
  label: string;
  direction: 'up' | 'down' | 'stable';
  value: string;
}

export interface ContextualSummary {
  timeWindowDays: number;
  aiNarrative: string;
  missedItems: MissedItem[];
  upcomingItems: UpcomingItem[];
  trends: ContextualTrend[];
  scoreDelta: { hDelta: number | null; pDelta: number | null };
  suggestedActions: {
    label: string;
    page: Page;
    iconType: 'activity' | 'check' | 'calendar' | 'chat';
  }[];
}

export const MOCK_CONTEXTUAL_SUMMARY: Record<string, ContextualSummary> = {
  li_main: {
    timeWindowDays: 3,
    aiNarrative: '欢迎回来，李健。这3天家里有2件事需要关注：王双控血压连续未记录，父亲的护理服务也快到确认截止了。',
    missedItems: [
      { id: 'm1', personaKey: 'li_mother', personaName: '王双控', type: 'vital-missing', title: '血压连续2天未记录',   daysAgo: 2, actionLabel: '补录',     actionPage: 'blood-pressure' },
      { id: 'm2', personaKey: 'li_father', personaName: '李长护', type: 'care-confirm',  title: '护理服务确认已过期', daysAgo: 1, actionLabel: '立即处理', actionPage: 'care-confirm' },
    ],
    upcomingItems: [
      { id: 'u1', personaKey: 'li_mother', personaName: '王双控', type: 'appointment',   title: '慢病复诊',         daysFromNow: 1, dateLabel: '明天' },
      { id: 'u2', personaKey: 'li_father', personaName: '李长护', type: 'care-service',  title: '长护服务到期确认', daysFromNow: 2, dateLabel: '后天' },
    ],
    trends: [
      { label: '王双控血压',     direction: 'up',     value: '近7天偏高，需关注' },
      { label: '李长护护理完成率', direction: 'up',   value: '较上周 +20%' },
    ],
    scoreDelta: { hDelta: 2, pDelta: 0 },
    suggestedActions: [
      { label: '记录血压', page: 'blood-pressure', iconType: 'activity' },
      { label: '确认护理', page: 'care-confirm',    iconType: 'check' },
    ],
  },
  li_father: {
    timeWindowDays: 1,
    aiNarrative: '早上好，李长护。今天有1项护理服务需要确认，用药提醒也在等您。',
    missedItems: [],
    upcomingItems: [
      { id: 'u1', personaKey: 'li_father', personaName: '您', type: 'care-service', title: '今日长护服务确认', daysFromNow: 0, dateLabel: '今天' },
    ],
    trends: [
      { label: '血压', direction: 'stable', value: '近7天稳定达标' },
    ],
    scoreDelta: { hDelta: 0, pDelta: 0 },
    suggestedActions: [
      { label: '确认护理', page: 'care-confirm', iconType: 'check' },
      { label: '今日用药', page: 'online-rx',    iconType: 'activity' },
    ],
  },
  li_mother: {
    timeWindowDays: 2,
    aiNarrative: '王双控，这2天的血糖记录有一天缺失，建议今天补上，明天还有复诊安排。',
    missedItems: [
      { id: 'm1', personaKey: 'li_mother', personaName: '您', type: 'vital-missing', title: '血糖昨日未记录', daysAgo: 1, actionLabel: '补录', actionPage: 'blood-glucose' },
    ],
    upcomingItems: [
      { id: 'u1', personaKey: 'li_mother', personaName: '您', type: 'appointment', title: '糖尿病门慢特复诊', daysFromNow: 1, dateLabel: '明天' },
    ],
    trends: [
      { label: '空腹血糖', direction: 'stable', value: '近14天控制达标' },
    ],
    scoreDelta: { hDelta: 1, pDelta: 0 },
    suggestedActions: [
      { label: '记录血糖', page: 'blood-glucose', iconType: 'activity' },
      { label: '查看复诊', page: 'appointment',   iconType: 'calendar' },
    ],
  },
  li_wife: {
    timeWindowDays: 7,
    aiNarrative: '好久不见，张安康！这周健康任务完成情况不错，有一张体检报告还没上传，顺手处理一下吧。',
    missedItems: [
      { id: 'm1', personaKey: 'li_wife', personaName: '您', type: 'task', title: '体检报告待上传', daysAgo: 3, actionLabel: '上传报告', actionPage: 'medical-assistant' },
    ],
    upcomingItems: [
      { id: 'u1', personaKey: 'li_wife', personaName: '您', type: 'task-due', title: '女性专项筛查任务', daysFromNow: 2, dateLabel: '后天' },
    ],
    trends: [
      { label: 'H 健康分', direction: 'up', value: '本周预计 +3' },
    ],
    scoreDelta: { hDelta: 3, pDelta: 1 },
    suggestedActions: [
      { label: '上传报告', page: 'medical-assistant', iconType: 'activity' },
      { label: '查看任务', page: 'home',              iconType: 'check' },
    ],
  },
  li_child: {
    timeWindowDays: 1,
    aiNarrative: '今日提示：李小康的视力检查预约还未安排，建议本周内完成。',
    missedItems: [],
    upcomingItems: [
      { id: 'u1', personaKey: 'li_child', personaName: '李小康', type: 'task-due', title: '视力检查待预约', daysFromNow: 0, dateLabel: '今天' },
    ],
    trends: [
      { label: '健康任务', direction: 'stable', value: '本周全部完成' },
    ],
    scoreDelta: { hDelta: 0, pDelta: 0 },
    suggestedActions: [
      { label: '预约检查', page: 'appointment',       iconType: 'calendar' },
      { label: '健康档案', page: 'medical-assistant', iconType: 'chat' },
    ],
  },
};

export const getContextualSummary = (key: string, since: number): Promise<ContextualSummary> =>
  request<ContextualSummary>(`/health/${key}/contextual-summary?since=${since}`);

const CITY_CODE = (import.meta as any).env?.VITE_CITY_CODE ?? 'shanghai';
const INS_RECS_BY_CITY: Record<string, Record<string, InsuranceRec[]>> = {
  beijing: MOCK_INS_RECS_BJ,
  yiyang:  MOCK_INS_RECS_HN,
};

export interface RecentIncident {
  type: string;
  occurredAt: string;
}

export const getInsuranceRecs = async (key: string): Promise<InsuranceRecsData> => {
  try {
    return await request<InsuranceRecsData>(`/health/${key}/insurance-recs`);
  } catch {
    const recs = (INS_RECS_BY_CITY[CITY_CODE]?.[key] ?? MOCK_INS_RECS[key] ?? []);
    const uncoveredGaps = [...new Set(recs.map(rec => rec.gapDesc).filter(Boolean))] as string[];
    return {
      recs,
      uncoveredGaps,
      uncoveredGapCount: uncoveredGaps.length,
    };
  }
};

export interface TaskCompletionResponse {
  taskId: number;
  taskName: string;
  pointsEarned: number;
  message: string;
  gapClosed?: boolean;
  gapReEvalReason?: string;
  newHScore?: number;
}

export const completeTask = (key: string, taskId: number): Promise<TaskCompletionResponse> =>
  request<TaskCompletionResponse>(`/health/${key}/tasks/${taskId}/complete`, { method: 'POST' });

// ─── Service Recommendations ────────────────────────────────────────────────
// 规则依据：frontend/rules/15-service-recommendation.md

export interface ServiceRecommendation {
  id: number;
  serviceName: string;
  serviceType: string;
  shortDesc: string | null;
  detailDesc: string | null;
  priceHint: string | null;
  linkUrl: string | null;
  internalPage: string | null;
  socialProofCount: number;
  avgRating: number;
  priority: number;
}

export const getServiceRecommendations = (key: string): Promise<ServiceRecommendation[]> =>
  request<ServiceRecommendation[]>(`/health/${key}/recommendations`);

// ─── Appointments ────────────────────────────────────────────────────────────

export interface AppointmentData {
  id: number;
  personaKey: string;
  appointmentNo: string;
  hospitalName: string;
  department: string;
  appointmentDate: string;
  appointmentTime: string;
  patientName: string;
  status: string;
  createdAt: string;
}

export interface AppointmentRequest {
  hospitalName: string;
  department: string;
  appointmentDate: string;
  appointmentTime: string;
  patientName: string;
}

export const createAppointment = (key: string, req: AppointmentRequest): Promise<AppointmentData> =>
  request<AppointmentData>(`/appointments/${key}`, {
    method: 'POST',
    body: JSON.stringify(req),
  });

export const getAppointments = (key: string): Promise<AppointmentData[]> =>
  request<AppointmentData[]>(`/appointments/${key}`);

// ─── Init: Auto-login with demo credentials ──────────────────────────────────

/**
 * Returns true if the stored token is present and not expired.
 */
function isTokenValid(): boolean {
  const token = getToken();
  if (!token) return false;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    // Treat as invalid if it expires within 30 seconds
    return typeof payload.exp === 'number' && payload.exp * 1000 > Date.now() + 30_000;
  } catch {
    return false;
  }
}

/**
 * Attempt auto-login with demo account.
 * Safe to call on app startup — silently ignores errors (backend may not be running).
 * Always verifies token validity; re-logins if expired or if backend was restarted.
 */
export async function initDemoSession(): Promise<boolean> {
  try {
    await ensurePersonaSession('li_main');
    console.info('[HGI API] Demo session initialized');
    return true;
  } catch {
    console.warn('[HGI API] Backend unavailable — running in offline/mock mode');
    return false;
  }
}

// ─── Work Orders ──────────────────────────────────────────────────────────────

export interface WorkOrderSubmitPayload {
  type: string;
  title: string;
  materials?: { name: string; size: string; type: string }[];
}

export interface WorkOrderSubmitResult {
  id: number;
  orderNo: string;
  status: string;
}

export async function submitWorkOrder(
  key: string,
  payload: WorkOrderSubmitPayload,
): Promise<WorkOrderSubmitResult> {
  return request<WorkOrderSubmitResult>(`/workorders/${key}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getMyWorkOrders(key: string): Promise<WorkOrderSubmitResult[]> {
  return request<WorkOrderSubmitResult[]>(`/workorders/${key}`);
}

// ─── Crossend (patient-side) ──────────────────────────────────────────────────

export interface ServiceCompletionData {
  id: number;
  followupTaskId: number;
  patientKey: string;
  serviceSummary: string | null;
  verificationMethod: string | null;
  patientConfirmed: boolean;
  patientConfirmTime: string | null;
  status: string;
  createdAt: string;
}

export async function getPendingServiceCompletions(key: string): Promise<ServiceCompletionData[]> {
  await ensurePersonaSession(key);
  return request<ServiceCompletionData[]>('/crossend/service-completions');
}

export async function confirmServiceCompletion(id: number, key: string): Promise<ServiceCompletionData> {
  await ensurePersonaSession(key);
  return request<ServiceCompletionData>(`/crossend/service-completions/${id}/confirm`, { method: 'PATCH' });
}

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
  urgencyLevel?: string | null;
  isRedFlag?: boolean | null;
  consultMode?: string | null;
  consultSlaHours?: number | null;
  followupRequired?: boolean | null;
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

export async function getPatientReferrals(key: string): Promise<ReferralData[]> {
  await ensurePersonaSession(key);
  return request<ReferralData[]>('/crossend/referrals');
}

export async function acknowledgeReferral(id: number, patientKey: string): Promise<ReferralData> {
  await ensurePersonaSession(patientKey);
  return request<ReferralData>(`/crossend/referrals/${id}/acknowledge-next-step`, {
    method: 'PATCH',
  });
}

export async function submitFollowupAnswer(
  profileTaskId: number,
  personaKey: string,
  answers: Record<string, string>,
): Promise<{ profileTaskId: number; status: string }> {
  await ensurePersonaSession(personaKey);
  return request(`/crossend/followup-answer`, {
    method: 'POST',
    body: JSON.stringify({ profileTaskId, answersJson: JSON.stringify(answers) }),
  });
}

// ─── Medical AI Chat (Claude Tool Use) ───────────────────────────────────────

export interface ChatResponse {
  reply: string;
  navigatePage?: string;
  navigateTab?: string;
  switchPersona?: string;
}

export const sendChatMessage = (message: string, personaKey: string): Promise<ChatResponse> =>
  request<ChatResponse>('/medical/chat', {
    method: 'POST',
    body: JSON.stringify({ message, personaKey }),
  });

// ─── Weekly Report ────────────────────────────────────────────────────────────

export interface WeeklyReportData {
  weekLabel: string;
  dateRange: string;
  weekNo: number;
  familyHgi: {
    score: number;
    change: number;
    trend: number[];
    reason: string;
    familyRankPct: number;
    totalFamilies: number;
    memberBreakdown: {
      name: string;
      emoji: string;
      hgi: number;
      rTier: 'R0' | 'R1' | 'R2' | 'R3';
      baseline: number;
      mgmtRate: number;
      label: string;
    }[];
  };
  personal: {
    h: number;
    p: number;
    hChange: number;
    pChange: number;
    peerPct: number;
    peerGroup: string;
    hReason: string;
    pReason: string;
  };
  parents: {
    personaKey: string;
    name: string;
    emoji: string;
    age: number;
    score: number;
    change: number;
    status: 'alert' | 'ok';
    headline: string;
    detail: string;
    medTakenDays: number;
    navigatePage: string;
  }[];
  members: {
    personaKey: string;
    name: string;
    emoji: string;
    score: number;
    change: number;
    highlight: string;
    status: 'ok' | 'hint' | 'alert';
  }[];
  tasks: {
    done: number;
    total: number;
    items: {
      title: string;
      done: boolean;
      pts: number;
      navigatePage: string;
    }[];
  };
  stats: {
    familySteps: number;
    stepRankPct: number;
    medAdherence: number;
    exerciseDays: number;
    streak: number;
    caloriesBurned: number;
  };
  alerts: {
    title: string;
    desc: string;
    urgency: 'high' | 'mid';
    btn: string;
    navigatePage: string;
  }[];
}

const MOCK_WEEKLY_REPORT: WeeklyReportData = {
  weekLabel: '第11周健康周报',
  dateRange: '2026年3月9日 — 3月15日',
  weekNo: 11,
  familyHgi: {
    score: 81,   // calcFamilyHgi([R1:81, R0:83, R3:72, R2:76, R0:92]) = 81
    change: 3,
    trend: [74, 76, 75, 78, 79, 78, 81],
    reason: '父亲血压稳定达标，母亲用药依从性提升；两位老人健康管理均超出同风险档预期，本周家庭整体状态良好',
    familyRankPct: 73,
    totalFamilies: 4821,
    memberBreakdown: [
      { name: '我',   emoji: '🧑', hgi: 81, rTier: 'R1' as const, baseline: 80, mgmtRate: 1.013, label: '超出预期' },
      { name: '妻子', emoji: '👩', hgi: 83, rTier: 'R0' as const, baseline: 88, mgmtRate: 0.943, label: '达标' },
      { name: '父亲', emoji: '👴', hgi: 72, rTier: 'R3' as const, baseline: 56, mgmtRate: 1.286, label: '超出预期' },
      { name: '母亲', emoji: '👵', hgi: 76, rTier: 'R2' as const, baseline: 68, mgmtRate: 1.118, label: '超出预期' },
      { name: '李小康', emoji: '👦', hgi: 92, rTier: 'R0' as const, baseline: 88, mgmtRate: 1.045, label: '超出预期' },
    ],
  },
  personal: {
    h: 78,
    p: 85,
    hChange: 2,
    pChange: 0,
    peerPct: 68,
    peerGroup: '35-44岁男性',
    hReason: '本周完成3次有氧运动，步数达标5天，血压记录规律',
    pReason: '长护险已激活，商业医疗险在保，保障覆盖良好',
  },
  parents: [
    {
      personaKey: 'li_father',
      name: '父亲',
      emoji: '👴',
      age: 68,
      score: 72,
      change: 4,
      status: 'ok',
      headline: '血压连续5天达标，长护服务正常履约',
      detail: '收缩压均值132mmHg，较上周下降6mmHg；照护师按时上门2次',
      medTakenDays: 7,
      navigatePage: 'health',
    },
    {
      personaKey: 'li_mother',
      name: '母亲',
      emoji: '👵',
      age: 65,
      score: 76,
      change: 2,
      status: 'alert',
      headline: '血糖波动偏大，建议关注饮食',
      detail: '餐后2h血糖2次超9.0mmol/L，糖化血红蛋白上次检测7.4%，需跟进',
      medTakenDays: 6,
      navigatePage: 'health',
    },
  ],
  members: [
    { personaKey: 'li_main',   name: '我',   emoji: '🧑', score: 81, change: 2,  highlight: '运动达标，周步数42,800步', status: 'ok' },
    { personaKey: 'li_wife',   name: '妻子', emoji: '👩', score: 83, change: 1,  highlight: '睡眠质量优秀，平均7.5h', status: 'ok' },
    { personaKey: 'li_father', name: '父亲', emoji: '👴', score: 72, change: 4,  highlight: '血压稳定，长护服务履约中', status: 'ok' },
    { personaKey: 'li_mother', name: '母亲', emoji: '👵', score: 76, change: 2,  highlight: '血糖偶有波动，需关注', status: 'hint' },
    { personaKey: 'li_child',  name: '李小康', emoji: '👦', score: 92, change: 0,  highlight: '运动活跃，学业无异常', status: 'ok' },
  ],
  tasks: {
    done: 5,
    total: 7,
    items: [
      { title: '每日血压记录（7天）',     done: true,  pts: 20, navigatePage: 'health' },
      { title: '有氧运动≥3次',           done: true,  pts: 15, navigatePage: 'health' },
      { title: '父亲用药提醒确认',        done: true,  pts: 10, navigatePage: 'health' },
      { title: '母亲血糖记录（7天）',     done: true,  pts: 20, navigatePage: 'health' },
      { title: '家庭健康问卷（月度）',    done: true,  pts: 30, navigatePage: 'health' },
      { title: '预约家医复诊',            done: false, pts: 25, navigatePage: 'appointments' },
      { title: '完成体检预约',            done: false, pts: 40, navigatePage: 'appointments' },
    ],
  },
  stats: {
    familySteps: 187400,
    stepRankPct: 64,
    medAdherence: 93,
    exerciseDays: 4,
    streak: 11,
    caloriesBurned: 2840,
  },
  alerts: [
    {
      title: '母亲血糖偏高提醒',
      desc: '本周餐后血糖2次超标（>9.0 mmol/L），建议调整饮食并咨询家医',
      urgency: 'high',
      btn: '查看建议',
      navigatePage: 'health',
    },
    {
      title: '父亲长护评估即将到期',
      desc: '长护险年度评估将于4月到期，请提前联系照护团队安排复评',
      urgency: 'mid',
      btn: '了解详情',
      navigatePage: 'health',
    },
  ],
};

// P-06 / P-10:家庭周报公式已冻结在 calcFamilyHgi(),mock 只需按 persona 切换 personal 段
const MOCK_WEEKLY_PERSONAL_BY_KEY: Record<string, WeeklyReportData['personal']> = {
  li_main: {
    h: 78, p: 85, hChange: 2, pChange: 0,
    peerPct: 68, peerGroup: '35-44岁男性',
    hReason: '本周完成3次有氧运动，步数达标5天，血压记录规律',
    pReason: '长护险已激活，商业医疗险在保，保障覆盖良好',
  },
  li_wife: {
    h: 82, p: 88, hChange: 1, pChange: 0,
    peerPct: 76, peerGroup: '30-39岁女性',
    hReason: '睡眠质量优秀，每日步数7500+；体检报告无异常',
    pReason: '商业医疗险+重疾险双层覆盖，P 分稳定',
  },
  li_father: {
    h: 60, p: 72, hChange: -3, pChange: 0,
    peerPct: 18, peerGroup: '65-74岁男性',
    hReason: '脑卒中后遗症影响 M1，但血压控制良好，用药依从率 100%',
    pReason: '长护险 L3 已生效，统筹覆盖到位，但自付比例偏高',
  },
  li_mother: {
    h: 65, p: 78, hChange: 1, pChange: 0,
    peerPct: 28, peerGroup: '60-69岁女性',
    hReason: '糖尿病+高血压双病种，HbA1c 7.4% 略超目标；血糖记录依从率 85%',
    pReason: '医保+商保双层覆盖，P 分改善中',
  },
  li_child: {
    h: 92, p: 95, hChange: 0, pChange: 0,
    peerPct: 85, peerGroup: '10-14岁',
    hReason: '儿童健康档案全部达标，疫苗接种完整，牙齿检查无异常',
    pReason: '学平险+儿童重疾险覆盖齐全',
  },
};

export const getWeeklyReport = async (key: string): Promise<WeeklyReportData> => {
  try {
    return await request<WeeklyReportData>(`/weekly-report/${key}`);
  } catch {
    // Fallback:按 persona 切换 personal 段,family/members/tasks 共享一份(同家庭)
    const personal = MOCK_WEEKLY_PERSONAL_BY_KEY[key] ?? MOCK_WEEKLY_REPORT.personal;
    return { ...MOCK_WEEKLY_REPORT, personal };
  }
};

// ─── Disease Pathway — Milestone Progress ────────────────────────────────────

export interface MilestoneProgressEntry {
  stepId: string;
  completed: boolean;
  completedAt?: string;
}

export const getPatientMilestoneProgress = (personaKey: string): Promise<MilestoneProgressEntry[]> =>
  request<MilestoneProgressEntry[]>(`/health/${personaKey}/milestone-progress`);

export const completePatientMilestoneStep = (personaKey: string, stepId: string): Promise<void> =>
  request<void>(`/health/${personaKey}/milestone-progress/${stepId}`, { method: 'POST' });

// ─── Disease Pathway — Patient Benefits ──────────────────────────────────────

export interface PatientBenefitEntry {
  benefitCode: string;
  benefitName: string;
  status: string;
  earnedAt?: string;
}

export const getPatientBenefits = (personaKey: string): Promise<PatientBenefitEntry[]> =>
  request<PatientBenefitEntry[]>(`/health/${personaKey}/benefits`);

// ─── Point Account & Grant History (member-facing) ───────────────────────────

export interface MemberPointAccount {
  personaKey: string;
  balance: number;
  totalEarned: number;
  totalRedeemed: number;
}

export interface MemberBenefitGrant {
  id: number;
  grantNo: string;
  sourceType: string;
  grantType: string;
  amount: number;
  description?: string;
  expiresAt?: string;
  status: string;
  grantedAt: string;
}

export const getMemberPointAccount = (personaKey: string): Promise<MemberPointAccount> =>
  request<MemberPointAccount>(`/health/${personaKey}/benefit-account`);

export const getMemberBenefitGrants = (personaKey: string): Promise<MemberBenefitGrant[]> =>
  request<MemberBenefitGrant[]>(`/health/${personaKey}/benefit-grants`);

// ─── Medical Report AI Analysis ───────────────────────────────────────────────

export interface ReportAnalysis {
  findings: string[];
  severity: 'low' | 'medium' | 'high';
  recommendedDept: string;
  summary: string;
}

// ─── Health Meaning Template Library ─────────────────────────────────────────

export const HEALTH_MEANING_TEMPLATE: Record<string, string> = {
  // 高血压
  'MONITORING|HTN':  '定期记录血压数据，影响 HGI「动态稳定性」维度，有助于医生及时调整用药方案',
  'SCREENING|HTN':   '心血管风险评估结果直接影响 HGI「疾病负担」维度，高危人群需定期复查',
  'LAB|HTN':         '肾功能检测异常是高血压并发症的早期信号，影响 HGI「疾病负担」维度',
  'FOLLOWUP|HTN':    '按期复诊完成随访，影响 HGI「依从性」维度，是长期血压控制的关键',
  'ASSESSMENT|HTN':  '依从性评估有助于识别用药障碍，影响 HGI「依从性」维度',
  // 糖尿病
  'LAB|DM':          '糖化血红蛋白（HbA1c）反映近3个月血糖控制水平，直接影响 HGI「疾病负担」维度',
  'EDUCATION|DM':    '血糖自我监测技能提升，影响 HGI「依从性」和「生活方式」两个维度',
  'SCREENING|DM':    '眼底/肾病筛查是糖尿病并发症预防的关键步骤，影响 HGI「预防筛查」维度',
  'ASSESSMENT|DM':   '定期风险评估帮助识别血糖恶化趋势，影响 HGI「动态稳定性」维度',
  'FOLLOWUP|DM':     '按期随访是糖尿病精细化管理的核心，影响 HGI「依从性」维度',
  // 健康/亚健康人群
  'CHECKUP|L0':      '年度体检是发现潜在风险的最重要手段，影响 HGI「预防筛查」维度',
  'EXERCISE|L0':     '规律运动直接影响 HGI「生活方式」维度，连续达标可显著提升健康分',
  'EXERCISE|L1':     '适度运动有助于改善亚健康状态，影响 HGI「生活方式」和「动态稳定性」维度',
  // 通用兜底
  'MONITORING':      '持续监测数据有助于追踪健康趋势，影响 HGI「动态稳定性」维度',
  'SCREENING':       '定期筛查是早发现、早干预的基础，影响 HGI「预防筛查」维度',
  'FOLLOWUP':        '按期随访有助于医生掌握病情变化，影响 HGI「依从性」维度',
  'EXERCISE':        '运动达标影响 HGI「生活方式」维度',
  'CHECKUP':         '体检完成影响 HGI「预防筛查」维度',
  'EDUCATION':       '健康教育任务提升自我管理能力，影响 HGI「依从性」维度',
  'LAB':             '检验结果是评估疾病控制情况的客观依据，影响 HGI「疾病负担」维度',
  'ASSESSMENT':      '健康评估帮助识别风险因子，影响 HGI 多个维度',
};

export function getHealthMeaning(taskType: string, diseaseCode?: string): string {
  if (diseaseCode) {
    const key = `${taskType}|${diseaseCode}`;
    if (HEALTH_MEANING_TEMPLATE[key]) return HEALTH_MEANING_TEMPLATE[key];
  }
  return HEALTH_MEANING_TEMPLATE[taskType] ?? '完成此任务将影响对应的 HGI 健康维度评分';
}

/**
 * Upload a medical report file (PDF or image) for AI interpretation.
 * Uses multipart/form-data — cannot go through the standard doFetch wrapper.
 */
export async function analyzeReport(file: File): Promise<ReportAnalysis> {
  const token = getToken();
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(`${BASE_URL}/api/v1/medical/analyze`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
    signal: AbortSignal.timeout(60_000), // AI can take up to 60s
  });

  const json = await res.json();
  if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
  return json as ReportAnalysis;
}

// ─── 续保升级达标进度（参保人端）──────────────────────────────────────────────

export interface UpgradeGateStatus {
  label: string;
  gateType: 'HARD' | 'SOFT' | 'EXTRA';
  status: 'DONE' | 'PENDING' | 'FAILED';
  detail: string;  // 简短状态描述，如"PDC 87%，已达标"
}

export interface PolicyUpgradeProgress {
  productCode: string;
  productName: string;
  policyEndDate: string;        // 'YYYY-MM-DD'
  daysUntilExpiry: number;
  isEligible: boolean;          // 当前判定是否达标
  targetProductName: string;    // 升级后产品名
  gates: UpgradeGateStatus[];
  lastCalculatedAt: string;     // 最后一次计算时间
}

export async function getUpgradeProgress(personaKey: string): Promise<PolicyUpgradeProgress | null> {
  void personaKey;
  return null;
}

// ─── 保单详情（PolicyDetailPage 专用）────────────────────────────────────────

export interface PolicyHealthTask {
  label: string;
  status: 'done' | 'pending' | 'failed';
  detail: string;
}

export interface HeldPolicyDetail {
  productCode: string;
  productName: string;
  productType: string;
  annualPremium: number;
  description: string;
  policyNo: string;
  insurer: string;
  policyStatus: '保障中' | '已到期' | '待生效' | string | null;
  startDate: string | null;    // YYYY-MM-DD
  endDate: string | null;      // YYYY-MM-DD
  daysUntilExpiry: number | null;
  healthTasks: PolicyHealthTask[];
  upgradeReward: {       // 达标后的续保升级权益
    targetProductName: string;   // 可升级的目标产品名
    benefits: string[];          // 具体权益列表
  } | null;
}

// keyed by `${personaKey}:${productCode}`
const MOCK_POLICY_DETAIL_MAP: Record<string, HeldPolicyDetail> = {
  // ── li_mother ──────────────────────────────────────────────────────────────
  'li_mother:SH_YINBAO': {
    productCode: 'SH_YINBAO', productName: '专病防治险（上海版）', productType: 'huimin',
    annualPremium: 299, description: '三高、ADPD、癌症保障，心脑梗住院100%兜底',
    policyNo: 'HGI-2025-SH-M0023', insurer: '平安健康保险股份有限公司', policyStatus: '保障中',
    startDate: '2025-05-01', endDate: '2026-04-30', daysUntilExpiry: 41,
    healthTasks: [
      { label: '年度健康体检',           status: 'done',    detail: '2025-11-03 已完成' },
      { label: '血糖自我监测（月≥20次）', status: 'done',    detail: '近3月均达标' },
      { label: '糖化血红蛋白<7.5%',      status: 'done',    detail: '最近值 7.1%（达标）' },
      { label: 'HbA1c 季度复查',        status: 'pending', detail: '下次复查：2026-03-30' },
    ],
    upgradeReward: {
      targetProductName: '升级版专病防治险·慢病增强版',
      benefits: [
        '住院保额从 50 万元提升至 100 万元',
        '新增特药报销通道，覆盖 200+ 种创新药',
        '续保保费八折优惠（节省约 ¥60/年）',
        '专属慢病管理顾问 1 对 1 全年跟进',
      ],
    },
  },
  'li_mother:BJ_YINBAO': {
    productCode: 'BJ_YINBAO', productName: '专病防治险（北京版）', productType: 'huimin',
    annualPremium: 299, description: '三高、ADPD、癌症保障，心脑梗住院100%兜底',
    policyNo: 'HGI-2025-BJ-M0023', insurer: '平安健康保险股份有限公司', policyStatus: '保障中',
    startDate: '2025-05-01', endDate: '2026-04-30', daysUntilExpiry: 41,
    healthTasks: [
      { label: '年度健康体检',           status: 'done',    detail: '2025-11-03 已完成' },
      { label: '血糖自我监测（月≥20次）', status: 'done',    detail: '近3月均达标' },
      { label: '糖化血红蛋白<7.5%',      status: 'done',    detail: '最近值 7.1%（达标）' },
      { label: 'HbA1c 季度复查',        status: 'pending', detail: '下次复查：2026-03-30' },
    ],
    upgradeReward: {
      targetProductName: '升级版专病防治险·慢病增强版',
      benefits: [
        '住院保额从 50 万元提升至 100 万元',
        '新增特药报销通道，覆盖 200+ 种创新药',
        '续保保费八折优惠（节省约 ¥60/年）',
        '专属慢病管理顾问 1 对 1 全年跟进',
      ],
    },
  },
  'li_mother:HN_YINBAO': {
    productCode: 'HN_YINBAO', productName: '专病防治险（湖南版）', productType: 'huimin',
    annualPremium: 249, description: '三高、ADPD、癌症保障，心脑梗住院100%兜底',
    policyNo: 'HGI-2025-HN-M0023', insurer: '平安健康保险股份有限公司', policyStatus: '保障中',
    startDate: '2025-05-01', endDate: '2026-04-30', daysUntilExpiry: 41,
    healthTasks: [
      { label: '年度健康体检',           status: 'done',    detail: '2025-11-03 已完成' },
      { label: '血糖自我监测（月≥20次）', status: 'done',    detail: '近3月均达标' },
      { label: '糖化血红蛋白<7.5%',      status: 'done',    detail: '最近值 7.1%（达标）' },
      { label: 'HbA1c 季度复查',        status: 'pending', detail: '下次复查：2026-03-30' },
    ],
    upgradeReward: {
      targetProductName: '升级版专病防治险·慢病增强版',
      benefits: [
        '住院保额从 50 万元提升至 100 万元',
        '新增特药报销通道，覆盖 200+ 种创新药',
        '续保保费八折优惠（节省约 ¥60/年）',
        '专属慢病管理顾问 1 对 1 全年跟进',
      ],
    },
  },
  // ── li_father ──────────────────────────────────────────────────────────────
  'li_father:SH_YINBAO': {
    productCode: 'SH_YINBAO', productName: '专病防治险（上海版）', productType: 'huimin',
    annualPremium: 299, description: '三高、ADPD、癌症保障，心脑梗住院100%兜底',
    policyNo: 'HGI-2025-SH-F0019', insurer: '平安健康保险股份有限公司', policyStatus: '保障中',
    startDate: '2025-05-01', endDate: '2026-04-30', daysUntilExpiry: 41,
    healthTasks: [
      { label: '年度健康体检',          status: 'done',    detail: '2025-10-15 已完成' },
      { label: '用药依从 PDC≥80%',      status: 'failed',  detail: '当前 PDC 64%（未达标）' },
      { label: '血压自我监测（月≥20次）', status: 'done',    detail: '近3月均达标' },
      { label: '神经科复诊记录',         status: 'pending', detail: '建议本季度内完成' },
    ],
    upgradeReward: {
      targetProductName: '升级版专病防治险·脑卒中全程管理版',
      benefits: [
        '住院保额从 50 万元提升至 100 万元',
        '新增脑卒中康复专项赔付，最高 ¥3 万/年',
        '高血压并发症纳入额外理赔，心梗/肾衰可赔',
        '续保保费八折优惠（节省约 ¥60/年）',
      ],
    },
  },
  'li_father:BJ_YINBAO': {
    productCode: 'BJ_YINBAO', productName: '专病防治险（北京版）', productType: 'huimin',
    annualPremium: 299, description: '三高、ADPD、癌症保障，心脑梗住院100%兜底',
    policyNo: 'HGI-2025-BJ-F0019', insurer: '平安健康保险股份有限公司', policyStatus: '保障中',
    startDate: '2025-05-01', endDate: '2026-04-30', daysUntilExpiry: 41,
    healthTasks: [
      { label: '年度健康体检',          status: 'done',    detail: '2025-10-15 已完成' },
      { label: '用药依从 PDC≥80%',      status: 'failed',  detail: '当前 PDC 64%（未达标）' },
      { label: '血压自我监测（月≥20次）', status: 'done',    detail: '近3月均达标' },
      { label: '神经科复诊记录',         status: 'pending', detail: '建议本季度内完成' },
    ],
    upgradeReward: {
      targetProductName: '升级版专病防治险·脑卒中全程管理版',
      benefits: [
        '住院保额从 50 万元提升至 100 万元',
        '新增脑卒中康复专项赔付，最高 ¥3 万/年',
        '高血压并发症纳入额外理赔，心梗/肾衰可赔',
        '续保保费八折优惠（节省约 ¥60/年）',
      ],
    },
  },
  'li_father:HN_YINBAO': {
    productCode: 'HN_YINBAO', productName: '专病防治险（湖南版）', productType: 'huimin',
    annualPremium: 249, description: '三高、ADPD、癌症保障，心脑梗住院100%兜底',
    policyNo: 'HGI-2025-HN-F0019', insurer: '平安健康保险股份有限公司', policyStatus: '保障中',
    startDate: '2025-05-01', endDate: '2026-04-30', daysUntilExpiry: 41,
    healthTasks: [
      { label: '年度健康体检',          status: 'done',    detail: '2025-10-15 已完成' },
      { label: '用药依从 PDC≥80%',      status: 'failed',  detail: '当前 PDC 64%（未达标）' },
      { label: '血压自我监测（月≥20次）', status: 'done',    detail: '近3月均达标' },
      { label: '神经科复诊记录',         status: 'pending', detail: '建议本季度内完成' },
    ],
    upgradeReward: {
      targetProductName: '升级版专病防治险·脑卒中全程管理版',
      benefits: [
        '住院保额从 50 万元提升至 100 万元',
        '新增脑卒中康复专项赔付，最高 ¥3 万/年',
        '高血压并发症纳入额外理赔，心梗/肾衰可赔',
        '续保保费八折优惠（节省约 ¥60/年）',
      ],
    },
  },
  // ── li_child ───────────────────────────────────────────────────────────────
  'li_child:SH_ERBAO': {
    productCode: 'SH_ERBAO', productName: '沪儿保', productType: 'huimin',
    annualPremium: 0, description: '儿童门急诊及住院专属补充险，免费投保',
    policyNo: 'HGI-2025-SH-C0041', insurer: '平安健康保险股份有限公司', policyStatus: '保障中',
    startDate: '2025-09-01', endDate: '2026-08-31', daysUntilExpiry: 164,
    healthTasks: [
      { label: '儿童年度体检',   status: 'done',    detail: '2025-09-10 已完成' },
      { label: '视力检查',       status: 'pending', detail: '建议本学期内预约' },
      { label: '口腔健康检查',   status: 'done',    detail: '2025-10-22 已完成' },
    ],
    upgradeReward: {
      targetProductName: '儿童成长保·全优版',
      benefits: [
        '住院日额从 100 元提升至 300 元/天',
        '新增重疾险保障，30 种儿童高发重疾一次性赔付 ¥5 万',
        '视力与口腔专项补贴各 ¥500/年',
        '持续达标每年续保无需重新核保',
      ],
    },
  },
  'li_child:BJ_XUEPING': {
    productCode: 'BJ_XUEPING', productName: '升级学平险（北京版）', productType: 'huimin',
    annualPremium: 79, description: '在校学生住院意外全保障，仅¥79/年',
    policyNo: 'HGI-2025-BJ-C0041', insurer: '平安健康保险股份有限公司', policyStatus: '保障中',
    startDate: '2025-09-01', endDate: '2026-08-31', daysUntilExpiry: 164,
    healthTasks: [
      { label: '儿童年度体检',   status: 'done',    detail: '2025-09-10 已完成' },
      { label: '视力检查',       status: 'pending', detail: '建议本学期内预约' },
      { label: '口腔健康检查',   status: 'done',    detail: '2025-10-22 已完成' },
    ],
    upgradeReward: {
      targetProductName: '儿童成长保·全优版',
      benefits: [
        '住院日额从 100 元提升至 300 元/天',
        '新增重疾险保障，30 种儿童高发重疾一次性赔付 ¥5 万',
        '视力与口腔专项补贴各 ¥500/年',
        '持续达标每年续保无需重新核保',
      ],
    },
  },
  'li_child:HN_XUEPING': {
    productCode: 'HN_XUEPING', productName: '升级学平险（湖南版）', productType: 'huimin',
    annualPremium: 59, description: '在校学生住院意外全保障，仅¥59/年',
    policyNo: 'HGI-2025-HN-C0041', insurer: '平安健康保险股份有限公司', policyStatus: '保障中',
    startDate: '2025-09-01', endDate: '2026-08-31', daysUntilExpiry: 164,
    healthTasks: [
      { label: '儿童年度体检',   status: 'done',    detail: '2025-09-10 已完成' },
      { label: '视力检查',       status: 'pending', detail: '建议本学期内预约' },
      { label: '口腔健康检查',   status: 'done',    detail: '2025-10-22 已完成' },
    ],
    upgradeReward: {
      targetProductName: '儿童成长保·全优版',
      benefits: [
        '住院日额从 100 元提升至 300 元/天',
        '新增重疾险保障，30 种儿童高发重疾一次性赔付 ¥5 万',
        '视力与口腔专项补贴各 ¥500/年',
        '持续达标每年续保无需重新核保',
      ],
    },
  },
  // ── li_main ────────────────────────────────────────────────────────────────
  'li_main:SH_HIGH_END': {
    productCode: 'SH_HIGH_END', productName: '高端医疗险（上海版）', productType: 'enterprise_sup',
    annualPremium: 3600, description: '特定疾病顶尖医疗资源与创新疗法',
    policyNo: 'HGI-2025-SH-A0087', insurer: '平安健康保险股份有限公司', policyStatus: '保障中',
    startDate: '2025-04-01', endDate: '2026-03-31', daysUntilExpiry: 11,
    healthTasks: [
      { label: '年度健康体检',        status: 'done',    detail: '2025-09-05 已完成' },
      { label: '癌症早筛（肠镜/CT）', status: 'pending', detail: '推荐今年内完成' },
      { label: '心血管风险评估',       status: 'done',    detail: '2025-11-20 已完成' },
    ],
    upgradeReward: {
      targetProductName: '臻享版高端医疗险',
      benefits: [
        '保额从 200 万元提升至 600 万元（含境外急救）',
        '新增质子重离子治疗通道，覆盖国内 14 家机构',
        '特需门诊每次免赔额从 500 元降至 0 元',
        '续保保费享受健康达标专属折扣，最高九折',
      ],
    },
  },
  'li_main:BJ_HIGH_END': {
    productCode: 'BJ_HIGH_END', productName: '高端医疗险（北京版）', productType: 'enterprise_sup',
    annualPremium: 3600, description: '特定疾病顶尖医疗资源与创新疗法',
    policyNo: 'HGI-2025-BJ-A0087', insurer: '平安健康保险股份有限公司', policyStatus: '保障中',
    startDate: '2025-04-01', endDate: '2026-03-31', daysUntilExpiry: 11,
    healthTasks: [
      { label: '年度健康体检',        status: 'done',    detail: '2025-09-05 已完成' },
      { label: '癌症早筛（肠镜/CT）', status: 'pending', detail: '推荐今年内完成' },
      { label: '心血管风险评估',       status: 'done',    detail: '2025-11-20 已完成' },
    ],
    upgradeReward: {
      targetProductName: '臻享版高端医疗险',
      benefits: [
        '保额从 200 万元提升至 600 万元（含境外急救）',
        '新增质子重离子治疗通道，覆盖国内 14 家机构',
        '特需门诊每次免赔额从 500 元降至 0 元',
        '续保保费享受健康达标专属折扣，最高九折',
      ],
    },
  },
  'li_main:HN_GAODUAN': {
    productCode: 'HN_GAODUAN', productName: '高端医疗险（湖南版）', productType: 'enterprise_sup',
    annualPremium: 2800, description: '特定疾病顶尖医疗资源与创新疗法',
    policyNo: 'HGI-2025-HN-A0087', insurer: '平安健康保险股份有限公司', policyStatus: '保障中',
    startDate: '2025-04-01', endDate: '2026-03-31', daysUntilExpiry: 11,
    healthTasks: [
      { label: '年度健康体检',        status: 'done',    detail: '2025-09-05 已完成' },
      { label: '癌症早筛（肠镜/CT）', status: 'pending', detail: '推荐今年内完成' },
      { label: '心血管风险评估',       status: 'done',    detail: '2025-11-20 已完成' },
    ],
    upgradeReward: {
      targetProductName: '臻享版高端医疗险',
      benefits: [
        '保额从 200 万元提升至 600 万元（含境外急救）',
        '新增质子重离子治疗通道，覆盖国内 14 家机构',
        '特需门诊每次免赔额从 500 元降至 0 元',
        '续保保费享受健康达标专属折扣，最高九折',
      ],
    },
  },
};

export async function getPolicyDetail(personaKey: string, productCode: string): Promise<HeldPolicyDetail | null> {
  return request<HeldPolicyDetail | null>(
    `/policies/${encodeURIComponent(personaKey)}/${encodeURIComponent(productCode)}/detail`
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Workflow · Plan / Bundle / Step (S5.1 参保人端只读)
// 对应后端 /health/{personaKey}/workflow/* 端点(S4 交付)
// ════════════════════════════════════════════════════════════════════════════

export interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface PlanSummaryDto {
  planId: number;
  personaKey: string;
  planCode: string;
  planName: string | null;
  status: string;
  currentPhase: string | null;
  priorityScore: number | null;
  effectiveAt: string | null;
  closedAt: string | null;
  closeReasonCode: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StepSummaryCountsDto {
  total: number;
  done: number;
  todo: number;
  skipped: number;
}

export interface BundleSummaryDto {
  bundleInstanceId: number;
  bundleCode: string;
  status: string;
  priorityScore: number | null;
  completeDueAt: string | null;
  completionProgressPct: number | null;
  stepSummary: StepSummaryCountsDto;
}

export interface PlanDetailDto extends PlanSummaryDto {
  goalSummary: string | null;
  ownerRole: string | null;
  startAt: string | null;
  reviewDueAt: string | null;
  completedAt: string | null;
  closeReasonText: string | null;
  approvalStatus: string | null;
  ruleVersion: string | null;
  bundleSummary: BundleSummaryDto[];
}

export interface StepDto {
  stepInstanceId: number;
  bundleInstanceId: number;
  planId: number | null;
  stepCode: string;
  status: string;
  dueAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  skippedAt: string | null;
  skippedReason: string | null;
  escalatedToRole: string | null;
  escalatedAt: string | null;
}

export interface BundleDetailDto {
  bundleInstanceId: number;
  bundleCode: string;
  personaKey: string;
  parentPlanId: number | null;
  status: string;
  priorityScore: number | null;
  completeDueAt: string | null;
  completionProgressPct: number | null;
  suppressedByBundleId: number | null;
  suppressedReason: string | null;
  suppressedAt: string | null;
  sourceWorkflowProposalId: string | null;
  ruleVersion: string | null;
  createdAt: string;
  steps: StepDto[];
}

/** 参保人本人的 Plan 列表(后端按 path variable 过滤 personaKey)。 */
export const getWorkflowPlans = (personaKey: string, page = 1, size = 20): Promise<Page<PlanSummaryDto>> =>
  request<Page<PlanSummaryDto>>(`/health/${encodeURIComponent(personaKey)}/workflow/plans?page=${page}&size=${size}`);

/** Plan 详情(含 bundleSummary 数组,每个 bundle 带 stepSummary 计数,防 N+1)。 */
export const getWorkflowPlanDetail = (personaKey: string, planId: number): Promise<PlanDetailDto> =>
  request<PlanDetailDto>(`/health/${encodeURIComponent(personaKey)}/workflow/plans/${planId}`);

/** Bundle 详情(含 steps 列表)。 */
export const getWorkflowBundleDetail = (personaKey: string, bundleId: number): Promise<BundleDetailDto> =>
  request<BundleDetailDto>(`/health/${encodeURIComponent(personaKey)}/workflow/bundles/${bundleId}`);
