import { cityConfig } from './city-configs';

const BASE_URL = (import.meta as any).env?.VITE_API_BASE_URL || '';
const ADMIN_TOKEN_KEY = 'hgi_admin_token';

export function saveAdminToken(token: string) { localStorage.setItem(ADMIN_TOKEN_KEY, token); }
export function getAdminToken() { return localStorage.getItem(ADMIN_TOKEN_KEY); }
export function clearAdminToken() { localStorage.removeItem(ADMIN_TOKEN_KEY); }

async function adminRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAdminToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers as Record<string, string>),
  };
  const res = await fetch(`${BASE_URL}/api/v1${path}`, {
    ...options,
    headers,
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 401 || res.status === 403) {
    clearAdminToken();
    throw new Error('登录已过期，请重新登录');
  }
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      msg = body.message || body.msg || body.error || msg;
    } catch { /* 无法解析则用默认 */ }
    throw new Error(msg);
  }
  const json = await res.json();
  if (json.code !== 200) throw new Error(json.msg || 'API error');
  return json.data as T;
}

export interface AdminApiMeta {
  dataSource?: string;
  trustLevel?: string;
  note?: string;
}

export interface AdminApiEnvelope<T> {
  data: T;
  meta?: AdminApiMeta;
}

export interface PageData<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
}

export interface PaginationQuery {
  page?: number;
  size?: number;
  sort?: string;
  dateRange?: string;
  status?: string;
  type?: string;
}

function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      qs.set(key, String(value));
    }
  });
  const text = qs.toString();
  return text ? `?${text}` : '';
}

async function adminRequestEnvelope<T>(path: string, options: RequestInit = {}): Promise<AdminApiEnvelope<T>> {
  const token = getAdminToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers as Record<string, string>),
  };
  const res = await fetch(`${BASE_URL}/api/v1${path}`, {
    ...options,
    headers,
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 401 || res.status === 403) {
    clearAdminToken();
    throw new Error('登录已过期，请重新登录');
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (json.code !== 200) throw new Error(json.msg || 'API error');
  return {
    data: json.data as T,
    meta: json.meta as AdminApiMeta | undefined,
  };
}

// ─── Auth ────────────────────────────────────────────────────────────────────

export interface AdminLoginResponse {
  accessToken: string;
  tokenType: string;
  personaKey: string;
  name: string;
  role: string;
}

export async function adminLogin(phone: string, password: string): Promise<AdminLoginResponse> {
  const res = await fetch(`${BASE_URL}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, password }),
    signal: AbortSignal.timeout(5000),
  });
  const json = await res.json();
  if (json.code === 200 && json.data.role === 'ROLE_ADMIN') {
    saveAdminToken(json.data.accessToken);
    return json.data as AdminLoginResponse;
  }
  if (json.code === 200) throw new Error('无管理员权限');
  throw new Error(json.msg || '登录失败');
}

// ─── Admin API ────────────────────────────────────────────────────────────────

export interface StatsData {
  totalPatients: number;
  totalAppointments: number;
  totalVitals: number;
  pendingTasks: number;
}

export interface PatientProfile {
  id: number;
  personaKey: string;
  name: string;
  birthDate: string;
  gender: string;
  insuranceType: string;
  insuranceId: string;
  phone?: string;
  relation: string;
  isLtcEligible: boolean;
  ltcLevel?: string;
  isChronicDisease: boolean;
}

export interface PatientItem {
  profile: PatientProfile;
  hScore: number;
  pScore: number;
  riskLevel: string;
}

export interface AppointmentItem {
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

export const getStats = (): Promise<StatsData> =>
  adminRequest<StatsData>('/admin/stats');

const MOCK_PATIENTS: PatientItem[] = [
  {
    profile: { id: 1, personaKey: 'li_main', name: '李健', birthDate: '1990-08-15', gender: '男', insuranceType: '城镇职工', insuranceId: '310110199008151234', phone: '138****8888', relation: '本人', isLtcEligible: false, isChronicDisease: false },
    hScore: 66, pScore: 78, riskLevel: 'low',
  },
  {
    profile: { id: 2, personaKey: 'li_wife', name: '张安康', birthDate: '1992-03-20', gender: '女', insuranceType: '城镇职工', insuranceId: '310110199203201567', phone: '139****9999', relation: '配偶', isLtcEligible: false, isChronicDisease: false },
    hScore: 72, pScore: 82, riskLevel: 'low',
  },
  {
    profile: { id: 3, personaKey: 'li_father', name: '李长护', birthDate: '1955-06-10', gender: '男', insuranceType: '城镇职工', insuranceId: '310110195506101890', phone: '137****7777', relation: '父亲', isLtcEligible: true, ltcLevel: 'L4', isChronicDisease: true },
    hScore: 38, pScore: 45, riskLevel: 'high',
  },
  {
    profile: { id: 4, personaKey: 'li_mother', name: '王双控', birthDate: '1958-11-25', gender: '女', insuranceType: '城镇居民', insuranceId: '310110195811252345', phone: '136****6666', relation: '母亲', isLtcEligible: false, isChronicDisease: true },
    hScore: 52, pScore: 61, riskLevel: 'medium',
  },
  {
    profile: { id: 5, personaKey: 'li_child', name: '李小康', birthDate: '2018-04-05', gender: '男', insuranceType: '城镇居民', insuranceId: '310110201804054321', relation: '子女', isLtcEligible: false, isChronicDisease: false },
    hScore: 88, pScore: 91, riskLevel: 'low',
  },
];

export const getPatientsMock = (): PatientItem[] => MOCK_PATIENTS;

export const getPatients = (): Promise<PatientItem[]> =>
  adminRequest<PatientItem[]>('/admin/patients');

export const getAllAppointments = (): Promise<AppointmentItem[]> =>
  adminRequest<AppointmentItem[]>('/admin/appointments');

export interface MilestoneTrackerRecord {
  id: number;
  name: string;
  personaKey: string;
  pathwayCode: string;
  diseaseCode: string;
  enrolledDate: string;
  currentMilestoneId: string | null;
  currentMilestoneName: string | null;
  currentStepId: string | null;
  currentStepName: string | null;
  deadlineDays: number;
  completedSteps: string[];
  totalSteps: number;
  status: 'IN_PROGRESS' | 'NEAR_DEADLINE' | 'OVERDUE' | 'COMPLETED';
}

export async function getMilestoneTracker(
  diseaseCode?: string,
  status?: string,
): Promise<MilestoneTrackerRecord[]> {
  const params = new URLSearchParams();
  if (diseaseCode && diseaseCode !== 'ALL') params.set('diseaseCode', diseaseCode);
  if (status && status !== 'ALL') params.set('status', status);
  const qs = params.toString() ? `?${params.toString()}` : '';
  return adminRequest<MilestoneTrackerRecord[]>(`/admin/milestones/tracker${qs}`);
}

export interface AdminCityConfigItem {
  code: string;
  name: string;
  province: string;
  enabled: boolean;
  insurance: Array<{
    name: string;
    poolingRatio: number;
    accountRatio: number;
    deductible: number;
    maxCap: number;
  }>;
  ltc: {
    levels: string[];
    dailyBenefit: number;
    agencyFee: number;
  };
  chronicDiseases: string[];
  productCatalog: string[];
}

// ─── Referral Center ────────────────────────────────────────────────────────

export interface ReferralCenterReferral {
  id: number;
  referralNo: string;
  patientKey: string;
  doctorKey: string;
  mode: string;
  targetName?: string | null;
  targetRole?: string | null;
  targetInstitution?: string | null;
  targetDepartment?: string | null;
  targetServiceId?: number | null;
  suggestedSpecialistName?: string | null;
  assignedSpecialistName?: string | null;
  urgency: string;                      // legacy 字段（兼容期保留）
  reason?: string | null;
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
  // V2.2 新字段（全部可选）
  urgencyLevel?: string | null;          // ROUTINE / URGENT / CRITICAL
  isRedFlag?: boolean | null;            // 临床高风险，独立于 urgencyLevel
  firstActionAt?: string | null;         // 首次协调员处理时间（B3 响应 SLA）
  consultMode?: string | null;           // OFFLINE / REMOTE / ADVICE
  consultSlaHours?: number | null;
  followupRequired?: boolean | null;
  followupTaskId?: number | null;
  departmentModified?: boolean | null;
  departmentModifiedReasonCode?: string | null;
  departmentModifiedReasonText?: string | null;
  departmentModifiedAt?: string | null;
  departmentModifiedBy?: number | null;
  createdAt: string;
  updatedAt?: string;
}

export interface ReferralCenterServiceItem {
  id: number;
  serviceCode: string;
  serviceName: string;
  department: string;
  hospitalName?: string | null;
  hospitalLevel?: string | null;
  inclusionCriteria?: string | null;
  exclusionCriteria?: string | null;
  prerequisiteExams?: string | null;
  minBookingDays?: number | null;
  isRemoteAvailable?: boolean | null;
  duplicateExamRules?: string | null;
  reportSlaHours?: number | null;
  supportsReferralBack?: boolean | null;
  acceptanceRulesVersion?: string | null;
  slotReleaseRule?: string | null;
  returnToPrimaryRequired?: boolean | null;
  capacityBreachPolicy?: string | null;
  scheduleJson?: string | null;
  maxDailySlots?: number | null;
  specialistPoolJson?: string | null;
  isActive?: boolean | null;
  // V2.2 规则 10: fast-track 服务目录字段
  isFastTrack?: boolean | null;
  fastTrackPriority?: number | null;
}

export interface ReferralCenterStats {
  totalReferrals: number;
  closedReferrals: number;
  closureRate: number;
  scheduledCount: number;
  reportReceivedCount: number;
  reportReceivedRate: number;
  fastTrackCount?: number;
  acknowledgedCount?: number;
}

export async function fetchReferralWorkQueuePage(
  query: PaginationQuery = {},
): Promise<PageData<ReferralCenterReferral>> {
  return adminRequest<PageData<ReferralCenterReferral>>(
    `/admin/referral-center/workqueue${buildQuery({
      status: query.status,
      page: query.page,
      size: query.size,
      dateRange: query.dateRange,
      sort: query.sort,
    })}`
  );
}

export async function fetchReferralWorkQueue(status?: string): Promise<ReferralCenterReferral[]> {
  const page = await fetchReferralWorkQueuePage({ status, page: 1, size: 100 });
  return page.content ?? [];
}

export async function routeReferralCenterWorkOrder(
  id: number,
  body: {
    lane: 'GREEN' | 'YELLOW' | 'RED';
    targetServiceId?: number;
    coordinatorNote?: string;
    triageResult?: string;
    adviceRequestText?: string;
  },
): Promise<ReferralCenterReferral> {
  return adminRequest<ReferralCenterReferral>(`/admin/referral-center/referrals/${id}/route`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function scheduleReferralCenterWorkOrder(
  id: number,
  body: {
    appointmentTime: string;
    appointmentLocation: string;
    assignedSpecialistName?: string;
    patientNotified?: boolean;
  },
): Promise<ReferralCenterReferral> {
  return adminRequest<ReferralCenterReferral>(`/admin/referral-center/referrals/${id}/schedule`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function markReferralCenterSpecialistDone(
  id: number,
  body: {
    specialistReportJson?: string;
    gpFollowupScheduled?: boolean;
    referralBackDate?: string;
    referralBackNote?: string;
    patientNotified?: boolean;
  },
): Promise<ReferralCenterReferral> {
  return adminRequest<ReferralCenterReferral>(`/admin/referral-center/referrals/${id}/specialist-done`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function updateReferralCenterFollowup(
  id: number,
  body: {
    gpFollowupScheduled?: boolean;
    referralBackDate?: string;
    referralBackNote?: string;
    patientNotified?: boolean;
  },
): Promise<ReferralCenterReferral> {
  return adminRequest<ReferralCenterReferral>(`/admin/referral-center/referrals/${id}/followup`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function closeReferralCenterWorkOrder(id: number): Promise<ReferralCenterReferral> {
  return adminRequest<ReferralCenterReferral>(`/admin/referral-center/referrals/${id}/close`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function fetchServiceDirectory(options?: { fastTrack?: boolean }): Promise<ReferralCenterServiceItem[]> {
  const qs = options?.fastTrack ? '?fastTrack=true' : '';
  return adminRequest<ReferralCenterServiceItem[]>(`/admin/referral-center/services${qs}`);
}

// V2.2 规则 3 + B5: 协调员改科室（双轨 reason_code + reason_text 必填）
export async function updateReferralCenterDepartment(
  id: number,
  body: {
    targetDepartment: string;
    reasonCode: 'SERVICE_MISMATCH' | 'CAPACITY_FULL' | 'BETTER_SPECIALTY' | 'PATIENT_REQUEST' | 'OTHER';
    reasonText: string;
    coordinatorId?: number;
  },
): Promise<ReferralCenterReferral> {
  return adminRequest<ReferralCenterReferral>(`/admin/referral-center/referrals/${id}/department`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export async function createReferralCenterService(
  body: Partial<ReferralCenterServiceItem>,
): Promise<ReferralCenterServiceItem> {
  return adminRequest<ReferralCenterServiceItem>('/admin/referral-center/services', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function updateReferralCenterService(
  id: number,
  body: Partial<ReferralCenterServiceItem>,
): Promise<ReferralCenterServiceItem> {
  return adminRequest<ReferralCenterServiceItem>(`/admin/referral-center/services/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
}

export async function fetchReferralStats(): Promise<ReferralCenterStats> {
  return adminRequest<ReferralCenterStats>('/admin/referral-center/stats');
}

export async function getAdminCityConfigs(): Promise<AdminCityConfigItem[]> {
  return adminRequest<AdminCityConfigItem[]>('/admin/city-configs');
}

export async function updateAdminCityConfig(code: string, payload: AdminCityConfigItem): Promise<AdminCityConfigItem> {
  return adminRequest<AdminCityConfigItem>(`/admin/city-configs/${code}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function dispatchCareGapInstance(
  id: number, body: { doctorKey?: string } = {}
) {
  return adminRequest<{
    instanceId: number; followupTaskId: number;
    profileTaskId: number; gapCode: string; patientKey: string;
  }>(`/admin/caregap/instances/${id}/dispatch`, {
    method: 'POST',
    body: JSON.stringify(body)
  });
}

export const updateAppointmentStatus = (id: number, status: string): Promise<AppointmentItem> =>
  adminRequest<AppointmentItem>(`/admin/appointments/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });

// ─── Normalize helpers ─────────────────────────────────────────────────────

const asString = (value: unknown, fallback = ''): string => {
  if (value === null || value === undefined) return fallback;
  const text = String(value);
  return text === 'undefined' || text === 'null' ? fallback : text;
};

const asNumber = (value: unknown, fallback = 0): number => {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
};

const asBoolean = (value: unknown, fallback = false): boolean => {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  const text = String(value).toLowerCase();
  if (['true', '1', 'yes', 'y', 'active', 'enabled'].includes(text)) return true;
  if (['false', '0', 'no', 'n', 'inactive', 'disabled'].includes(text)) return false;
  return fallback;
};

const splitTags = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value.map(v => asString(v).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value.split(/[,\uFF0C]/).map(v => v.trim()).filter(Boolean);
  }
  return [];
};

const normalizeStatus = (value: unknown, fallback = 'ACTIVE'): MedContract['status'] => {
  const status = asString(value, fallback).toUpperCase();
  return (['ACTIVE', 'PENDING', 'SUSPENDED', 'TERMINATED', 'EXPIRED'].includes(status)
    ? status
    : fallback) as MedContract['status'];
};

const normalizeSignType = (value: unknown, fallback: MedContract['signType'] = 'NEW'): MedContract['signType'] => {
  const signType = asString(value, fallback).toUpperCase();
  return (['NEW', 'RENEW', 'TRANSFER'].includes(signType) ? signType : fallback) as MedContract['signType'];
};

const normalizeRiskColor = (value: unknown, fallback: MedContract['riskColor'] = 'BLUE'): MedContract['riskColor'] => {
  const risk = asString(value, fallback).toUpperCase();
  return (['RED', 'YELLOW', 'BLUE'].includes(risk) ? risk : fallback) as MedContract['riskColor'];
};

const riskColorFromRiskLevel = (value: unknown): MedChronicPatient['riskColor'] => {
  const risk = asString(value, 'YELLOW').toUpperCase();
  if (risk === 'R4' || risk === 'R3') return 'RED';
  if (risk === 'R2') return 'YELLOW';
  return 'BLUE';
};

const medContractDemoMeta: Record<string, Partial<MedContract>> = {
  li_mother: { gender: '女', age: 73, idMasked: '310***5678', phoneMasked: '139***9999', signType: 'RENEW', riskColor: 'RED' },
  li_father: { gender: '男', age: 76, idMasked: '310***1234', phoneMasked: '138***8888', signType: 'RENEW', riskColor: 'RED' },
  li_main:   { gender: '男', age: 45, idMasked: '310***9999', phoneMasked: '138***0000', signType: 'RENEW', riskColor: 'BLUE' },
  li_child:  { gender: '男', age: 10, idMasked: '310***2468', phoneMasked: '139***2468', signType: 'NEW',   riskColor: 'BLUE' },
  li_wife:   { gender: '女', age: 42, idMasked: '310***8888', phoneMasked: '139***8888', signType: 'RENEW', riskColor: 'BLUE' },
};

const medChronicDemoMeta: Record<string, Partial<MedChronicPatient>> = {
  li_mother: {
    residentId: 'RM001',
    gender: '女',
    age: 71,
    teamName: '杨浦区张建国家医团队',
    doctorName: '张建国',
    chronicTags: ['DM', 'HTN'],
    riskColor: 'RED',
    lastBpSbp: 152,
    lastBpDbp: 94,
    bpControlFlag: false,
    lastHba1c: 9.2,
    hba1cControlFlag: false,
    gapDueCount: 1,
    gapOverdueCount: 2,
    gapClosed30d: 0,
    contractStatus: 'ACTIVE',
    lostFollowupFlag: false,
  },
  li_father: {
    residentId: 'R001',
    gender: '男',
    age: 67,
    teamName: '和平里家医团队',
    doctorName: '张医生',
    chronicTags: ['HTN', 'DM'],
    riskColor: 'RED',
    lastBpSbp: 158,
    lastBpDbp: 96,
    bpControlFlag: false,
    lastHba1c: 8.2,
    hba1cControlFlag: false,
    gapDueCount: 4,
    gapOverdueCount: 2,
    gapClosed30d: 1,
    contractStatus: 'ACTIVE',
    lostFollowupFlag: false,
  },
};

const medTeamKpiMetricMap = (metrics: Array<{ key?: string; value?: number | string }>) =>
  metrics.reduce<Record<string, number>>((acc, metric) => {
    if (!metric?.key) return acc;
    acc[metric.key] = asNumber(metric.value, 0);
    return acc;
  }, {});

const normalizeMedContracts = (raw: any[]): MedContract[] => raw.map((item, index) => {
  const meta = medContractDemoMeta[asString(item.personaKey)] ?? {};
  const chronicTags = splitTags(item.chronicTags);
  return {
    contractId: asString(item.id ? `C${item.id}` : item.contractId ?? `C${index + 1}`),
    residentName: asString(item.patientName ?? item.residentName, '—'),
    gender: asString(meta.gender ?? '—', '—'),
    age: asNumber(meta.age, 0),
    idMasked: asString(meta.idMasked ?? '—', '—'),
    phoneMasked: asString(meta.phoneMasked ?? '—', '—'),
    teamName: asString(item.teamName, '—'),
    doctorName: asString(item.doctorName, '—'),
    status: normalizeStatus(item.status, 'ACTIVE'),
    signType: normalizeSignType(meta.signType ?? item.signType, 'NEW'),
    validFrom: asString(item.contractDate ?? item.validFrom, ''),
    validTo: asString(item.contractEndDate ?? item.validTo, ''),
    tags: chronicTags,
    riskColor: normalizeRiskColor(meta.riskColor ?? item.riskColor ?? (chronicTags.length > 1 ? 'RED' : chronicTags.length === 1 ? 'YELLOW' : 'BLUE')),
    lastServiceDate: asString(item.lastFollowupDate ?? item.lastServiceDate ?? '', '') || null,
  };
});

const normalizeMedChronic = (raw: any[]): MedChronicPatient[] => raw.map((item, index) => {
  const personaKey = asString(item.personaKey);
  const meta = medChronicDemoMeta[personaKey] ?? {};
  const chronicType = asString(item.chronicType, 'HTN');
  const chronicTags = splitTags(meta.chronicTags ?? [chronicType]);
  const residentId = asString(meta.residentId ?? item.residentId ?? `R${index + 1}`);
  return {
    residentId,
    residentName: asString(item.patientName ?? item.residentName, '—'),
    gender: asString(meta.gender ?? '—', '—'),
    age: asNumber(meta.age, 0),
    teamName: asString(meta.teamName ?? item.teamName, '—'),
    doctorName: asString(meta.doctorName ?? item.doctorName, '—'),
    chronicTags,
    riskColor: riskColorFromRiskLevel(item.riskLevel ?? meta.riskColor),
    lastBpSbp: meta.lastBpSbp !== undefined ? asNumber(meta.lastBpSbp, 0) : null,
    lastBpDbp: meta.lastBpDbp !== undefined ? asNumber(meta.lastBpDbp, 0) : null,
    bpControlFlag: meta.bpControlFlag !== undefined ? Boolean(meta.bpControlFlag) : null,
    lastHba1c: meta.lastHba1c !== undefined ? asNumber(meta.lastHba1c, 0) : null,
    hba1cControlFlag: meta.hba1cControlFlag !== undefined ? Boolean(meta.hba1cControlFlag) : null,
    gapDueCount: meta.gapDueCount !== undefined ? asNumber(meta.gapDueCount, 0) : 0,
    gapOverdueCount: meta.gapOverdueCount !== undefined ? asNumber(meta.gapOverdueCount, 0) : 0,
    gapClosed30d: meta.gapClosed30d !== undefined ? asNumber(meta.gapClosed30d, 0) : 0,
    contractStatus: asString(meta.contractStatus ?? item.careGapStatus ?? 'ACTIVE', 'ACTIVE'),
    lostFollowupFlag: meta.lostFollowupFlag !== undefined ? Boolean(meta.lostFollowupFlag) : false,
    personaKey: personaKey || undefined,
  };
});

const normalizeMedKpiTeams = async (): Promise<MedKpiTeamStat[]> => {
  const [rawTeams, rawContracts] = await Promise.all([
    adminRequest<any[]>('/admin/med/kpi/teams'),
    adminRequest<any[]>('/admin/med/contracts'),
  ]);
  if (!rawTeams?.length) return MOCK_MED_KPI;
  const contractCountByTeam = (rawContracts ?? []).reduce<Record<string, number>>((acc, item) => {
    const teamName = asString(item.teamName, '');
    if (!teamName) return acc;
    acc[teamName] = (acc[teamName] ?? 0) + 1;
    return acc;
  }, {});

  return rawTeams.map((team: any, index: number) => {
    const metrics = Array.isArray(team.metrics) ? team.metrics : [];
    const metricMap = medTeamKpiMetricMap(metrics);
    const baseRate = metricMap.service_complete ?? metricMap.followup_rate ?? metricMap.contract_renewal ?? metricMap.caregap_close ?? 0;
    const teamName = asString(team.teamName, `team_${index + 1}`);
    return {
      teamId: asString(team.teamId ?? teamName ?? `team_${index + 1}`),
      teamName,
      memberCount: asNumber(team.memberCount ?? team.member_count, 0),
      effectiveContractCount: contractCountByTeam[teamName] ?? Math.max(0, Math.round(baseRate)),
      effectiveContractRate: metricMap.contract_renewal ?? baseRate,
      followupCoverageRate: metricMap.followup_rate ?? baseRate,
      careGapCloseRate: metricMap.caregap_close ?? baseRate,
      htnControlRate: metricMap.service_complete ?? baseRate,
      dmControlRate: metricMap.service_complete ?? baseRate,
      referralCloseRate: metricMap.followup_rate ?? baseRate,
      satisfactionScore: metricMap.satisfaction ?? 0,
      weakestDimension: asString(team.weakestDimension ?? team.weakest_dimension, ''),
    } satisfies MedKpiTeamStat;
  });
};

const normalizeDoctors = (raw: any[]): DoctorProfile[] => raw.map((item, index) => ({
  id: item.id != null ? asNumber(item.id, index + 1) : undefined,
  doctorKey: asString(item.doctorKey ?? item.key, `doc_${index + 1}`),
  name: asString(item.name, '—'),
  phone: asString(item.phone, ''),
  department: asString(item.department, ''),
  title: asString(item.title, ''),
  specialty: item.specialty != null ? asString(item.specialty) : undefined,
  serviceArea: item.serviceArea != null ? asString(item.serviceArea) : undefined,
  bio: item.bio != null ? asString(item.bio) : undefined,
  active: asBoolean(item.active, true),
  signedPatientCount: asNumber(item.signedPatientCount ?? item.signed_patient_count, 0),
  createdAt: item.createdAt != null ? asString(item.createdAt) : item.created_at != null ? asString(item.created_at) : undefined,
}));

const pharmacistKeyAliases = ['ph_wang', 'ph_li', 'ph_chen', 'ph_zhou', 'ph_sun', 'ph_yang'];
const supervisorKeyAliases = ['sv_li', 'sv_zhang', 'sv_chen', 'sv_wang'];

const normalizePharmacists = (raw: any[]): PharmacistProfile[] => raw.map((item, index) => ({
  id: item.id != null ? asNumber(item.id, index + 1) : undefined,
  pharmacistKey: asString(item.pharmacistKey ?? item.key, pharmacistKeyAliases[index] ?? `ph_${index + 1}`),
  name: asString(item.name, '—'),
  phone: item.phone != null ? asString(item.phone) : undefined,
  organization: asString(item.organization ?? item.hospital, ''),
  licenseNo: item.licenseNo != null ? asString(item.licenseNo) : undefined,
  specialty: item.specialty != null ? asString(item.specialty) : undefined,
  active: asBoolean(item.active ?? item.status, true),
}));

const normalizeSupervisors = (raw: any[]): SupervisingDoctorProfile[] => raw.map((item, index) => ({
  id: item.id != null ? asNumber(item.id, index + 1) : undefined,
  supervisorKey: asString(item.supervisorKey ?? item.key, supervisorKeyAliases[index] ?? `sv_${index + 1}`),
  name: asString(item.name, '—'),
  phone: item.phone != null ? asString(item.phone) : undefined,
  hospital: asString(item.hospital, ''),
  department: asString(item.department, ''),
  title: asString(item.title, ''),
  consultDays: item.consultDays != null ? asString(item.consultDays) : undefined,
  active: asBoolean(item.active ?? item.status, true),
}));

// ─── HGI Score ────────────────────────────────────────────────────────────────

export interface HgiScoreItem {
  id: number;
  personaKey: string;
  hScore: number;
  pScore: number;
  totalScore: number;
  scoreLabel: string;
  dimDiseaseBurden: number;
  dimRecentStability: number;
  dimMedicationAdherence: number;
  dimFollowupCompletion: number;
  dimActiveManagement: number;
  cashPaid6m: number;
  accountPaid6m: number;
  oopAbovePi?: number;
  oopWithinPi?: number;
  coverageJson?: string;  // JSON array of CoverageItem
  riskLevel: string;
  drugGap: boolean;
  riskDesc: string;
  calculatedAt: string;
}

export interface CoverageItem {
  code: string;
  name: string;
  premium: number;
  covered: number;
  netBenefit: number;
  recommended: boolean;
}

export const recalculateScore = (key: string): Promise<HgiScoreItem> =>
  adminRequest<HgiScoreItem>(`/admin/hgi/${key}/recalculate`, { method: 'POST' });

export const recalculateAll = (): Promise<HgiScoreItem[]> =>
  adminRequest<HgiScoreItem[]>('/admin/hgi/recalculate-all', { method: 'POST' });

export const getScoreHistory = (key: string): Promise<HgiScoreItem[]> =>
  adminRequest<HgiScoreItem[]>(`/admin/hgi/${key}/history`);

// ─── Patient Detail ───────────────────────────────────────────────────────────

export interface ChronicDiseaseItem {
  id: number; personaKey: string; diseaseName: string;
  icdCode?: string; severity: string; description?: string; systemCategory?: string;
}

export interface VitalItem {
  id: number; personaKey: string; metricType: string;
  value1: number; value2?: number; unit: string; source?: string; measuredAt: string;
}

export interface VisitItem {
  id: number; personaKey: string; visitDate: string;
  hospitalName: string; department: string; visitType: string;
  diagnosis: string; totalCost: number; poolPaid: number; accountPaid: number; cashPaid: number;
}

export interface ExamItem {
  id: number; personaKey: string; examDate: string;
  source: string; summary: string; abnormalCount: number;
}

export interface TaskItem {
  id: number; personaKey: string; title: string;
  description?: string; taskType?: string; frequency?: string;
  unlockPoints?: number; unlockBenefit?: string; priority: string;
  actionType: string; actionLabel: string; completed: boolean;
}

export interface PatientDetail {
  profile: PatientProfile;
  latestScore: HgiScoreItem | null;
  chronicDiseases: ChronicDiseaseItem[];
  vitals: VitalItem[];
  visits: VisitItem[];
  exams: ExamItem[];
  tasks: TaskItem[];
  annualStats: AnnualStatItem[];
}

export const getPatientDetail = (key: string): Promise<PatientDetail> =>
  adminRequest<PatientDetail>(`/admin/patients/${key}/detail`);

export const addChronicDisease = (key: string, body: object): Promise<ChronicDiseaseItem> =>
  adminRequest<ChronicDiseaseItem>(`/admin/patients/${key}/chronic`, { method: 'POST', body: JSON.stringify(body) });

export const deleteChronicDisease = (id: number): Promise<void> =>
  adminRequest<void>(`/admin/patients/chronic/${id}`, { method: 'DELETE' });

export const addVital = (key: string, body: object): Promise<VitalItem> =>
  adminRequest<VitalItem>(`/admin/patients/${key}/vitals`, { method: 'POST', body: JSON.stringify(body) });

export const deleteVital = (id: number): Promise<void> =>
  adminRequest<void>(`/admin/patients/vitals/${id}`, { method: 'DELETE' });

export const addVisit = (key: string, body: object): Promise<VisitItem> =>
  adminRequest<VisitItem>(`/admin/patients/${key}/visits`, { method: 'POST', body: JSON.stringify(body) });

export const deleteVisit = (id: number): Promise<void> =>
  adminRequest<void>(`/admin/patients/visits/${id}`, { method: 'DELETE' });

export const addExam = (key: string, body: object): Promise<ExamItem> =>
  adminRequest<ExamItem>(`/admin/patients/${key}/exams`, { method: 'POST', body: JSON.stringify(body) });

export const deleteExam = (id: number): Promise<void> =>
  adminRequest<void>(`/admin/patients/exams/${id}`, { method: 'DELETE' });

export const updateTask = (id: number, body: object): Promise<TaskItem> =>
  adminRequest<TaskItem>(`/admin/patients/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(body) });

// ─── Annual Insurance Stats ───────────────────────────────────────────────────

export interface AnnualStatItem {
  id: number;
  personaKey: string;
  statYear: number;
  opVisits: number;
  opTotalCost: number;
  admissions: number;
  ipTotalCost: number;
  opOop: number;
  ipOop: number;
  oyOop: number;
  oopTotal: number;
  oopWithinPi: number;
  oopAbovePi: number;
  hasHtn: boolean;
  hasDm: boolean;
  hasCad: boolean;
}

export const saveAnnualStat = (key: string, body: object): Promise<AnnualStatItem> =>
  adminRequest<AnnualStatItem>(`/admin/patients/${key}/annual-stats`, { method: 'POST', body: JSON.stringify(body) });

export const deleteAnnualStat = (id: number): Promise<void> =>
  adminRequest<void>(`/admin/patients/annual-stats/${id}`, { method: 'DELETE' });

// ─── Score Explain (admin view of member score breakdown) ─────────────────────

export interface DimExplain {
  key: string;
  name: string;
  weight: number;
  score: number;       // 0–100 normalized for display
  rawScore?: number;   // actual weighted points (e.g. 0–30 for dim A)
  maxScore?: number;   // max possible raw points
  hasData: boolean;
  dataDesc: string;
  missingData: string;
  actionHint: string;
  actionType: string;
}

export interface PBreakdownExplain {
  catastrophicRisk:    { label: string; value: string; desc: string };
  burdenLevel:         { label: string; value: string; desc: string };
  coverageRealization: { label: string; value: string; desc: string };
  hasAnnualStats: boolean;
  piThreshold?: number;
}

export interface ScoreExplainResult {
  formulaDesc: string;
  hScore: number;
  pScore: number;
  totalScore: number;
  hDimensions: DimExplain[];
  pBreakdown: PBreakdownExplain;
}

export const getScoreExplainAdmin = (key: string): Promise<ScoreExplainResult> =>
  adminRequest<ScoreExplainResult>(`/health/${key}/score-explain`);

// ─── Commercial Products ──────────────────────────────────────────────────────

export interface CommercialProductItem {
  id: number;
  productCode: string;
  productName: string;
  productType: string;
  deductible: number;
  tierThreshold: number;
  rateWithinTier: number;
  rateAboveTier: number;
  maxCoverage: number | null;
  annualPremium: number;
  coversZizhi: boolean;
  coversZifei: boolean;
  coversExtraDrug: boolean;
  description: string;
  active: boolean;
}

const MOCK_COMMERCIAL_PRODUCTS: CommercialProductItem[] = [
  { id: 1, productCode: 'HOSP_MILLION_A', productName: '百万医疗险A款', productType: 'hospitalization_million', deductible: 10000, tierThreshold: 50000, rateWithinTier: 0.6, rateAboveTier: 1.0, maxCoverage: 3000000, annualPremium: 888, coversZizhi: true, coversZifei: false, coversExtraDrug: true, description: '适合健康人群的百万医疗保障', active: true },
  { id: 2, productCode: 'HUIMIN_2025', productName: '2025沪惠保', productType: 'huimin', deductible: 20000, tierThreshold: 0, rateWithinTier: 0.5, rateAboveTier: 0.5, maxCoverage: null, annualPremium: 129, coversZizhi: true, coversZifei: true, coversExtraDrug: false, description: '上海市惠民保险产品', active: true },
  { id: 3, productCode: 'ENT_NEW_BASIC', productName: '新团险基础版', productType: 'enterprise_new', deductible: 5000, tierThreshold: 30000, rateWithinTier: 0.7, rateAboveTier: 0.9, maxCoverage: 500000, annualPremium: 1200, coversZizhi: true, coversZifei: false, coversExtraDrug: false, description: '企业团体新型保险', active: true },
  { id: 4, productCode: 'ENT_SUP_TRAD', productName: '传统企补标准版', productType: 'enterprise_sup', deductible: 0, tierThreshold: 20000, rateWithinTier: 0.8, rateAboveTier: 0.5, maxCoverage: 200000, annualPremium: 800, coversZizhi: true, coversZifei: true, coversExtraDrug: false, description: '传统企业补充医疗保险', active: true },
];

export const getCommercialProducts = (): Promise<CommercialProductItem[]> =>
  adminRequest<CommercialProductItem[]>('/admin/products');

export const updateCommercialProduct = (id: number, body: object): Promise<CommercialProductItem> =>
  adminRequest<CommercialProductItem>(`/admin/products/${id}`, { method: 'PUT', body: JSON.stringify(body) });

// ─── Work Orders ──────────────────────────────────────────────────────────────

export interface WorkOrderLog {
  operator: string;
  action: string;
  note: string | null;
  createdAt: string;
}

export interface WorkOrderItem {
  id: number;
  orderNo: string;
  personaKey: string;
  personaName: string;
  phone: string;
  type: string;
  title: string;
  status: string;
  materialsJson: string;
  submittedAt: string;
  logs: WorkOrderLog[];
}

export const createAdminWorkOrder = (body: {
  personaKey?: string;
  personaName: string;
  type: string;
  title: string;
  assignedDoctor?: string;
  teamName?: string;
  priority?: string;
  windowFrom?: string;
  windowTo?: string;
}): Promise<WorkOrderItem> =>
  adminRequest<WorkOrderItem>('/admin/workorders', { method: 'POST', body: JSON.stringify(body) });

export interface WorkOrderSummary {
  total: number;
  pendingCount: number;
  inProgressCount: number;
  closedCount: number;
  dateRange: string;
}

export const getAdminWorkOrdersPage = (query: PaginationQuery = {}): Promise<PageData<WorkOrderItem>> =>
  adminRequest<PageData<WorkOrderItem>>(`/admin/workorders${buildQuery({
    type: query.type,
    status: query.status,
    page: query.page,
    size: query.size,
    dateRange: query.dateRange,
    sort: query.sort,
  })}`);

export const getAdminWorkOrderSummary = (dateRange = '90d'): Promise<WorkOrderSummary> =>
  adminRequest<WorkOrderSummary>(`/admin/workorders/summary${buildQuery({ dateRange })}`);

export const getAdminWorkOrders = (type?: string, status?: string): Promise<WorkOrderItem[]> =>
  getAdminWorkOrdersPage({ type, status, page: 1, size: 100 }).then(page => page.content ?? []);

export const transitionWorkOrder = (id: number, status: string, note: string): Promise<WorkOrderItem> =>
  adminRequest<WorkOrderItem>(`/admin/workorders/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, note, operator: '当前管理员' }),
  });

export const patchAdminWorkOrder = (
  id: number,
  body: { status: string; note?: string },
): Promise<WorkOrderItem> =>
  adminRequest<WorkOrderItem>(`/admin/workorders/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ ...body, operator: '当前管理员' }),
  });

// ─── LTC Caregivers ───────────────────────────────────────────────────────────

export interface LtcCaregiverItem {
  id: number;
  name: string;
  phone: string;
  org: string;
  rating: number;
  specialties: string[];
  available: boolean;
  activeOrders: number;
}

const MOCK_LTC_CAREGIVERS: LtcCaregiverItem[] = [
  { id:1,  name:'陈照护师', phone:'13700100001', org:'爱心护理院（杨浦）',  rating:4.9, specialties:['生活照护','失能老人护理'],   available:true,  activeOrders:3 },
  { id:2,  name:'刘丽',    phone:'13700100002', org:'爱心护理院（杨浦）',  rating:4.7, specialties:['康复护理','压疮护理'],       available:true,  activeOrders:2 },
  { id:3,  name:'王小燕',  phone:'13700100003', org:'暖阳长护（虹口）',    rating:4.8, specialties:['认知症照护','老年护理'],     available:true,  activeOrders:4 },
  { id:4,  name:'赵明明',  phone:'13700100004', org:'暖阳长护（虹口）',    rating:4.6, specialties:['基础护理','心理支持'],       available:true,  activeOrders:2 },
  { id:5,  name:'孙丽华',  phone:'13700100005', org:'福星护理中心',        rating:4.5, specialties:['临终关怀','家庭氧疗'],       available:false, activeOrders:0 },
  { id:6,  name:'周海燕',  phone:'13700100006', org:'福星护理中心',        rating:4.8, specialties:['生活照护','口腔护理'],       available:true,  activeOrders:3 },
  { id:7,  name:'吴小红',  phone:'13700100007', org:'爱心护理院（杨浦）',  rating:4.7, specialties:['管饲护理','导尿管护理'],     available:true,  activeOrders:1 },
  { id:8,  name:'郑建国',  phone:'13700100008', org:'暖阳长护（虹口）',    rating:4.4, specialties:['康复训练协助','记忆训练'],   available:false, activeOrders:0 },
  { id:9,  name:'林小梅',  phone:'13700100009', org:'福星护理中心',        rating:4.9, specialties:['失能老人护理','静脉留置针'], available:true,  activeOrders:5 },
  { id:10, name:'黄秀兰',  phone:'13700100010', org:'爱心护理院（杨浦）',  rating:4.6, specialties:['老年护理','慢病辅助护理'],   available:true,  activeOrders:2 },
  { id:11, name:'方建华',  phone:'13700100011', org:'暖阳长护（虹口）',    rating:4.5, specialties:['偏瘫护理','体位转移'],       available:true,  activeOrders:3 },
  { id:12, name:'蒋丽芳',  phone:'13700100012', org:'福星护理中心',        rating:4.7, specialties:['生活照护','清洁护理'],       available:false, activeOrders:0 },
];

export const getLtcCaregiversMock = (): LtcCaregiverItem[] => MOCK_LTC_CAREGIVERS;

export const getLtcCaregivers = (): Promise<LtcCaregiverItem[]> =>
  adminRequest<LtcCaregiverItem[]>('/admin/ltc/caregivers');

export const createLtcCaregiver = (body: Omit<LtcCaregiverItem, 'id' | 'activeOrders'>): Promise<LtcCaregiverItem> =>
  adminRequest<LtcCaregiverItem>('/admin/ltc/caregivers', { method: 'POST', body: JSON.stringify(body) });

// ── LTC Center API types ──────────────────────────────────────────────────

export interface LtcApplicationItem {
  id: string; personaKey: string; patientName: string; applyDate: string;
  status: string; materialsOk: boolean; assessorName: string | null; notes: string | null;
}

export interface LtcApplicationSummary {
  total: number;
  pendingCount: number;
  supplementCount: number;
  assessingCount: number;
  approvedCount: number;
}

export interface LtcAssessmentItem {
  id: string; personaKey: string; patientName: string; assessorName: string | null;
  scheduledDate: string | null; actualDate: string | null;
  ltcLevelResult: string | null; status: string;
  address?: string | null;
  disabilityDesc?: string | null;
  primaryDiseases?: string[] | null;
  adlScore?: number | null;
}

export interface LtcBenefitEnrollmentItem {
  id: string; personaKey: string; patientName: string; ltcLevel: string;
  benefitStandard: number; status: string; effectiveDate: string | null;
  nextAssessDate: string | null; caregiverName: string | null;
}

export interface LtcCarePlanItemType {
  id: string; personaKey: string; patientName: string;
  serviceCode: string; serviceName: string; category: string;
  frequency: string | null; responsibleRole: string | null;
  monthlyCount: number; unitCost: number;
}

export interface LtcDispatchOrderItem {
  id: string; personaKey: string; patientName: string; serviceType: string;
  serviceDate: string; caregiverName: string | null; status: string; notes: string | null;
}

export interface LtcFulfillmentItem {
  id: string; personaKey: string; serviceDate: string; serviceType: string;
  caregiverName: string; status: string; durationHours: number;
  fundPaid: number; personalPaid: number;
}

export interface LtcIncidentItem {
  id: string;
  caregiverKey: string;
  clientName: string;
  incidentType: string;
  severity: string;
  incidentTime: string | null;
  description: string | null;
  actionsTaken: string | null;
  needSupport: boolean;
}

export interface LtcReviewCaseItem {
  id: string; personaKey: string; patientName: string; caregiverName: string | null;
  reviewerName: string | null; evidenceType: string; result: string;
  reviewDate: string | null; notes: string | null;
}

export interface LtcKpiItem {
  id: string; caregiverName: string; period: string;
  serviceCount: number; score: number; payoutAmount: number; status: string;
}

// ── LTC Center API functions ──────────────────────────────────────────────

export const getLtcApplicationsPage = (
  query: PaginationQuery = {},
): Promise<PageData<LtcApplicationItem>> =>
  adminRequest<PageData<LtcApplicationItem>>(`/admin/ltc/applications${buildQuery({
    status: query.status,
    page: query.page,
    size: query.size,
    sort: query.sort,
  })}`);

export const getLtcApplicationSummary = (): Promise<LtcApplicationSummary> =>
  adminRequest<LtcApplicationSummary>('/admin/ltc/applications/summary');

export const getLtcApplications = (status?: string): Promise<LtcApplicationItem[]> =>
  getLtcApplicationsPage({ status, page: 1, size: 100 }).then(page => page.content ?? []);

export const getLtcAssessmentsPage = (query: PaginationQuery = {}): Promise<PageData<LtcAssessmentItem>> =>
  adminRequest<PageData<LtcAssessmentItem>>(`/admin/ltc/assessments${buildQuery({
    status: query.status,
    page: query.page,
    size: query.size,
    sort: query.sort,
  })}`);

export const getLtcAssessments = (status?: string): Promise<LtcAssessmentItem[]> =>
  getLtcAssessmentsPage({ status, page: 1, size: 100 }).then(page => page.content ?? []);

export const getLtcBenefitsPage = (query: PaginationQuery = {}): Promise<PageData<LtcBenefitEnrollmentItem>> =>
  adminRequest<PageData<LtcBenefitEnrollmentItem>>(`/admin/ltc/benefits${buildQuery({
    status: query.status,
    page: query.page,
    size: query.size,
    sort: query.sort,
  })}`);

export const getLtcBenefits = (status?: string): Promise<LtcBenefitEnrollmentItem[]> =>
  getLtcBenefitsPage({ status, page: 1, size: 100 }).then(page => page.content ?? []);

export const updateLtcBenefitStatus = (id: string, body: { status: string; reason?: string }): Promise<void> =>
  adminRequest<void>(`/admin/ltc/benefits/${id}/status`, { method: 'PATCH', body: JSON.stringify(body) });

export const getLtcCarePlansPage = (
  query: PaginationQuery & { personaKey?: string } = {},
): Promise<PageData<LtcCarePlanItemType>> =>
  adminRequest<PageData<LtcCarePlanItemType>>(`/admin/ltc/care-plans${buildQuery({
    personaKey: query.personaKey,
    page: query.page,
    size: query.size,
    sort: query.sort,
  })}`);

export const getLtcCarePlans = (personaKey?: string): Promise<LtcCarePlanItemType[]> =>
  getLtcCarePlansPage({ personaKey, page: 1, size: 100 }).then(page => page.content ?? []);

export const getLtcOrdersPage = (query: PaginationQuery = {}): Promise<PageData<LtcDispatchOrderItem>> =>
  adminRequest<PageData<LtcDispatchOrderItem>>(`/admin/ltc/orders${buildQuery({
    status: query.status,
    page: query.page,
    size: query.size,
    sort: query.sort,
  })}`);

export const getLtcOrders = (status?: string): Promise<LtcDispatchOrderItem[]> =>
  getLtcOrdersPage({ status, page: 1, size: 100 }).then(page => page.content ?? []);

export const getLtcFulfillmentPage = (query: PaginationQuery & { personaKey?: string } = {}): Promise<PageData<LtcFulfillmentItem>> =>
  adminRequest<PageData<LtcFulfillmentItem>>(`/admin/ltc/fulfillment${buildQuery({
    personaKey: query.personaKey,
    page: query.page,
    size: query.size,
    sort: query.sort,
  })}`);

export const getLtcFulfillment = (personaKey?: string): Promise<LtcFulfillmentItem[]> =>
  getLtcFulfillmentPage({ personaKey, page: 1, size: 100 }).then(page => page.content ?? []);

export const getLtcIncidentsPage = (query: Pick<PaginationQuery, 'page' | 'size' | 'sort'> = {}): Promise<PageData<LtcIncidentItem>> =>
  adminRequest<PageData<LtcIncidentItem>>(`/admin/ltc/incidents${buildQuery({
    page: query.page,
    size: query.size,
    sort: query.sort,
  })}`);

export const getLtcIncidents = (): Promise<LtcIncidentItem[]> =>
  getLtcIncidentsPage({ page: 1, size: 100 }).then(page => page.content ?? []);

export const getLtcReviewPage = (query: PaginationQuery = {}): Promise<PageData<LtcReviewCaseItem>> =>
  adminRequest<PageData<LtcReviewCaseItem>>(`/admin/ltc/review${buildQuery({
    result: query.status,
    page: query.page,
    size: query.size,
    sort: query.sort,
  } as Record<string, string | number | undefined | null>)}`);

export const getLtcReview = (result?: string): Promise<LtcReviewCaseItem[]> =>
  getLtcReviewPage({ status: result, page: 1, size: 100 }).then(page => page.content ?? []);

export const getLtcKpiPage = (query: PaginationQuery & { period?: string } = {}): Promise<PageData<LtcKpiItem>> =>
  adminRequest<PageData<LtcKpiItem>>(`/admin/ltc/kpi${buildQuery({
    page: query.page,
    size: query.size,
    sort: query.sort,
    period: query.period,
  })}`);

export const getLtcKpi = (period?: string): Promise<LtcKpiItem[]> =>
  getLtcKpiPage({ period, page: 1, size: 100 }).then(page => page.content ?? []);

// ─── LTC Config APIs ──────────────────────────────────────────────────────────

export interface LtcServiceItemConfig {
  id: string; code: string; name: string; category: string;
  roles: string[]; minDuration: number; payer: string;
  needOrder: boolean; needConsent: boolean; version: string; status: string;
}

export interface LtcSopTemplateConfig {
  id: string; code: string; name: string; role: string;
  version: string; updatedAt: string; stepsJson: string;
}

export interface LtcRiskHardTriggerConfig {
  id: string; conditionText: string; triggerColor: string;
  validityDays: number; enabled: boolean;
}

export interface LtcRiskScoreDomainConfig {
  id: string; label: string; domainKey: string; maxScore: number; factorsJson: string;
}

export interface LtcRiskThresholdConfigType {
  redMin: number; yellowMin: number; yellowMax: number;
}

export interface LtcPlanBaseTemplateConfig {
  id: string; code: string; name: string; levelBadge: string; modeBadge: string;
  cognitiveTag?: string; minFreq: string; defaultDuration: string;
  mandatoryModules: string[]; notes?: string; version: string; active: boolean;
}

export interface LtcPlanAddonRuleConfig {
  id: string; code: string; name: string; triggerExpr: string;
  evidence?: string; addsJson: string; configsJson: string; active: boolean;
}

export interface LtcKpiRuleConfig {
  id: string; ruleType: string; name: string;
  score: number; delta: number; description?: string; enabled: boolean;
}

export interface LtcKpiSamplingPolicyConfig {
  id: string; color: string; rate: number;
  byCreditEnabled: boolean; byPayerEnabled: boolean;
}

export const getLtcServiceItemsConfig = (category?: string): Promise<LtcServiceItemConfig[]> =>
  adminRequest<LtcServiceItemConfig[]>(`/admin/ltc/config/service-items${category ? `?category=${encodeURIComponent(category)}` : ''}`);

export const getLtcSopTemplatesConfig = (): Promise<LtcSopTemplateConfig[]> =>
  adminRequest<LtcSopTemplateConfig[]>('/admin/ltc/config/sop-templates');

export const getLtcRiskHardTriggers = (): Promise<LtcRiskHardTriggerConfig[]> =>
  adminRequest<LtcRiskHardTriggerConfig[]>('/admin/ltc/config/risk/hard-triggers');

export const getLtcRiskScoreDomains = (): Promise<LtcRiskScoreDomainConfig[]> =>
  adminRequest<LtcRiskScoreDomainConfig[]>('/admin/ltc/config/risk/score-domains');

export const getLtcRiskThreshold = (): Promise<LtcRiskThresholdConfigType> =>
  adminRequest<LtcRiskThresholdConfigType>('/admin/ltc/config/risk/threshold');

export const getLtcPlanBaseTemplates = (): Promise<LtcPlanBaseTemplateConfig[]> =>
  adminRequest<LtcPlanBaseTemplateConfig[]>('/admin/ltc/config/plan/base-templates');

export const getLtcPlanAddonRules = (): Promise<LtcPlanAddonRuleConfig[]> =>
  adminRequest<LtcPlanAddonRuleConfig[]>('/admin/ltc/config/plan/addon-rules');

export const getLtcKpiRulesConfig = (ruleType?: string): Promise<LtcKpiRuleConfig[]> =>
  adminRequest<LtcKpiRuleConfig[]>(`/admin/ltc/config/kpi/rules${ruleType ? `?ruleType=${encodeURIComponent(ruleType)}` : ''}`);

export const getLtcKpiSamplingPolicies = (): Promise<LtcKpiSamplingPolicyConfig[]> =>
  adminRequest<LtcKpiSamplingPolicyConfig[]>('/admin/ltc/config/kpi/sampling');

// ─── Insurance Products ───────────────────────────────────────────────────────

export interface InsuranceProduct {
  id?: number;
  productCode: string;
  name: string;
  badge?: string;
  themeColor?: string;
  priceLabel?: string;
  priceMin?: number;
  tagline?: string;
  description?: string;
  enabled?: boolean;
  sortOrder?: number;
  // V30 上海项目新增字段
  insuranceCompany?: string;
  ageRange?: string;
  coveragePeriod?: string;
  healthMgmtServices?: string;
  rateTableJson?: string;
  drugCatalogName?: string;
  productType?: string;  // 'SH_COMMERCIAL' | 'BJ_COMMERCIAL' | 'HN_COMMERCIAL' | 'LEGACY'
  cityCode?: string;     // 'shanghai' | 'beijing' | 'yiyang' — undefined = show in all cities
}

export interface ProductCoverage {
  id?: number;
  productId?: number;
  name: string;
  amount?: string;
  pct?: string;
  isHighlight?: boolean;
  sortOrder?: number;
  deductible?: string;
  coverageNotes?: string;
}

export interface ProductHealthTask {
  id?: number;
  productId?: number;
  taskName: string;
  frequency?: string;
  unlocksBenefit?: string;
  sortOrder?: number;
}

export interface ProductReward {
  id?: number;
  productId?: number;
  rewardName: string;
  description?: string;
  sortOrder?: number;
}

export interface ProductUpgrade {
  id?: number;
  productId?: number;
  upgradeLabel: string;
  fromDesc?: string;
  toDesc?: string;
  sortOrder?: number;
}

export interface ProductFaq {
  id?: number;
  productId?: number;
  question: string;
  answer: string;
  sortOrder?: number;
}

export interface ProductFullDto extends InsuranceProduct {
  coverages: ProductCoverage[];
  tasks: ProductHealthTask[];
  rewards: ProductReward[];
  upgrades: ProductUpgrade[];
  faqs: ProductFaq[];
}

export interface AudienceRule {
  id?: number;
  ruleName: string;
  description?: string;
  conditionsJson?: string;
  productCodes?: string;
  priority?: number;
  enabled?: boolean;
}

// Insurance Products — 上海 (SH_COMMERCIAL) + 北京 (BJ_COMMERCIAL) + 湖南/益阳 (HN_COMMERCIAL) + 旧占位产品 (LEGACY)
// 数据来源：产品模块清单-0306.xlsx 第一张表"项目产品"，与 V30__shanghai_products.sql 保持同步
const MOCK_INSURANCE_PRODUCTS: ProductFullDto[] = [
  // ── SH_COMMERCIAL ────────────────────────────────────────────────────────
  { id:10, productCode:'SH_HUIMINBAO', name:'沪惠保', badge:'惠民保', themeColor:'blue',
    priceLabel:'¥129/年', priceMin:129, tagline:'上海城市定制型普惠补充医疗险',
    description:'上海城市定制型普惠补充医疗险，覆盖特定住院自费、高额药品、质子重离子、海外特殊药品及CAR-T治疗，无需健康告知。',
    enabled:true, sortOrder:10, productType:'SH_COMMERCIAL', cityCode:'shanghai',
    insuranceCompany:'中国太保寿险、中国人寿、新华人寿、人保健康、平安健康、太平财险、建信人寿、交银人寿、工银安盛人寿',
    ageRange:'不限', coveragePeriod:'1年',
    healthMgmtServices:'9折购药、三甲图文问诊、9折原研药购买',
    rateTableJson:'{"type":"fixed","rate":"129元"}',
    drugCatalogName:'沪惠保药品目录',
    coverages:[
      {id:101,productId:10,name:'特定住院自费医疗费用保险金',amount:'100万',pct:'非既往症70%；既往症50%',isHighlight:true,sortOrder:1,
        deductible:'基础1.2万/年；2年无理赔1.1万/年；3年无理赔1万/年',coverageNotes:'社保结算后自费部分方可申请'},
      {id:102,productId:10,name:'国内特定高额药品费用保险金',amount:'100万',pct:'非既往症70%；既往症30%',isHighlight:true,sortOrder:2,
        deductible:'0元',coverageNotes:'以沪惠保药品目录为准'},
      {id:103,productId:10,name:'质子、重离子医疗保险金',amount:'30万',pct:'非既往症70%；既往症30%',isHighlight:false,sortOrder:3,
        deductible:'0元',coverageNotes:'须在指定质子重离子医院治疗'},
      {id:104,productId:10,name:'海外特殊药品费用保险金',amount:'30万',pct:'非既往症70%；既往症30%',isHighlight:false,sortOrder:4,
        deductible:'0元',coverageNotes:'须为国内尚未上市的特定药品'},
      {id:105,productId:10,name:'CAR-T治疗药品费用保险金',amount:'50万',pct:'100%',isHighlight:false,sortOrder:5,
        deductible:'0元',coverageNotes:'既往症人群同样100%赔付'},
    ],
    tasks:[], rewards:[], upgrades:[],
    faqs:[
      {id:101,productId:10,question:'投保时间是什么时候？',
        answer:'2025年度"沪惠保"购买期为发布之日起至2025年7月31日，现已停售。2026年度敬请期待。',sortOrder:1},
      {id:102,productId:10,question:'能否为家人购买沪惠保？',
        answer:'只要您自己和家人（包括父母、配偶、子女、兄弟姐妹、祖父母、外祖父母、孙子女、外孙子女）符合沪惠保投保条件，您就可以为自己和直系亲属购买沪惠保。',sortOrder:2},
    ],
  },
  { id:11, productCode:'SH_ERBAO', name:'沪儿保', badge:'少儿惠民保', themeColor:'sky',
    priceLabel:'¥550起/年', priceMin:550, tagline:'上海市民专享可用医保个账支付的少儿惠民医疗保障',
    description:'上海市民专享可用医保个账支付的少儿惠民医疗保障，覆盖门急诊住院、特定疾病、恶性肿瘤特定药品及质子重离子治疗。',
    enabled:true, sortOrder:20, productType:'SH_COMMERCIAL', cityCode:'shanghai',
    insuranceCompany:'平安健康险', ageRange:'28天-17周岁', coveragePeriod:'1年',
    healthMgmtServices:'门诊协助、国内第二诊疗（18种重疾）、暖心陪诊、康复随访',
    rateTableJson:'{"type":"age_bands","bands":[{"label":"0-5岁","rate":"880元"},{"label":"6-12岁","rate":"650元"},{"label":"13-17岁","rate":"550元"}]}',
    drugCatalogName:'沪儿保药品目录',
    coverages:[
      {id:111,productId:11,name:'门急诊及住院医疗保险金',amount:'200万',pct:'非既往症100%；既往症100%',isHighlight:true,sortOrder:1,
        deductible:'非既往症：扣除账单20%+1000元年免赔（基层300元）；既往症：扣除20%+医保内外各2万',
        coverageNotes:'非既往症实际承担累计达7000元后扣除医保已赔付部分按100%赔付'},
      {id:112,productId:11,name:'特定疾病门急诊及住院医疗保险金',amount:'200万（与门急诊共用）',pct:'非既往症100%',isHighlight:true,sortOrder:2,
        deductible:'与门急诊及住院医疗保险金共用免赔额',coverageNotes:'仅适用于非既往症人群'},
      {id:113,productId:11,name:'恶性肿瘤特定药品费用保险金',amount:'200万',pct:'100%',isHighlight:false,sortOrder:3,
        deductible:'0元',coverageNotes:'以沪儿保药品目录为准'},
      {id:114,productId:11,name:'质子、重离子治疗保险金',amount:'200万',pct:'100%',isHighlight:false,sortOrder:4,
        deductible:'0元',coverageNotes:'须在指定质子重离子医院治疗'},
    ],
    tasks:[], rewards:[], upgrades:[],
    faqs:[
      {id:111,productId:11,question:'哪些属于既往症？',
        answer:'恶性肿瘤(含轻度)、急性心肌梗死(含轻度)、脑中风后遗症(含轻度)、重大器官移植术、冠状动脉搭桥术、慢性肾脏病III期及以上、颅脑肿瘤或占位、肝功能不全或衰竭、深度昏迷、双耳失聪、双目失明、瘫痪、心脏瓣膜疾病、严重脑损伤、III度烧伤、再生障碍性贫血、慢性呼吸衰竭、先天性疾病、系统性红斑狼疮、生长激素缺乏症、重症肌无力、中枢性性早熟、脑瘫、脑积水、I型糖尿病、脱髓鞘疾病、心肌病等36种。',sortOrder:1},
      {id:112,productId:11,question:'其他商业保险赔付是否可以抵扣免赔额？',
        answer:'商业保险可以抵扣免赔额，其他社保类型不可以抵扣免赔额。',sortOrder:2},
    ],
  },
  { id:12, productCode:'SH_DONGBAO', name:'沪动保', badge:'运动健康险', themeColor:'emerald',
    priceLabel:'¥255/年', priceMin:255, tagline:'杨浦区运动健康惠民保障',
    description:'杨浦区运动健康惠民保障，覆盖三高严重并发症住院、出院门诊药品、运动意外身故及运动意外医疗，完成运动任务可提升保额。',
    enabled:true, sortOrder:30, productType:'SH_COMMERCIAL', cityCode:'shanghai',
    insuranceCompany:'平安健康险', ageRange:'18-75周岁', coveragePeriod:'1年',
    healthMgmtServices:'活力go、线上优惠购药',
    rateTableJson:'{"type":"fixed","rate":"255元"}',
    drugCatalogName:undefined,
    coverages:[
      {id:121,productId:12,name:'三高严重并发症住院医疗金',amount:'1万元',pct:'医保内70%；医保外0%',isHighlight:true,sortOrder:1,
        deductible:'0元',coverageNotes:'须为高血压/高血糖/高血脂严重并发症所致住院'},
      {id:122,productId:12,name:'三高严重并发症出院后15天内门诊药品费保险金',amount:'1万元（与住院医疗金共用）',pct:'医保内70%；医保外0%',isHighlight:false,sortOrder:2,
        deductible:'0元',coverageNotes:'出院后15天内就诊发生的门诊药品费用'},
      {id:123,productId:12,name:'运动意外身故保险金',amount:'基础7万元（最高10万元）',pct:'100%',isHighlight:true,sortOrder:3,
        deductible:'0元',coverageNotes:'运动达标每季度增加1万元保额，最高可达10万元'},
      {id:124,productId:12,name:'运动意外医疗金',amount:'5000元',pct:'80%',isHighlight:false,sortOrder:4,
        deductible:'100元/次',coverageNotes:'每次运动意外发生的医疗费用'},
    ],
    tasks:[
      {id:121,productId:12,taskName:'每周3天完成运动目标（线下场馆/步行/心率达标）',frequency:'每周',unlocksBenefit:'兑换活力go奖励',sortOrder:1},
      {id:122,productId:12,taskName:'季度内完成10周运动任务达标',frequency:'每季度',unlocksBenefit:'尚体场馆季度券；运动意外身故保额增加1万元',sortOrder:2},
    ],
    rewards:[], upgrades:[],
    faqs:[
      {id:121,productId:12,question:'哪些人可以参加沪动保？',
        answer:'18-75周岁，参加杨浦区社区运动健康师项目并具有对应的杨浦区医疗机构开具的运动处方可以参保。',sortOrder:1},
      {id:122,productId:12,question:'哪些三高严重并发症可以赔？',
        answer:'较重急性心肌梗死、严重脑中风后遗症、重大器官移植术、严重慢性肾衰竭、深度昏迷、双目失明、瘫痪、心脏瓣膜手术、语言能力丧失、主动脉手术、严重的1型糖尿病。',sortOrder:2},
    ],
  },
  { id:13, productCode:'SH_HUYANIBAO', name:'护眼保', badge:'少儿专病险', themeColor:'violet',
    priceLabel:'¥358起/年', priceMin:358, tagline:'可用医保个账支付的儿童近视防治保险',
    description:'可用医保个账支付的儿童近视防治保险，分普惠/标准/尊享三版本，覆盖近视诊疗、近视进展及眼部意外医疗。',
    enabled:true, sortOrder:40, productType:'SH_COMMERCIAL', cityCode:'shanghai',
    insuranceCompany:'平安健康险', ageRange:'3-18周岁', coveragePeriod:'1年',
    healthMgmtServices:'线上近视防控管理、眼科医生线上咨询、阿托品配药指导咨询、近视防控科普宣教、配镜优惠权益',
    rateTableJson:'{"type":"multi_tier","tiers":[{"tierName":"普惠版","bands":[{"label":"3-5岁","insured":"368元","uninsured":"387元"},{"label":"6-12岁","insured":"378元","uninsured":"398元"},{"label":"13-18岁","insured":"358元","uninsured":"377元"}]},{"tierName":"标准版","bands":[{"label":"3-5岁","insured":"768元","uninsured":"808元"},{"label":"6-12岁","insured":"798元","uninsured":"840元"},{"label":"13-18岁","insured":"758元","uninsured":"798元"}]},{"tierName":"尊享版","bands":[{"label":"3-5岁","insured":"3280元","uninsured":"3453元"},{"label":"6-12岁","insured":"3480元","uninsured":"3663元"},{"label":"13-18岁","insured":"3180元","uninsured":"3347元"}]}]}',
    drugCatalogName:undefined,
    coverages:[
      {id:131,productId:13,name:'近视诊疗保险金',amount:'普惠版400元/标准版800元/尊享版2400元',pct:'普惠版50%；标准版100%；尊享版100%',isHighlight:true,sortOrder:1,
        deductible:'0元',coverageNotes:'赔付次数：普惠版2次，标准版2次，尊享版4次；单次限额：普惠版200元，标准版400元，尊享版600元'},
      {id:132,productId:13,name:'近视进展保险金',amount:'普惠版400元/标准版1000元/尊享版4000元',pct:'100%',isHighlight:true,sortOrder:2,
        deductible:'0元',coverageNotes:'赔付次数：1次；申请时两次检查时间间隔须>3个月且≤12个月'},
      {id:133,productId:13,name:'眼部意外医疗保险金',amount:'10万元（单次限5万）',pct:'100%',isHighlight:false,sortOrder:3,
        deductible:'2000元/年',coverageNotes:'因意外事故导致的眼部损伤医疗费用'},
    ],
    tasks:[], rewards:[], upgrades:[],
    faqs:[
      {id:131,productId:13,question:'申请近视进展保险金理赔时，对检查时间间隔有要求么？',
        answer:'有要求。在申请近视进展保险金理赔时，要求指定医疗机构两次检查的时间间隔需要大于3个月（含），小于12个月（含）。如果投保后的第2次检查较第1次检查时间间隔小于3个月或大于12个月，则不能申请近视进展保险金理赔。',sortOrder:1},
      {id:132,productId:13,question:'佩戴离焦框架眼镜、离焦软镜、角膜塑形镜的赔付标准是否相同？',
        answer:'不相同。佩戴离焦框架眼镜、离焦软镜的赔付标准是需要等效球镜度增长幅度和眼轴增长幅度同时满足理赔标准。而佩戴角膜塑形镜则只要求眼轴增长幅度满足理赔标准即可。详见条款的赔付标准。',sortOrder:2},
    ],
  },
  { id:14, productCode:'SH_XINBAO', name:'沪新保', badge:'新团险', themeColor:'blue',
    priceLabel:'¥881起/年', priceMin:881, tagline:'政府指导，行业共识示范性团体企补产品',
    description:'政府指导、行业共识示范性团体企补产品，覆盖门诊急诊住院、特定药械及特定疾病康复医疗，支持企业团单投保。',
    enabled:true, sortOrder:50, productType:'SH_COMMERCIAL', cityCode:'shanghai',
    insuranceCompany:'平安健康险', ageRange:'28天-65周岁', coveragePeriod:'1年',
    healthMgmtServices:'企业健康报告、慢病管理、个人健康档案、线上家医、活力go、门诊协助、住院协助、就医陪诊、肿瘤MDT、远程康复',
    rateTableJson:'{"type":"age_bands","bands":[{"label":"0-5岁","rate":"1853元"},{"label":"6-10岁","rate":"1641元"},{"label":"11-15岁","rate":"1281元"},{"label":"16-20岁","rate":"881元"},{"label":"21-25岁","rate":"1149元"},{"label":"26-30岁","rate":"1682元"},{"label":"31-35岁","rate":"1857元"},{"label":"36-40岁","rate":"2244元"},{"label":"41-45岁","rate":"2730元"},{"label":"46-50岁","rate":"3036元"},{"label":"51-55岁","rate":"3514元"},{"label":"56-60岁","rate":"4160元"},{"label":"61-65岁","rate":"4565元"}]}',
    drugCatalogName:'沪新保药品目录',
    coverages:[
      {id:141,productId:14,name:'门诊急诊及住院医疗保险金',amount:'200万元',pct:'80%（自费/自付累计达3.5万后100%）',isHighlight:true,sortOrder:1,
        deductible:'指定基层医疗机构300元；二级及以上公立医院普通部1000元',
        coverageNotes:'自费及自付医疗费用累计达3.5万后赔付比例提升至100%'},
      {id:142,productId:14,name:'特定药械医疗保险金',amount:'200万元',pct:'100%',isHighlight:true,sortOrder:2,
        deductible:'0元',coverageNotes:'特定药品及医疗器械目录以沪新保药品目录为准'},
      {id:143,productId:14,name:'特定疾病康复医疗保险金',amount:'5万元',pct:'80%',isHighlight:false,sortOrder:3,
        deductible:'0元',coverageNotes:'须为特定疾病（肿瘤/心脑血管等）治疗后的康复医疗费用'},
    ],
    tasks:[
      {id:141,productId:14,taskName:'每周3天完成运动目标（线下场馆/步行/心率达标）',frequency:'每周',unlocksBenefit:'指定场馆运动周卡',sortOrder:1},
    ],
    rewards:[], upgrades:[],
    faqs:[
      {id:141,productId:14,question:'沪新保投保方式是什么？',
        answer:'支持企业团单投保（公费、及公费+个账混合支持）。',sortOrder:1},
      {id:142,productId:14,question:'沪新保报价方式是什么？',
        answer:'投保方式为团单模式，报价为平均年龄报价。',sortOrder:2},
    ],
  },
  { id:15, productCode:'SH_YINBAO', name:'沪银保', badge:'专病防治险', themeColor:'orange',
    priceLabel:'待定', priceMin:undefined, tagline:'覆盖中老年核心疾病的专病防治保险',
    description:'覆盖中老年核心疾病的专病防治保险，含特定疾病住院、康复医疗、门急诊住院及特定药械，完成年度任务可提升保额。',
    enabled:true, sortOrder:60, productType:'SH_COMMERCIAL', cityCode:'shanghai',
    insuranceCompany:'平安健康险', ageRange:'40-85周岁', coveragePeriod:'1年',
    healthMgmtServices:'活力go、线上家医、门诊协助、住院协助、就医陪诊、购药权益',
    rateTableJson:'{"type":"pending"}',
    drugCatalogName:undefined,
    coverages:[
      {id:151,productId:15,name:'特定疾病住院治疗保险金',amount:'50万元起（最高100万）',pct:'80%',isHighlight:true,sortOrder:1,
        deductible:'0元',coverageNotes:'年度健康任务达标增加10万元保额；特定疾病含急性心梗脑梗、ADPD、恶性肿瘤及原位癌'},
      {id:152,productId:15,name:'特定疾病康复医疗保险金',amount:'5万元',pct:'80%',isHighlight:false,sortOrder:2,
        deductible:'0元',coverageNotes:'含较重急性心肌梗死、冠脉搭桥、心脏瓣膜手术、严重冠心病、运动神经元病等9种特定疾病'},
      {id:153,productId:15,name:'门诊急诊及住院医疗保险金',amount:'100万元',pct:'100%',isHighlight:false,sortOrder:3,
        deductible:'10万元',coverageNotes:'高免赔额设计，适用于重大疾病大额医疗支出'},
      {id:154,productId:15,name:'特定药械医疗保险金（升级）',amount:'100万元',pct:'100%',isHighlight:false,sortOrder:4,
        deductible:'0元',coverageNotes:'完成年度任务达标后次年保单新增此责任'},
    ],
    tasks:[
      {id:151,productId:15,taskName:'90天运动步数达标任务',frequency:'每季度',unlocksBenefit:'活力go',sortOrder:1},
      {id:152,productId:15,taskName:'完成上传体检报告任务',frequency:'每年',unlocksBenefit:'线上家医',sortOrder:2},
      {id:153,productId:15,taskName:'完成定期指标复检任务',frequency:'每月',unlocksBenefit:'门诊协助、住院协助、就医陪诊',sortOrder:3},
      {id:154,productId:15,taskName:'用药依从性达标',frequency:'每季度',unlocksBenefit:'线上商城购药折扣',sortOrder:4},
      {id:155,productId:15,taskName:'年度内全部任务达标',frequency:'每年',unlocksBenefit:'次年保单增加特定药械医疗保险金责任；特定疾病住院治疗保险金保额增加10万元',sortOrder:5},
    ],
    rewards:[], upgrades:[],
    faqs:[
      {id:151,productId:15,question:'特定疾病住院治疗保险金包含哪些特定疾病？',
        answer:'急性心梗脑梗、ADPD（阿尔茨海默病/帕金森病）、恶性肿瘤及原位癌。',sortOrder:1},
      {id:152,productId:15,question:'特定疾病康复医疗保险金包含哪些特定疾病？',
        answer:'较重急性心肌梗死、冠状动脉搭桥术、心脏瓣膜手术、严重冠心病、运动神经元病、脑肿瘤、脑中风、脑损伤、中度帕金森病。',sortOrder:2},
    ],
  },
  { id:16, productCode:'SH_HIGH_END', name:'高端医疗险（上海版）', badge:'高端医疗险', themeColor:'violet',
    priceLabel:'待定', priceMin:undefined, tagline:'覆盖好医好药的高端医疗险',
    description:'覆盖好医好药的高端医疗险，含普通部门诊住院、特需国疗门诊住院手术、创新药/特药/原研药/高值耗材及可选慢病医疗账户。',
    enabled:true, sortOrder:70, productType:'SH_COMMERCIAL', cityCode:'shanghai',
    insuranceCompany:'平安健康险', ageRange:'28天-70周岁', coveragePeriod:'1年',
    healthMgmtServices:'门诊协助、住院协助、就医陪诊、住院陪护',
    rateTableJson:'{"type":"pending"}',
    drugCatalogName:undefined,
    coverages:[
      {id:161,productId:16,name:'普通部门诊医疗保险金',amount:'5万元',pct:'80%',isHighlight:false,sortOrder:1,
        deductible:'1000元/年',coverageNotes:'普通门诊费用'},
      {id:162,productId:16,name:'普通部住院医疗保险金',amount:'100万元',pct:'100%',isHighlight:true,sortOrder:2,
        deductible:'1万元/年',coverageNotes:'二级及以上公立医院普通部住院费用'},
      {id:163,productId:16,name:'特需国疗门诊保险金（特定疾病）',amount:'10万元',pct:'核心目录80%；围治疗基础目录70%；服务溢价60%',isHighlight:true,sortOrder:3,
        deductible:'0元',coverageNotes:'特定疾病含肿瘤、心血管、脑血管、骨科高额手术、器官移植、阿尔茨海默病轻度等'},
      {id:164,productId:16,name:'特需国疗住院保险金（特定疾病）',amount:'100万元',pct:'核心目录80%；围治疗基础目录70%；服务溢价60%',isHighlight:true,sortOrder:4,
        deductible:'0元',coverageNotes:'特需、国际部住院费用'},
      {id:165,productId:16,name:'特需国疗手术保险金（特定疾病）',amount:'20万元',pct:'核心目录80%；围治疗基础目录70%；服务溢价60%',isHighlight:false,sortOrder:5,
        deductible:'0元',coverageNotes:'特需、国际部手术费用'},
      {id:166,productId:16,name:'创新药/特药保险金（升级）',amount:'100万元',pct:'80%',isHighlight:false,sortOrder:6,
        deductible:'0元',coverageNotes:'国内已上市的创新药及特定药品'},
      {id:167,productId:16,name:'原研药保险金（升级）',amount:'50万元',pct:'80%',isHighlight:false,sortOrder:7,
        deductible:'0元',coverageNotes:'原研进口药品费用'},
      {id:168,productId:16,name:'高值耗材保险金（升级）',amount:'50万元',pct:'80%',isHighlight:false,sortOrder:8,
        deductible:'0元',coverageNotes:'医保目录外高值医疗耗材费用'},
      {id:169,productId:16,name:'慢病医疗账户（可选）',amount:'1万元',pct:'100%',isHighlight:false,sortOrder:9,
        deductible:'0元',coverageNotes:'可选责任，用于慢病门诊医疗费用'},
    ],
    tasks:[
      {id:161,productId:16,taskName:'90天运动步数达标任务',frequency:'每季度',unlocksBenefit:'活力go',sortOrder:1},
      {id:162,productId:16,taskName:'完成上传体检报告任务',frequency:'每年',unlocksBenefit:'健康随访',sortOrder:2},
      {id:163,productId:16,taskName:'异常指标复检任务',frequency:'每年',unlocksBenefit:'专家点诊',sortOrder:3},
    ],
    rewards:[], upgrades:[],
    faqs:[
      {id:161,productId:16,question:'哪些属于特需疾病范围？',
        answer:'肿瘤、心血管/结构性心脏病、脑血管/神经外科复杂手术、骨科高额手术、泌尿/妇科机器人适应症、器官移植及移植后管理、阿尔茨海默病轻度阶段。',sortOrder:1},
    ],
  },
  { id:17, productCode:'SH_ULTRA', name:'超高端医疗险（上海版）', badge:'高端医疗险', themeColor:'violet',
    priceLabel:'待定', priceMin:undefined, tagline:'含瑞金医院私董保健医服务的超高端医疗险',
    description:'含瑞金医院私董保健医服务的超高端医疗险，覆盖特需住院体检、全系门急诊住院、特定药品及质子重离子治疗。',
    enabled:true, sortOrder:80, productType:'SH_COMMERCIAL', cityCode:'shanghai',
    insuranceCompany:'平安健康险', ageRange:'28天-70周岁', coveragePeriod:'1年',
    healthMgmtServices:'专属健康档案管理、保健专家首访评估、保健方案定制、保健医生随访、就医VIP（指定医院）、专家点诊、臻享高级陪诊、住院照护、海外就医协助、康复门诊住院协助、上门护理',
    rateTableJson:'{"type":"pending"}',
    drugCatalogName:undefined,
    coverages:[
      {id:171,productId:17,name:'特需住院体检套餐',amount:'待定',pct:'100%',isHighlight:false,sortOrder:1,
        deductible:'0元',coverageNotes:'每年可享受指定医院高端体检套餐'},
      {id:172,productId:17,name:'门急诊及住院医疗保险金（含特需、VIP、国疗）',amount:'400万元',pct:'100%',isHighlight:true,sortOrder:2,
        deductible:'1万元',coverageNotes:'覆盖特需、VIP、国际部全部门急诊及住院费用'},
      {id:173,productId:17,name:'特定药品费用保险金',amount:'100万元',pct:'100%',isHighlight:true,sortOrder:3,
        deductible:'0元',coverageNotes:'含靶向药、免疫治疗药等特定高价药品'},
      {id:174,productId:17,name:'质子重离子医疗保险金',amount:'100万元',pct:'100%',isHighlight:false,sortOrder:4,
        deductible:'0元',coverageNotes:'含全球顶级质子重离子治疗中心'},
    ],
    tasks:[], rewards:[], upgrades:[],
    faqs:[
      {id:171,productId:17,question:'门诊住院费用是否都能报销？',
        answer:'可以，在指定医疗机构发生的合理医疗费用可以报销。',sortOrder:1},
      {id:172,productId:17,question:'特需国疗是否可以报销？',
        answer:'可以，在指定医疗机构的VIP、特需、国疗部发生的合理医疗费用可以报销。',sortOrder:2},
    ],
  },
  // ── BJ_COMMERCIAL（北京产品）────────────────────────────────────────────
  { id:20, productCode:'BJ_OOPBAO', name:'年度风险兜底保险（北京版）', badge:'基础补充险', themeColor:'blue',
    priceLabel:'待定', priceMin:undefined, tagline:'预防灾难性支出的兜底保障',
    description:'预防灾难性支出的兜底保障，门急诊住院超3.5万元后100%报销，年度健康任务达标可升级保额至200万并享30%低免赔段赔付。',
    enabled:true, sortOrder:20, productType:'BJ_COMMERCIAL', cityCode:'beijing',
    insuranceCompany:'平安健康险', ageRange:'28天-70周岁', coveragePeriod:'1年',
    healthMgmtServices:'活力go、线上家医、门诊协助、住院协助',
    rateTableJson:'{"type":"pending"}',
    drugCatalogName:undefined,
    coverages:[
      {id:201,productId:20,name:'门急诊及住院医疗保险金',amount:'100万元（达标升级200万元）',pct:'100%（达标升级1-3.5万段30%）',isHighlight:true,sortOrder:1,
        deductible:'3.5万元/年（年度达标升级降低1万元）',coverageNotes:'年度任务达标后免赔额降低1万元，保额提升至200万'},
      {id:202,productId:20,name:'特定药械医疗保险金（升级）',amount:'100万元',pct:'100%',isHighlight:true,sortOrder:2,
        deductible:'0元',coverageNotes:'完成年度任务达标后新增此责任'},
    ],
    tasks:[
      {id:201,productId:20,taskName:'90天运动步数达标任务',frequency:'每季度',unlocksBenefit:'活力go',sortOrder:1},
      {id:202,productId:20,taskName:'完成上传体检报告任务',frequency:'每年',unlocksBenefit:'线上家医',sortOrder:2},
      {id:203,productId:20,taskName:'异常指标复检任务',frequency:'每年',unlocksBenefit:'门诊协助',sortOrder:3},
      {id:204,productId:20,taskName:'癌症/心血管早筛任务',frequency:'每年',unlocksBenefit:'住院协助',sortOrder:4},
      {id:205,productId:20,taskName:'年度内全部任务达标',frequency:'每年',unlocksBenefit:'门急诊住院保险金免赔降1万元、保额提升至200万元、新增特定药械医疗保险金责任',sortOrder:5},
    ],
    rewards:[], upgrades:[],
    faqs:[
      {id:201,productId:20,question:'门诊住院费用是否都能报销？',
        answer:'可以，在指定医疗机构发生的保障范围内的合理医疗费用可以报销。',sortOrder:1},
    ],
  },
  { id:21, productCode:'BJ_YINBAO', name:'专病防治险（北京版）', badge:'专病防治险', themeColor:'orange',
    priceLabel:'待定', priceMin:undefined, tagline:'覆盖北京中老年核心疾病的专病防治保险',
    description:'覆盖北京中老年核心疾病的专病防治保险，含特定疾病住院、康复医疗及年度健康任务激励。',
    enabled:true, sortOrder:21, productType:'BJ_COMMERCIAL', cityCode:'beijing',
    insuranceCompany:'平安健康险', ageRange:'40-85周岁', coveragePeriod:'1年',
    healthMgmtServices:'卫健服务包',
    rateTableJson:'{"type":"pending"}',
    drugCatalogName:undefined,
    coverages:[
      {id:211,productId:21,name:'特定疾病住院治疗保险金',amount:'50万元起（最高100万）',pct:'80%',isHighlight:true,sortOrder:1,
        deductible:'0元',coverageNotes:'年度健康任务达标增加10万元保额；含急性心梗脑梗、ADPD、恶性肿瘤及原位癌'},
      {id:212,productId:21,name:'特定疾病康复医疗保险金',amount:'5万元',pct:'80%',isHighlight:false,sortOrder:2,
        deductible:'0元',coverageNotes:'含较重急性心肌梗死、冠脉搭桥术、心脏瓣膜手术、严重冠心病、运动神经元病、脑肿瘤、脑中风、脑损伤、中度帕金森病'},
      {id:213,productId:21,name:'门诊急诊及住院医疗保险金',amount:'100万元',pct:'100%',isHighlight:false,sortOrder:3,
        deductible:'10万元',coverageNotes:'高免赔额设计，适用于重大疾病大额医疗支出'},
      {id:214,productId:21,name:'特定药械医疗保险金（达标升级）',amount:'100万元',pct:'100%',isHighlight:false,sortOrder:4,
        deductible:'0元',coverageNotes:'完成年度任务达标后次年保单新增此责任'},
    ],
    tasks:[
      {id:211,productId:21,taskName:'90天运动步数达标任务',frequency:'每季度',unlocksBenefit:'活力go',sortOrder:1},
      {id:212,productId:21,taskName:'完成上传体检报告任务',frequency:'每年',unlocksBenefit:'线上家医',sortOrder:2},
      {id:213,productId:21,taskName:'完成定期指标复检任务',frequency:'每月',unlocksBenefit:'门诊协助、住院协助、就医陪诊',sortOrder:3},
      {id:214,productId:21,taskName:'用药依从性达标',frequency:'每季度',unlocksBenefit:'线上商城购药折扣',sortOrder:4},
      {id:215,productId:21,taskName:'年度内全部任务达标',frequency:'每年',unlocksBenefit:'次年保单增加特定药械医疗保险金责任；特定疾病住院治疗保险金保额增加10万元',sortOrder:5},
    ],
    rewards:[], upgrades:[],
    faqs:[
      {id:211,productId:21,question:'特定疾病住院治疗保险金包含哪些特定疾病？',
        answer:'急性心梗脑梗、ADPD（阿尔茨海默病/帕金森病）、恶性肿瘤及原位癌。',sortOrder:1},
      {id:212,productId:21,question:'特定疾病康复医疗保险金包含哪些特定疾病？',
        answer:'较重急性心肌梗死、冠状动脉搭桥术、心脏瓣膜手术、严重冠心病、运动神经元病、脑肿瘤、脑中风、脑损伤、中度帕金森病。',sortOrder:2},
    ],
  },
  { id:22, productCode:'BJ_XUEPINGXIAN', name:'升级学平险（北京版）', badge:'学平险', themeColor:'sky',
    priceLabel:'待定', priceMin:undefined, tagline:'意外疾病都包含的升级学平险',
    description:'北京学生升级版意外及疾病保障，覆盖意外门急诊住院及疾病住院，保障全面、费率低廉。',
    enabled:true, sortOrder:22, productType:'BJ_COMMERCIAL', cityCode:'beijing',
    insuranceCompany:'平安健康险', ageRange:'6-25周岁', coveragePeriod:'1年',
    healthMgmtServices:'门诊协助',
    rateTableJson:'{"type":"age_bands","bands":[{"label":"6-12岁","rate":"79元"},{"label":"13-18岁","rate":"99元"},{"label":"19-25岁","rate":"129元"}]}',
    drugCatalogName:undefined,
    coverages:[
      {id:221,productId:22,name:'意外门急诊保险金',amount:'1万元',pct:'80%',isHighlight:false,sortOrder:1,
        deductible:'200元/年',coverageNotes:'因意外导致的门急诊医疗费用'},
      {id:222,productId:22,name:'意外住院保险金',amount:'3万元',pct:'80%',isHighlight:false,sortOrder:2,
        deductible:'200元/年',coverageNotes:'因意外导致的住院医疗费用'},
      {id:223,productId:22,name:'疾病门诊及住院医疗保险金',amount:'100万元',pct:'100%',isHighlight:true,sortOrder:3,
        deductible:'6万元/年（年度达标降低1万元，最低1万元）',coverageNotes:'年度健康任务达标后免赔额每年降低1万元'},
      {id:224,productId:22,name:'身故保险金',amount:'8万元',pct:'100%',isHighlight:false,sortOrder:4,
        deductible:'—',coverageNotes:'因意外或疾病身故'},
      {id:225,productId:22,name:'意外伤残保险金',amount:'8万元',pct:'100%',isHighlight:false,sortOrder:5,
        deductible:'—',coverageNotes:'按伤残等级比例赔付'},
    ],
    tasks:[
      {id:221,productId:22,taskName:'口腔检查并上传任务',frequency:'每年',unlocksBenefit:'免费涂氟一次',sortOrder:1},
      {id:222,productId:22,taskName:'视力检查并上传任务',frequency:'每年',unlocksBenefit:'配镜85折权益',sortOrder:2},
    ],
    rewards:[], upgrades:[],
    faqs:[
      {id:221,productId:22,question:'本产品等待期是多久？',
        answer:'疾病等待期30天，意外无等待期。',sortOrder:1},
    ],
  },
  { id:23, productCode:'BJ_XINTUAN', name:'新团险（北京版）', badge:'新团险', themeColor:'blue',
    priceLabel:'待定', priceMin:undefined, tagline:'北京政府指导示范性团体企补产品',
    description:'北京政府指导示范性团体企补产品，覆盖门诊急诊住院、特定药械及特定疾病康复医疗，支持企业团单投保。',
    enabled:true, sortOrder:23, productType:'BJ_COMMERCIAL', cityCode:'beijing',
    insuranceCompany:'平安健康险', ageRange:'28天-65周岁', coveragePeriod:'1年',
    healthMgmtServices:'企业健康报告、慢病管理、个人健康档案、线上家医、活力go、门诊协助、住院协助',
    rateTableJson:'{"type":"pending"}',
    drugCatalogName:'北京新团险药品目录',
    coverages:[
      {id:231,productId:23,name:'门诊急诊及住院医疗保险金',amount:'200万元',pct:'80%（自费/自付累计达3.5万后100%）',isHighlight:true,sortOrder:1,
        deductible:'基层医疗机构300元；二级及以上公立医院1000元',
        coverageNotes:'自费及自付医疗费用累计达3.5万后赔付比例提升至100%'},
      {id:232,productId:23,name:'特定药械医疗保险金',amount:'200万元',pct:'100%',isHighlight:true,sortOrder:2,
        deductible:'0元',coverageNotes:'特定药品及医疗器械目录以北京新团险目录为准'},
      {id:233,productId:23,name:'特定疾病康复医疗保险金',amount:'5万元',pct:'80%',isHighlight:false,sortOrder:3,
        deductible:'0元',coverageNotes:'须为特定疾病（肿瘤/心脑血管等）治疗后的康复费用'},
    ],
    tasks:[
      {id:231,productId:23,taskName:'每周3天完成运动目标（线下场馆/步行/心率达标）',frequency:'每周',unlocksBenefit:'兑换活力go周奖励',sortOrder:1},
      {id:232,productId:23,taskName:'季度运动任务达标',frequency:'每季度',unlocksBenefit:'兑换活力go季度奖励',sortOrder:2},
    ],
    rewards:[], upgrades:[],
    faqs:[
      {id:231,productId:23,question:'北京新团险投保方式是什么？',
        answer:'支持企业团单投保（公费、及公费+个账混合支持）。',sortOrder:1},
      {id:232,productId:23,question:'北京新团险报价方式是什么？',
        answer:'投保方式为团单模式，报价为平均年龄报价。',sortOrder:2},
    ],
  },
  { id:24, productCode:'BJ_GAODUAN', name:'高端医疗险（北京版）', badge:'高端医疗险', themeColor:'violet',
    priceLabel:'待定', priceMin:undefined, tagline:'覆盖好医好药的北京版高端医疗险',
    description:'覆盖好医好药的北京版高端医疗险，含普通部门诊住院、特需国疗门诊住院手术及创新药/特药/原研药。',
    enabled:true, sortOrder:24, productType:'BJ_COMMERCIAL', cityCode:'beijing',
    insuranceCompany:'平安健康险', ageRange:'28天-70周岁', coveragePeriod:'1年',
    healthMgmtServices:'门诊协助、住院协助、就医陪诊、住院陪护',
    rateTableJson:'{"type":"pending"}',
    drugCatalogName:undefined,
    coverages:[
      {id:241,productId:24,name:'普通部门诊医疗保险金',amount:'5万元',pct:'80%',isHighlight:false,sortOrder:1,
        deductible:'1000元/年',coverageNotes:'普通门诊费用'},
      {id:242,productId:24,name:'普通部住院医疗保险金',amount:'100万元',pct:'100%',isHighlight:true,sortOrder:2,
        deductible:'1万元/年',coverageNotes:'二级及以上公立医院普通部住院费用'},
      {id:243,productId:24,name:'特需国疗门诊保险金（特定疾病）',amount:'10万元',pct:'核心目录80%；围治疗基础目录70%；服务溢价60%',isHighlight:true,sortOrder:3,
        deductible:'0元',coverageNotes:'特定疾病含肿瘤、心血管、脑血管、骨科高额手术、器官移植、阿尔茨海默病轻度等'},
      {id:244,productId:24,name:'特需国疗住院保险金（特定疾病）',amount:'100万元',pct:'核心目录80%；围治疗基础目录70%；服务溢价60%',isHighlight:true,sortOrder:4,
        deductible:'0元',coverageNotes:'特需、国际部住院费用'},
      {id:245,productId:24,name:'特需国疗手术保险金（特定疾病）',amount:'20万元',pct:'核心目录80%；围治疗基础目录70%；服务溢价60%',isHighlight:false,sortOrder:5,
        deductible:'0元',coverageNotes:'特需、国际部手术费用'},
      {id:246,productId:24,name:'创新药/特药保险金（达标升级）',amount:'100万元',pct:'80%',isHighlight:false,sortOrder:6,
        deductible:'0元',coverageNotes:'国内已上市的创新药及特定药品'},
      {id:247,productId:24,name:'原研药保险金（达标升级）',amount:'50万元',pct:'80%',isHighlight:false,sortOrder:7,
        deductible:'0元',coverageNotes:'原研进口药品费用'},
      {id:248,productId:24,name:'高值耗材保险金（达标升级）',amount:'50万元',pct:'80%',isHighlight:false,sortOrder:8,
        deductible:'0元',coverageNotes:'医保目录外高值医疗耗材费用'},
      {id:249,productId:24,name:'慢病医疗账户（可选）',amount:'1万元',pct:'100%',isHighlight:false,sortOrder:9,
        deductible:'0元',coverageNotes:'可选责任，用于慢病门诊医疗费用'},
    ],
    tasks:[
      {id:241,productId:24,taskName:'90天运动步数达标任务',frequency:'每季度',unlocksBenefit:'活力go',sortOrder:1},
      {id:242,productId:24,taskName:'完成上传体检报告任务',frequency:'每年',unlocksBenefit:'健康随访',sortOrder:2},
      {id:243,productId:24,taskName:'异常指标复检任务',frequency:'每年',unlocksBenefit:'专家点诊',sortOrder:3},
    ],
    rewards:[], upgrades:[],
    faqs:[
      {id:241,productId:24,question:'北京版高端医疗险的投保对象是什么？',
        answer:'28天-70周岁，无需健康告知，覆盖北京各级公立医院特需及国际部就医。',sortOrder:1},
    ],
  },
  { id:25, productCode:'BJ_ULTRA', name:'超高端医疗险（北京版）', badge:'高端医疗险', themeColor:'violet',
    priceLabel:'待定', priceMin:undefined, tagline:'含北大医疗私董保健医服务的超高端医疗险',
    description:'含北大医疗私董保健医服务的超高端医疗险，覆盖特需住院体检、全系门急诊住院（含特需VIP国疗）、特定药品及质子重离子治疗。',
    enabled:true, sortOrder:25, productType:'BJ_COMMERCIAL', cityCode:'beijing',
    insuranceCompany:'平安健康险', ageRange:'28天-70周岁', coveragePeriod:'1年',
    healthMgmtServices:'专属健康档案管理、保健专家首访评估、保健方案定制、保健医生随访、就医VIP（指定医院）、专家点诊、臻享高级陪诊、住院照护、海外就医协助、康复门诊住院协助、上门护理',
    rateTableJson:'{"type":"pending"}',
    drugCatalogName:undefined,
    coverages:[
      {id:251,productId:25,name:'特需住院体检套餐',amount:'待定',pct:'100%',isHighlight:false,sortOrder:1,
        deductible:'0元',coverageNotes:'每年可享受指定医院高端体检套餐'},
      {id:252,productId:25,name:'门急诊及住院医疗保险金（含特需、VIP、国疗）',amount:'400万元',pct:'100%',isHighlight:true,sortOrder:2,
        deductible:'1万元',coverageNotes:'覆盖特需、VIP、国际部全部门急诊及住院费用'},
      {id:253,productId:25,name:'特定药品费用保险金',amount:'100万元',pct:'100%',isHighlight:true,sortOrder:3,
        deductible:'0元',coverageNotes:'含靶向药、免疫治疗药等特定高价药品'},
      {id:254,productId:25,name:'质子重离子医疗保险金',amount:'100万元',pct:'100%',isHighlight:false,sortOrder:4,
        deductible:'0元',coverageNotes:'含全球顶级质子重离子治疗中心'},
    ],
    tasks:[], rewards:[], upgrades:[],
    faqs:[
      {id:251,productId:25,question:'门诊住院费用是否都能报销？',
        answer:'可以，在指定医疗机构发生的合理医疗费用可以报销。',sortOrder:1},
      {id:252,productId:25,question:'特需国疗是否可以报销？',
        answer:'可以，在指定医疗机构的VIP、特需、国疗部发生的合理医疗费用可以报销。',sortOrder:2},
    ],
  },
  // ── HN_COMMERCIAL（湖南/益阳产品）──────────────────────────────────────
  { id:30, productCode:'HN_OOPBAO', name:'年度风险兜底保险（湖南版）', badge:'基础补充险', themeColor:'blue',
    priceLabel:'待定', priceMin:undefined, tagline:'预防灾难性支出的兜底保障',
    description:'预防灾难性支出的兜底保障，门急诊住院超3.5万元后100%报销，年度健康任务达标可升级保额至200万并享低免赔段赔付，含卫健老年人健康包服务。',
    enabled:true, sortOrder:30, productType:'HN_COMMERCIAL', cityCode:'yiyang',
    insuranceCompany:'平安健康险', ageRange:'28天-70周岁', coveragePeriod:'1年',
    healthMgmtServices:'活力go、线上家医、门诊协助、住院协助；卫健老年人健康包（上门巡诊、血常规、尿常规、肝功能、肾功能、血脂、肿瘤五项、血糖、心电图、眼底镜、颈动脉彩超、腹部彩超）',
    rateTableJson:'{"type":"pending"}',
    drugCatalogName:undefined,
    coverages:[
      {id:301,productId:30,name:'门急诊及住院医疗保险金',amount:'100万元（达标升级200万元）',pct:'100%（达标升级1-3.5万段30%）',isHighlight:true,sortOrder:1,
        deductible:'3.5万元/年（年度达标升级降低1万元）',coverageNotes:'年度任务达标后免赔额降低1万元，保额提升至200万'},
      {id:302,productId:30,name:'特定药械医疗保险金（升级）',amount:'100万元',pct:'100%',isHighlight:true,sortOrder:2,
        deductible:'0元',coverageNotes:'完成年度任务达标后新增此责任'},
    ],
    tasks:[
      {id:301,productId:30,taskName:'90天运动步数达标任务',frequency:'每季度',unlocksBenefit:'活力go',sortOrder:1},
      {id:302,productId:30,taskName:'完成上传体检报告任务',frequency:'每年',unlocksBenefit:'线上家医',sortOrder:2},
      {id:303,productId:30,taskName:'异常指标复检任务',frequency:'每年',unlocksBenefit:'门诊协助',sortOrder:3},
      {id:304,productId:30,taskName:'癌症/心血管早筛任务',frequency:'每年',unlocksBenefit:'住院协助',sortOrder:4},
      {id:305,productId:30,taskName:'年度内全部任务达标',frequency:'每年',unlocksBenefit:'门急诊住院保险金免赔降1万元、保额提升至200万元、新增特定药械医疗保险金责任',sortOrder:5},
    ],
    rewards:[], upgrades:[],
    faqs:[
      {id:301,productId:30,question:'门诊住院费用是否都能报销？',
        answer:'可以，在指定医疗机构发生的保障范围内的合理医疗费用可以报销。',sortOrder:1},
    ],
  },
  { id:31, productCode:'HN_YINBAO', name:'专病防治险（湖南版）', badge:'专病防治险', themeColor:'orange',
    priceLabel:'待定', priceMin:undefined, tagline:'覆盖湖南中老年核心疾病的专病防治保险',
    description:'覆盖湖南中老年核心疾病的专病防治保险，含特定疾病住院、康复医疗及年度健康任务激励。',
    enabled:true, sortOrder:31, productType:'HN_COMMERCIAL', cityCode:'yiyang',
    insuranceCompany:'平安健康险', ageRange:'40-85周岁', coveragePeriod:'1年',
    healthMgmtServices:'/',
    rateTableJson:'{"type":"pending"}',
    drugCatalogName:undefined,
    coverages:[
      {id:311,productId:31,name:'特定疾病住院治疗保险金',amount:'50万元起（最高100万）',pct:'80%',isHighlight:true,sortOrder:1,
        deductible:'0元',coverageNotes:'年度健康任务达标增加10万元保额；含急性心梗脑梗、ADPD、恶性肿瘤及原位癌'},
      {id:312,productId:31,name:'特定疾病康复医疗保险金',amount:'5万元',pct:'80%',isHighlight:false,sortOrder:2,
        deductible:'0元',coverageNotes:'含较重急性心肌梗死、冠脉搭桥术、心脏瓣膜手术、严重冠心病、运动神经元病、脑肿瘤、脑中风、脑损伤、中度帕金森病'},
      {id:313,productId:31,name:'门诊急诊及住院医疗保险金',amount:'100万元',pct:'100%',isHighlight:false,sortOrder:3,
        deductible:'10万元',coverageNotes:'高免赔额设计，适用于重大疾病大额医疗支出'},
      {id:314,productId:31,name:'特定药械医疗保险金（达标升级）',amount:'100万元',pct:'100%',isHighlight:false,sortOrder:4,
        deductible:'0元',coverageNotes:'完成年度任务达标后次年保单新增此责任'},
    ],
    tasks:[
      {id:311,productId:31,taskName:'90天运动步数达标任务',frequency:'每季度',unlocksBenefit:'活力go',sortOrder:1},
      {id:312,productId:31,taskName:'完成上传体检报告任务',frequency:'每年',unlocksBenefit:'线上家医',sortOrder:2},
      {id:313,productId:31,taskName:'完成定期指标复检任务',frequency:'每月',unlocksBenefit:'门诊协助、住院协助、就医陪诊',sortOrder:3},
      {id:314,productId:31,taskName:'用药依从性达标',frequency:'每季度',unlocksBenefit:'线上商城购药折扣',sortOrder:4},
      {id:315,productId:31,taskName:'年度内全部任务达标',frequency:'每年',unlocksBenefit:'次年保单增加特定药械医疗保险金责任；特定疾病住院治疗保险金保额增加10万元',sortOrder:5},
    ],
    rewards:[], upgrades:[],
    faqs:[
      {id:311,productId:31,question:'特定疾病住院治疗保险金包含哪些特定疾病？',
        answer:'急性心梗脑梗、ADPD（阿尔茨海默病/帕金森病）、恶性肿瘤及原位癌。',sortOrder:1},
      {id:312,productId:31,question:'特定疾病康复医疗保险金包含哪些特定疾病？',
        answer:'较重急性心肌梗死、冠状动脉搭桥术、心脏瓣膜手术、严重冠心病、运动神经元病、脑肿瘤、脑中风、脑损伤、中度帕金森病。',sortOrder:2},
    ],
  },
  { id:32, productCode:'HN_XUEPINGXIAN', name:'升级学平险（湖南版）', badge:'学平险', themeColor:'sky',
    priceLabel:'待定', priceMin:undefined, tagline:'意外疾病都包含的升级学平险',
    description:'湖南学生升级版意外及疾病保障，覆盖意外门急诊住院及疾病住院，保障全面、费率低廉。',
    enabled:true, sortOrder:32, productType:'HN_COMMERCIAL', cityCode:'yiyang',
    insuranceCompany:'平安健康险', ageRange:'6-25周岁', coveragePeriod:'1年',
    healthMgmtServices:'门诊协助',
    rateTableJson:'{"type":"age_bands","bands":[{"label":"6-12岁","rate":"79元"},{"label":"13-18岁","rate":"99元"},{"label":"19-25岁","rate":"129元"}]}',
    drugCatalogName:undefined,
    coverages:[
      {id:321,productId:32,name:'意外门急诊保险金',amount:'1万元',pct:'80%',isHighlight:false,sortOrder:1,
        deductible:'200元/年',coverageNotes:'因意外导致的门急诊医疗费用'},
      {id:322,productId:32,name:'意外住院保险金',amount:'3万元',pct:'80%',isHighlight:false,sortOrder:2,
        deductible:'200元/年',coverageNotes:'因意外导致的住院医疗费用'},
      {id:323,productId:32,name:'疾病门诊及住院医疗保险金',amount:'100万元',pct:'100%',isHighlight:true,sortOrder:3,
        deductible:'6万元/年（年度达标降低1万元，最低1万元）',coverageNotes:'年度健康任务达标后免赔额每年降低1万元'},
      {id:324,productId:32,name:'身故保险金',amount:'8万元',pct:'100%',isHighlight:false,sortOrder:4,
        deductible:'—',coverageNotes:'因意外或疾病身故'},
      {id:325,productId:32,name:'意外伤残保险金',amount:'8万元',pct:'100%',isHighlight:false,sortOrder:5,
        deductible:'—',coverageNotes:'按伤残等级比例赔付'},
    ],
    tasks:[
      {id:321,productId:32,taskName:'口腔检查并上传任务',frequency:'每年',unlocksBenefit:'免费涂氟一次',sortOrder:1},
      {id:322,productId:32,taskName:'视力检查并上传任务',frequency:'每年',unlocksBenefit:'配镜85折权益',sortOrder:2},
    ],
    rewards:[], upgrades:[],
    faqs:[
      {id:321,productId:32,question:'本产品等待期是多久？',
        answer:'疾病等待期30天，意外无等待期。',sortOrder:1},
    ],
  },
  { id:33, productCode:'HN_GAODUAN', name:'高端医疗险（湖南版）', badge:'高端医疗险', themeColor:'violet',
    priceLabel:'待定', priceMin:undefined, tagline:'覆盖好医好药的湖南版高端医疗险',
    description:'覆盖好医好药的湖南版高端医疗险，含普通部门诊住院、特需门诊住院手术及创新药/特药/原研药。',
    enabled:true, sortOrder:33, productType:'HN_COMMERCIAL', cityCode:'yiyang',
    insuranceCompany:'平安健康险', ageRange:'28天-70周岁', coveragePeriod:'1年',
    healthMgmtServices:'门诊协助、住院协助、就医陪诊、住院陪护',
    rateTableJson:'{"type":"pending"}',
    drugCatalogName:undefined,
    coverages:[
      {id:331,productId:33,name:'普通部门诊医疗保险金',amount:'5万元',pct:'80%',isHighlight:false,sortOrder:1,
        deductible:'1000元/年',coverageNotes:'普通门诊费用'},
      {id:332,productId:33,name:'普通部住院医疗保险金',amount:'100万元',pct:'100%',isHighlight:true,sortOrder:2,
        deductible:'1万元/年',coverageNotes:'二级及以上公立医院普通部住院费用'},
      {id:333,productId:33,name:'特需国疗门诊保险金（特定疾病）',amount:'10万元',pct:'核心目录80%；围治疗基础目录70%；服务溢价60%',isHighlight:true,sortOrder:3,
        deductible:'0元',coverageNotes:'特定疾病含肿瘤、心血管、脑血管、骨科高额手术、器官移植、阿尔茨海默病轻度等'},
      {id:334,productId:33,name:'特需国疗住院保险金（特定疾病）',amount:'100万元',pct:'核心目录80%；围治疗基础目录70%；服务溢价60%',isHighlight:true,sortOrder:4,
        deductible:'0元',coverageNotes:'特需、国际部住院费用'},
      {id:335,productId:33,name:'特需国疗手术保险金（特定疾病）',amount:'20万元',pct:'核心目录80%；围治疗基础目录70%；服务溢价60%',isHighlight:false,sortOrder:5,
        deductible:'0元',coverageNotes:'特需、国际部手术费用'},
      {id:336,productId:33,name:'创新药/特药保险金（达标升级）',amount:'100万元',pct:'80%',isHighlight:false,sortOrder:6,
        deductible:'0元',coverageNotes:'国内已上市的创新药及特定药品'},
      {id:337,productId:33,name:'原研药保险金（达标升级）',amount:'50万元',pct:'80%',isHighlight:false,sortOrder:7,
        deductible:'0元',coverageNotes:'原研进口药品费用'},
      {id:338,productId:33,name:'高值耗材保险金（达标升级）',amount:'50万元',pct:'80%',isHighlight:false,sortOrder:8,
        deductible:'0元',coverageNotes:'医保目录外高值医疗耗材费用'},
      {id:339,productId:33,name:'慢病医疗账户（可选）',amount:'1万元',pct:'100%',isHighlight:false,sortOrder:9,
        deductible:'0元',coverageNotes:'可选责任，用于慢病门诊医疗费用'},
    ],
    tasks:[
      {id:331,productId:33,taskName:'90天运动步数达标任务',frequency:'每季度',unlocksBenefit:'活力go',sortOrder:1},
      {id:332,productId:33,taskName:'完成上传体检报告任务',frequency:'每年',unlocksBenefit:'健康随访',sortOrder:2},
      {id:333,productId:33,taskName:'异常指标复检任务',frequency:'每年',unlocksBenefit:'专家点诊',sortOrder:3},
    ],
    rewards:[], upgrades:[],
    faqs:[
      {id:331,productId:33,question:'湖南版高端医疗险的投保对象是什么？',
        answer:'28天-70周岁，无需健康告知，覆盖湖南省各级公立医院特需就医。',sortOrder:1},
    ],
  },
  // ── LEGACY（旧版占位产品）────────────────────────────────────────────────
  { id:1, productCode:'HGI-BASIC', name:'HGI基础保障版', badge:'热销', themeColor:'blue',
    priceLabel:'¥888/年', priceMin:888, tagline:'适合健康人群的入门保障',
    description:'涵盖门诊报销、慢病随访及健康积分激励',
    enabled:true, sortOrder:101, productType:'LEGACY',
    coverages:[{id:1,productId:1,name:'门诊报销',amount:'¥5,000',pct:'70%',isHighlight:true,sortOrder:1},{id:2,productId:1,name:'住院报销',amount:'¥20,000',pct:'80%',isHighlight:false,sortOrder:2}],
    tasks:[{id:1,productId:1,taskName:'季度健康随访',frequency:'每季度',unlocksBenefit:'解锁积分×50',sortOrder:1}],
    rewards:[], upgrades:[],
    faqs:[{id:1,productId:1,question:'如何申请理赔？',answer:'通过HGI App在线提交理赔申请，3个工作日内审核完成。',sortOrder:1}],
  },
  { id:2, productCode:'HGI-CHRONIC', name:'HGI慢病管理版', badge:'推荐', themeColor:'emerald',
    priceLabel:'¥1,288/年', priceMin:1288, tagline:'专为高血压/糖尿病设计',
    description:'含专科转诊绿通、家医上门随访及用药提醒',
    enabled:true, sortOrder:102, productType:'LEGACY',
    coverages:[{id:3,productId:2,name:'慢病门诊',amount:'¥15,000',pct:'85%',isHighlight:true,sortOrder:1}],
    tasks:[], rewards:[], upgrades:[],
    faqs:[{id:2,productId:2,question:'慢病版包含哪些转诊医院？',answer:'覆盖杨浦区三甲医院及上海市6大专科医院绿通通道。',sortOrder:1}],
  },
  { id:3, productCode:'HGI-PREMIUM', name:'HGI长护尊享版', badge:'', themeColor:'violet',
    priceLabel:'¥2,888/年', priceMin:2888, tagline:'含长期护理服务，适合失能老人家庭',
    description:'含长护评估、家政照护及失能风险保障',
    enabled:false, sortOrder:103, productType:'LEGACY',
    coverages:[{id:5,productId:3,name:'长护日常照护',amount:'¥80/天',pct:'-',isHighlight:true,sortOrder:1}],
    tasks:[], rewards:[], upgrades:[],
    faqs:[{id:3,productId:3,question:'长护版如何申请长期护理险？',answer:'配合上海市长护险评定流程，HGI协助提交评估材料。',sortOrder:1}],
  },
];

const _currentCityCode = import.meta.env.VITE_CITY_CODE as string | undefined;

export const getInsuranceProducts = (): Promise<ProductFullDto[]> =>
  adminRequest<ProductFullDto[]>('/admin/insurance/products');

// 平台产品库：返回所有城市所有产品（管理端"平台产品库"视图使用）
export const getAllInsuranceProducts = (): Promise<ProductFullDto[]> =>
  adminRequest<ProductFullDto[]>('/admin/insurance/products/all');

export const createInsuranceProduct = (data: InsuranceProduct): Promise<ProductFullDto> =>
  adminRequest<ProductFullDto>('/admin/insurance/products', { method: 'POST', body: JSON.stringify(data) });
export const updateInsuranceProduct = (id: number, data: InsuranceProduct): Promise<ProductFullDto> =>
  adminRequest<ProductFullDto>(`/admin/insurance/products/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteInsuranceProduct = (id: number): Promise<void> =>
  adminRequest<void>(`/admin/insurance/products/${id}`, { method: 'DELETE' });

// Sub-item add/delete helpers
export const addProductCoverage = (productId: number, data: ProductCoverage): Promise<ProductCoverage> =>
  adminRequest<ProductCoverage>(`/admin/insurance/products/${productId}/coverages`, { method: 'POST', body: JSON.stringify(data) });
export const deleteProductCoverage = (productId: number, id: number): Promise<void> =>
  adminRequest<void>(`/admin/insurance/products/${productId}/coverages/${id}`, { method: 'DELETE' });
export const addProductTask = (productId: number, data: ProductHealthTask): Promise<ProductHealthTask> =>
  adminRequest<ProductHealthTask>(`/admin/insurance/products/${productId}/tasks`, { method: 'POST', body: JSON.stringify(data) });
export const deleteProductTask = (productId: number, id: number): Promise<void> =>
  adminRequest<void>(`/admin/insurance/products/${productId}/tasks/${id}`, { method: 'DELETE' });
export const addProductFaq = (productId: number, data: ProductFaq): Promise<ProductFaq> =>
  adminRequest<ProductFaq>(`/admin/insurance/products/${productId}/faqs`, { method: 'POST', body: JSON.stringify(data) });
export const deleteProductFaq = (productId: number, id: number): Promise<void> =>
  adminRequest<void>(`/admin/insurance/products/${productId}/faqs/${id}`, { method: 'DELETE' });
export const addProductUpgrade = (productId: number, data: ProductUpgrade): Promise<ProductUpgrade> =>
  adminRequest<ProductUpgrade>(`/admin/insurance/products/${productId}/upgrades`, { method: 'POST', body: JSON.stringify(data) });
export const deleteProductUpgrade = (productId: number, id: number): Promise<void> =>
  adminRequest<void>(`/admin/insurance/products/${productId}/upgrades/${id}`, { method: 'DELETE' });

// Audience Rules
const MOCK_AUDIENCE_RULES: AudienceRule[] = [
  // L0 - 健康人群触达规则
  { id:1, ruleName:'新参保人员-欢迎礼包', description:'近12个月内首次参保，推送基础保障版+新人优惠', conditionsJson:'{"tags":["NEW_MEMBER"]}', productCodes:'HGI-BASIC', priority:25, enabled:true },
  { id:2, ruleName:'健康成年人-预防保障', description:'18-64岁无慢病，推送基础保障版', conditionsJson:'{"tags":["HEALTHY_ADULT"],"ageMin":18,"ageMax":64}', productCodes:'HGI-BASIC', priority:24, enabled:true },

  // L1 - 亚健康人群触达规则
  { id:3, ruleName:'65岁以上老人-全面保障', description:'老年人群，推送基础+慢病双保障', conditionsJson:'{"tags":["ELDERLY_65"],"ageMin":65}', productCodes:'HGI-BASIC,HGI-CHRONIC', priority:23, enabled:true },
  { id:4, ruleName:'低活跃参保人-激活召回', description:'近90天无活跃，推送健康任务激励', conditionsJson:'{"tags":["INACTIVE"]}', productCodes:'HGI-BASIC', priority:22, enabled:true },
  { id:5, ruleName:'糖尿病前期-早期干预', description:'空腹血糖异常，推送慢病预防方案', conditionsJson:'{"tags":["PREDIABETES"]}', productCodes:'HGI-CHRONIC', priority:21, enabled:true },
  { id:6, ruleName:'高血压前期-风险管理', description:'血压偏高，推送血压监测服务', conditionsJson:'{"tags":["PREHYPERTENSION"]}', productCodes:'HGI-CHRONIC', priority:20, enabled:true },

  // L2 - 慢病稳定期触达规则
  { id:7, ruleName:'高血压患者-慢病管理', description:'确诊高血压，推送慢病管理版', conditionsJson:'{"tags":["HTN"],"ageMin":40}', productCodes:'HGI-CHRONIC', priority:19, enabled:true },
  { id:8, ruleName:'糖尿病患者-血糖管理', description:'确诊糖尿病，推送慢病管理版', conditionsJson:'{"tags":["DM"],"ageMin":35}', productCodes:'HGI-CHRONIC', priority:18, enabled:true },
  { id:9, ruleName:'冠心病患者-心血管保障', description:'确诊冠心病，推送慢病+专科保障', conditionsJson:'{"tags":["CHD"]}', productCodes:'HGI-CHRONIC', priority:17, enabled:true },
  { id:10, ruleName:'慢阻肺患者-呼吸管理', description:'确诊COPD，推送慢病管理版', conditionsJson:'{"tags":["COPD"]}', productCodes:'HGI-CHRONIC', priority:16, enabled:true },

  // L3 - 慢病复杂期触达规则
  { id:11, ruleName:'高血压+糖尿病-双病管理', description:'同时患有高血压和糖尿病，推送强化管理方案', conditionsJson:'{"tags":["HTN_DM"]}', productCodes:'HGI-CHRONIC', priority:15, enabled:true },
  { id:12, ruleName:'高血压未控制-强化干预', description:'血压未达标，推送强化管理+家医随访', conditionsJson:'{"tags":["HTN_UNCONTROL"]}', productCodes:'HGI-CHRONIC', priority:14, enabled:true },
  { id:13, ruleName:'糖尿病未控制-血糖强化', description:'血糖未达标，推送强化管理+用药调整', conditionsJson:'{"tags":["DM_UNCONTROL"]}', productCodes:'HGI-CHRONIC', priority:13, enabled:true },
  { id:14, ruleName:'慢性肾病-肾功能保护', description:'肾功能异常，推送肾病管理方案', conditionsJson:'{"tags":["CKD"]}', productCodes:'HGI-CHRONIC', priority:12, enabled:true },

  // L4 - 重症/高风险触达规则
  { id:15, ruleName:'高风险人群-全面保障', description:'HGI评分<60或R3/R4，推送全系保障', conditionsJson:'{"tags":["HIGH_RISK"]}', productCodes:'HGI-BASIC,HGI-CHRONIC,HGI-PREMIUM', priority:11, enabled:true },
  { id:16, ruleName:'脑卒中病史-二级预防', description:'有脑卒中病史，推送康复+预防方案', conditionsJson:'{"tags":["STROKE_HISTORY"]}', productCodes:'HGI-CHRONIC,HGI-PREMIUM', priority:10, enabled:true },
  { id:17, ruleName:'心梗病史-心脏康复', description:'有心梗病史，推送心脏康复方案', conditionsJson:'{"tags":["MI_HISTORY"]}', productCodes:'HGI-CHRONIC,HGI-PREMIUM', priority:9, enabled:true },
  { id:18, ruleName:'恶性肿瘤-重疾保障', description:'恶性肿瘤诊断，推送重疾保障方案', conditionsJson:'{"tags":["CANCER"]}', productCodes:'HGI-PREMIUM', priority:8, enabled:true },

  // L5 - 康复/失能触达规则
  { id:19, ruleName:'长护需求-失能保障', description:'长护评估≥3级，推送长护尊享版', conditionsJson:'{"tags":["LTC_NEED"]}', productCodes:'HGI-PREMIUM', priority:7, enabled:true },
  { id:20, ruleName:'脑卒中康复期-康复服务', description:'脑卒中后6个月内，推送康复服务包', conditionsJson:'{"tags":["POST_STROKE"]}', productCodes:'HGI-PREMIUM', priority:6, enabled:true },
  { id:21, ruleName:'术后康复期-术后护理', description:'重大手术后3个月内，推送术后护理包', conditionsJson:'{"tags":["POST_SURGERY"]}', productCodes:'HGI-PREMIUM', priority:5, enabled:true },

  // S - 特殊渠道/身份触达规则
  { id:22, ruleName:'职工参保-企业福利', description:'职工医保参保人，推送企业福利方案', conditionsJson:'{"tags":["EMPLOYEE"],"insuranceType":"employee"}', productCodes:'HGI-BASIC,HGI-CHRONIC', priority:4, enabled:true },
  { id:23, ruleName:'居民参保-惠民保障', description:'居民医保参保人，推送惠民保障方案', conditionsJson:'{"tags":["RESIDENT"],"insuranceType":"resident"}', productCodes:'HGI-BASIC', priority:3, enabled:true },
  { id:24, ruleName:'低保人群-公益补贴', description:'享受低保待遇，推送公益补贴方案', conditionsJson:'{"tags":["LOW_INCOME"]}', productCodes:'HGI-BASIC', priority:2, enabled:true },
  { id:25, ruleName:'VIP会员-专属服务', description:'VIP会员，推送专属增值服务', conditionsJson:'{"tags":["VIP_MEMBER"]}', productCodes:'HGI-BASIC,HGI-CHRONIC,HGI-PREMIUM', priority:1, enabled:true },
];

export const getAudienceRules = (): Promise<AudienceRule[]> =>
  adminRequest<AudienceRule[]>('/admin/insurance/rules');
export const createAudienceRule = (data: AudienceRule): Promise<AudienceRule> =>
  adminRequest<AudienceRule>('/admin/insurance/rules', { method: 'POST', body: JSON.stringify(data) });
export const updateAudienceRule = (id: number, data: AudienceRule): Promise<AudienceRule> =>
  adminRequest<AudienceRule>(`/admin/insurance/rules/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteAudienceRule = (id: number): Promise<void> =>
  adminRequest<void>(`/admin/insurance/rules/${id}`, { method: 'DELETE' });
export const toggleAudienceRule = (id: number): Promise<AudienceRule> =>
  adminRequest<AudienceRule>(`/admin/insurance/rules/${id}/toggle`, { method: 'PATCH' });

// Audience Tags
export interface LabRule {
  name: string;
  operator: string;   // '<' | '>' | 'in_range' | 'completed' | 'present'
  value?: string;
  value2?: string;
  unit?: string;
  note?: string;
}

export interface IdentificationRules {
  logic: string;       // e.g. 'ICD_AND_PDC', 'ICD_OR_LAB', 'AGE_RANGE', etc.
  icdCodes?: string[];
  icdNote?: string;
  drugCodes?: string[];
  drugNote?: string;
  labRules?: LabRule[];
  visitRule?: string;
  pdcThreshold?: number;
  pdcNote?: string;
  exclusions?: string;
  // For AGE_RANGE
  minAge?: number;
  maxAge?: number;
  note?: string;
  // For COMPOSITE
  components?: string[];
}

// ── 两轴标签体系类型 ──────────────────────────────────────────────────────────
export type AudienceTagType = 'LAYER' | 'DISEASE' | 'DEMOGRAPHIC';
export type DiseaseSeverity = 'SCREEN' | 'STABLE' | 'UNSTABLE' | 'COMP' | 'SEVERE' | 'POSTTX' | 'REHAB';
export type DiseaseSystem =
  | '心血管代谢' | '肿瘤' | '肾脏泌尿' | '呼吸系统'
  | '神经精神' | '骨骼运动' | '免疫炎症' | '精神心理'
  | '健康人群' | '特殊通道';

export interface AudienceTag {
  id?: number;
  value: string;
  label: string;
  category?: string;
  layerCode?: string;
  definition?: string;
  identificationRules?: IdentificationRules;  // typed object (was JSON string)
  sortOrder?: number;
  // ── 两轴标签体系新增字段 ──
  tagType?: AudienceTagType;           // LAYER（汇总层）| DISEASE（疾病维度）| DEMOGRAPHIC
  diseaseSystem?: DiseaseSystem;       // 疾病系统分类（DISEASE/LAYER 均可有）
  severity?: DiseaseSeverity;          // 严重程度等级（DISEASE 类型必填）
  relatedQueueCodes?: string[];        // 关联的 DiseaseQueueRule.code 列表
}
// MOCK_AUDIENCE_TAGS mirrors the database (V11 + V12 migrations + 2026-03-07 two-axis extension).
// tagType: LAYER (汇总风险层) | DISEASE (疾病维度，多标签) | DEMOGRAPHIC (人口特征)
const MOCK_AUDIENCE_TAGS: AudienceTag[] = [
  // ── L0 层（LAYER 类型）─────────────────────────────────────────────────────
  { id:1,  value:'L0_healthy', label:'低风险健康人', category:'健康状态', layerCode:'L0', sortOrder:1,
    tagType:'LAYER', diseaseSystem:'健康人群',
    definition:'近12月无慢病确诊；门诊费用低；无长期处方；HGI-H分≥70且R分≤20',
    identificationRules:{ logic:'COMPOSITE', exclusions:'近12月无ICD：E10-E14/I10-I15/I20-I25/I50/I63-I64/C00-C97/N18/J44', visitRule:'近12月门诊费用<3000元/年，无住院，连续用药<30天' } },
  { id:2,  value:'child', label:'儿童（0-18岁）', category:'年龄段', layerCode:'L0', sortOrder:2,
    tagType:'DEMOGRAPHIC', diseaseSystem:'健康人群',
    definition:'年龄0-18岁，参加居民医保，近12月无慢病确诊',
    identificationRules:{ logic:'AGE_RANGE', minAge:0, maxAge:18, visitRule:'年龄0-18岁；参保险种为城乡居民医保' },
    relatedQueueCodes:['HEALTHY_CHILD_QUEUE'] },

  // ── L1 层（LAYER + DISEASE 子标签）─────────────────────────────────────────
  { id:3,  value:'L1_high_risk', label:'未病高危人群', category:'健康状态', layerCode:'L1', sortOrder:10,
    tagType:'LAYER', diseaseSystem:'心血管代谢',
    definition:'有高危因素（吸烟/肥胖/家族史）或检验异常（血脂/血糖/血压边缘）；HGI风险分R1–R2',
    identificationRules:{ logic:'ICD_OR_LAB', icdCodes:['Z82','R73.01','R73.09','E78.0','E78.5','R03.0'], labRules:[{name:'FPG',operator:'BETWEEN',value:'6.1',value2:'6.9',unit:'mmol/L'},{name:'HbA1c',operator:'BETWEEN',value:'5.7',value2:'6.4',unit:'%'},{name:'LDL-C',operator:'>=',value:'3.4',unit:'mmol/L'}] } },
  { id:4,  value:'L1_cancer_risk', label:'癌症高危（C01）', category:'肿瘤相关', layerCode:'L1', sortOrder:11,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'SCREEN',
    definition:'吸烟史或肿瘤家族史；肿瘤标志物异常；高危筛查超期>12月',
    identificationRules:{ logic:'ICD_OR_LAB', icdCodes:['Z80','Z80.0','Z80.3','Z15.0'], labRules:[{name:'CEA',operator:'>',value:'5',unit:'ng/mL'},{name:'AFP',operator:'>',value:'20',unit:'ng/mL'},{name:'CA125',operator:'>',value:'35',unit:'U/mL'},{name:'PSA',operator:'>',value:'4',unit:'ng/mL'}], exclusions:'已确诊C00-C97者使用C02-C06标签' },
    relatedQueueCodes:['CRC_SCREEN_QUEUE','LUNG_SCREEN_QUEUE','GC_SCREEN_QUEUE'] },
  { id:5,  value:'L1_metabolic_risk', label:'代谢高危（三高前期）', category:'心血管代谢', layerCode:'L1', sortOrder:12,
    tagType:'DISEASE', diseaseSystem:'心血管代谢', severity:'SCREEN',
    definition:'糖耐量异常/空腹血糖受损；血脂异常；血压边缘130-139/85-89；BMI上升',
    identificationRules:{ logic:'ICD_OR_LAB', icdCodes:['R73.0','E78.0','E78.5','R03.0','E66'], labRules:[{name:'FPG',operator:'BETWEEN',value:'6.1',value2:'6.9',unit:'mmol/L'},{name:'TG',operator:'>',value:'1.7',unit:'mmol/L'},{name:'SBP',operator:'BETWEEN',value:'130',value2:'139',unit:'mmHg'}] } },

  // ── L2 层（DISEASE 类型：稳定期）──────────────────────────────────────────────
  { id:6,  value:'L2_chronic_stable', label:'慢病稳定期', category:'慢性病', layerCode:'L2', sortOrder:20,
    tagType:'LAYER', diseaseSystem:'心血管代谢',
    definition:'慢病确诊明确；用药规律PDC≥80%；近6月无急性住院；复诊及关键检验基本完成',
    identificationRules:{ logic:'ICD_AND_PDC', icdCodes:['E10-E14','I10-I15','E78'], pdcThreshold:80, visitRule:'近6月无急性住院；近3月有复诊记录', exclusions:'近6月无I21/I63-I64急性事件住院' } },
  { id:7,  value:'V01_hypertension', label:'高血压稳定（V01）', category:'心血管代谢', layerCode:'L2', sortOrder:21,
    tagType:'DISEASE', diseaseSystem:'心血管代谢', severity:'STABLE',
    definition:'高血压ICD确诊，降压药PDC≥80%，近3月随访，近6月无急性心梗/心衰住院',
    identificationRules:{ logic:'ICD_AND_PDC', icdCodes:['I10','I11','I12','I13','I15'], drugCodes:['C02','C03AA','C03BA','C07','C08','C09'], pdcThreshold:80, labRules:[{name:'SBP',operator:'<',value:'140',unit:'mmHg'},{name:'DBP',operator:'<',value:'90',unit:'mmHg'}] },
    relatedQueueCodes:['HN_HTN_G3_COMP_QUEUE','HN_HTN_G3_HIGH_RISK'] },
  { id:8,  value:'V02_diabetes', label:'糖尿病稳定（V02）', category:'心血管代谢', layerCode:'L2', sortOrder:22,
    tagType:'DISEASE', diseaseSystem:'心血管代谢', severity:'STABLE',
    definition:'糖尿病ICD确诊，降糖药PDC≥80%，HbA1c有监测，近6月无急性并发症住院',
    identificationRules:{ logic:'ICD_AND_PDC', icdCodes:['E10','E11','E13','E14'], drugCodes:['A10A','A10B','A10BA02','A10BH','A10BJ','A10BK'], pdcThreshold:80, labRules:[{name:'HbA1c',operator:'in_range',unit:'%'},{name:'UACR',operator:'in_range',unit:'mg/g'}] },
    relatedQueueCodes:['DM_COMP_QUEUE','DM_COMP_HIGH_RISK'] },
  { id:9,  value:'V06_af', label:'房颤/抗凝管理（V06）', category:'心血管代谢', layerCode:'L2', sortOrder:23,
    tagType:'DISEASE', diseaseSystem:'心血管代谢', severity:'STABLE',
    definition:'房颤ICD确诊，抗凝药PDC≥80%，INR/肾功有监测，近6月无大出血或卒中',
    identificationRules:{ logic:'ICD_AND_PDC', icdCodes:['I48','I48.0','I48.1','I48.2','I48.9'], drugCodes:['B01AA03','B01AE07','B01AF01','B01AF02','B01AF03'], pdcThreshold:80, labRules:[{name:'INR',operator:'BETWEEN',value:'2.0',value2:'3.0',unit:''}] } },
  { id:10, value:'I01_ra', label:'类风湿/银屑病稳定（I01）', category:'免疫炎症', layerCode:'L2', sortOrder:24,
    tagType:'DISEASE', diseaseSystem:'免疫炎症', severity:'STABLE',
    definition:'类风湿/银屑病ICD确诊，免疫调节药PDC≥80%，DAS28/PASI评分稳定，感染筛查完成',
    identificationRules:{ logic:'ICD_AND_PDC', icdCodes:['M05','M06','L40','L40.0','L40.5'], drugCodes:['L04AA','L04AB','L04AC','L04AX','M01CB'], pdcThreshold:80, labRules:[{name:'DAS28',operator:'<',value:'3.2',unit:'分'},{name:'结核T-SPOT',operator:'screened',unit:''}] } },
  { id:11, value:'C05_cancer_remission', label:'肿瘤缓解随访（C05）', category:'肿瘤相关', layerCode:'L2', sortOrder:25,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'POSTTX',
    definition:'肿瘤治疗结束进入缓解/随访阶段，近6月无复发证据，按计划完成复查',
    identificationRules:{ logic:'ICD_AND_LAB', icdCodes:['Z08','Z08.0','Z08.7','Z85','Z85.0'], labRules:[{name:'肿瘤标志物',operator:'in_normal_range',unit:''},{name:'影像学复查',operator:'no_progression',unit:''}], exclusions:'近3月无进展/复发记录；无活跃化疗/靶向记录' } },

  // ── L3 层（DISEASE 类型：不稳定/并发症高危）────────────────────────────────────
  { id:12, value:'L3_chronic_unstable', label:'慢病控制差/并发症高危', category:'慢性病', layerCode:'L3', sortOrder:30,
    tagType:'LAYER', diseaseSystem:'心血管代谢',
    definition:'近12月急诊/住院频次上升；PDC<80%；Care Gap多；多病共存；30天内再入院',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['I10-I15','E10-E14','E78'], pdcNote:'PDC<80%', visitRule:'近12月急诊≥2次 OR 住院≥1次；关键检验缺口≥2项（HbA1c/血脂/肾功超期）' } },
  { id:13, value:'V03_hypertension_dm_complex', label:'三高控制差/多病共存（V03）', category:'心血管代谢', layerCode:'L3', sortOrder:31,
    tagType:'DISEASE', diseaseSystem:'心血管代谢', severity:'COMP',
    definition:'高血压/糖尿病/血脂异常≥2项控制不达标；Care Gap≥2项；急诊住院增多',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['I10','I11','I12','E11','E78','I25'], labRules:[{name:'HbA1c',operator:'>',value:'8.5',unit:'%'},{name:'SBP',operator:'>',value:'150',unit:'mmHg'},{name:'LDL-C',operator:'>',value:'3.4',unit:'mmol/L'}], pdcNote:'至少1种主要慢病药PDC<80%' } },
  { id:14, value:'V07_heart_failure', label:'心衰管理（V07）', category:'心血管代谢', layerCode:'L3', sortOrder:32,
    tagType:'DISEASE', diseaseSystem:'心血管代谢', severity:'UNSTABLE',
    definition:'心衰ICD确诊，近12月心衰住院≥1次，BNP/NT-proBNP有检测，连续45天无随访为Care Gap',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['I50','I50.0','I50.1','I50.9','I11.0'], labRules:[{name:'BNP',operator:'>',value:'100',unit:'pg/mL'},{name:'NT-proBNP',operator:'>',value:'300',unit:'pg/mL'}], pdcThreshold:80, visitRule:'近12月心衰住院≥1次；随访间隔>45天为缺口' },
    relatedQueueCodes:['HF_QUEUE','HF_HIGH_RISK'] },
  { id:15, value:'K01_ckd_early', label:'CKD早期/糖肾（K01）', category:'肾脏泌尿', layerCode:'L3', sortOrder:33,
    tagType:'DISEASE', diseaseSystem:'肾脏泌尿', severity:'STABLE',
    definition:'CKD G1-G3，eGFR 30-89，合并糖尿病肾病或高血压肾损害，UACR异常',
    identificationRules:{ logic:'ICD_AND_LAB', icdCodes:['N18','N18.1','N18.2','N18.3','E11.2','I12.9'], labRules:[{name:'eGFR',operator:'BETWEEN',value:'30',value2:'89',unit:'mL/min/1.73m²'},{name:'UACR',operator:'>',value:'30',unit:'mg/g'}] },
    relatedQueueCodes:['CKD_QUEUE','CKD_HIGH_RISK'] },
  { id:16, value:'R01_copd', label:'COPD频繁急性加重（R01）', category:'呼吸系统', layerCode:'L3', sortOrder:34,
    tagType:'DISEASE', diseaseSystem:'呼吸系统', severity:'UNSTABLE',
    definition:'COPD ICD J44，近12月急性加重/住院≥2次，吸入药PDC<70%',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['J44','J44.0','J44.1','J44.9'], labRules:[{name:'FEV1/FVC',operator:'<',value:'0.7',unit:''},{name:'FEV1%',operator:'<',value:'60',unit:'%'}], pdcNote:'吸入药PDC<70%', visitRule:'近12月急性加重住院≥2次 OR 急诊≥2次' },
    relatedQueueCodes:['COPD_QUEUE','COPD_HIGH_RISK'] },
  { id:17, value:'R02_severe_asthma', label:'重度哮喘（R02）', category:'呼吸系统', layerCode:'L3', sortOrder:35,
    tagType:'DISEASE', diseaseSystem:'呼吸系统', severity:'SEVERE',
    definition:'重度持续性哮喘，近12月口服激素≥3月或急诊≥2次，评估生物制剂适应症',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['J45.5','J45.50','J45.51','J46'], labRules:[{name:'FeNO',operator:'>',value:'50',unit:'ppb'},{name:'血嗜酸粒细胞',operator:'>=',value:'300',unit:'/μL'},{name:'IgE',operator:'>',value:'30',unit:'IU/mL'}], visitRule:'近12月口服激素≥3月 OR 急诊/住院≥2次' } },
  { id:18, value:'I02_ibd', label:'IBD中重度（I02）', category:'免疫炎症', layerCode:'L3', sortOrder:36,
    tagType:'DISEASE', diseaseSystem:'免疫炎症', severity:'SEVERE',
    definition:'IBD中重度活动期，近12月住院/急诊≥1次，肠镜随访缺口，生物制剂使用中',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['K50','K50.0','K50.1','K51','K51.0'], drugCodes:['A07EC01','L04AB','L04AC'], labRules:[{name:'CRP',operator:'>',value:'10',unit:'mg/L'},{name:'粪便钙卫蛋白',operator:'>',value:'250',unit:'μg/g'}], visitRule:'近12月住院≥1次；距上次肠镜>6月为缺口' } },

  // ── L4 层（DISEASE 类型：重大疾病）──────────────────────────────────────────────
  { id:19, value:'L4_major_disease', label:'重大疾病高费用（L4-A）', category:'重大疾病', layerCode:'L4', sortOrder:40,
    tagType:'LAYER', diseaseSystem:'肿瘤',
    definition:'新发肿瘤/急性心梗/脑卒中/透析等重大病种；单次住院>1万或年度>5万',
    identificationRules:{ logic:'ICD_ONLY', icdCodes:['C00-C97','I21','I22','I63','I64','N18.5','N18.6','Z49'], visitRule:'高额治疗费用（单次住院>1万 OR 年度费用>5万）' } },
  { id:20, value:'C02_cancer_diagnosis', label:'可疑→确诊肿瘤导航（C02）', category:'肿瘤相关', layerCode:'L4', sortOrder:41,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'SCREEN',
    definition:'疑似肿瘤检查组合出现（CT+肿标+门诊转住院），7-30天黄金导航期，病理待确认',
    identificationRules:{ logic:'ICD_ONLY', icdCodes:['C00-C97'], visitRule:'疑似组合检查+门诊转住院记录；7-30天导航期；确诊后升级至C03/C04' } },
  { id:21, value:'C03_cancer_surgery', label:'肿瘤术后/早期（C03）', category:'肿瘤相关', layerCode:'L4', sortOrder:42,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'POSTTX',
    definition:'肿瘤手术/放疗后0-90天，辅助治疗及随访阶段，复查影像/肿标尚未完成',
    identificationRules:{ logic:'ICD_AND_PROCEDURE', icdCodes:['C00-C97','Z85'], labRules:[{name:'肿瘤标志物',operator:'post_treatment_monitoring',unit:''},{name:'影像学',operator:'no_residual',unit:''}], visitRule:'手术/放疗出院后0-90天；肿瘤科随访≥1次' },
    relatedQueueCodes:['CRC_POSTTX_QUEUE','GC_POSTTX_QUEUE'] },
  { id:22, value:'C04_cancer_advanced', label:'肿瘤晚期系统治疗（C04）', category:'肿瘤相关', layerCode:'L4', sortOrder:43,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'SEVERE',
    definition:'肿瘤晚期，正在接受化疗/靶向/免疫治疗，高额药费，需事前授权（PA）',
    identificationRules:{ logic:'ICD_AND_DRUG', icdCodes:['C00-C97'], drugCodes:['L01A','L01B','L01C','L01D','L01E','L01F','L01XC','L01XE','L01XX'], visitRule:'近30天有化疗/靶向/免疫治疗给药记录；高额药费（单次>3000元）' } },
  { id:23, value:'C06_palliative', label:'肿瘤姑息/症状管理（C06）', category:'肿瘤相关', layerCode:'L4', sortOrder:44,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'SEVERE',
    definition:'晚期肿瘤进入支持/姑息治疗，频繁急诊，以疼痛/营养/心理管理为主',
    identificationRules:{ logic:'ICD_AND_SYMPTOM_PATTERN', icdCodes:['C00-C97','Z51.5'], drugCodes:['N02A','N02AA','N02AB'], visitRule:'频繁急诊≥2次/月；无活跃抗肿瘤治疗记录' } },
  { id:24, value:'V04_post_mi', label:'心梗/支架术后（V04）', category:'心血管代谢', layerCode:'L4', sortOrder:45,
    tagType:'DISEASE', diseaseSystem:'心血管代谢', severity:'POSTTX',
    definition:'急性心梗或PCI手术后0-90天，双联抗血小板PDC≥80%，心脏康复评估待完成',
    identificationRules:{ logic:'ICD_AND_PROCEDURE', icdCodes:['I21','I21.0','I21.1','I21.2','I21.3','I21.9','I22','Z95.5'], drugCodes:['B01AC04','B01AC06','B01AC24','C10AA'], pdcThreshold:80, labRules:[{name:'LDL-C',operator:'<',value:'1.8',unit:'mmol/L'}] },
    relatedQueueCodes:['CHD_PCI_QUEUE','CHD_PCI_HIGH_RISK'] },
  { id:25, value:'K02_ckd_dialysis_prep', label:'CKD4-5透析准备（K02）', category:'肾脏泌尿', layerCode:'L4', sortOrder:46,
    tagType:'DISEASE', diseaseSystem:'肾脏泌尿', severity:'SEVERE',
    definition:'CKD G4-G5，eGFR<30，正在准备透析方式选择及通路建立',
    identificationRules:{ logic:'ICD_ONLY', icdCodes:['N18.4','N18.5','N18.6'], labRules:[{name:'eGFR',operator:'<',value:'30',unit:'mL/min/1.73m²'},{name:'PTH',operator:'>',value:'300',unit:'pg/mL'},{name:'Hb',operator:'<',value:'100',unit:'g/L'}], visitRule:'进入透析通路准备评估' } },
  { id:26, value:'K03_dialysis', label:'维持透析（K03）', category:'肾脏泌尿', layerCode:'L4', sortOrder:47,
    tagType:'DISEASE', diseaseSystem:'肾脏泌尿', severity:'SEVERE',
    definition:'已进入规律维持性透析（血透或腹透），高频结算，透析并发症管理',
    identificationRules:{ logic:'ICD_AND_PROCEDURE', icdCodes:['N18.6','Z49','Z49.0','Z49.1','Z49.2','Z99.2'], labRules:[{name:'Kt/V',operator:'>=',value:'1.2',unit:''},{name:'Hb',operator:'BETWEEN',value:'100',value2:'120',unit:'g/L'}], visitRule:'每周≥2次规律血透 OR 每天腹透；高频结算记录' } },

  // ── L5 层（DISEASE 类型：康复/失能）──────────────────────────────────────────
  { id:27, value:'L5_rehab_ltc', label:'康复/长护风险（L5）', category:'康复长护', layerCode:'L5', sortOrder:50,
    tagType:'LAYER', diseaseSystem:'骨骼运动',
    definition:'出院后康复窗口期0-6月；或反复跌倒/ADL下降；或骨折/卒中/手术后功能受限',
    identificationRules:{ logic:'ICD_AND_ADL', icdCodes:['I63','I64','S72','S82','M16','M17','G30','F00-F03'], labRules:[{name:'ADL（Barthel）',operator:'<',value:'60',unit:'分'},{name:'FIM',operator:'<',value:'80',unit:'分'}], visitRule:'大病/手术出院后0-6月；尚未启动规范康复评估' } },
  { id:28, value:'V05_stroke_rehab', label:'卒中/TIA出院康复（V05）', category:'康复长护', layerCode:'L5', sortOrder:51,
    tagType:'DISEASE', diseaseSystem:'神经精神', severity:'REHAB',
    definition:'脑卒中/TIA出院后0-6月，二级预防用药PDC≥80%，7天内无康复评估为触发点',
    identificationRules:{ logic:'ICD_AND_PROCEDURE', icdCodes:['I63','I63.0','I63.1','I63.3','I63.5','I63.9','I64','G45','G45.0','G45.1'], drugCodes:['B01AC','B01AA','B01AE','B01AF'], pdcThreshold:80, labRules:[{name:'NIHSS',operator:'>',value:'0',unit:'分'},{name:'mRS',operator:'BETWEEN',value:'1',value2:'4',unit:'分'}] },
    relatedQueueCodes:['STROKE_QUEUE','STROKE_HIGH_RISK'] },
  { id:29, value:'N01_fracture_rehab', label:'骨折术后居家康复（N01）', category:'康复长护', layerCode:'L5', sortOrder:52,
    tagType:'DISEASE', diseaseSystem:'骨骼运动', severity:'REHAB',
    definition:'骨折或关节置换手术后居家康复，14天内无上门/远程康复评估为干预触发点',
    identificationRules:{ logic:'ICD_AND_PROCEDURE', icdCodes:['S72','S72.0','S72.1','S82','M16','M17','Z96.64','Z96.65'], visitRule:'手术出院后居家康复阶段；14天内无康复评估记录为干预触发点' },
    relatedQueueCodes:['FX_REHAB_QUEUE','FX_REHAB_HIGH_RISK'] },
  { id:30, value:'N02_fall_risk', label:'反复跌倒/虚弱（N02）', category:'康复长护', layerCode:'L5', sortOrder:53,
    tagType:'DISEASE', diseaseSystem:'骨骼运动', severity:'UNSTABLE',
    definition:'近12月跌倒史≥2次或Fried虚弱量表≥3项；家居环境改造需求；照护计划缺失',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['W00','W01','W06','W10','W19','M80'], labRules:[{name:'Fried虚弱量表',operator:'>=',value:'3',unit:'项'},{name:'TUG测试',operator:'>',value:'12',unit:'秒'},{name:'骨密度T值',operator:'<',value:'-2.5',unit:'SD'}], visitRule:'近12月跌倒急诊/住院≥2次' } },
  { id:31, value:'N03_dementia_risk', label:'失智/MCI早期（N03）', category:'康复长护', layerCode:'L5', sortOrder:54,
    tagType:'DISEASE', diseaseSystem:'神经精神', severity:'STABLE',
    definition:'认知筛查提示MCI或失智早期，MMSE/MoCA评分下降，早期干预计划缺失',
    identificationRules:{ logic:'ICD_AND_ASSESSMENT', icdCodes:['G30','G30.0','G30.1','G30.9','G31','F00','F01','F02','F03'], labRules:[{name:'MMSE',operator:'BETWEEN',value:'10',value2:'23',unit:'分'},{name:'MoCA',operator:'<',value:'26',unit:'分'},{name:'CDR',operator:'BETWEEN',value:'0.5',value2:'1',unit:'分'}] },
    relatedQueueCodes:['DEM_QUEUE','DEM_HIGH_RISK'] },
  { id:32, value:'N04_ltc_threshold', label:'长护临界/待遇衔接（N04）', category:'康复长护', layerCode:'L5', sortOrder:55,
    tagType:'DISEASE', diseaseSystem:'骨骼运动', severity:'SEVERE',
    definition:'ADL≤60分或长护评估量表达标，照护计划/资源对接不完善，需补充照护服务',
    identificationRules:{ logic:'ASSESSMENT_ONLY', icdCodes:['Z74','Z74.0','Z74.1','Z74.2','Z74.3'], labRules:[{name:'Barthel ADL',operator:'<=',value:'60',unit:'分'},{name:'长护评估量表',operator:'>=',value:'60',unit:'分'}], visitRule:'ADL≤60分；已提交或准备长护认定申请', exclusions:'已纳入长护且照护计划完善者不在此标签' } },
  { id:33, value:'disability', label:'失能期', category:'康复长护', layerCode:'L5', sortOrder:56,
    tagType:'DISEASE', diseaseSystem:'骨骼运动', severity:'SEVERE',
    definition:'ADL明显下降（≥2项ADL依赖），Barthel<40分，已或即将进入长护险',
    identificationRules:{ logic:'ASSESSMENT_ONLY', icdCodes:['Z74','Z99'], labRules:[{name:'Barthel ADL',operator:'<',value:'40',unit:'分'},{name:'长护险认定',operator:'approved',unit:''}], visitRule:'已通过长护险认定 OR Barthel<40分（重度失能）' } },

  // ── S 层 ──────────────────────────────────────────────────────────────────────
  { id:34, value:'S_rare_disease', label:'罕见病/超高值疗法（S）', category:'特殊通道', layerCode:'S', sortOrder:60,
    tagType:'LAYER', diseaseSystem:'特殊通道',
    definition:'罕见病明确诊断；或超高值疗法需求（CAR-T/基因疗法/单价>50万）；需特殊风险池',
    identificationRules:{ logic:'ICD_ONLY', icdCodes:['E70','E71','E72','E73','E74','E75','E76','D55','D56','D57','G11','G12','G60','G71','Q00-Q99'], visitRule:'罕见病ICD命中 OR 拟使用超高值疗法（单年药费预计>50万元）→ 进入特殊通道S' } },

  // ── 新增 6 个标签（2026-03-07）────────────────────────────────────────────────
  { id:35, value:'V07_heart_failure_severe', label:'重症心衰（V07严重）', category:'心血管代谢', layerCode:'L4', sortOrder:33,
    tagType:'DISEASE', diseaseSystem:'心血管代谢', severity:'SEVERE',
    definition:'心衰NYHA III-IV级，近90天住院≥2次，EF<35%，持续利尿剂依赖',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['I50','I50.0','I50.1','I50.9'], labRules:[{name:'LVEF',operator:'<',value:'35',unit:'%'},{name:'BNP',operator:'>',value:'400',unit:'pg/mL'},{name:'NT-proBNP',operator:'>',value:'1200',unit:'pg/mL'}], visitRule:'近90天心衰住院≥2次；NYHA III-IV级' },
    relatedQueueCodes:['HF_HIGH_RISK'] },
  { id:36, value:'F01_smi_stable', label:'严重精神障碍稳定期（F01）', category:'精神心理', layerCode:'L2', sortOrder:26,
    tagType:'DISEASE', diseaseSystem:'精神心理', severity:'STABLE',
    definition:'精神分裂症/双相情感障碍/偏执症，病情稳定，坚持服药，6月无住院',
    identificationRules:{ logic:'ICD_AND_PDC', icdCodes:['F20','F20.0','F25','F31','F31.0','F22','F23'], drugCodes:['N05A','N05AA','N05AB','N05AE','N05AF','N05AL','N05AX'], pdcThreshold:80, visitRule:'近6月无精神科住院；社区随访≥2次' },
    relatedQueueCodes:['SMI_QUEUE'] },
  { id:37, value:'F02_smi_severe', label:'严重精神障碍急性发作（F02）', category:'精神心理', layerCode:'L4', sortOrder:48,
    tagType:'DISEASE', diseaseSystem:'精神心理', severity:'SEVERE',
    definition:'精神分裂症/双相情感障碍急性发作期，近3月住院或门急诊≥2次，用药中断>14天',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['F20','F20.0','F25','F31','F31.1','F31.2','F32.2','F32.3'], visitRule:'近3月精神科住院 OR 急诊≥2次；抗精神病药中断>14天为Care Gap' },
    relatedQueueCodes:['SMI_HIGH_RISK'] },
  { id:38, value:'R03_lung_cancer_screen', label:'肺癌高危筛查（R03）', category:'呼吸系统', layerCode:'L1', sortOrder:13,
    tagType:'DISEASE', diseaseSystem:'呼吸系统', severity:'SCREEN',
    definition:'吸烟史≥20包年，年龄45-75岁，或有肺癌家族史，LDCT筛查缺口>12月',
    identificationRules:{ logic:'ICD_OR_LAB', icdCodes:['Z87.891','Z80.1','F17.2'], labRules:[{name:'LDCT胸部低剂量CT',operator:'overdue',value:'365',unit:'天'}], visitRule:'年龄45-75岁；吸烟史≥20包年 OR 肺癌家族史；LDCT超期>12月' },
    relatedQueueCodes:['LUNG_SCREEN_QUEUE','LUNG_HIGH_RISK'] },
  { id:39, value:'R04_crc_screen', label:'结直肠癌高危筛查（R04）', category:'肿瘤相关', layerCode:'L1', sortOrder:14,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'SCREEN',
    definition:'年龄45-75岁或有结直肠癌家族史，结肠镜筛查缺口>5年，粪便隐血连续阳性',
    identificationRules:{ logic:'ICD_OR_LAB', icdCodes:['Z80.0','Z84.8','K57','K63.5'], labRules:[{name:'粪便隐血',operator:'positive',unit:''},{name:'结肠镜',operator:'overdue',value:'1825',unit:'天'}], visitRule:'年龄45-75岁；结肠镜超期>5年 OR 粪便隐血连续阳性≥2次' },
    relatedQueueCodes:['CRC_SCREEN_QUEUE','CRC_HIGH_RISK'] },
  { id:40, value:'R05_gc_screen', label:'胃癌高危筛查（R05）', category:'肿瘤相关', layerCode:'L1', sortOrder:15,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'SCREEN',
    definition:'Hp感染或萎缩性胃炎确诊，年龄40-75岁，胃镜筛查缺口>3年',
    identificationRules:{ logic:'ICD_OR_LAB', icdCodes:['B96.81','K29.4','K29.5','K31.7','Z80.0'], labRules:[{name:'幽门螺旋杆菌',operator:'positive',unit:''},{name:'胃镜',operator:'overdue',value:'1095',unit:'天'}], visitRule:'年龄40-75岁；Hp感染 OR 萎缩性胃炎；胃镜超期>3年' },
    relatedQueueCodes:['GC_SCREEN_QUEUE','GC_HIGH_RISK'] },

  // ── 新增 17 个标签（2026-03-08，8新病种规则库 v3.0）──────────────────────────
  // 老年期痴呆/认知障碍（DEM）
  { id:41, value:'DEM_SCREEN_65P', label:'65岁及以上认知初筛人群', category:'神经认知', layerCode:'L1', sortOrder:16,
    tagType:'DISEASE', diseaseSystem:'神经精神', severity:'SCREEN',
    definition:'年龄≥65岁；未见近12个月认知筛查记录或到达年度重筛时间点；用于卫健重点老年人群年度认知初筛与危险因素管理',
    identificationRules:{ logic:'ICD_OR_LAB', minAge:65, labRules:[{name:'认知初筛',operator:'overdue',value:'365',unit:'天'}], visitRule:'年龄≥65岁且年度认知筛查（AD8/简版量表）未完成' },
    relatedQueueCodes:['DEM_SCREEN_QUEUE'] },
  { id:42, value:'DEM_SUSPECT', label:'认知初筛异常/疑似认知障碍', category:'神经认知', layerCode:'L3', sortOrder:37,
    tagType:'DISEASE', diseaseSystem:'神经精神', severity:'UNSTABLE',
    definition:'认知初筛异常；或家属/照护者报告近6个月记忆下降、定向力异常；或门诊/住院出现轻度认知障碍/疑似痴呆相关诊断；需尽快完善评估与转诊',
    identificationRules:{ logic:'ICD_OR_LAB', icdCodes:['F06.7','F07.0','G31.9','F03'], labRules:[{name:'认知初筛',operator:'abnormal',unit:''},{name:'MMSE',operator:'<',value:'24',unit:'分'},{name:'MoCA',operator:'<',value:'26',unit:'分'}], visitRule:'初筛异常 OR 家属异常反馈 OR 门诊疑似诊断（近6个月内）' },
    relatedQueueCodes:['DEM_SUSPECT_QUEUE'] },
  { id:43, value:'DEM_HIGHCARE', label:'确诊痴呆/高照护需求', category:'神经认知', layerCode:'L5', sortOrder:57,
    tagType:'DISEASE', diseaseSystem:'神经精神', severity:'SEVERE',
    definition:'确诊痴呆/阿尔茨海默病；或ADL下降明显；或出现走失、攻击/谵妄、反复跌倒、吞咽/营养问题等高照护需求信号；强调照护评估、家属支持、跌倒/营养/走失风险',
    identificationRules:{ logic:'ICD_AND_ASSESSMENT', icdCodes:['G30','G30.0','G30.1','G30.9','F00','F01','F02','F03'], labRules:[{name:'ADL（Barthel）',operator:'<',value:'70',unit:'分'},{name:'走失记录',operator:'exists',unit:''},{name:'跌倒记录',operator:'exists',unit:''}], exclusions:'已纳入照护计划且照护需求已完善者定期复评' },
    relatedQueueCodes:['DEM_HIGHCARE_QUEUE'] },

  // 慢性心力衰竭（HF）
  { id:44, value:'HF_QUEUE', label:'慢性心力衰竭管理队列', category:'心血管代谢', layerCode:'L3', sortOrder:38,
    tagType:'DISEASE', diseaseSystem:'心血管代谢', severity:'STABLE',
    definition:'心衰诊断名称或近12月住院/门诊出现心衰相关诊断（I50相关）≥2次或近12月有1次相关住院；进入年度慢性心力衰竭管理路径',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['I50','I50.0','I50.1','I50.9','I11.0'], visitRule:'近12月心衰诊断≥2次 OR 近12月有1次心衰住院（可配置）' },
    relatedQueueCodes:['HF_QUEUE','HF_HIGH','HF_NONHIGH'] },
  { id:45, value:'HF_HIGH', label:'慢性心力衰竭高危管理组', category:'心血管代谢', layerCode:'L4', sortOrder:49,
    tagType:'DISEASE', diseaseSystem:'心血管代谢', severity:'UNSTABLE',
    definition:'在慢性心力衰竭管理队列基础上：近6个月因心衰住院/急诊；或近3个月容量负荷波动明显（浮肿/体重快速上升/呼吸困难加重）；或LVEF降低或NT-proBNP显著异常；需0月/7天/30天/3月/6月/9月/12月密集随访',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['I50','I50.0','I50.1','I50.9'], labRules:[{name:'LVEF',operator:'<',value:'40',unit:'%'},{name:'NT-proBNP',operator:'>',value:'1000',unit:'pg/mL'}], visitRule:'近6个月心衰住院/急诊 OR 近3个月容量负荷波动明显（浮肿/体重上升/呼吸困难加重）' },
    relatedQueueCodes:['HF_HIGH'] },
  { id:46, value:'HF_NONHIGH', label:'慢性心力衰竭非高危管理组', category:'心血管代谢', layerCode:'L3', sortOrder:39,
    tagType:'DISEASE', diseaseSystem:'心血管代谢', severity:'STABLE',
    definition:'在慢性心力衰竭管理队列基础上，不满足高危标准；进入稳定期管理路径（30天/6月/12月节点）',
    identificationRules:{ logic:'ICD_AND_PDC', icdCodes:['I50','I50.9'], visitRule:'近6月无心衰住院/急诊；无容量负荷明显波动；不满足HF_HIGH任一标准' },
    relatedQueueCodes:['HF_NONHIGH'] },

  // 老年髋部骨折/脆性骨折（FX）
  { id:47, value:'FX_HIGH', label:'高跌倒/高失能风险骨折（FX高危）', category:'骨骼运动', layerCode:'L5', sortOrder:58,
    tagType:'DISEASE', diseaseSystem:'骨骼运动', severity:'SEVERE',
    definition:'骨折后管理队列，且满足：年龄≥75岁；或近3个月再次跌倒/再入院；或ADL下降明显/不能独立行走/营养风险高；需7天/30天/3月/6月/12月强化管理',
    identificationRules:{ logic:'ICD_AND_ASSESSMENT', icdCodes:['S72','S72.0','S72.1','S82','M80'], labRules:[{name:'ADL（Barthel）',operator:'<',value:'60',unit:'分'},{name:'步行状态',operator:'impaired',unit:''},{name:'营养风险',operator:'high',unit:''}], minAge:75, visitRule:'年龄≥75岁 OR 近3月再跌倒/再入院 OR ADL明显下降' },
    relatedQueueCodes:['FX_HIGH'] },
  { id:48, value:'FX_STABLE', label:'稳定康复/长期骨健康管理（FX稳定）', category:'骨骼运动', layerCode:'L5', sortOrder:59,
    tagType:'DISEASE', diseaseSystem:'骨骼运动', severity:'REHAB',
    definition:'骨折后管理队列，不满足高危标准；进入常规康复与年度骨健康管理（抗骨质疏松治疗、骨密度复查、跌倒预防）',
    identificationRules:{ logic:'ICD_AND_PROCEDURE', icdCodes:['S72','S72.0','S82','M80','M16','M17'], visitRule:'骨折住院/手术后居家康复；不满足FX_HIGH任一标准；骨密度复查周期>12月为干预触发' },
    relatedQueueCodes:['FX_STABLE'] },

  // 慢性肾脏病（CKD）
  { id:49, value:'CKD_QUEUE', label:'慢性肾脏病管理队列', category:'肾脏泌尿', layerCode:'L3', sortOrder:40,
    tagType:'DISEASE', diseaseSystem:'肾脏泌尿', severity:'STABLE',
    definition:'慢性肾脏病/肾功能不全/蛋白尿诊断，或连续肾功能异常/白蛋白尿异常，进入年度慢性肾脏病管理路径；区别于K01/K02/K03单纯CKD分期标签',
    identificationRules:{ logic:'ICD_AND_LAB', icdCodes:['N18','N18.1','N18.2','N18.3','N18.4'], labRules:[{name:'eGFR',operator:'<',value:'90',unit:'mL/min/1.73m²'},{name:'UACR',operator:'>',value:'30',unit:'mg/g'}], visitRule:'近12月诊断≥2次 OR 关键异常检验反复出现' },
    relatedQueueCodes:['CKD_QUEUE','CKD_HIGH','CKD_NONHIGH'] },
  { id:50, value:'CKD_HIGH', label:'慢性肾脏病高危管理组', category:'肾脏泌尿', layerCode:'L4', sortOrder:50,
    tagType:'DISEASE', diseaseSystem:'肾脏泌尿', severity:'SEVERE',
    definition:'在CKD管理队列基础上：eGFR<30；或UACR明显升高；或近6月因肾脏问题住院；或高钾/酸中毒等安全风险；需0月/1月/3月/6月/9月/12月密集随访',
    identificationRules:{ logic:'ICD_AND_LAB', icdCodes:['N18.4','N18.5'], labRules:[{name:'eGFR',operator:'<',value:'30',unit:'mL/min/1.73m²'},{name:'血钾',operator:'>',value:'5.5',unit:'mmol/L'},{name:'UACR',operator:'>',value:'300',unit:'mg/g'}], visitRule:'近6月因肾脏问题住院 OR eGFR<30 OR 高钾/酸中毒等安全风险' },
    relatedQueueCodes:['CKD_HIGH'] },
  { id:51, value:'CKD_NONHIGH', label:'慢性肾脏病非高危管理组', category:'肾脏泌尿', layerCode:'L3', sortOrder:41,
    tagType:'DISEASE', diseaseSystem:'肾脏泌尿', severity:'STABLE',
    definition:'在CKD管理队列基础上，不满足高危标准；进入稳定期管理路径（0月/3月/6月/12月节点）',
    identificationRules:{ logic:'ICD_AND_LAB', icdCodes:['N18.1','N18.2','N18.3'], labRules:[{name:'eGFR',operator:'BETWEEN',value:'30',value2:'89',unit:'mL/min/1.73m²'}], visitRule:'eGFR 30-89 且无高危标准；定期肾功能/尿蛋白监测' },
    relatedQueueCodes:['CKD_NONHIGH'] },

  // 严重精神障碍（SMI）
  { id:52, value:'SMI_QUEUE', label:'严重精神障碍管理队列', category:'精神心理', layerCode:'L2', sortOrder:27,
    tagType:'DISEASE', diseaseSystem:'精神心理', severity:'STABLE',
    definition:'已纳入严重精神障碍管理台账；或确诊精神分裂症/分裂情感性障碍/偏执性精神病/双相障碍/癫痫所致精神障碍/精神发育迟滞伴发精神障碍且有管理台账佐证',
    identificationRules:{ logic:'ICD_AND_PDC', icdCodes:['F20','F20.0','F21','F22','F23','F25','F31','F06.0','F71','F72'], visitRule:'近12月管理台账命中 OR 诊断+随访台账支持' },
    relatedQueueCodes:['SMI_QUEUE','SMI_HIGH','SMI_STABLE'] },
  { id:53, value:'SMI_HIGH', label:'严重精神障碍高危管理组', category:'精神心理', layerCode:'L4', sortOrder:51,
    tagType:'DISEASE', diseaseSystem:'精神心理', severity:'SEVERE',
    definition:'在SMI管理队列基础上：近3个月急性发作/住院/急诊；或明显漏服药/失访；或存在自伤伤人/冲动/严重行为异常风险提示；需0月/1月/3月/6月/9月/12月密集随访',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['F20','F25','F31.1','F31.2','F32.2'], visitRule:'近3月精神科住院 OR 急诊≥2次 OR 抗精神病药中断>14天 OR 危险性评估高危' },
    relatedQueueCodes:['SMI_HIGH'] },
  { id:54, value:'SMI_STABLE', label:'严重精神障碍稳定管理组', category:'精神心理', layerCode:'L2', sortOrder:28,
    tagType:'DISEASE', diseaseSystem:'精神心理', severity:'STABLE',
    definition:'在SMI管理队列基础上，不满足高危标准；坚持规律服药，6月无急性发作；进入稳定期随访路径（0月/3月/6月/9月/12月节点）',
    identificationRules:{ logic:'ICD_AND_PDC', icdCodes:['F20','F20.0','F22','F23','F25','F31'], drugCodes:['N05A','N05AA','N05AB','N05AE','N05AF','N05AL','N05AX'], pdcThreshold:80, visitRule:'近6月无精神科住院/急诊；社区随访记录规律' },
    relatedQueueCodes:['SMI_STABLE'] },

  // 肺癌（LUNG）—— 补充异常与治疗后
  { id:55, value:'LUNG_ABNORMAL', label:'肺癌筛查异常/待进一步诊断', category:'呼吸系统', layerCode:'L4', sortOrder:52,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'SCREEN',
    definition:'低剂量螺旋CT提示阳性/可疑结节；或影像报告提示需进一步检查；或病理/穿刺待完成；需30天内完成专科评估与诊断完善',
    identificationRules:{ logic:'ICD_ONLY', icdCodes:['R91.8','D38.1','Z03.89'], labRules:[{name:'LDCT胸部CT',operator:'abnormal',unit:''},{name:'影像诊断',operator:'suspicious',unit:''}], visitRule:'最近30天LDCT阳性/可疑结节 OR 影像提示进一步检查' },
    relatedQueueCodes:['LUNG_ABNORMAL_QUEUE'] },
  { id:56, value:'LUNG_POSTTX', label:'肺癌治疗后随访', category:'呼吸系统', layerCode:'L4', sortOrder:53,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'POSTTX',
    definition:'肺癌手术/放疗/系统治疗后进入随访期；或肿瘤专科随访台账命中；进入3月/6月/12月治疗后随访路径',
    identificationRules:{ logic:'ICD_AND_PROCEDURE', icdCodes:['C34','C34.0','C34.1','C34.2','C34.3','C34.9','Z85.1'], visitRule:'近12月肺癌治疗记录（手术/放疗/化疗/靶向） OR 在肿瘤随访台账中' },
    relatedQueueCodes:['LUNG_POSTTX_QUEUE'] },

  // 结直肠癌（CRC）—— 补充阳性与治疗后
  { id:57, value:'CRC_POSITIVE', label:'结直肠癌筛查阳性/待肠镜确诊', category:'肿瘤相关', layerCode:'L4', sortOrder:54,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'SCREEN',
    definition:'粪便免疫化学试验（FIT）阳性；或风险评估阳性需行肠镜；或肠道检查提示需进一步明确；需30天内完成肠镜与病理',
    identificationRules:{ logic:'ICD_OR_LAB', icdCodes:['R19.5','D12','Z12.1'], labRules:[{name:'粪便免疫化学试验（FIT）',operator:'positive',unit:''},{name:'肠镜',operator:'pending',unit:''}], visitRule:'最近30天FIT阳性 OR 风险评估阳性需肠镜 OR 肠道检查提示进一步明确' },
    relatedQueueCodes:['CRC_POSITIVE_QUEUE'] },
  { id:58, value:'CRC_POSTTX', label:'结直肠癌治疗后随访', category:'肿瘤相关', layerCode:'L4', sortOrder:55,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'POSTTX',
    definition:'结直肠癌手术/治疗后进入随访期；或肿瘤随访台账命中；进入3月/6月/12月随访路径（CEA监测+肠镜计划）',
    identificationRules:{ logic:'ICD_AND_PROCEDURE', icdCodes:['C18','C19','C20','C21','Z85.0'], labRules:[{name:'CEA',operator:'monitoring',unit:''},{name:'肠镜',operator:'scheduled',unit:''}], visitRule:'近12月结直肠癌治疗记录（手术/化疗/放疗） OR 在肿瘤随访台账中' },
    relatedQueueCodes:['CRC_POSTTX_QUEUE'] },

  // 胃癌（GC）—— 补充异常与治疗后
  { id:59, value:'GC_ABNORMAL', label:'胃镜异常/待进一步诊断', category:'肿瘤相关', layerCode:'L4', sortOrder:56,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'SCREEN',
    definition:'胃镜异常需病理；或病理提示上皮内瘤变/可疑恶性；或专科建议进一步处置；需30天内完善诊断，专科就诊/病理完善优先级最高',
    identificationRules:{ logic:'ICD_ONLY', icdCodes:['D37.1','K31.7','K29.4'], labRules:[{name:'胃镜检查',operator:'abnormal',unit:''},{name:'病理',operator:'suspicious',unit:''}], visitRule:'最近30天胃镜异常 OR 病理上皮内瘤变/可疑恶性 OR 专科建议进一步处置' },
    relatedQueueCodes:['GC_ABNORMAL_QUEUE'] },
  { id:60, value:'GC_POSTTX', label:'胃癌治疗后随访', category:'肿瘤相关', layerCode:'L4', sortOrder:57,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'POSTTX',
    definition:'胃癌手术/治疗后处于随访期；或肿瘤专科随访台账命中；进入3月/6月/12月随访路径（含营养管理）',
    identificationRules:{ logic:'ICD_AND_PROCEDURE', icdCodes:['C16','C16.0','C16.1','C16.2','C16.9','Z85.0'], visitRule:'近12月胃癌治疗记录（手术/化疗/放疗/靶向） OR 在肿瘤随访台账中' },
    relatedQueueCodes:['GC_POSTTX_QUEUE'] },
];

export const getAudienceTags = (): Promise<AudienceTag[]> =>
  adminRequest<AudienceTag[]>('/admin/insurance/tags');
export const createAudienceTag = (data: AudienceTag): Promise<AudienceTag> =>
  adminRequest<AudienceTag>('/admin/insurance/tags', { method: 'POST', body: JSON.stringify(data) });
export const deleteAudienceTag = (id: number): Promise<void> =>
  adminRequest<void>(`/admin/insurance/tags/${id}`, { method: 'DELETE' });

// Pathway Health Tasks
export interface PathwayHealthTask {
  id?: number;
  pathwayCode: string;
  pathwayLabel: string;
  layerCode: string;
  taskName: string;
  taskType?: string;
  frequency?: string;
  triggerCondition?: string;
  unlockBenefit?: string;
  serviceLevel?: string;
  sortOrder?: number;
  unlockPoints?: number;
  healthMeaning?: string;
}
const MOCK_PATHWAY_TASKS: PathwayHealthTask[] = [
  { id:1,  pathwayCode:'HTN_STANDARD', pathwayLabel:'高血压标准路径', layerCode:'L2', taskName:'季度血压自测上报',     taskType:'MONITORING',  frequency:'每季度', triggerCondition:'诊断含HTN',        unlockBenefit:'积分×50',       serviceLevel:'基础', sortOrder:1, unlockPoints:50 },
  { id:2,  pathwayCode:'HTN_STANDARD', pathwayLabel:'高血压标准路径', layerCode:'L2', taskName:'降压药依从性评估',     taskType:'ASSESSMENT',  frequency:'每季度', triggerCondition:'HTN+用药记录',     unlockBenefit:'用药补贴¥20',   serviceLevel:'基础', sortOrder:2, unlockPoints:0 },
  { id:3,  pathwayCode:'HTN_STANDARD', pathwayLabel:'高血压标准路径', layerCode:'L2', taskName:'年度心血管风险评估',   taskType:'SCREENING',   frequency:'每年',   triggerCondition:'年龄≥40+HTN',      unlockBenefit:'体检补贴¥100',  serviceLevel:'标准', sortOrder:3, unlockPoints:0 },
  { id:4,  pathwayCode:'HTN_STANDARD', pathwayLabel:'高血压标准路径', layerCode:'L3', taskName:'半年肾功能检测',       taskType:'LAB',         frequency:'每半年', triggerCondition:'HTN≥2年',          unlockBenefit:'检测补贴¥50',   serviceLevel:'标准', sortOrder:4, unlockPoints:0 },
  { id:5,  pathwayCode:'DM_STANDARD',  pathwayLabel:'糖尿病标准路径', layerCode:'L2', taskName:'季度HbA1c检测',        taskType:'LAB',         frequency:'每季度', triggerCondition:'诊断含DM',          unlockBenefit:'积分×80',       serviceLevel:'基础', sortOrder:1, unlockPoints:80 },
  { id:6,  pathwayCode:'DM_STANDARD',  pathwayLabel:'糖尿病标准路径', layerCode:'L2', taskName:'血糖自我监测指导',     taskType:'EDUCATION',   frequency:'每季度', triggerCondition:'DM+胰岛素',         unlockBenefit:'积分×30',       serviceLevel:'基础', sortOrder:2, unlockPoints:30 },
  { id:7,  pathwayCode:'DM_STANDARD',  pathwayLabel:'糖尿病标准路径', layerCode:'L2', taskName:'年度眼底检查',         taskType:'SCREENING',   frequency:'每年',   triggerCondition:'DM≥1年',            unlockBenefit:'检查补贴¥80',   serviceLevel:'标准', sortOrder:3, unlockPoints:0 },
  { id:8,  pathwayCode:'DM_STANDARD',  pathwayLabel:'糖尿病标准路径', layerCode:'L3', taskName:'年度糖尿病肾病筛查',   taskType:'SCREENING',   frequency:'每年',   triggerCondition:'DM≥1年',            unlockBenefit:'检测补贴¥60',   serviceLevel:'标准', sortOrder:4, unlockPoints:0 },
  { id:9,  pathwayCode:'COMBO_HTN_DM', pathwayLabel:'HTN+DM联合路径', layerCode:'L3', taskName:'季度综合随访',         taskType:'FOLLOWUP',    frequency:'每季度', triggerCondition:'同时含HTN+DM',      unlockBenefit:'积分×120',      serviceLevel:'增强', sortOrder:1, unlockPoints:120 },
  { id:10, pathwayCode:'COMBO_HTN_DM', pathwayLabel:'HTN+DM联合路径', layerCode:'L3', taskName:'年度双达标评估',       taskType:'ASSESSMENT',  frequency:'每年',   triggerCondition:'同时含HTN+DM',      unlockBenefit:'达标奖励¥200',  serviceLevel:'增强', sortOrder:2, unlockPoints:0 },
  { id:11, pathwayCode:'HEALTHY_BASE',  pathwayLabel:'健康人群基础路径',layerCode:'L0', taskName:'年度健康体检',         taskType:'CHECKUP',     frequency:'每年',   triggerCondition:'无慢病标签',        unlockBenefit:'体检补贴¥150',  serviceLevel:'基础', sortOrder:1, unlockPoints:0 },
  { id:12, pathwayCode:'HEALTHY_BASE',  pathwayLabel:'健康人群基础路径',layerCode:'L1', taskName:'健康积分打卡（步数）', taskType:'EXERCISE',    frequency:'每天',   triggerCondition:'注册用户',          unlockBenefit:'积分×1/天',     serviceLevel:'基础', sortOrder:2, unlockPoints:1 },
];

export const getPathwayTasks = (): Promise<PathwayHealthTask[]> =>
  adminRequest<PathwayHealthTask[]>('/admin/insurance/pathway-tasks');
export const createPathwayTask = (data: PathwayHealthTask): Promise<PathwayHealthTask> =>
  adminRequest<PathwayHealthTask>('/admin/insurance/pathway-tasks', { method: 'POST', body: JSON.stringify(data) });
export const updatePathwayTask = (id: number, data: PathwayHealthTask): Promise<PathwayHealthTask> =>
  adminRequest<PathwayHealthTask>(`/admin/insurance/pathway-tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deletePathwayTask = (id: number): Promise<void> =>
  adminRequest<void>(`/admin/insurance/pathway-tasks/${id}`, { method: 'DELETE' });

// ─── Dashboard APIs ───────────────────────────────────────────────────────────

export interface FollowupStats {
  total: number; completed: number; called: number; pending: number;
  skipped: number; overdue: number; withAnswers: number;
  completionRate: number; overdueRate: number;
}
export interface HomeVisitStats {
  total: number; completed: number; inProgress: number; scheduled: number; completionRate: number;
}
export interface ServiceCompletionStats {
  total: number; confirmed: number; pending: number; confirmRate: number;
}
export interface WorkOrderStats {
  total: number; pending: number; reviewing: number; approved: number;
  rejected: number; notified: number; byType: Record<string, number>;
}
export interface ChronicDiseaseStats {
  totalPatients: number; chronicCount: number;
  byDisease: { name: string; count: number }[];
}
export interface ServiceDashboardStats {
  followup: FollowupStats;
  homeVisit: HomeVisitStats;
  serviceCompletion: ServiceCompletionStats;
  workOrder: WorkOrderStats;
  chronicDisease: ChronicDiseaseStats;
  totalExpense?: number;
  fundPayment?: number;
  personalExpense?: number;
  careExpense?: number;
  ltcFundPayment?: number;
  highCostCount?: number;
  chronicPopulation?: number;
  followupCompletionRate?: number;
  keyPopulation?: number;
  avgHgiScore?: number;
  homeVisitCount?: number;
  activePatients?: number;
  insuranceCoverage?: number;
}

export interface PaymentParams {
  year: number; regionKey: string;
  baseCapitationFee: number; prepayRatio: number;
  publicHealthFee: number; opdReimburseRate: number; specialReimburseRate: number;
}
export interface KpiBreakdown {
  followupRate: number; visitRate: number; confirmRate: number; workorderRate: number;
  followupWeight: number; visitWeight: number; confirmWeight: number; workorderWeight: number;
}
export interface PaymentForecast {
  year: number; params: PaymentParams; enrolledCount: number;
  annualCapitationPool: number; publicHealthPool: number; totalFundPool: number;
  prepayPool: number; performancePool: number; monthlyPrepay: number;
  currentMonth: number; paidToDate: number; prepayProgress: number;
  kpiScoreEstimate: number; performanceForecast: number; recoverableAmount: number;
  kpiBreakdown: KpiBreakdown;
}

const MOCK_SERVICE_STATS: ServiceDashboardStats = {
  followup:          { total:156, completed:112, called:18, pending:26, skipped:8, overdue:14, withAnswers:98, completionRate:71.8, overdueRate:8.9 },
  homeVisit:         { total:43, completed:36, inProgress:4, scheduled:3, completionRate:83.7 },
  serviceCompletion: { total:287, confirmed:241, pending:46, confirmRate:84.0 },
  workOrder:         { total:78, pending:12, reviewing:8, approved:52, rejected:4, notified:2, byType:{ FOLLOWUP:34, HOME_VISIT:18, REFERRAL:12, CAREGAP:14 } },
  chronicDisease:    { totalPatients:312, chronicCount:187, byDisease:[{ name:'高血压', count:124 },{ name:'糖尿病', count:89 },{ name:'高血压+糖尿病', count:63 },{ name:'冠心病', count:28 },{ name:'其他', count:8 }] },
  totalExpense: 1620000000,
  fundPayment: 1060000000,
  personalExpense: 284000000,
  careExpense: 142000000,
  ltcFundPayment: 98000000,
  highCostCount: 1842,
  chronicPopulation: 187,
  followupCompletionRate: 93.8,
  keyPopulation: 18260,
  avgHgiScore: 74.6,
  homeVisitCount: 43,
  activePatients: 312,
  insuranceCoverage: 66.4,
};

export const getServiceStats = (): Promise<ServiceDashboardStats> =>
  adminRequest<ServiceDashboardStats>('/admin/dashboard/service-stats');

// 服务监测明细：家医侧未完成随访 + 未完结工单（不含照护师/长护）
export interface ServiceMonitoringDetail {
  category: 'followup' | 'workorder';
  categoryLabel: string;
  id: number;
  taskNo: string | null;
  title: string;
  taskType: string | null;
  status: string;
  dueDate: string | null;
  agingDays: number; // 随访=逾期天数 / 工单=等待天数（按 category 分语义展示）
  doctorKey: string | null;
  doctorName: string;
  doctorInstitution: string | null;
  patientKey: string | null;
  patientName: string | null;
}

export const getServiceMonitoringDetails = (): Promise<ServiceMonitoringDetail[]> =>
  adminRequest<ServiceMonitoringDetail[]>('/admin/dashboard/service-monitoring/overdue-details');

export const getPaymentParams = (year?: number): Promise<PaymentParams> =>
  adminRequest<PaymentParams>(`/admin/dashboard/payment-params${year ? `?year=${year}` : ''}`);

export const savePaymentParams = (params: Partial<PaymentParams>, year?: number): Promise<PaymentParams> =>
  adminRequest<PaymentParams>(`/admin/dashboard/payment-params${year ? `?year=${year}` : ''}`, {
    method: 'PUT', body: JSON.stringify(params),
  });

const MOCK_PAYMENT_FORECAST: PaymentForecast = {
  year: 2026,
  params: { year:2026, regionKey:'YP', baseCapitationFee:1200, prepayRatio:0.9, publicHealthFee:80, opdReimburseRate:0.7, specialReimburseRate:0.6 },
  enrolledCount: 864,
  annualCapitationPool: 1_036_800,
  publicHealthPool:      69_120,
  totalFundPool:        1_105_920,
  prepayPool:            933_120,
  performancePool:       103_680,
  monthlyPrepay:          77_760,
  currentMonth: 3,
  paidToDate:            233_280,
  prepayProgress:         25.0,
  kpiScoreEstimate:        0.87,
  performanceForecast:    90_201,
  recoverableAmount:       13_478,
  kpiBreakdown: { followupRate:0.72, visitRate:0.84, confirmRate:0.84, workorderRate:0.91, followupWeight:0.35, visitWeight:0.25, confirmWeight:0.20, workorderWeight:0.20 },
};

export const getPaymentForecast = (year?: number): Promise<PaymentForecast> =>
  adminRequest<PaymentForecast>(`/admin/dashboard/payment-forecast${year ? `?year=${year}` : ''}`);

// ─── Doctor Team Management ────────────────────────────────────────────────

export interface DoctorProfile {
  id?: number;
  doctorKey: string;
  name: string;
  phone: string;
  department: string;
  title: string;
  specialty?: string;
  serviceArea?: string;
  bio?: string;
  active: boolean;
  signedPatientCount?: number;
  createdAt?: string;
}

const MOCK_DOCTORS: DoctorProfile[] = [
  { id:1, doctorKey:'doc_main', name:'张医生', phone:'13800100001', department:'全科医学科', title:'主治医师', specialty:'慢病管理（高血压/糖尿病）', serviceArea:'杨浦区和平里社区', bio:'从事社区卫生服务12年，累计管理慢病居民超500人。', active:true, signedPatientCount:312, createdAt:'2024-01-15' },
  { id:2, doctorKey:'doc_002',  name:'李医生', phone:'13800100002', department:'全科医学科', title:'主治医师', specialty:'老年综合管理', serviceArea:'虹口区控江路社区', bio:'专注老年慢病一体化管理，擅长多病共管。', active:true, signedPatientCount:287, createdAt:'2024-02-01' },
  { id:3, doctorKey:'doc_003',  name:'陈医生', phone:'13800100003', department:'全科医学科', title:'住院医师', specialty:'慢病随访与健康教育', serviceArea:'杨浦区大桥街道', bio:'致力于居民健康档案规范化管理及慢病随访。', active:true, signedPatientCount:265, createdAt:'2024-03-10' },
  { id:4, doctorKey:'doc_004',  name:'王医生', phone:'13900000004', department:'心内科', title:'副主任医师', specialty:'心内科', serviceArea:'徐汇区长桥社区', active:true },
  { id:5, doctorKey:'doc_005',  name:'赵医生', phone:'13900000005', department:'内分泌科', title:'主治医师', specialty:'内分泌科', serviceArea:'静安区彭浦社区', active:true },
  { id:6, doctorKey:'doc_006',  name:'刘医生', phone:'13900000006', department:'全科医学科', title:'主任医师', specialty:'全科医学科', serviceArea:'浦东新区陆家嘴社区', active:true },
];

// 注：后端 /admin/team/doctors 返回实体列表，字段与前端 DoctorProfile 不完全兼容
export const getDoctors = (): Promise<DoctorProfile[]> =>
  adminRequest<any[]>('/admin/team/doctors')
    .then(d => normalizeDoctors(d ?? []));

export const createDoctor = (body: Partial<DoctorProfile>): Promise<DoctorProfile> =>
  adminRequest<DoctorProfile>('/admin/team/doctors', { method: 'POST', body: JSON.stringify(body) });

export const updateDoctor = (id: number, body: Partial<DoctorProfile>): Promise<DoctorProfile> =>
  adminRequest<DoctorProfile>(`/admin/team/doctors/${id}`, { method: 'PUT', body: JSON.stringify(body) });

export const deleteDoctor = (id: number): Promise<void> =>
  adminRequest<void>(`/admin/team/doctors/${id}`, { method: 'DELETE' });

// ─── 医疗服务管理中心 Types & API ─────────────────────────────────────────────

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

export interface MedChronicPatient {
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
  personaKey?: string; // 参保人端 persona 映射（用于跨端 localStorage 通信）
}

export interface MedWorkOrderItem {
  backendId?: number;
  woId: string;
  woType: 'ARCHIVE' | 'FOLLOWUP' | 'EDU' | 'REFERRAL' | 'RETURN' | 'CAREGAP';
  personaKey?: string;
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
  source?: 'MANUAL' | 'AI_AGENTIC' | 'CAREGAP' | 'SYSTEM';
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

export interface MedKpiTeamStat {
  teamId: string;
  teamName: string;
  memberCount?: number;
  effectiveContractCount: number;
  effectiveContractRate: number;
  followupCoverageRate: number;
  careGapCloseRate: number;
  htnControlRate: number;
  dmControlRate: number;
  referralCloseRate: number;
  satisfactionScore: number;
  weakestDimension?: string;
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

// ─── Mock Data ────────────────────────────────────────────────────────────────

const MOCK_MED_CONTRACTS: MedContract[] = [
  // 和平里家医团队 — 张医生
  { contractId: 'C2026001', residentName: '李建国', gender: '男', age: 67, idMasked: '310***1234', phoneMasked: '138***8888', teamName: '和平里家医团队', doctorName: '张医生', status: 'ACTIVE',     signType: 'RENEW',    validFrom: '2026-01-01', validTo: '2026-12-31', tags: ['老年', '慢病'],         riskColor: 'RED',    lastServiceDate: '2026-03-05' },
  { contractId: 'C2026002', residentName: '王秀英', gender: '女', age: 72, idMasked: '310***5678', phoneMasked: '139***9999', teamName: '和平里家医团队', doctorName: '张医生', status: 'ACTIVE',     signType: 'RENEW',    validFrom: '2026-01-01', validTo: '2026-12-31', tags: ['老年'],                 riskColor: 'YELLOW', lastServiceDate: '2026-03-01' },
  { contractId: 'C2026003', residentName: '吴志远', gender: '男', age: 48, idMasked: '310***6601', phoneMasked: '135***1122', teamName: '和平里家医团队', doctorName: '张医生', status: 'ACTIVE',     signType: 'NEW',      validFrom: '2026-02-01', validTo: '2027-01-31', tags: ['慢病'],                 riskColor: 'YELLOW', lastServiceDate: '2026-02-20' },
  { contractId: 'C2026004', residentName: '郑冬梅', gender: '女', age: 53, idMasked: '310***7702', phoneMasked: '136***3344', teamName: '和平里家医团队', doctorName: '张医生', status: 'PENDING',    signType: 'NEW',      validFrom: '2026-03-01', validTo: '2027-02-28', tags: [],                       riskColor: 'BLUE',   lastServiceDate: null },
  { contractId: 'C2026005', residentName: '林小燕', gender: '女', age: 61, idMasked: '310***8803', phoneMasked: '137***5566', teamName: '和平里家医团队', doctorName: '张医生', status: 'ACTIVE',     signType: 'RENEW',    validFrom: '2025-09-01', validTo: '2026-08-31', tags: ['老年', '慢病'],         riskColor: 'RED',    lastServiceDate: '2026-02-28' },
  // 控江路家医团队 — 李医生
  { contractId: 'C2026006', residentName: '陈大明', gender: '男', age: 55, idMasked: '310***9012', phoneMasked: '136***7777', teamName: '控江路家医团队',   doctorName: '李医生', status: 'ACTIVE',     signType: 'NEW',      validFrom: '2026-01-15', validTo: '2027-01-14', tags: ['慢病'],                 riskColor: 'YELLOW', lastServiceDate: '2026-03-04' },
  { contractId: 'C2026007', residentName: '赵美丽', gender: '女', age: 61, idMasked: '310***3456', phoneMasked: '137***6666', teamName: '控江路家医团队',   doctorName: '李医生', status: 'SUSPENDED',  signType: 'RENEW',    validFrom: '2025-06-01', validTo: '2026-05-31', tags: ['老年', '慢病'],         riskColor: 'YELLOW', lastServiceDate: '2025-12-01' },
  { contractId: 'C2026008', residentName: '张国强', gender: '男', age: 63, idMasked: '310***4567', phoneMasked: '139***2233', teamName: '控江路家医团队',   doctorName: '李医生', status: 'ACTIVE',     signType: 'RENEW',    validFrom: '2026-01-01', validTo: '2026-12-31', tags: ['老年', '慢病'],         riskColor: 'RED',    lastServiceDate: '2026-02-25' },
  { contractId: 'C2026009', residentName: '钱晓敏', gender: '女', age: 38, idMasked: '310***5504', phoneMasked: '138***7788', teamName: '控江路家医团队',   doctorName: '李医生', status: 'ACTIVE',     signType: 'NEW',      validFrom: '2026-02-10', validTo: '2027-02-09', tags: [],                       riskColor: 'BLUE',   lastServiceDate: '2026-02-18' },
  { contractId: 'C2026010', residentName: '魏建军', gender: '男', age: 71, idMasked: '310***6605', phoneMasked: '135***9900', teamName: '控江路家医团队',   doctorName: '李医生', status: 'EXPIRED',    signType: 'RENEW',    validFrom: '2025-01-01', validTo: '2025-12-31', tags: ['老年'],                 riskColor: 'YELLOW', lastServiceDate: '2025-11-10' },
  // 大桥街道家医团队 — 陈医生
  { contractId: 'C2026011', residentName: '刘明华', gender: '男', age: 58, idMasked: '310***7890', phoneMasked: '135***5555', teamName: '大桥街道家医团队', doctorName: '陈医生', status: 'ACTIVE',     signType: 'RENEW',    validFrom: '2026-01-01', validTo: '2026-12-31', tags: ['慢病', '老年'],         riskColor: 'RED',    lastServiceDate: '2026-03-06' },
  { contractId: 'C2026012', residentName: '孙雅云', gender: '女', age: 45, idMasked: '310***2345', phoneMasked: '138***4444', teamName: '大桥街道家医团队', doctorName: '陈医生', status: 'ACTIVE',     signType: 'NEW',      validFrom: '2026-01-20', validTo: '2027-01-19', tags: [],                       riskColor: 'BLUE',   lastServiceDate: '2026-03-02' },
  { contractId: 'C2026013', residentName: '黄志强', gender: '男', age: 44, idMasked: '310***1106', phoneMasked: '136***0011', teamName: '大桥街道家医团队', doctorName: '陈医生', status: 'ACTIVE',     signType: 'NEW',      validFrom: '2026-02-20', validTo: '2027-02-19', tags: ['慢病'],                 riskColor: 'YELLOW', lastServiceDate: '2026-02-28' },
  { contractId: 'C2026014', residentName: '许兰英', gender: '女', age: 78, idMasked: '310***2207', phoneMasked: '139***1122', teamName: '大桥街道家医团队', doctorName: '陈医生', status: 'ACTIVE',     signType: 'RENEW',    validFrom: '2025-07-01', validTo: '2026-06-30', tags: ['老年', '慢病', '孕产'], riskColor: 'RED',    lastServiceDate: '2026-03-07' },
];

const MOCK_MED_CHRONIC: MedChronicPatient[] = [
  // 杨浦区张建国家医团队 — 演示用王双控（DM+HTN，高危，HbA1c未达标）
  { residentId: 'RM001', residentName: '王双控', gender: '女', age: 71, teamName: '杨浦区张建国家医团队', doctorName: '张建国', chronicTags: ['DM', 'HTN'], riskColor: 'RED', lastBpSbp: 152, lastBpDbp: 94, bpControlFlag: false, lastHba1c: 9.2, hba1cControlFlag: false, gapDueCount: 1, gapOverdueCount: 2, gapClosed30d: 0, contractStatus: 'ACTIVE', lostFollowupFlag: false, personaKey: 'li_mother' },
  // 和平里家医团队
  { residentId: 'R001', residentName: '李建国', gender: '男', age: 67, teamName: '和平里家医团队', doctorName: '张医生', chronicTags: ['HTN', 'DM'], riskColor: 'RED',    lastBpSbp: 158, lastBpDbp: 96,  bpControlFlag: false, lastHba1c: 8.2,  hba1cControlFlag: false, gapDueCount: 4, gapOverdueCount: 2, gapClosed30d: 1, contractStatus: 'ACTIVE', lostFollowupFlag: false },
  { residentId: 'R002', residentName: '王秀英', gender: '女', age: 72, teamName: '和平里家医团队', doctorName: '张医生', chronicTags: ['HTN'],       riskColor: 'YELLOW', lastBpSbp: 138, lastBpDbp: 85,  bpControlFlag: true,  lastHba1c: null, hba1cControlFlag: null,  gapDueCount: 2, gapOverdueCount: 0, gapClosed30d: 2, contractStatus: 'ACTIVE', lostFollowupFlag: false },
  { residentId: 'R006', residentName: '吴志远', gender: '男', age: 48, teamName: '和平里家医团队', doctorName: '张医生', chronicTags: ['DM'],        riskColor: 'YELLOW', lastBpSbp: null, lastBpDbp: null, bpControlFlag: null, lastHba1c: 6.8, hba1cControlFlag: true,  gapDueCount: 1, gapOverdueCount: 0, gapClosed30d: 1, contractStatus: 'ACTIVE', lostFollowupFlag: false },
  { residentId: 'R007', residentName: '林小燕', gender: '女', age: 61, teamName: '和平里家医团队', doctorName: '张医生', chronicTags: ['HTN', 'DM'], riskColor: 'RED',    lastBpSbp: 148, lastBpDbp: 92,  bpControlFlag: false, lastHba1c: 7.8,  hba1cControlFlag: false, gapDueCount: 3, gapOverdueCount: 1, gapClosed30d: 2, contractStatus: 'ACTIVE', lostFollowupFlag: false },
  // 控江路家医团队
  { residentId: 'R003', residentName: '陈大明', gender: '男', age: 55, teamName: '控江路家医团队',   doctorName: '李医生', chronicTags: ['DM'],        riskColor: 'YELLOW', lastBpSbp: null, lastBpDbp: null, bpControlFlag: null, lastHba1c: 7.1, hba1cControlFlag: true,  gapDueCount: 3, gapOverdueCount: 1, gapClosed30d: 2, contractStatus: 'ACTIVE',  lostFollowupFlag: false },
  { residentId: 'R004', residentName: '张国强', gender: '男', age: 63, teamName: '控江路家医团队',   doctorName: '李医生', chronicTags: ['HTN', 'DM'], riskColor: 'RED',    lastBpSbp: 172, lastBpDbp: 102, bpControlFlag: false, lastHba1c: 9.5,  hba1cControlFlag: false, gapDueCount: 6, gapOverdueCount: 4, gapClosed30d: 0, contractStatus: 'ACTIVE',  lostFollowupFlag: true  },
  { residentId: 'R008', residentName: '赵美丽', gender: '女', age: 61, teamName: '控江路家医团队',   doctorName: '李医生', chronicTags: ['HTN'],       riskColor: 'YELLOW', lastBpSbp: 142, lastBpDbp: 88,  bpControlFlag: false, lastHba1c: null, hba1cControlFlag: null,  gapDueCount: 2, gapOverdueCount: 1, gapClosed30d: 1, contractStatus: 'SUSPENDED',lostFollowupFlag: false },
  { residentId: 'R009', residentName: '魏建军', gender: '男', age: 71, teamName: '控江路家医团队',   doctorName: '李医生', chronicTags: ['HTN', 'DM'], riskColor: 'RED',    lastBpSbp: 168, lastBpDbp: 100, bpControlFlag: false, lastHba1c: 10.1, hba1cControlFlag: false, gapDueCount: 5, gapOverdueCount: 3, gapClosed30d: 0, contractStatus: 'EXPIRED', lostFollowupFlag: true  },
  // 大桥街道家医团队
  { residentId: 'R005', residentName: '刘明华', gender: '男', age: 58, teamName: '大桥街道家医团队', doctorName: '陈医生', chronicTags: ['HTN'],       riskColor: 'RED',    lastBpSbp: 165, lastBpDbp: 98,  bpControlFlag: false, lastHba1c: null, hba1cControlFlag: null,  gapDueCount: 3, gapOverdueCount: 2, gapClosed30d: 1, contractStatus: 'ACTIVE',  lostFollowupFlag: false },
  { residentId: 'R010', residentName: '黄志强', gender: '男', age: 44, teamName: '大桥街道家医团队', doctorName: '陈医生', chronicTags: ['DM'],        riskColor: 'YELLOW', lastBpSbp: null, lastBpDbp: null, bpControlFlag: null, lastHba1c: 7.4, hba1cControlFlag: false, gapDueCount: 2, gapOverdueCount: 1, gapClosed30d: 1, contractStatus: 'ACTIVE',  lostFollowupFlag: false },
  { residentId: 'R011', residentName: '许兰英', gender: '女', age: 78, teamName: '大桥街道家医团队', doctorName: '陈医生', chronicTags: ['HTN', 'DM'], riskColor: 'RED',    lastBpSbp: 152, lastBpDbp: 94,  bpControlFlag: false, lastHba1c: 8.8,  hba1cControlFlag: false, gapDueCount: 4, gapOverdueCount: 2, gapClosed30d: 2, contractStatus: 'ACTIVE',  lostFollowupFlag: false },
  { residentId: 'R012', residentName: '孙雅云', gender: '女', age: 45, teamName: '大桥街道家医团队', doctorName: '陈医生', chronicTags: ['DM'],        riskColor: 'BLUE',   lastBpSbp: null, lastBpDbp: null, bpControlFlag: null, lastHba1c: 6.5, hba1cControlFlag: true,  gapDueCount: 1, gapOverdueCount: 0, gapClosed30d: 1, contractStatus: 'ACTIVE',  lostFollowupFlag: false },
];

const MOCK_MED_WORKORDERS: MedWorkOrderItem[] = [
  // 已完成工单 (DONE)
  { woId: 'WO2026001', woType: 'FOLLOWUP', residentName: '王秀英', residentId: 'R002', teamName: '和平里家医团队', doctorName: '张医生', priority: 'ROUTINE', windowFrom: '2026-03-08 09:00', windowTo: '2026-03-08 11:00', status: 'DONE', evidenceComplete: 100, careGapId: 'CG001', createdAt: '2026-03-07', source: 'AI_AGENTIC' },
  { woId: 'WO2026002', woType: 'EDU',      residentName: '陈大明', residentId: 'R003', teamName: '控江路家医团队',   doctorName: '李医生', priority: 'ROUTINE', windowFrom: '2026-03-08 14:00', windowTo: '2026-03-08 16:00', status: 'DONE', evidenceComplete: 100, careGapId: null, createdAt: '2026-03-07', source: 'MANUAL' },
  { woId: 'WO2026003', woType: 'CAREGAP',  residentName: '孙雅云', residentId: 'R006', teamName: '大桥街道家医团队', doctorName: '陈医生', priority: 'ROUTINE', windowFrom: '2026-03-07 10:00', windowTo: '2026-03-07 12:00', status: 'DONE', evidenceComplete: 100, careGapId: 'CG005', createdAt: '2026-03-06', source: 'CAREGAP' },
  // 进行中工单 (IN_PROGRESS)
  { woId: 'WO2026004', woType: 'FOLLOWUP', residentName: '李建国', residentId: 'R001', teamName: '和平里家医团队', doctorName: '张医生', priority: 'URGENT', windowFrom: '2026-03-09 09:00', windowTo: '2026-03-09 11:00', status: 'IN_PROGRESS', evidenceComplete: 60, careGapId: 'CG002', createdAt: '2026-03-08', source: 'AI_AGENTIC' },
  { woId: 'WO2026005', woType: 'REFERRAL', residentName: '刘明华', residentId: 'R005', teamName: '大桥街道家医团队', doctorName: '陈医生', priority: 'URGENT', windowFrom: '2026-03-09 08:00', windowTo: '2026-03-09 10:00', status: 'IN_PROGRESS', evidenceComplete: 20, careGapId: null,    createdAt: '2026-03-08', source: 'MANUAL' },
  { woId: 'WO2026006', woType: 'EDU',      residentName: '张国强', residentId: 'R004', teamName: '控江路家医团队',   doctorName: '李医生', priority: 'ROUTINE', windowFrom: '2026-03-09 14:00', windowTo: '2026-03-09 16:00', status: 'IN_PROGRESS', evidenceComplete: 40, careGapId: null,    createdAt: '2026-03-08', source: 'MANUAL' },
  // 待接单工单 (PENDING_ACCEPT) — 含 SLA 超时和加急未接单演示
  { woId: 'WO2026007', woType: 'RETURN',   residentName: '张国强', residentId: 'R004', teamName: '控江路家医团队',   doctorName: '李医生', priority: 'URGENT', windowFrom: '2026-03-08 08:00', windowTo: '2026-03-08 10:00', status: 'PENDING_ACCEPT', evidenceComplete: 0, careGapId: null, createdAt: '2026-03-07', source: 'SYSTEM' },
  { woId: 'WO2026008', woType: 'CAREGAP',  residentName: '李建国', residentId: 'R001', teamName: '和平里家医团队', doctorName: '张医生', priority: 'URGENT', windowFrom: '2026-03-08 09:00', windowTo: '2026-03-08 11:00', status: 'PENDING_ACCEPT', evidenceComplete: 0, careGapId: 'CG003', createdAt: '2026-03-07', source: 'CAREGAP' },
  { woId: 'WO2026009', woType: 'ARCHIVE',  residentName: '陈大明', residentId: 'R003', teamName: '控江路家医团队',   doctorName: '李医生', priority: 'ROUTINE', windowFrom: '2026-03-09 10:00', windowTo: '2026-03-09 12:00', status: 'PENDING_ACCEPT', evidenceComplete: 0, careGapId: null, createdAt: '2026-03-08', source: 'MANUAL' },
  // SLA 超时演示 — windowTo 已过期且非 terminal
  { woId: 'WO2026010', woType: 'FOLLOWUP', residentName: '王秀英', residentId: 'R002', teamName: '和平里家医团队', doctorName: '张医生', priority: 'ROUTINE', windowFrom: '2026-03-07 09:00', windowTo: '2026-03-07 11:00', status: 'IN_PROGRESS', evidenceComplete: 30, careGapId: 'CG006', createdAt: '2026-03-06', source: 'AI_AGENTIC' },
  // 证据不足演示 (IN_PROGRESS + evidenceComplete < 50)
  { woId: 'WO2026011', woType: 'CAREGAP',  residentName: '刘明华', residentId: 'R005', teamName: '大桥街道家医团队', doctorName: '陈医生', priority: 'ROUTINE', windowFrom: '2026-03-09 13:00', windowTo: '2026-03-09 15:00', status: 'IN_PROGRESS', evidenceComplete: 25, careGapId: 'CG007', createdAt: '2026-03-08', source: 'CAREGAP' },
  // 已关闭
  { woId: 'WO2026012', woType: 'RETURN',   residentName: '孙雅云', residentId: 'R006', teamName: '大桥街道家医团队', doctorName: '陈医生', priority: 'ROUTINE', windowFrom: '2026-03-06 08:00', windowTo: '2026-03-06 10:00', status: 'CLOSED', evidenceComplete: 0, careGapId: null, createdAt: '2026-03-05', source: 'SYSTEM' },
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

const MOCK_MED_KPI: MedKpiTeamStat[] = [
  { teamId: 'T1', teamName: '和平里家医团队',   effectiveContractCount: 312, effectiveContractRate: 87, followupCoverageRate: 78, careGapCloseRate: 65, htnControlRate: 62, dmControlRate: 54, referralCloseRate: 88, satisfactionScore: 4.6 },
  { teamId: 'T2', teamName: '控江路家医团队',   effectiveContractCount: 287, effectiveContractRate: 81, followupCoverageRate: 71, careGapCloseRate: 58, htnControlRate: 57, dmControlRate: 49, referralCloseRate: 82, satisfactionScore: 4.4 },
  { teamId: 'T3', teamName: '大桥街道家医团队', effectiveContractCount: 265, effectiveContractRate: 76, followupCoverageRate: 68, careGapCloseRate: 61, htnControlRate: 59, dmControlRate: 51, referralCloseRate: 79, satisfactionScore: 4.3 },
];

const MOCK_MED_RULES: MedRuleConfig[] = [
  { id: 1, category: 'CARE_GAP', code: 'HTN_BP_Q1',       name: '高血压血压随访（季度）', configJson: '{"frequency":"QUARTERLY","overdueDays":14,"closeCondition":"BP_RECORDED"}', active: true,  updatedAt: '2026-01-15' },
  { id: 2, category: 'CARE_GAP', code: 'DM_HBA1C_Q3',     name: '糖尿病HbA1c（季度）',   configJson: '{"frequency":"QUARTERLY","overdueDays":14,"closeCondition":"LAB_HBA1C"}',  active: true,  updatedAt: '2026-01-15' },
  { id: 3, category: 'CARE_GAP', code: 'DM_LIPID_ANNUAL', name: '糖尿病血脂（年度）',     configJson: '{"frequency":"ANNUAL","overdueDays":30,"closeCondition":"LAB_LIPID"}',    active: true,  updatedAt: '2026-01-15' },
  { id: 4, category: 'KPI',      code: 'EFFECTIVE_CONTRACT_B', name: '有效签约口径B',      configJson: '{"condition":"ACTIVE_AND_SERVICE_GTE_1","excludeRules":["DECEASED","RELOCATED"]}', active: true, updatedAt: '2026-02-01' },
  { id: 5, category: 'SOP',      code: 'FOLLOWUP_HTN',    name: '高血压随访SOP',          configJson: '{"requiredFields":["bp_sbp","bp_dbp","medication_compliance","symptoms"],"evidenceRequired":["SIGN"]}', active: true, updatedAt: '2026-01-20' },
];

// ─── Medical Service API Functions ────────────────────────────────────────────

export const getMedContractsMock = (): MedContract[] => MOCK_MED_CONTRACTS;
export const getMedChronicMock = (): MedChronicPatient[] => MOCK_MED_CHRONIC;

// 注：后端 /admin/med/contracts 返回字段与前端 MedContract 不完全兼容
export const getMedContracts = (): Promise<MedContract[]> =>
  adminRequest<any[]>('/admin/med/contracts')
    .then(d => normalizeMedContracts(d ?? []));

// 注：后端 /admin/med/chronic 返回字段与前端 MedChronicPatient 不完全兼容
export const getMedChronic = (): Promise<MedChronicPatient[]> =>
  adminRequest<any[]>('/admin/med/chronic')
    .then(d => normalizeMedChronic(d ?? []));

export const getMedWorkOrdersMock = (): MedWorkOrderItem[] => MOCK_MED_WORKORDERS;

function normalizeAdminWorkOrders(rows: WorkOrderItem[]): MedWorkOrderItem[] {
  const typeMap: Record<string, MedWorkOrderItem['woType']> = {
    chronic: 'FOLLOWUP',
    ltc: 'RETURN',
    prescription: 'ARCHIVE',
    report_upload: 'CAREGAP',
    insurance_consult: 'EDU',
    incident: 'REFERRAL',
  };
  const statusMap: Record<string, MedWorkOrderItem['status']> = {
    pending: 'PENDING_ACCEPT',
    PENDING_ACCEPT: 'PENDING_ACCEPT',
    reviewing: 'IN_PROGRESS',
    IN_PROGRESS: 'IN_PROGRESS',
    PENDING_QC: 'PENDING_QC',
    approved: 'DONE',
    DONE: 'DONE',
    rejected: 'REJECTED',
    REJECTED: 'REJECTED',
    notified: 'CLOSED',
    CLOSED: 'CLOSED',
  };

  return rows.map((row, index) => ({
    backendId: row.id,
    woId: row.orderNo || `WO-${row.id}`,
    woType: typeMap[row.type] ?? 'FOLLOWUP',
    personaKey: row.personaKey || undefined,
    residentName: row.personaName || row.personaKey || '未知居民',
    residentId: row.personaKey || `R${String(row.id).padStart(5, '0')}`,
    teamName: '家庭医生团队',
    doctorName: '当前签约医生',
    priority: row.type === 'incident' ? 'URGENT' : 'ROUTINE',
    windowFrom: row.submittedAt || '',
    // SLA deadline = 7 days after submission; anomaly detection checks windowTo < now
    windowTo: row.submittedAt
      ? new Date(new Date(row.submittedAt).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().replace('T', ' ').slice(0, 16)
      : '',
    status: statusMap[row.status] ?? 'PENDING_ACCEPT',
    evidenceComplete: row.materialsJson ? 100 : 0,
    careGapId: null,
    createdAt: row.submittedAt || '',
    source: index % 2 === 0 ? 'SYSTEM' : 'MANUAL',
  }));
}

export const getMedWorkOrdersPage = (
  page = 1,
  size = 100,
  dateRange = '90d',
): Promise<PageData<MedWorkOrderItem>> =>
  getAdminWorkOrdersPage({ page, size, dateRange }).then((paged) => ({
    ...paged,
    content: normalizeAdminWorkOrders(paged.content ?? []),
  }));

export const getMedWorkOrders = (woType: MedWorkOrderItem['woType'] | '' = ''): Promise<MedWorkOrderItem[]> =>
  getAdminWorkOrders()
    .then(normalizeAdminWorkOrders)
    .then(data => (woType ? data.filter(w => w.woType === woType) : data));

export interface AdminClinicalSummary {
  diagnoses: string[];
  currentMeds: string[];
  lastVisitDate: string | null;
  lastVisitDiagnosis: string | null;
  riskLevel: string | null;
  activeCareGaps: string[];
}

export const getAdminClinicalSummary = (personaKey: string): Promise<AdminClinicalSummary> =>
  adminRequest<AdminClinicalSummary>(`/admin/enrollees/${encodeURIComponent(personaKey)}/clinical-summary`);

export const getCareGapSummary = (): Promise<CareGapSummary[]> =>
  adminRequest<CareGapSummary[]>('/admin/med/caregap/summary');

export const getCareGapInstances = (status = ''): Promise<CareGapInstance[]> =>
  adminRequest<CareGapInstance[]>(`/admin/med/caregap/instances${status ? `?status=${status}` : ''}`);

export const getMedKpiMock = (): MedKpiTeamStat[] => MOCK_MED_KPI;

// 注：后端 /admin/med/kpi/teams 返回 { teamName, metrics:[{key,label,value,target}] } 嵌套结构，
// 与前端扁平字段（effectiveContractRate/satisfactionScore 等）不兼容，因此在此处做 normalize。
export const getMedKpi = (): Promise<MedKpiTeamStat[]> =>
  normalizeMedKpiTeams();

export const getMedRules = (): Promise<MedRuleConfig[]> =>
  adminRequest<MedRuleConfig[]>('/admin/med/rules');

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
  populationCategory?: string;
}

export interface ResidentSettlement {
  settlementId: string;
  visitDate: string;
  visitType: '门诊' | '急诊' | '住院';
  medType: string;
  hospitalName: string;
  totalCost: number;
  insurancePaid: number;
  selfPay: number;
  diseaseName: string;
}

export const getResidentSettlements = (personaKey: string): Promise<ResidentSettlement[]> =>
  adminRequest<ResidentSettlement[]>(`/admin/enrollees/${encodeURIComponent(personaKey)}/settlements`);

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
  birthDate: string | null;
  idMasked: string;
  mpi: string;
  insuranceRegion: string | null;
  insuranceType: string;
  address: string;
  communityGrid: string;
  medicalCommunity: string | null;
  primaryClinic: string | null;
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
  annualBudget: number | null;
  prepaid: number | null;
  prepaidRate: number | null;
  performanceHold: number | null;
  actualCost: number | null;
  projectedBalance: number | null;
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
  contractId: string | number | null;
  contractStatus: 'active' | 'suspended' | 'expired' | null;
  contractDate?: string | null;
  servicePackage: string | null;
  faceAuthPassed: boolean | null;
  faceAuthDate: string | null;
  authorizations: Array<{
    type: '医保数据' | '药店记录' | '体征数据' | '家医服务';
    status: 'granted' | 'partial' | 'denied' | null;
    note?: string | null;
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

// ── Mock data ──────────────────────────────────────────────────────────────

const MOCK_ENROLLEES: EnrolleeListItem[] = [
  {
    personaKey: 'li_mother',
    name: '王双控', gender: '女', age: 73,
    insuranceType: '城镇居民医保', insuranceIdMasked: '310***1953',
    teamName: '杨浦区张建国家医团队', doctorName: '张建国',
    tags: ['高血压', '糖尿病', '在管'],
    isLtcEligible: false,
    hgiScore: 58, hScore: 52, pScore: 41,
    riskLevel: 'R3', serviceStatus: '在管',
    lastActivityDate: '2026-03-10',
    populationCategory: 'L4·双慢病高危',
  },
  {
    personaKey: 'li_main',
    name: '李健', gender: '男', age: 45,
    insuranceType: '城镇职工医保', insuranceIdMasked: '310***1981',
    teamName: '大桥街道家医团队', doctorName: '陈医生',
    tags: ['健康人群'],
    isLtcEligible: false,
    hgiScore: 88, hScore: 85, pScore: 70,
    riskLevel: 'R0', serviceStatus: '在管',
    lastActivityDate: '2026-03-01',
    populationCategory: 'L0·健康人群',
  },
  {
    personaKey: 'li_father',
    name: '李长护', gender: '男', age: 76,
    insuranceType: '城镇职工医保', insuranceIdMasked: '310***1950',
    teamName: '和平里家医团队', doctorName: '张医生',
    tags: ['脑卒中后遗症', '中度失能', '长护在服'],
    isLtcEligible: true,
    hgiScore: 44, hScore: 38, pScore: 62,
    riskLevel: 'R3', serviceStatus: '在管',
    lastActivityDate: '2026-03-06',
    populationCategory: 'L5+S·失能+专病',
  },
  {
    personaKey: 'li_wife',
    name: '张安康', gender: '女', age: 42,
    insuranceType: '城镇职工医保', insuranceIdMasked: '310***1984',
    teamName: '大桥街道家医团队', doctorName: '陈医生',
    tags: ['健康人群'],
    isLtcEligible: false,
    hgiScore: 86, hScore: 84, pScore: 68,
    riskLevel: 'R0', serviceStatus: '在管',
    lastActivityDate: '2026-03-05',
    populationCategory: 'L0·健康人群',
  },
  {
    personaKey: 'li_child',
    name: '李小康', gender: '男', age: 10,
    insuranceType: '城镇居民医保', insuranceIdMasked: '310***2016',
    teamName: '儿科家医团队', doctorName: '陈医生',
    tags: ['健康人群'],
    isLtcEligible: false,
    hgiScore: 92, hScore: 95, pScore: 72,
    riskLevel: 'R0', serviceStatus: '在管',
    lastActivityDate: '2026-02-28',
    populationCategory: 'L0·儿童',
  },
];

// ── 王双控（li_mother）专属演示 mock ─────────────────────────────────────────
const MOCK_DETAIL_LI_MOTHER: EnrolleeDetail = {
  statusBar: {
    paymentStatus: 'clearable',
    serviceStatus: 'active',
    traceStatus: 'warning',
    regulatoryAlertCount: 2,
    dataQuality: 'yellow',
  },
  card: {
    personaKey: 'li_mother',
    name: '王双控', gender: '女', birthDate: '1955-09-18',
    idMasked: '310110***9***55',
    mpi: 'HGI-0004',
    insuranceRegion: `${cityConfig.cityName}市`, insuranceType: '城镇居民医保',
    address: '杨浦区控江路街道XX新村XX号',
    communityGrid: '控江路街道第2网格',
    medicalCommunity: '杨浦区医共体',
    primaryClinic: '控江路街道社区卫生服务中心',
    teamName: '杨浦区张建国家医团队', doctorName: '张建国',
    tags: ['高血压', '糖尿病', 'HTN', 'DM', 'R3', '在管'],
    riskLevel: 'R3',
    isLtcEligible: false,
    dataQuality: 'yellow',
    missingDataCount: 2,
    lastUpdatedAt: '2026-03-10 09:30',
  },
  hgi: {
    hgiScore: 58, hScore: 52, pScore: 41, riskLevel: 'R3',
    dataQuality: 'yellow', missingItems: 2,
    trend: [61, 57, 55, 58],
    trendLabels: ['11月', '12月', '1月', '3月'],
    topDrivers: [
      { rank: 1, description: 'HbA1c=9.2%，远超达标线7.0%（-16分）', impact: -16 },
      { rank: 2, description: '血压未达标：近期SBP 152/DBP 94（-12分）', impact: -12 },
      { rank: 3, description: '用药依从性评分4/8，近30天漏服7次（-8分）', impact: -8 },
    ],
  },
  journeyStages: [
    { id: 1, name: '基层首诊', eventCount: 4,  lastEventDate: '2026-03-10', hasAlert: false },
    { id: 2, name: '随访',     eventCount: 12, lastEventDate: '2026-03-10', hasAlert: false },
    { id: 3, name: '转诊',     eventCount: 1,  lastEventDate: '2026-03-05', hasAlert: false },
    { id: 4, name: '上级诊疗', eventCount: 3,  lastEventDate: '2026-03-07', hasAlert: true  },
    { id: 5, name: '回转购药', eventCount: 5,  lastEventDate: '2026-03-10', hasAlert: false },
    { id: 6, name: '结算',     eventCount: 2,  lastEventDate: '2026-03-10', hasAlert: false },
  ],
  journeyEvents: [
    // ── 最新：随访完成（2026-03-10，今日）
    { id: 'wdm-016', stageId: 2, stageName: '随访', eventDate: '2026-03-10',
      eventType: 'followup',
      summary: '家医张建国季度随访：血压152/94，HbA1c=9.2%，已下发运动处方+照护工单',
      responsible: '张建国', hasEvidence: true },
    // ── 血压/血糖测量上报（2026-03-10）
    { id: 'wdm-015', stageId: 5, stageName: '回转购药', eventDate: '2026-03-10',
      eventType: 'lab',
      summary: '参保人自测血压上报：SBP 148 / DBP 91 mmHg（居家自测，管控未达标）',
      responsible: '王双控（自测）', hasEvidence: true },
    { id: 'wdm-014', stageId: 5, stageName: '回转购药', eventDate: '2026-03-10',
      eventType: 'lab',
      summary: '参保人自测空腹血糖上报：8.6 mmol/L（超标，目标<7.0）',
      responsible: '王双控（自测）', hasEvidence: true },
    // ── 照护师血压测量（药师上门，2026-03-08）
    { id: 'wdm-013', stageId: 5, stageName: '回转购药', eventDate: '2026-03-08',
      eventType: 'exam',
      summary: '照护师上门血压测量：SBP 152 / DBP 94 mmHg（未达标 <140/90），已同步家医',
      institution: '控江路街道社区卫生服务中心', responsible: '王药师', hasEvidence: true },
    // ── 上级诊疗（2026-03-05~07）
    { id: 'wdm-012', stageId: 4, stageName: '上级诊疗', eventDate: '2026-03-07',
      eventType: 'discharge',
      summary: '出院小结：2型糖尿病+高血压联合管理，调整胰岛素方案，建议回社区随访',
      institution: '杨浦区中心医院', responsible: '内分泌科李医生',
      icdCode: 'E11', hasEvidence: true, linkedSettlement: 'SET-2026-WDM-001' },
    { id: 'wdm-011', stageId: 4, stageName: '上级诊疗', eventDate: '2026-03-06',
      eventType: 'lab',
      summary: '住院检验：HbA1c=9.2%，空腹血糖9.8，LDL=3.2，肾功能正常，尿微量白蛋白偏高',
      institution: '杨浦区中心医院', hasEvidence: true, ruleAlert: 'DM-RENAL-001命中' },
    { id: 'wdm-010', stageId: 4, stageName: '上级诊疗', eventDate: '2026-03-05',
      eventType: 'admission',
      summary: '入院：血糖控制欠佳收住内分泌科，调整降糖方案',
      institution: '杨浦区中心医院', responsible: '内分泌科李医生', hasEvidence: true },
    // ── 转诊（2026-03-03）
    { id: 'wdm-009', stageId: 3, stageName: '转诊', eventDate: '2026-03-03',
      eventType: 'referral',
      summary: '转诊申请：社区→杨浦区中心医院内分泌科，血糖控制不佳（HbA1c>9%）',
      institution: '控江路街道社区卫生服务中心', responsible: '张建国', hasEvidence: true },
    // ── 随访链（2025-12~2026-02）
    { id: 'wdm-008', stageId: 2, stageName: '随访', eventDate: '2026-02-20',
      eventType: 'followup',
      summary: 'AI随访电话：血糖自测频率<2次/周，依从性差，提醒复查HbA1c',
      responsible: 'AI随访', hasEvidence: true },
    { id: 'wdm-007', stageId: 2, stageName: '随访', eventDate: '2026-01-28',
      eventType: 'followup',
      summary: '季度随访：血压138/85（趋势好转），HbA1c检测缺失，触发Care Gap DM_HBA1C_Q3',
      responsible: '张建国', hasEvidence: true },
    { id: 'wdm-006', stageId: 2, stageName: '随访', eventDate: '2026-01-10',
      eventType: 'followup',
      summary: '糖尿病自我管理教育（DSME）：胰岛素注射部位轮换+低血糖处置技能培训',
      responsible: '张建国', hasEvidence: true },
    { id: 'wdm-005', stageId: 2, stageName: '随访', eventDate: '2025-12-20',
      eventType: 'followup',
      summary: '季度随访：血压152/96（未达标），Morisky用药依从=4分，触发Care Gap HTN_MED_ADHERENCE',
      responsible: '张建国', hasEvidence: true },
    // ── 处方/购药链（最近）
    { id: 'wdm-004', stageId: 5, stageName: '回转购药', eventDate: '2026-03-10',
      eventType: 'prescription',
      summary: '处方流转 RX-2026-WDM-002：调整胰岛素剂量+ARB降压药续方，审方PASS',
      responsible: '王药师', hasEvidence: true },
    { id: 'wdm-003', stageId: 5, stageName: '回转购药', eventDate: '2026-03-10',
      eventType: 'purchase',
      summary: 'H-SPD扫码取药：二甲双胍+苯磺酸氨氯地平+胰岛素（3个月用量）',
      institution: '控江路慢病药房', hasEvidence: true },
    // ── 基层首诊/建档
    { id: 'wdm-002', stageId: 1, stageName: '基层首诊', eventDate: '2025-11-05',
      eventType: 'archive',
      summary: '年度健康评估：HGI综合58分，人群分类L4·双慢病高危，制定慢病管理方案',
      institution: '控江路街道社区卫生服务中心', responsible: '张建国', hasEvidence: true },
    { id: 'wdm-001', stageId: 1, stageName: '基层首诊', eventDate: '2025-01-10',
      eventType: 'archive',
      summary: '慢病签约建档：高血压+2型糖尿病，首次HbA1c=8.4%，BP=160/98',
      institution: '控江路街道社区卫生服务中心', responsible: '张建国', hasEvidence: true },
    // ── 结算
    { id: 'wdm-settle', stageId: 6, stageName: '结算', eventDate: '2026-03-10',
      eventType: 'settlement',
      summary: '结算单 SET-2026-WDM-001·年度累计医疗费用 ¥6,820（医保统筹支付 ¥4,980）',
      hasEvidence: true, linkedSettlement: 'SET-2026-WDM-001' },
    { id: 'wdm-settle2', stageId: 6, stageName: '结算', eventDate: '2026-03-07',
      eventType: 'settlement',
      summary: '住院结算·杨浦区中心医院 SET-2026-WDM-002，住院3天，总费用¥4,200',
      hasEvidence: true, linkedSettlement: 'SET-2026-WDM-002' },
  ],
  tasks: [
    { id: 'WDM-T-001', priority: 'high',   title: 'HbA1c达标随访（DM_HBA1C_Q3 OVERDUE）',
      deadline: '2026-03-20', owner: '张建国', source: '规则',
      stageId: 2, stageName: '随访', status: 'pending' },
    { id: 'WDM-T-002', priority: 'high',   title: '血压达标复查（HTN_BP_CTRL OVERDUE）',
      deadline: '2026-03-22', owner: '张建国', source: '规则',
      stageId: 2, stageName: '随访', status: 'pending' },
    { id: 'WDM-T-003', priority: 'medium', title: '用药依从干预（Morisky<6分）',
      deadline: '2026-03-25', owner: '张建国', source: 'AI',
      stageId: 5, stageName: '回转购药', status: 'pending' },
    { id: 'WDM-T-004', priority: 'low',    title: '年度肾功+尿微量白蛋白复查',
      deadline: '2026-04-15', owner: 'AI随访', source: '规则',
      stageId: 2, stageName: '随访', status: 'pending' },
  ],
  budget: {
    annualBudget: 5200, prepaid: 4680, prepaidRate: 0.9,
    performanceHold: 520, actualCost: 6820, projectedBalance: -1640,
    deductionPoints: [
      { reason: 'HbA1c 未达标（DM_HBA1C_CTRL）', amount: -120 },
      { reason: '季度随访逾期×2（DM_HBA1C_Q3+HTN_BP_MEAS_Q3）', amount: -80 },
      { reason: '用药依从Care Gap未关闭', amount: -60 },
    ],
  },
  latestSettlement: {
    settlementId: 'SET-2026-WDM-001',
    totalCost: 6820, insurancePaid: 4980, commercialPaid: 0,
    selfPay: 1680, outOfPocket: 160,
    status: 'ok', createdAt: '2026-03-10',
    fundFlow: [
      { institution: '控江路街道社区卫生服务中心', amount: 380 },
      { institution: '杨浦区中心医院（住院）', amount: 4200 },
      { institution: '控江路慢病药房', amount: 1960 },
      { institution: '家医绩效（扣减后）', amount: 280 },
    ],
  },
  riskAlerts: [
    { alertId: 'WDM-ALT-001', ruleCode: 'DM-RENAL-001', level: 'warning',
      description: '尿微量白蛋白偏高，疑似糖尿病早期肾病，需随访跟进',
      onHold: false, slaDeadline: '2026-03-25 18:00',
      workOrderId: 'WO-2026-WDM-002' },
    { alertId: 'WDM-ALT-002', ruleCode: 'HTN-BP-CTRL', level: 'warning',
      description: '连续3次随访血压>145/90，Care Gap OVERDUE未关闭',
      onHold: false, slaDeadline: '2026-03-22 18:00',
      workOrderId: 'WO-2026-WDM-001' },
  ],
  auth: {
    contractId: 'CON-WDM-20250110', contractStatus: 'active',
    servicePackage: 'PKG-CHRONIC-DM-HTN',
    faceAuthPassed: true, faceAuthDate: '2025-01-10',
    authorizations: [
      { type: '医保数据', status: 'granted' },
      { type: '药店记录', status: 'granted' },
      { type: '体征数据', status: 'granted' },
      { type: '家医服务', status: 'granted' },
    ],
  },
};

// ── 通用 fallback mock（其他 persona 使用）────────────────────────────────────
const MOCK_DETAIL: EnrolleeDetail = {
  statusBar: {
    paymentStatus: 'clearable',
    serviceStatus: 'active',
    traceStatus: 'pass',
    regulatoryAlertCount: 0,
    dataQuality: 'yellow',
  },
  card: {
    personaKey: 'li_main',
    name: '李健', gender: '男', birthDate: '1988-06-15',
    idMasked: '310110***6***88',
    mpi: 'HGI-0001',
    insuranceRegion: `${cityConfig.cityName}市`, insuranceType: '城镇职工医保',
    address: '杨浦区大桥街道XX路XX号',
    communityGrid: '大桥街道第1网格',
    medicalCommunity: '杨浦区医共体',
    primaryClinic: '大桥街道社区卫生服务中心',
    teamName: '大桥街道家医团队', doctorName: '陈医生',
    tags: ['在管', 'R2'],
    riskLevel: 'R2',
    isLtcEligible: false,
    dataQuality: 'yellow',
    missingDataCount: 1,
    lastUpdatedAt: '2026-03-01 10:00',
  },
  hgi: {
    hgiScore: 78, hScore: 72, pScore: 58, riskLevel: 'R2',
    dataQuality: 'yellow', missingItems: 1,
    trend: [74, 76, 77, 78],
    trendLabels: ['11月', '12月', '1月', '2月'],
    topDrivers: [
      { rank: 1, description: '预防筛查未完成（腹部超声+肺部CT缺失）', impact: -8 },
      { rank: 2, description: '保障缺口·门诊自付比偏高', impact: -5 },
    ],
  },
  journeyStages: [
    { id: 1, name: '基层首诊', eventCount: 2, lastEventDate: '2026-03-01', hasAlert: false },
    { id: 2, name: '随访',     eventCount: 3, lastEventDate: '2026-02-15', hasAlert: false },
    { id: 6, name: '结算',     eventCount: 1, lastEventDate: '2026-02-20', hasAlert: false },
  ],
  journeyEvents: [
    { id: 'gen-003', stageId: 2, stageName: '随访', eventDate: '2026-02-15',
      eventType: 'followup', summary: '年度健康评估随访，预防筛查建议已下发',
      responsible: '陈医生', hasEvidence: true },
    { id: 'gen-002', stageId: 1, stageName: '基层首诊', eventDate: '2026-03-01',
      eventType: 'archive', summary: '年度体检建档，HGI综合78分',
      institution: '大桥街道社区卫生服务中心', responsible: '陈医生', hasEvidence: true },
    { id: 'gen-settle', stageId: 6, stageName: '结算', eventDate: '2026-02-20',
      eventType: 'settlement', summary: '门诊结算 SET-2026-GEN-001，总费用¥320',
      hasEvidence: true, linkedSettlement: 'SET-2026-GEN-001' },
  ],
  tasks: [
    { id: 'GEN-T-001', priority: 'medium', title: '腹部超声预约提醒',
      deadline: '2026-04-30', owner: 'AI随访', source: '规则',
      stageId: 2, stageName: '随访', status: 'pending' },
  ],
  budget: {
    annualBudget: 3000, prepaid: 2700, prepaidRate: 0.9,
    performanceHold: 300, actualCost: 320, projectedBalance: 2380,
    deductionPoints: [],
  },
  latestSettlement: {
    settlementId: 'SET-2026-GEN-001',
    totalCost: 320, insurancePaid: 256, commercialPaid: 0,
    selfPay: 64, outOfPocket: 0,
    status: 'ok', createdAt: '2026-02-20',
    fundFlow: [
      { institution: '大桥街道社区卫生服务中心', amount: 320 },
    ],
  },
  riskAlerts: [],
  auth: {
    contractId: 'CON-GEN-20260101', contractStatus: 'active',
    servicePackage: 'PKG-BASE-01',
    faceAuthPassed: true, faceAuthDate: '2026-01-01',
    authorizations: [
      { type: '医保数据', status: 'granted' },
      { type: '药店记录', status: 'granted' },
      { type: '体征数据', status: 'partial', note: '体征设备未绑定' },
      { type: '家医服务', status: 'granted' },
    ],
  },
};

export const getEnrolleesMock = (): EnrolleeListItem[] => MOCK_ENROLLEES;

// populationCategory 字段后端暂不返回，按 personaKey 补全
const POPULATION_CATEGORY_MAP: Record<string, string> = {
  li_mother: 'L4·双慢病高危',
  li_main:   'L1·健康人群',
  li_father: 'L5+S·失能+专病',
  li_child:  'L0·儿童',
  li_wife:   'L1·健康人群',
};

export const getEnrollees = (search?: string): Promise<EnrolleeListItem[]> =>
  getEnrolleesPage({ page: 1, size: 100 })
    .then(page => {
      const backendList = page.content ?? [];
      // 补全后端数据缺失的 populationCategory
      return (backendList ?? []).map(e => ({
        ...e,
        populationCategory: e.populationCategory || POPULATION_CATEGORY_MAP[e.personaKey] || '',
      }));
    });

export interface EnrolleeSummary {
  total: number;
  activeCount: number;
  highRiskCount: number;
  ltcCount: number;
}

export const getEnrolleesPage = (query: Pick<PaginationQuery, 'page' | 'size' | 'sort'> = {}): Promise<PageData<EnrolleeListItem>> =>
  adminRequest<PageData<EnrolleeListItem>>(`/admin/enrollees${buildQuery({
    page: query.page,
    size: query.size,
    sort: query.sort,
  })}`).then(page => ({
    ...page,
    content: (page.content ?? []).map(e => ({
      ...e,
      populationCategory: e.populationCategory || POPULATION_CATEGORY_MAP[e.personaKey] || '',
    })),
  }));

export const getEnrolleeSummary = (): Promise<EnrolleeSummary> =>
  adminRequest<EnrolleeSummary>('/admin/enrollees/summary');

export const getEnrolleeDetail = (key: string): Promise<EnrolleeDetail> => {
  return adminRequest<EnrolleeDetail>(`/admin/enrollees/${encodeURIComponent(key)}`);
};

// ─── Central Console Types ────────────────────────────────────────────────────

export interface CityProject {
  cityCode: string;
  cityName: string;
  province: string;
  status: 'online' | 'offline' | 'warning';
  lastSyncAt: string;
  enrolleeCount: number;
  serviceCompletionRate: number;
  contractValidRate: number;
  careGapCloseRate: number;
  followupCoverageRate: number;
  activeRate: number;
  ltcServiceCount: number;
  openWorkorders: number;
  criticalAlerts: number;
}

export interface CrossCityKpi {
  cityCode: string;
  cityName: string;
  contractValidRate: number;
  followupCoverageRate: number;
  careGapCloseRate: number;
  serviceCompletionRate: number;
  activeRate: number;
  trend: number[];
}

export interface OperationalSnapshot {
  cityCode: string;
  cityName: string;
  openWorkorders: number;
  workordersByType: { followup: number; referral: number; ltc: number; other: number };
  criticalAlerts: number;
  warningAlerts: number;
  /** closeRate uses decimal ratio (0.0–1.0), unlike CareGapSummary.closeRate which is integer % */
  careGapByType: Array<{ gapName: string; closeRate: number; overdueCount: number }>;
}

// ─── Central Mock Data ─────────────────────────────────────────────────────────

const MOCK_CITY_PROJECTS: CityProject[] = [
  {
    cityCode: 'SH', cityName: '上海市（杨浦区）', province: '上海',
    status: 'online', lastSyncAt: '2026-03-01 02:00',
    enrolleeCount: 1847, serviceCompletionRate: 0.896, contractValidRate: 0.88,
    careGapCloseRate: 0.723, followupCoverageRate: 0.81, activeRate: 0.64,
    ltcServiceCount: 1240, openWorkorders: 23, criticalAlerts: 3,
  },
  {
    cityCode: 'HZ', cityName: '杭州市', province: '浙江',
    status: 'online', lastSyncAt: '2026-03-01 02:05',
    enrolleeCount: 2134, serviceCompletionRate: 0.921, contractValidRate: 0.91,
    careGapCloseRate: 0.756, followupCoverageRate: 0.85, activeRate: 0.71,
    ltcServiceCount: 987, openWorkorders: 15, criticalAlerts: 1,
  },
  {
    cityCode: 'WH', cityName: '武汉市', province: '湖北',
    status: 'warning', lastSyncAt: '2026-02-28 02:00',
    enrolleeCount: 3201, serviceCompletionRate: 0.834, contractValidRate: 0.79,
    careGapCloseRate: 0.621, followupCoverageRate: 0.74, activeRate: 0.58,
    ltcServiceCount: 1560, openWorkorders: 47, criticalAlerts: 8,
  },
  {
    cityCode: 'YY', cityName: '益阳市', province: '湖南',
    status: 'offline', lastSyncAt: '2026-02-25 02:00',
    enrolleeCount: 892, serviceCompletionRate: 0.0, contractValidRate: 0.0,
    careGapCloseRate: 0.0, followupCoverageRate: 0.0, activeRate: 0.0,
    ltcServiceCount: 0, openWorkorders: 0, criticalAlerts: 0,
  },
];

const MOCK_CROSS_CITY_KPI: CrossCityKpi[] = MOCK_CITY_PROJECTS
  .filter(c => c.status !== 'offline')
  .map(c => ({
    cityCode: c.cityCode,
    cityName: c.cityName,
    contractValidRate: c.contractValidRate,
    followupCoverageRate: c.followupCoverageRate,
    careGapCloseRate: c.careGapCloseRate,
    serviceCompletionRate: c.serviceCompletionRate,
    activeRate: c.activeRate,
    trend: [0.87, 0.89, 0.88, 0.90, 0.89, 0.91, c.serviceCompletionRate],
  }));

const MOCK_OPERATIONAL_SNAPSHOTS: OperationalSnapshot[] = [
  {
    cityCode: 'SH', cityName: '上海市（杨浦区）',
    openWorkorders: 23,
    workordersByType: { followup: 12, referral: 5, ltc: 4, other: 2 },
    criticalAlerts: 3, warningAlerts: 11,
    careGapByType: [
      { gapName: '眼底筛查（糖尿病）', closeRate: 0.38, overdueCount: 47 },
      { gapName: 'HbA1c 检测', closeRate: 0.71, overdueCount: 18 },
      { gapName: '血压规律测量', closeRate: 0.84, overdueCount: 9 },
    ],
  },
  {
    cityCode: 'HZ', cityName: '杭州市',
    openWorkorders: 15,
    workordersByType: { followup: 8, referral: 3, ltc: 3, other: 1 },
    criticalAlerts: 1, warningAlerts: 6,
    careGapByType: [
      { gapName: '眼底筛查（糖尿病）', closeRate: 0.52, overdueCount: 31 },
      { gapName: 'HbA1c 检测', closeRate: 0.79, overdueCount: 12 },
      { gapName: '血压规律测量', closeRate: 0.91, overdueCount: 5 },
    ],
  },
  {
    cityCode: 'WH', cityName: '武汉市',
    openWorkorders: 47,
    workordersByType: { followup: 21, referral: 11, ltc: 9, other: 6 },
    criticalAlerts: 8, warningAlerts: 23,
    careGapByType: [
      { gapName: '眼底筛查（糖尿病）', closeRate: 0.29, overdueCount: 98 },
      { gapName: 'HbA1c 检测', closeRate: 0.54, overdueCount: 67 },
      { gapName: '血压规律测量', closeRate: 0.71, overdueCount: 31 },
    ],
  },
];

// ─── Central API Functions ────────────────────────────────────────────────────

export async function getCityProjects(): Promise<CityProject[]> {
  await new Promise(r => setTimeout(r, 300));
  return MOCK_CITY_PROJECTS;
}

export async function getCrossKpi(): Promise<CrossCityKpi[]> {
  await new Promise(r => setTimeout(r, 300));
  return MOCK_CROSS_CITY_KPI;
}

export async function getOperationalSnapshot(cityCode: string): Promise<OperationalSnapshot | undefined> {
  await new Promise(r => setTimeout(r, 200));
  return MOCK_OPERATIONAL_SNAPSHOTS.find(s => s.cityCode === cityCode);
}

// ─── CARE GAP Engine ─────────────────────────────────────────────────────────

export interface CareGapDef {
  id: number;
  gapCode: string;
  gapName: string;
  gapType: 'PROCESS' | 'SCREENING' | 'OUTCOME' | 'CLOSURE';
  diseaseCategory: 'HTN' | 'DM' | 'COMBO';
  scheduleMode: 'ROLLING' | 'CALENDAR' | 'EVENT_TRIGGERED';
  scheduleJson: string;
  eligibilityJson: string;
  closeConditionsJson: string;
  autoActionsJson: string;
  kpiContribution: number;
  thresholdProfileCode: string | null;
  enabled: boolean;
  version: number;
}

export interface CareGapThresholdProfile {
  id: number;
  profileCode: string;
  profileName: string;
  thresholdsJson: string;
}

export interface CareGapFieldMapping {
  id: number;
  fieldKey: string;
  sourceType: 'LIS' | 'FORM' | 'UPLOAD' | 'MANUAL';
  displayName: string;
  unit: string | null;
  description: string | null;
}

export interface CareGapEngineInstance {
  id: number;
  gapCode: string;
  gapName: string;
  personaKey: string;
  patientName: string;
  dueDate: string;
  anchorDate: string | null;
  status: 'DUE' | 'OVERDUE' | 'CLOSED' | 'EXEMPT' | 'WAIVED' | 'normal' | 'warning' | 'overdue' | 'closed';
  riskLevel: string;
  teamName: string | null;
  evidenceJson: string | null;
  exemptReason: string | null;
  closedConditionKey: string | null;
}

export interface CareGapEngineSummary {
  total: number;
  due: number;
  overdue: number;
  closedThisMonth: number;
  closeRate: number;
  byGapCode: Array<{
    gapCode: string;
    gapName: string;
    total: number;
    overdue: number;
    closed: number;
  }>;
}

// Mock fallback data
const MOCK_CAREGAP_DEFS: CareGapDef[] = [
  { id:1, gapCode:'HTN_BP_CTRL', gapName:'血压达标管理', gapType:'OUTCOME', diseaseCategory:'HTN',
    scheduleMode:'ROLLING', scheduleJson:'{"interval_days":90,"overdue_threshold_days":14}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"HTN"}]',
    closeConditionsJson:'[{"type":"THRESHOLD_MET","field":"last_bp_systolic","threshold_profile":"BP_CONTROL_DEFAULT"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_HTN"}]',
    kpiContribution:1.5, thresholdProfileCode:'BP_CONTROL_DEFAULT', enabled:true, version:1 },
  { id:2, gapCode:'HTN_BP_MEAS_Q3', gapName:'季度血压测量', gapType:'PROCESS', diseaseCategory:'HTN',
    scheduleMode:'ROLLING', scheduleJson:'{"interval_days":90,"overdue_threshold_days":14}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"HTN"}]',
    closeConditionsJson:'[{"type":"FORM_FIELD_PRESENT","field":"bp_sbp"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_HTN"}]',
    kpiContribution:1.0, thresholdProfileCode:null, enabled:true, version:1 },
  { id:3, gapCode:'HTN_RENAL_MONITOR', gapName:'肾功能监测', gapType:'SCREENING', diseaseCategory:'HTN',
    scheduleMode:'CALENDAR', scheduleJson:'{"calendar_period":"ANNUAL","overdue_threshold_days":30}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"age","op":"gte","value":40}]',
    closeConditionsJson:'[{"type":"LAB_RESULT_EXISTS","field":"creatinine"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_LAB_RENAL"}]',
    kpiContribution:0.8, thresholdProfileCode:null, enabled:true, version:1 },
  { id:4, gapCode:'DM_HBA1C_CTRL', gapName:'糖化血红蛋白达标', gapType:'OUTCOME', diseaseCategory:'DM',
    scheduleMode:'ROLLING', scheduleJson:'{"interval_days":90,"overdue_threshold_days":14}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"DM"}]',
    closeConditionsJson:'[{"type":"THRESHOLD_MET","field":"last_hba1c","threshold_profile":"DM_HBA1C_STANDARD"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_DM"}]',
    kpiContribution:1.5, thresholdProfileCode:'DM_HBA1C_STANDARD', enabled:true, version:1 },
  { id:5, gapCode:'DM_HBA1C_Q3', gapName:'季度糖化血红蛋白检测', gapType:'PROCESS', diseaseCategory:'DM',
    scheduleMode:'ROLLING', scheduleJson:'{"interval_days":90,"overdue_threshold_days":14}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"DM"}]',
    closeConditionsJson:'[{"type":"LAB_RESULT_EXISTS","field":"hba1c"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_LAB_HBA1C"}]',
    kpiContribution:1.2, thresholdProfileCode:'DM_HBA1C_STANDARD', enabled:true, version:1 },
  { id:6, gapCode:'DM_LIPID_ANNUAL', gapName:'年度血脂检测', gapType:'SCREENING', diseaseCategory:'DM',
    scheduleMode:'CALENDAR', scheduleJson:'{"calendar_period":"ANNUAL","overdue_threshold_days":30}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"DM"}]',
    closeConditionsJson:'[{"type":"LAB_RESULT_EXISTS","field":"ldl_cholesterol"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_LAB_LIPID"}]',
    kpiContribution:1.0, thresholdProfileCode:null, enabled:true, version:1 },
  { id:7, gapCode:'DM_FUNDUS_ANNUAL', gapName:'年度眼底检查', gapType:'SCREENING', diseaseCategory:'DM',
    scheduleMode:'CALENDAR', scheduleJson:'{"calendar_period":"ANNUAL","overdue_threshold_days":30}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"DM"},{"field":"dm_duration_years","op":"gte","value":1}]',
    closeConditionsJson:'[{"type":"DOC_UPLOADED","doc_type":"FUNDUS_EXAM"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_EXAM_FUNDUS"}]',
    kpiContribution:1.0, thresholdProfileCode:null, enabled:true, version:1 },
  { id:8, gapCode:'COMBO_FOLLOW_Q3', gapName:'季度综合随访（HTN+DM）', gapType:'PROCESS', diseaseCategory:'COMBO',
    scheduleMode:'ROLLING', scheduleJson:'{"interval_days":90,"overdue_threshold_days":14}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"diagnosis","op":"contains","value":"DM"}]',
    closeConditionsJson:'[{"type":"WORK_ORDER_DONE","work_order_type":"WO_FU_COMBO"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_COMBO"}]',
    kpiContribution:2.0, thresholdProfileCode:null, enabled:true, version:1 },
  // ── HTN 追加规则 ──────────────────────────────────────────────────────────
  { id:9,  gapCode:'HTN_MED_ADHERENCE', gapName:'降压药依从性评估', gapType:'PROCESS', diseaseCategory:'HTN',
    scheduleMode:'ROLLING', scheduleJson:'{"interval_days":90,"overdue_threshold_days":14}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"on_antihypertensive","op":"eq","value":true}]',
    closeConditionsJson:'[{"type":"FORM_FIELD_PRESENT","field":"med_adherence_score"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_HTN"}]',
    kpiContribution:0.8, thresholdProfileCode:null, enabled:true, version:1 },
  { id:10, gapCode:'HTN_CV_RISK_ANNUAL', gapName:'年度心血管风险评估', gapType:'SCREENING', diseaseCategory:'HTN',
    scheduleMode:'CALENDAR', scheduleJson:'{"calendar_period":"ANNUAL","overdue_threshold_days":30}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"age","op":"gte","value":40}]',
    closeConditionsJson:'[{"type":"FORM_FIELD_PRESENT","field":"cv_risk_score"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_ASSESS_CV"}]',
    kpiContribution:1.0, thresholdProfileCode:null, enabled:true, version:1 },
  { id:11, gapCode:'HTN_LIFESTYLE_Q6', gapName:'半年生活方式干预随访', gapType:'PROCESS', diseaseCategory:'HTN',
    scheduleMode:'ROLLING', scheduleJson:'{"interval_days":180,"overdue_threshold_days":21}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"HTN"}]',
    closeConditionsJson:'[{"type":"FORM_FIELD_PRESENT","field":"lifestyle_intervention_notes"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_EDU_HTN"}]',
    kpiContribution:0.6, thresholdProfileCode:null, enabled:true, version:1 },
  { id:12, gapCode:'HTN_ECG_ANNUAL', gapName:'年度心电图检查', gapType:'SCREENING', diseaseCategory:'HTN',
    scheduleMode:'CALENDAR', scheduleJson:'{"calendar_period":"ANNUAL","overdue_threshold_days":30}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"age","op":"gte","value":50}]',
    closeConditionsJson:'[{"type":"DOC_UPLOADED","doc_type":"ECG_REPORT"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_LAB_ECG"}]',
    kpiContribution:0.8, thresholdProfileCode:null, enabled:true, version:1 },
  { id:13, gapCode:'HTN_URINE_Q6', gapName:'半年尿蛋白检测', gapType:'SCREENING', diseaseCategory:'HTN',
    scheduleMode:'ROLLING', scheduleJson:'{"interval_days":180,"overdue_threshold_days":21}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"HTN"}]',
    closeConditionsJson:'[{"type":"LAB_RESULT_EXISTS","field":"urine_protein"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_LAB_URINE"}]',
    kpiContribution:0.8, thresholdProfileCode:null, enabled:true, version:1 },
  // ── DM 追加规则 ───────────────────────────────────────────────────────────
  { id:14, gapCode:'DM_BLOOD_GLUCOSE_SELF', gapName:'自我血糖监测指导', gapType:'PROCESS', diseaseCategory:'DM',
    scheduleMode:'ROLLING', scheduleJson:'{"interval_days":90,"overdue_threshold_days":14}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"DM"},{"field":"on_insulin","op":"eq","value":true}]',
    closeConditionsJson:'[{"type":"FORM_FIELD_PRESENT","field":"self_monitoring_guidance_done"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_EDU_DM"}]',
    kpiContribution:0.8, thresholdProfileCode:null, enabled:true, version:1 },
  { id:15, gapCode:'DM_FOOT_EXAM_ANNUAL', gapName:'年度足部检查', gapType:'SCREENING', diseaseCategory:'DM',
    scheduleMode:'CALENDAR', scheduleJson:'{"calendar_period":"ANNUAL","overdue_threshold_days":30}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"DM"},{"field":"dm_duration_years","op":"gte","value":3}]',
    closeConditionsJson:'[{"type":"DOC_UPLOADED","doc_type":"FOOT_EXAM_REPORT"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_EXAM_FOOT"}]',
    kpiContribution:1.0, thresholdProfileCode:null, enabled:true, version:1 },
  { id:16, gapCode:'DM_NEPHROPATHY_ANNUAL', gapName:'年度糖尿病肾病筛查', gapType:'SCREENING', diseaseCategory:'DM',
    scheduleMode:'CALENDAR', scheduleJson:'{"calendar_period":"ANNUAL","overdue_threshold_days":30}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"DM"}]',
    closeConditionsJson:'[{"type":"LAB_RESULT_EXISTS","field":"uacr"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_LAB_NEPHRO"}]',
    kpiContribution:1.0, thresholdProfileCode:null, enabled:true, version:1 },
  { id:17, gapCode:'DM_MED_ADHERENCE', gapName:'降糖药依从性评估', gapType:'PROCESS', diseaseCategory:'DM',
    scheduleMode:'ROLLING', scheduleJson:'{"interval_days":90,"overdue_threshold_days":14}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"DM"},{"field":"on_oral_hypoglycemic","op":"eq","value":true}]',
    closeConditionsJson:'[{"type":"FORM_FIELD_PRESENT","field":"dm_adherence_score"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_DM"}]',
    kpiContribution:0.8, thresholdProfileCode:null, enabled:true, version:1 },
  { id:18, gapCode:'DM_DIET_Q3', gapName:'季度营养与饮食评估', gapType:'PROCESS', diseaseCategory:'DM',
    scheduleMode:'ROLLING', scheduleJson:'{"interval_days":90,"overdue_threshold_days":14}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"DM"}]',
    closeConditionsJson:'[{"type":"FORM_FIELD_PRESENT","field":"diet_assessment_done"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_EDU_DM"}]',
    kpiContribution:0.6, thresholdProfileCode:null, enabled:false, version:1 },
  { id:19, gapCode:'DM_WEIGHT_MONITOR', gapName:'体重与BMI管理', gapType:'PROCESS', diseaseCategory:'DM',
    scheduleMode:'ROLLING', scheduleJson:'{"interval_days":90,"overdue_threshold_days":14}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"DM"},{"field":"bmi","op":"gte","value":25}]',
    closeConditionsJson:'[{"type":"FORM_FIELD_PRESENT","field":"weight_recorded"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_DM"}]',
    kpiContribution:0.5, thresholdProfileCode:null, enabled:true, version:1 },
  // ── COMBO 追加规则 ────────────────────────────────────────────────────────
  { id:20, gapCode:'COMBO_ANNUAL_REVIEW', gapName:'年度综合评估（HTN+DM）', gapType:'PROCESS', diseaseCategory:'COMBO',
    scheduleMode:'CALENDAR', scheduleJson:'{"calendar_period":"ANNUAL","overdue_threshold_days":30}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"diagnosis","op":"contains","value":"DM"}]',
    closeConditionsJson:'[{"type":"FORM_FIELD_PRESENT","field":"annual_review_done"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_COMBO"}]',
    kpiContribution:2.5, thresholdProfileCode:null, enabled:true, version:1 },
  { id:21, gapCode:'COMBO_RISK_STRATIFY_Q6', gapName:'半年风险分层更新（HTN+DM）', gapType:'PROCESS', diseaseCategory:'COMBO',
    scheduleMode:'ROLLING', scheduleJson:'{"interval_days":180,"overdue_threshold_days":21}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"diagnosis","op":"contains","value":"DM"}]',
    closeConditionsJson:'[{"type":"FORM_FIELD_PRESENT","field":"risk_stratification_updated"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"NOTIFY_DOCTOR","message":"风险分层需更新"}]',
    kpiContribution:1.2, thresholdProfileCode:null, enabled:true, version:1 },
  { id:22, gapCode:'COMBO_BP_HBA1C_DUAL', gapName:'血压+糖化双达标管理', gapType:'OUTCOME', diseaseCategory:'COMBO',
    scheduleMode:'ROLLING', scheduleJson:'{"interval_days":90,"overdue_threshold_days":14}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"diagnosis","op":"contains","value":"DM"}]',
    closeConditionsJson:'[{"type":"THRESHOLD_MET","field":"last_bp_systolic","threshold_profile":"BP_CONTROL_DEFAULT"},{"type":"THRESHOLD_MET","field":"last_hba1c","threshold_profile":"DM_HBA1C_STANDARD"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_COMBO"}]',
    kpiContribution:3.0, thresholdProfileCode:'BP_CONTROL_DEFAULT', enabled:true, version:2 },
  // ── CLOSURE 闭环型规则 ────────────────────────────────────────────────────
  { id:23, gapCode:'COMBO_CLOSURE_POST_REF', gapName:'转诊后回访闭环', gapType:'CLOSURE', diseaseCategory:'COMBO',
    scheduleMode:'EVENT_TRIGGERED', scheduleJson:'{"triggerEvent":"REFERRAL_CREATED","delayDays":7,"overdue_threshold_days":23}',
    eligibilityJson:'[{"field":"has_active_referral","op":"eq","value":true}]',
    closeConditionsJson:'[{"type":"FORM_FIELD_PRESENT","field":"post_referral_followup_done"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_COMBO"}]',
    kpiContribution:1.5, thresholdProfileCode:null, enabled:true, version:1 },
  { id:24, gapCode:'HTN_CLOSURE_EDU_FOLLOWUP', gapName:'血压教育回访闭环', gapType:'CLOSURE', diseaseCategory:'HTN',
    scheduleMode:'EVENT_TRIGGERED', scheduleJson:'{"triggerEvent":"EDUCATION_SESSION","delayDays":14,"overdue_threshold_days":21}',
    eligibilityJson:'[{"field":"has_recent_edu_session","op":"eq","value":true}]',
    closeConditionsJson:'[{"type":"FORM_FIELD_PRESENT","field":"edu_followup_assessment_done"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"NOTIFY_DOCTOR","message":"血压教育随访尚未完成，请跟进"}]',
    kpiContribution:0.8, thresholdProfileCode:null, enabled:true, version:1 },
];

const MOCK_CAREGAP_PROFILES: CareGapThresholdProfile[] = [
  { id:1, profileCode:'BP_CONTROL_DEFAULT', profileName:'血压控制-标准', thresholdsJson:'{"systolic_target":130,"diastolic_target":80}' },
  { id:2, profileCode:'BP_CONTROL_ELDERLY', profileName:'血压控制-老年（≥65岁）', thresholdsJson:'{"systolic_target":150,"diastolic_target":90}' },
  { id:3, profileCode:'DM_HBA1C_STANDARD',  profileName:'糖化血红蛋白-标准', thresholdsJson:'{"hba1c_target":7.0}' },
  { id:4, profileCode:'DM_HBA1C_ELDERLY',   profileName:'糖化血红蛋白-老年宽松', thresholdsJson:'{"hba1c_target":8.0}' },
];

const MOCK_CAREGAP_ENGINE_INSTANCES: CareGapEngineInstance[] = [
  // OVERDUE ──────────────────────────────────────────────────────────────────
  { id:1,  gapCode:'HTN_BP_CTRL',         gapName:'血压达标管理',           personaKey:'li_father', patientName:'李长护',
    dueDate:'2026-02-15', anchorDate:'2026-01-15', status:'OVERDUE', riskLevel:'R3',
    teamName:'和平里家医团队', evidenceJson:null, exemptReason:null, closedConditionKey:null },
  { id:2,  gapCode:'HTN_BP_MEAS_Q3',      gapName:'季度血压测量',           personaKey:'li_mother', patientName:'王双控',
    dueDate:'2026-02-28', anchorDate:'2025-11-30', status:'OVERDUE', riskLevel:'R2',
    teamName:'杨浦区张建国家医团队', evidenceJson:null, exemptReason:null, closedConditionKey:null },
  { id:3,  gapCode:'DM_HBA1C_CTRL',       gapName:'糖化血红蛋白达标',       personaKey:'li_father', patientName:'李长护',
    dueDate:'2026-02-20', anchorDate:'2025-11-20', status:'OVERDUE', riskLevel:'R3',
    teamName:'和平里家医团队', evidenceJson:null, exemptReason:null, closedConditionKey:null },
  { id:4,  gapCode:'DM_LIPID_ANNUAL',     gapName:'年度血脂检测',           personaKey:'li_father', patientName:'李长护',
    dueDate:'2025-12-31', anchorDate:'2024-12-31', status:'OVERDUE', riskLevel:'R2',
    teamName:'和平里家医团队', evidenceJson:null, exemptReason:null, closedConditionKey:null },
  { id:5,  gapCode:'COMBO_FOLLOW_Q3',     gapName:'季度综合随访（HTN+DM）', personaKey:'li_father', patientName:'李长护',
    dueDate:'2026-02-10', anchorDate:'2025-11-10', status:'OVERDUE', riskLevel:'R3',
    teamName:'和平里家医团队', evidenceJson:null, exemptReason:null, closedConditionKey:null },
  { id:6,  gapCode:'COMBO_ANNUAL_REVIEW', gapName:'年度综合评估（HTN+DM）', personaKey:'li_father', patientName:'李长护',
    dueDate:'2026-01-15', anchorDate:'2025-01-15', status:'OVERDUE', riskLevel:'R3',
    teamName:'和平里家医团队', evidenceJson:null, exemptReason:null, closedConditionKey:null },
  // DUE ──────────────────────────────────────────────────────────────────────
  { id:7,  gapCode:'DM_HBA1C_Q3',         gapName:'季度糖化血红蛋白检测',   personaKey:'li_father', patientName:'李长护',
    dueDate:'2026-03-30', anchorDate:'2025-12-31', status:'DUE', riskLevel:'R2',
    teamName:'和平里家医团队', evidenceJson:null, exemptReason:null, closedConditionKey:null },
  { id:8,  gapCode:'HTN_RENAL_MONITOR',   gapName:'肾功能监测',             personaKey:'li_main',   patientName:'李健',
    dueDate:'2026-06-01', anchorDate:'2025-06-01', status:'DUE', riskLevel:'R1',
    teamName:'控江路家医团队', evidenceJson:null, exemptReason:null, closedConditionKey:null },
  { id:9,  gapCode:'HTN_MED_ADHERENCE',   gapName:'降压药依从性评估',       personaKey:'li_mother', patientName:'王双控',
    dueDate:'2026-03-20', anchorDate:'2025-12-20', status:'DUE', riskLevel:'R2',
    teamName:'杨浦区张建国家医团队', evidenceJson:null, exemptReason:null, closedConditionKey:null },
  { id:17, gapCode:'DM_HBA1C_Q3',         gapName:'季度糖化血红蛋白检测',   personaKey:'li_mother', patientName:'王双控',
    dueDate:'2026-02-28', anchorDate:'2025-11-30', status:'OVERDUE', riskLevel:'R2',
    teamName:'杨浦区张建国家医团队', evidenceJson:null, exemptReason:null, closedConditionKey:null },
  { id:10, gapCode:'DM_BLOOD_GLUCOSE_SELF', gapName:'自我血糖监测指导',     personaKey:'li_father', patientName:'李长护',
    dueDate:'2026-03-25', anchorDate:'2025-12-25', status:'DUE', riskLevel:'R2',
    teamName:'和平里家医团队', evidenceJson:null, exemptReason:null, closedConditionKey:null },
  { id:11, gapCode:'DM_FOOT_EXAM_ANNUAL', gapName:'年度足部检查',           personaKey:'li_father', patientName:'李长护',
    dueDate:'2026-04-01', anchorDate:'2025-04-01', status:'DUE', riskLevel:'R1',
    teamName:'和平里家医团队', evidenceJson:null, exemptReason:null, closedConditionKey:null },
  { id:12, gapCode:'DM_WEIGHT_MONITOR',   gapName:'体重与BMI管理',          personaKey:'li_main',   patientName:'李健',
    dueDate:'2026-03-28', anchorDate:'2025-12-28', status:'DUE', riskLevel:'R1',
    teamName:'大桥街道家医团队', evidenceJson:null, exemptReason:null, closedConditionKey:null },
  // CLOSURE ─────────────────────────────────────────────────────────────────
  { id:20, gapCode:'COMBO_CLOSURE_POST_REF',      gapName:'转诊后回访闭环',   personaKey:'li_father', patientName:'李长护',
    dueDate:'2026-03-05', anchorDate:'2026-02-10', status:'OVERDUE', riskLevel:'R3',
    teamName:'和平里家医团队', evidenceJson:null, exemptReason:null, closedConditionKey:null },
  { id:21, gapCode:'HTN_CLOSURE_EDU_FOLLOWUP',    gapName:'血压教育回访闭环', personaKey:'li_mother', patientName:'王双控',
    dueDate:'2026-03-22', anchorDate:'2026-03-08', status:'DUE', riskLevel:'R2',
    teamName:'杨浦区张建国家医团队', evidenceJson:null, exemptReason:null, closedConditionKey:null },
  // CLOSED ───────────────────────────────────────────────────────────────────
  { id:13, gapCode:'HTN_BP_CTRL',         gapName:'血压达标管理',           personaKey:'li_mother', patientName:'王双控',
    dueDate:'2026-02-20', anchorDate:'2025-11-20', status:'CLOSED', riskLevel:'R1',
    teamName:'杨浦区张建国家医团队', evidenceJson:'{"closed_at":"2026-02-18","closed_by":"张建国","note":"血压已达标 128/82mmHg"}', exemptReason:null, closedConditionKey:'THRESHOLD_MET' },
  { id:14, gapCode:'HTN_CV_RISK_ANNUAL',  gapName:'年度心血管风险评估',     personaKey:'li_mother', patientName:'王双控',
    dueDate:'2026-01-31', anchorDate:'2025-01-31', status:'CLOSED', riskLevel:'R1',
    teamName:'杨浦区张建国家医团队', evidenceJson:'{"closed_at":"2026-01-20","closed_by":"张建国","note":"Framingham评分12%，中危"}', exemptReason:null, closedConditionKey:'FORM_FIELD_PRESENT' },
  { id:15, gapCode:'HTN_ECG_ANNUAL',      gapName:'年度心电图检查',         personaKey:'li_father', patientName:'李长护',
    dueDate:'2026-01-15', anchorDate:'2025-01-15', status:'CLOSED', riskLevel:'R2',
    teamName:'和平里家医团队', evidenceJson:'{"closed_at":"2026-01-10","closed_by":"张医生","note":"心电图正常窦性心律"}', exemptReason:null, closedConditionKey:'DOC_UPLOADED' },
  // EXEMPT ───────────────────────────────────────────────────────────────────
  { id:16, gapCode:'HTN_URINE_Q6',        gapName:'半年尿蛋白检测',         personaKey:'li_main',   patientName:'李健',
    dueDate:'2026-02-01', anchorDate:'2025-08-01', status:'EXEMPT', riskLevel:'R1',
    teamName:'大桥街道家医团队', evidenceJson:null, exemptReason:'患者已在三甲医院完成同项检查（2026-01-28）', closedConditionKey:null },
];

const MOCK_CAREGAP_ENGINE_SUMMARY: CareGapEngineSummary = {
  total:19, due:7, overdue:8, closedThisMonth:3, closeRate:18,
  byGapCode:[
    { gapCode:'HTN_BP_CTRL',          gapName:'血压达标管理',           total:2, overdue:1, closed:1 },
    { gapCode:'HTN_BP_MEAS_Q3',       gapName:'季度血压测量',           total:1, overdue:1, closed:0 },
    { gapCode:'HTN_MED_ADHERENCE',    gapName:'降压药依从性评估',       total:1, overdue:0, closed:0 },
    { gapCode:'HTN_RENAL_MONITOR',    gapName:'肾功能监测',             total:1, overdue:0, closed:0 },
    { gapCode:'HTN_CV_RISK_ANNUAL',   gapName:'年度心血管风险评估',     total:1, overdue:0, closed:1 },
    { gapCode:'HTN_ECG_ANNUAL',       gapName:'年度心电图检查',         total:1, overdue:0, closed:1 },
    { gapCode:'DM_HBA1C_CTRL',        gapName:'糖化血红蛋白达标',       total:1, overdue:1, closed:0 },
    { gapCode:'DM_HBA1C_Q3',          gapName:'季度糖化血红蛋白检测',   total:2, overdue:1, closed:0 },
    { gapCode:'DM_LIPID_ANNUAL',      gapName:'年度血脂检测',           total:1, overdue:1, closed:0 },
    { gapCode:'DM_BLOOD_GLUCOSE_SELF',gapName:'自我血糖监测指导',       total:1, overdue:0, closed:0 },
    { gapCode:'DM_FOOT_EXAM_ANNUAL',  gapName:'年度足部检查',           total:1, overdue:0, closed:0 },
    { gapCode:'DM_WEIGHT_MONITOR',    gapName:'体重与BMI管理',          total:1, overdue:0, closed:0 },
    { gapCode:'COMBO_FOLLOW_Q3',      gapName:'季度综合随访（HTN+DM）', total:1, overdue:1, closed:0 },
    { gapCode:'COMBO_ANNUAL_REVIEW',        gapName:'年度综合评估（HTN+DM）', total:1, overdue:1, closed:0 },
    { gapCode:'COMBO_CLOSURE_POST_REF',     gapName:'转诊后回访闭环',          total:1, overdue:1, closed:0 },
    { gapCode:'HTN_CLOSURE_EDU_FOLLOWUP',   gapName:'血压教育回访闭环',        total:1, overdue:0, closed:0 },
  ],
};

export async function getCareGapDefs(diseaseCategory?: string): Promise<CareGapDef[]> {
  const q = diseaseCategory ? `?diseaseCategory=${diseaseCategory}` : '';
  return adminRequest<CareGapDef[]>(`/admin/caregap/defs${q}`);
}

export async function getCareGapDef(gapCode: string): Promise<CareGapDef> {
  return adminRequest<CareGapDef>(`/admin/caregap/defs/${gapCode}`);
}

export async function updateCareGapDef(gapCode: string, dto: Partial<CareGapDef>): Promise<CareGapDef> {
  return adminRequest<CareGapDef>(`/admin/caregap/defs/${gapCode}`, {
    method: 'PUT', body: JSON.stringify(dto),
  });
}

export async function getCareGapProfiles(): Promise<CareGapThresholdProfile[]> {
  return adminRequest<CareGapThresholdProfile[]>('/admin/caregap/profiles');
}

export async function getCareGapFieldMappings(): Promise<CareGapFieldMapping[]> {
  return adminRequest<CareGapFieldMapping[]>('/admin/caregap/field-mappings');
}

export async function getCareGapEngineInstances(status?: string, gapCode?: string): Promise<CareGapEngineInstance[]> {
  const params = new URLSearchParams();
  if (status) params.append('status', status);
  if (gapCode) params.append('gapCode', gapCode);
  const q = params.toString() ? `?${params}` : '';
  // persona → 演示显示名映射(11 人双关名;统一从 personaDict 读)
  // 保留本地 fallback 表避免跨模块 import 污染;如需完整字典见 frontend/shared/personaDict.ts
  const PERSONA_DISPLAY: Record<string, string> = {
    li_main: '李健', li_wife: '张安康', li_child: '李小康',
    li_father: '李长护', li_mother: '王双控',
    bf01_zhou: '周压控', bf01_wu: '吴糖控', bf01_zhao: '赵冠心',
    liu_h3: '刘三高', chen_lipid: '陈一脂', zhao_ascvd: '赵四病',
  };
  const patch = (list: CareGapEngineInstance[]) =>
    list.map(i => PERSONA_DISPLAY[i.personaKey]
      ? { ...i, patientName: PERSONA_DISPLAY[i.personaKey] }
      : i);
  return adminRequest<CareGapEngineInstance[]>(`/admin/caregap/instances${q}`)
    .then(data => patch(data ?? []));
}

export async function getCareGapEngineSummary(): Promise<CareGapEngineSummary> {
  return adminRequest<CareGapEngineSummary>('/admin/caregap/summary');
}

export async function closeCareGapEngineInstance(id: number, note?: string): Promise<CareGapEngineInstance> {
  return adminRequest<CareGapEngineInstance>(`/admin/caregap/instances/${id}/close`, {
    method: 'POST', body: JSON.stringify({ note: note ?? '' }),
  });
}

export async function exemptCareGapEngineInstance(id: number, reason: string, operator?: string): Promise<CareGapEngineInstance> {
  return adminRequest<CareGapEngineInstance>(`/admin/caregap/instances/${id}/exempt`, {
    method: 'POST', body: JSON.stringify({ reason, operator: operator ?? 'admin' }),
  });
}

export async function addCareGapEvidence(id: number, type: string, url: string): Promise<CareGapEngineInstance> {
  return adminRequest<CareGapEngineInstance>(`/admin/caregap/instances/${id}/evidence`, {
    method: 'POST', body: JSON.stringify({ type, url }),
  });
}

export async function waiveCareGapEngineInstance(
  id: number,
  waiverType: string,
  reason: string,
  expiryDate?: string,
  operator?: string,
): Promise<CareGapEngineInstance> {
  return adminRequest<CareGapEngineInstance>(`/admin/caregap/instances/${id}/waiver`, {
    method: 'POST',
    body: JSON.stringify({
      waiverType,
      reason,
      expiryDate: expiryDate ?? '',
      operator: operator ?? 'admin',
    }),
  });
}

export async function checkCareGapOverdue(): Promise<{ transitioned: number }> {
  return adminRequest<{ transitioned: number }>('/admin/caregap/check-overdue', { method: 'POST' });
}

export async function autoCloseCareGapInstances(): Promise<{ closed: number }> {
  return adminRequest<{ closed: number }>('/admin/caregap/auto-close', { method: 'POST' });
}

export async function reEvaluateCareGapTriggers(): Promise<{ promoted: number }> {
  return adminRequest<{ promoted: number }>('/admin/caregap/re-evaluate-triggers', { method: 'POST' });
}

export async function triggerCareGapEvaluate(): Promise<{ created: number }> {
  return adminRequest<{ created: number }>('/admin/caregap/evaluate', { method: 'POST' });
}

// ─── 产品运营漏斗 ─────────────────────────────────────────────────────────────

export interface ProductFunnelData {
  period: string;
  exposureUV: number;
  behaviorUV: number;
  conversionUV: number;
  renewalUV: number;
  exposureToBehavior: number;    // 0-100（%）
  behaviorToConversion: number;  // 0-100（%）
  conversionToRenewal: number;   // 0-100（%）
  premiumRevenue: number;        // 元
  serviceRevenue: number;        // 元
  exposureChange: number;        // 环比变化%（可正可负）
  conversionChange: number;
  renewalChange: number;
}

export interface SourceAttribution {
  source: '任务达成' | 'AI助手推荐' | '直接访问' | '消息推送';
  exposureUV: number;
  conversionUV: number;
  conversionRate: number;        // 0-1
}

export interface TagConversionCell {
  tag: string;
  productCode: string;
  productName: string;
  conversionRate: number;        // 0-1
  sampleSize: number;
  change: number;                // 环比变化（百分点）
}

export interface FunnelResident {
  id: number;
  name: string;
  tags: string[];
  hgiScore: number;
  insuranceStatus: string;
  lastAction: string;
  lastActionTime: string;
}

export interface RevenueTrend {
  month: string;
  premiumRevenue: number;        // 万元
  serviceRevenue: number;        // 万元
}

// ─── 健康任务价值分析 ──────────────────────────────────────────────────────────

export interface TaskCompletionScatter {
  id: string;
  completionRate: number;        // 0-1
  upgradeRate: number;           // 0-1
  size: number;                  // 人数
  group: 'HTN' | 'DM' | 'COMBO';
  label: string;                 // 悬停显示文字
}

export interface TaskClaimsComparison {
  taskCode: string;
  taskName: string;
  completedClaimsRate: number;    // % 如 8.2
  notCompletedClaimsRate: number; // % 如 14.7
  reduction: number;              // 降幅百分点
  sampleCompleted: number;
  sampleNotCompleted: number;
}

export interface IncentiveCalculation {
  taskCode: string;
  taskName: string;
  baseClaimsCostPerPerson: number;
  savingsPerPerson: number;
  completedCount: number;
  totalAnnualSavings: number;
  participantPct: number;         // 0-1，默认 0.25
  doctorPct: number;              // 0-1，默认 0.50
  platformPct: number;            // 0-1，默认 0.25
}

export interface TaskCombinationEffect {
  combo: string;
  tasksDone: string[];
  reduction: number;              // %
  sampleSize: number;
}

// ─── Mock 数据 ────────────────────────────────────────────────────────────────

const MOCK_FUNNEL: ProductFunnelData = {
  period: '近30天', exposureUV: 12480, behaviorUV: 6240, conversionUV: 748,
  renewalUV: 312, exposureToBehavior: 50.0, behaviorToConversion: 12.0,
  conversionToRenewal: 41.7, premiumRevenue: 1248000, serviceRevenue: 89600,
  exposureChange: 8.3, conversionChange: -2.1, renewalChange: 15.4,
};

const MOCK_SOURCE_ATTRIBUTION: SourceAttribution[] = [
  { source: '任务达成',   exposureUV: 4820, conversionUV: 386, conversionRate: 0.080 },
  { source: 'AI助手推荐', exposureUV: 3640, conversionUV: 218, conversionRate: 0.060 },
  { source: '直接访问',   exposureUV: 2850, conversionUV: 102, conversionRate: 0.036 },
  { source: '消息推送',   exposureUV: 1170, conversionUV:  42, conversionRate: 0.036 },
];

const MOCK_TAG_CONVERSION: TagConversionCell[] = [
  { tag: '高风险R3',   productCode: 'A1', productName: '百万医疗险', conversionRate: 0.142, sampleSize: 312, change: 2.1 },
  { tag: '高风险R3',   productCode: 'A2', productName: '惠民保',    conversionRate: 0.089, sampleSize: 312, change: -0.5 },
  { tag: 'HTN慢病',   productCode: 'A1', productName: '百万医疗险', conversionRate: 0.118, sampleSize: 820, change: 1.3 },
  { tag: 'HTN慢病',   productCode: 'A2', productName: '惠民保',    conversionRate: 0.074, sampleSize: 820, change: 0.8 },
  { tag: 'DM慢病',    productCode: 'A1', productName: '百万医疗险', conversionRate: 0.132, sampleSize: 680, change: 3.2 },
  { tag: 'DM慢病',    productCode: 'A2', productName: '惠民保',    conversionRate: 0.095, sampleSize: 680, change: 1.1 },
  { tag: '老年65+',  productCode: 'A1', productName: '百万医疗险', conversionRate: 0.063, sampleSize: 450, change: -1.2 },
  { tag: '老年65+',  productCode: 'A2', productName: '惠民保',    conversionRate: 0.108, sampleSize: 450, change: 2.4 },
  { tag: '职工参保',  productCode: 'A3', productName: '新团险',    conversionRate: 0.186, sampleSize: 1240, change: 4.1 },
  { tag: '居民参保',  productCode: 'A2', productName: '惠民保',    conversionRate: 0.071, sampleSize: 980, change: 0.3 },
  { tag: '职工参保',  productCode: 'A1', productName: '百万医疗险', conversionRate: 0.098, sampleSize: 1240, change: 1.8 },
  { tag: '居民参保',  productCode: 'A1', productName: '百万医疗险', conversionRate: 0.052, sampleSize: 980, change: -0.6 },
];

const MOCK_REVENUE_TREND: RevenueTrend[] = [
  { month: '2025-09', premiumRevenue: 68.2, serviceRevenue: 5.1 },
  { month: '2025-10', premiumRevenue: 74.6, serviceRevenue: 6.3 },
  { month: '2025-11', premiumRevenue: 82.1, serviceRevenue: 7.2 },
  { month: '2025-12', premiumRevenue: 91.4, serviceRevenue: 7.8 },
  { month: '2026-01', premiumRevenue: 107.3, serviceRevenue: 8.4 },
  { month: '2026-02', premiumRevenue: 124.8, serviceRevenue: 8.96 },
];

const MOCK_FUNNEL_RESIDENTS: FunnelResident[] = [
  { id: 1, name: '王秀英', tags: ['HTN', 'R3'], hgiScore: 62, insuranceStatus: '待投保', lastAction: '查看百万医疗险详情', lastActionTime: '2026-03-01 14:32' },
  { id: 2, name: '李建国', tags: ['DM', 'R2'], hgiScore: 71, insuranceStatus: '已投保', lastAction: '完成保障评估', lastActionTime: '2026-03-01 11:18' },
  { id: 3, name: '张明', tags: ['高风险R3'], hgiScore: 48, insuranceStatus: '待投保', lastAction: '点击咨询加V', lastActionTime: '2026-02-28 16:45' },
  { id: 4, name: '陈美华', tags: ['职工参保'], hgiScore: 85, insuranceStatus: '已升级', lastAction: '购买服务包', lastActionTime: '2026-02-28 09:21' },
  { id: 5, name: '刘志远', tags: ['DM', 'HTN'], hgiScore: 55, insuranceStatus: '待投保', lastAction: '浏览惠民保权益', lastActionTime: '2026-02-27 20:10' },
];

const MOCK_SCATTER: TaskCompletionScatter[] = [
  { id: 's1',  completionRate: 0.92, upgradeRate: 0.38, size: 120, group: 'HTN', label: '完成率92% · HTN组 · 120人' },
  { id: 's2',  completionRate: 0.85, upgradeRate: 0.34, size: 98,  group: 'HTN', label: '完成率85% · HTN组 · 98人' },
  { id: 's3',  completionRate: 0.73, upgradeRate: 0.28, size: 156, group: 'HTN', label: '完成率73% · HTN组 · 156人' },
  { id: 's4',  completionRate: 0.61, upgradeRate: 0.21, size: 210, group: 'HTN', label: '完成率61% · HTN组 · 210人' },
  { id: 's5',  completionRate: 0.42, upgradeRate: 0.14, size: 180, group: 'HTN', label: '完成率42% · HTN组 · 180人' },
  { id: 's6',  completionRate: 0.28, upgradeRate: 0.09, size: 240, group: 'HTN', label: '完成率28% · HTN组 · 240人' },
  { id: 's7',  completionRate: 0.88, upgradeRate: 0.42, size: 95,  group: 'DM',  label: '完成率88% · DM组 · 95人' },
  { id: 's8',  completionRate: 0.76, upgradeRate: 0.35, size: 130, group: 'DM',  label: '完成率76% · DM组 · 130人' },
  { id: 's9',  completionRate: 0.58, upgradeRate: 0.24, size: 188, group: 'DM',  label: '完成率58% · DM组 · 188人' },
  { id: 's10', completionRate: 0.35, upgradeRate: 0.11, size: 220, group: 'DM',  label: '完成率35% · DM组 · 220人' },
  { id: 's11', completionRate: 0.90, upgradeRate: 0.45, size: 60,  group: 'COMBO', label: '完成率90% · COMBO组 · 60人' },
  { id: 's12', completionRate: 0.65, upgradeRate: 0.29, size: 88,  group: 'COMBO', label: '完成率65% · COMBO组 · 88人' },
  { id: 's13', completionRate: 0.40, upgradeRate: 0.16, size: 110, group: 'COMBO', label: '完成率40% · COMBO组 · 110人' },
];

const MOCK_CLAIMS_COMPARISON: TaskClaimsComparison[] = [
  { taskCode: 'BP_FOLLOWUP', taskName: '血压随访×4次/季',    completedClaimsRate: 8.2,  notCompletedClaimsRate: 14.7, reduction: 6.5, sampleCompleted: 820,  sampleNotCompleted: 640  },
  { taskCode: 'MED_ADHERE',  taskName: '用药依从性评估',      completedClaimsRate: 12.1, notCompletedClaimsRate: 19.3, reduction: 7.2, sampleCompleted: 1240, sampleNotCompleted: 890  },
  { taskCode: 'HBA1C_Q3',   taskName: 'HbA1c 季度检测',      completedClaimsRate: 10.4, notCompletedClaimsRate: 16.8, reduction: 6.4, sampleCompleted: 680,  sampleNotCompleted: 520  },
  { taskCode: 'FOOT_EXAM',  taskName: '足部检查年度',          completedClaimsRate: 9.3,  notCompletedClaimsRate: 13.2, reduction: 3.9, sampleCompleted: 540,  sampleNotCompleted: 430  },
  { taskCode: 'LIFESTYLE',  taskName: '生活方式干预宣教',      completedClaimsRate: 11.2, notCompletedClaimsRate: 15.8, reduction: 4.6, sampleCompleted: 920,  sampleNotCompleted: 710  },
  { taskCode: 'EYE_EXAM',   taskName: '眼底检查年度',          completedClaimsRate: 8.8,  notCompletedClaimsRate: 11.9, reduction: 3.1, sampleCompleted: 480,  sampleNotCompleted: 380  },
];

const MOCK_COMBINATION_EFFECTS: TaskCombinationEffect[] = [
  { combo: '血压随访 ✓ + 用药依从 ✓', tasksDone: ['BP_FOLLOWUP', 'MED_ADHERE'], reduction: 18.3, sampleSize: 612 },
  { combo: '血压随访 ✓ + 用药依从 ✗', tasksDone: ['BP_FOLLOWUP'],               reduction: 9.1,  sampleSize: 208 },
  { combo: '血压随访 ✗ + 用药依从 ✓', tasksDone: ['MED_ADHERE'],                reduction: 6.4,  sampleSize: 628 },
  { combo: '血压随访 ✗ + 用药依从 ✗', tasksDone: [],                             reduction: 0.0,  sampleSize: 432 },
  { combo: 'HbA1c ✓ + 足部检查 ✓',   tasksDone: ['HBA1C_Q3', 'FOOT_EXAM'],      reduction: 14.8, sampleSize: 380 },
  { combo: 'HbA1c ✓ + 足部检查 ✗',   tasksDone: ['HBA1C_Q3'],                   reduction: 7.2,  sampleSize: 300 },
  { combo: 'HbA1c ✗ + 足部检查 ✓',   tasksDone: ['FOOT_EXAM'],                  reduction: 5.1,  sampleSize: 160 },
];

// ─── API 函数 ─────────────────────────────────────────────────────────────────

export async function getProductFunnel(period?: string, product?: string, source?: string): Promise<AdminApiEnvelope<ProductFunnelData>> {
  const q = new URLSearchParams();
  if (period)  q.append('period', period);
  if (product) q.append('product', product);
  if (source)  q.append('source', source);
  const qs = q.toString() ? `?${q}` : '';
  return adminRequestEnvelope<ProductFunnelData>(`/admin/product-ops/funnel${qs}`);
}

export async function getSourceAttribution(period?: string, product?: string): Promise<AdminApiEnvelope<SourceAttribution[]>> {
  const q = new URLSearchParams();
  if (period)  q.append('period', period);
  if (product) q.append('product', product);
  const qs = q.toString() ? `?${q}` : '';
  return adminRequestEnvelope<SourceAttribution[]>(`/admin/product-ops/source-attribution${qs}`);
}

export async function getTagConversionMatrix(): Promise<AdminApiEnvelope<TagConversionCell[]>> {
  return adminRequestEnvelope<TagConversionCell[]>('/admin/product-ops/tag-matrix');
}

export async function getRevenueTrend(months?: number): Promise<AdminApiEnvelope<RevenueTrend[]>> {
  const qs = months ? `?months=${months}` : '';
  return adminRequestEnvelope<RevenueTrend[]>(`/admin/product-ops/revenue-trend${qs}`);
}

export async function getFunnelResidents(stage: string): Promise<FunnelResident[]> {
  return adminRequest<FunnelResident[]>(`/admin/product-ops/funnel-residents?stage=${stage}`);
}

export async function getTaskCompletionScatter(group?: string): Promise<AdminApiEnvelope<TaskCompletionScatter[]>> {
  const qs = group ? `?group=${group}` : '';
  return adminRequestEnvelope<TaskCompletionScatter[]>(`/admin/task-value/scatter${qs}`);
}

export async function getTaskClaimsComparison(group?: string): Promise<AdminApiEnvelope<TaskClaimsComparison[]>> {
  const qs = group ? `?group=${group}` : '';
  return adminRequestEnvelope<TaskClaimsComparison[]>(`/admin/task-value/claims-comparison${qs}`);
}

export async function getTaskCombinationEffects(): Promise<AdminApiEnvelope<TaskCombinationEffect[]>> {
  return adminRequestEnvelope<TaskCombinationEffect[]>('/admin/task-value/combination-effects');
}

// ─── Team Management ─────────────────────────────────────────────────────────

export interface PharmacistProfile {
  id?: number;
  pharmacistKey: string;
  name: string;
  phone?: string;
  organization: string;
  licenseNo?: string;
  specialty?: string;
  active: boolean;
}

export interface SupervisingDoctorProfile {
  id?: number;
  supervisorKey: string;
  name: string;
  phone?: string;
  hospital: string;
  department: string;
  title: string;
  consultDays?: string;
  active: boolean;
}

export interface CareWorkerProfile {
  id?: number;
  careWorkerKey: string;
  name: string;
  phone?: string;
  certification?: string;
  serviceArea?: string;
  specialSkills?: string;
  active: boolean;
}

export interface TeamComposition {
  id?: number;
  teamKey: string;
  teamName: string;
  leadDoctorKey: string;
  pharmacistKeys: string[];
  supervisorKeys: string[];
  careWorkerKeys: string[];
  coverageArea?: string;
  description?: string;
}

const MOCK_PHARMACISTS: PharmacistProfile[] = [
  { id: 1, pharmacistKey: 'ph_wang', name: '王药师', phone: '13800001001', organization: '华氏大药房（延吉路）', licenseNo: 'PH2023001', specialty: '慢病用药指导', active: true },
  { id: 2, pharmacistKey: 'ph_zhou', name: '周药师', phone: '13800001002', organization: '益药连锁（控江路）', licenseNo: 'PH2023002', specialty: '中西医结合用药', active: true },
  { id: 3, pharmacistKey: 'ph_chen', name: '陈药师', phone: '13800001003', organization: '华氏大药房（黄兴路）', licenseNo: 'PH2023003', specialty: '老年合理用药', active: false },
  { id: 4, pharmacistKey: 'ph_li',   name: '李药师', phone: '13900010004', organization: '国大药房（鞍山路）', active: true },
  { id: 5, pharmacistKey: 'ph_sun',  name: '孙药师', phone: '13900010005', organization: '上海第一医药（五角场）', active: true },
  { id: 6, pharmacistKey: 'ph_yang', name: '杨药师', phone: '13900010006', organization: '华氏大药房（四平路）', active: true },
];

const MOCK_SUPERVISORS: SupervisingDoctorProfile[] = [
  { id: 1, supervisorKey: 'sv_li',   name: '李主任', phone: '13900002001', hospital: '上海市第六人民医院', department: '心血管内科', title: '主任医师', consultDays: '周二、周四上午', active: true },
  { id: 2, supervisorKey: 'sv_zhang', name: '张教授', phone: '13900002002', hospital: '复旦大学附属华山医院', department: '内分泌科', title: '副主任医师', consultDays: '周三下午', active: true },
  { id: 3, supervisorKey: 'sv_chen', name: '陈教授', phone: '13900020003', hospital: '同济大学附属同济医院', department: '全科医学科', title: '主任医师', active: true },
  { id: 4, supervisorKey: 'sv_wang', name: '王主任', phone: '13900020004', hospital: '上海交通大学医学院附属仁济医院', department: '内科', title: '副主任医师', active: true },
];

const MOCK_CARE_WORKERS: CareWorkerProfile[] = [
  { id: 1, careWorkerKey: 'cw_chen',  name: '陈照护师', phone: '13700003001', certification: '初级护理员', serviceArea: '杨浦区', specialSkills: '失能老人日常照护', active: true },
  { id: 2, careWorkerKey: 'cw_liu',   name: '刘照护师', phone: '13700003002', certification: '中级护理员', serviceArea: '虹口区', specialSkills: '康复护理', active: true },
  { id: 3, careWorkerKey: 'cw_zhao',  name: '赵照护师', phone: '13700003003', certification: '初级护理员', serviceArea: '杨浦区', specialSkills: '慢病随访协助', active: true },
  { id: 4, careWorkerKey: 'cw_zhang', name: '张照护师', phone: '13900030004', certification: '中级护理员', serviceArea: '浦东新区', active: true },
  { id: 5, careWorkerKey: 'cw_wang',  name: '王照护师', phone: '13900030005', certification: '高级护理员', serviceArea: '杨浦区', active: true },
  { id: 6, careWorkerKey: 'cw_sun',   name: '孙照护师', phone: '13900030006', certification: '初级护理员', serviceArea: '虹口区', active: true },
];

const MOCK_TEAM_COMPOSITIONS: TeamComposition[] = [
  {
    id: 1, teamKey: 'team_001', teamName: '和平里家医团队',
    leadDoctorKey: 'doc_main',
    pharmacistKeys: ['ph_wang', 'ph_li', 'ph_sun'],
    supervisorKeys: ['sv_li', 'sv_zhang', 'sv_chen'],
    careWorkerKeys: ['cw_chen', 'cw_zhao', 'cw_wang'],
    coverageArea: '杨浦区和平里社区',
    description: '专注慢病管理（HTN/DM），服务居民约312人，本月完成随访工单68件',
  },
  {
    id: 2, teamKey: 'team_002', teamName: '控江路家医团队',
    leadDoctorKey: 'doc_002',
    pharmacistKeys: ['ph_zhou', 'ph_yang', 'ph_chen'],
    supervisorKeys: ['sv_li', 'sv_wang'],
    careWorkerKeys: ['cw_liu', 'cw_sun', 'cw_zhang'],
    coverageArea: '虹口区控江路社区',
    description: '老年综合管理与多病共管，服务居民约287人，高血压达标率81%',
  },
  {
    id: 3, teamKey: 'team_003', teamName: '大桥街道家医团队',
    leadDoctorKey: 'doc_003',
    pharmacistKeys: ['ph_li', 'ph_yang'],
    supervisorKeys: ['sv_zhang', 'sv_chen'],
    careWorkerKeys: ['cw_zhao', 'cw_wang', 'cw_sun'],
    coverageArea: '杨浦区大桥街道',
    description: '健康档案规范化管理与慢病随访，服务居民约265人，满意度评分4.3',
  },
];

export const getPharmacistsMock = (): PharmacistProfile[] => MOCK_PHARMACISTS;
export const getSupervisorsMock = (): SupervisingDoctorProfile[] => MOCK_SUPERVISORS;
export const getCareWorkersMock = (): CareWorkerProfile[] => MOCK_CARE_WORKERS;
export const getTeamCompositionsMock = (): TeamComposition[] => [...MOCK_TEAM_COMPOSITIONS];
export const getDoctorsMock = (): DoctorProfile[] => MOCK_DOCTORS;

export async function getPharmacists(): Promise<PharmacistProfile[]> {
  // 注：后端 /admin/team/pharmacists 字段与前端 PharmacistProfile 不完全兼容
  return adminRequest<any[]>('/admin/team/pharmacists')
    .then(d => normalizePharmacists(d ?? []));
}
export async function createPharmacist(data: Partial<PharmacistProfile>): Promise<PharmacistProfile> {
  return adminRequest<PharmacistProfile>('/admin/team/pharmacists', { method: 'POST', body: JSON.stringify(data) });
}
export async function updatePharmacist(id: number, data: Partial<PharmacistProfile>): Promise<PharmacistProfile> {
  return adminRequest<PharmacistProfile>(`/admin/team/pharmacists/${id}`, { method: 'PUT', body: JSON.stringify(data) });
}
export async function deletePharmacist(id: number): Promise<void> {
  return adminRequest<void>(`/admin/team/pharmacists/${id}`, { method: 'DELETE' });
}

export async function getSupervisors(): Promise<SupervisingDoctorProfile[]> {
  // 注：后端 /admin/team/supervisors 字段与前端 SupervisingDoctorProfile 不完全兼容
  return adminRequest<any[]>('/admin/team/supervisors')
    .then(d => normalizeSupervisors(d ?? []));
}
export async function createSupervisor(data: Partial<SupervisingDoctorProfile>): Promise<SupervisingDoctorProfile> {
  return adminRequest<SupervisingDoctorProfile>('/admin/team/supervisors', { method: 'POST', body: JSON.stringify(data) });
}
export async function updateSupervisor(id: number, data: Partial<SupervisingDoctorProfile>): Promise<SupervisingDoctorProfile> {
  return adminRequest<SupervisingDoctorProfile>(`/admin/team/supervisors/${id}`, { method: 'PUT', body: JSON.stringify(data) });
}
export async function deleteSupervisor(id: number): Promise<void> {
  return adminRequest<void>(`/admin/team/supervisors/${id}`, { method: 'DELETE' });
}

export async function getCareWorkers(): Promise<CareWorkerProfile[]> {
  // 注：后端 /admin/team/care-workers 字段与前端 CareWorkerProfile 不完全兼容
  return adminRequest<any[]>('/admin/team/care-workers')
    .then(list => (list ?? []).map(cw => ({
          id: cw.id,
          name: cw.name,
          phone: cw.phone ?? '',
          certification: [cw.certType, cw.certLevel].filter(Boolean).join(' · '),
          serviceArea: '',
          specialSkills: '',
          active: cw.status === 'active',
          careWorkerKey: `cw_${cw.id}`,
        })));
}
export async function createCareWorker(data: Partial<CareWorkerProfile>): Promise<CareWorkerProfile> {
  return adminRequest<CareWorkerProfile>('/admin/team/care-workers', { method: 'POST', body: JSON.stringify(data) });
}
export async function updateCareWorker(id: number, data: Partial<CareWorkerProfile>): Promise<CareWorkerProfile> {
  return adminRequest<CareWorkerProfile>(`/admin/team/care-workers/${id}`, { method: 'PUT', body: JSON.stringify(data) });
}
export async function deleteCareWorker(id: number): Promise<void> {
  return adminRequest<void>(`/admin/team/care-workers/${id}`, { method: 'DELETE' });
}

export async function getTeamCompositions(): Promise<TeamComposition[]> {
  // 注：后端 /admin/team/compositions 字段与前端 TeamComposition 不完全兼容
  return adminRequest<any[]>('/admin/team/compositions')
    .then(list => (list ?? []).map(tc => ({
          id: tc.id,
          teamKey: `team_${tc.id}`,
          teamName: tc.teamName ?? `团队${tc.id}`,
          leadDoctorKey: tc.doctorId ? `doc_${tc.doctorId}` : '',
          pharmacistKeys: tc.pharmacistId ? [`ph_${tc.pharmacistId}`] : [],
          supervisorKeys: tc.supervisorId ? [`sup_${tc.supervisorId}`] : [],
          careWorkerKeys: tc.careWorkerId ? [`cw_${tc.careWorkerId}`] : [],
          coverageArea: '',
          description: '',
        })));
}
export async function saveTeamComposition(data: Partial<TeamComposition>): Promise<TeamComposition> {
  const method = data.id ? 'PUT' : 'POST';
  const path   = data.id ? `/admin/team/compositions/${data.id}` : '/admin/team/compositions';
  return adminRequest<TeamComposition>(path, { method, body: JSON.stringify(data) }).catch(() => {
    if (data.id) {
      const idx = MOCK_TEAM_COMPOSITIONS.findIndex(t => t.id === data.id);
      if (idx >= 0) Object.assign(MOCK_TEAM_COMPOSITIONS[idx], data);
      return MOCK_TEAM_COMPOSITIONS[idx] as TeamComposition;
    } else {
      const newItem = { ...data, id: Date.now() } as TeamComposition;
      MOCK_TEAM_COMPOSITIONS.push(newItem);
      return newItem;
    }
  });
}
export async function deleteTeamComposition(id: number): Promise<void> {
  return adminRequest<void>(`/admin/team/compositions/${id}`, { method: 'DELETE' }).catch(() => {
    const idx = MOCK_TEAM_COMPOSITIONS.findIndex(t => t.id === id);
    if (idx >= 0) MOCK_TEAM_COMPOSITIONS.splice(idx, 1);
  });
}

// ─── Service Rules ──────────────────────────────────────────────────────────

export interface ServiceRule {
  id?: number;
  triggerScenario: string;
  triggerCondition: string | null;
  serviceName: string;
  serviceType: string;
  shortDesc: string | null;
  detailDesc: string | null;
  priceHint: string | null;
  linkUrl: string | null;
  internalPage: string | null;
  priority: number;
  active: boolean;
}

const MOCK_SERVICE_RULES: ServiceRule[] = [
  { id: 1, triggerScenario: '挂号预约', triggerCondition: null, serviceName: '专业陪诊服务', serviceType: 'paid_link', shortDesc: '三甲医院全程陪同，挂号取号、就诊陪护、取药送检一站式服务', detailDesc: null, priceHint: '¥298起', linkUrl: 'https://example.com/escort', internalPage: null, priority: 1, active: true },
  { id: 2, triggerScenario: '挂号预约', triggerCondition: null, serviceName: '就医绿色通道', serviceType: 'internal_page', shortDesc: '签约会员专属快速预约通道，优先安排专家号源', detailDesc: null, priceHint: '免费', linkUrl: null, internalPage: 'appointment', priority: 2, active: true },
  { id: 3, triggerScenario: '报告异常', triggerCondition: 'severity=high', serviceName: '专科医生在线咨询', serviceType: 'inquiry', shortDesc: '三甲专科医生15分钟内响应，解读异常指标', detailDesc: null, priceHint: '¥49/次', linkUrl: null, internalPage: null, priority: 1, active: true },
  { id: 4, triggerScenario: '慢病复查', triggerCondition: null, serviceName: '复查提醒与预约', serviceType: 'free', shortDesc: '根据慢病管理计划自动提醒复查时间，一键预约', detailDesc: null, priceHint: '免费', linkUrl: null, internalPage: null, priority: 1, active: true },
];

export async function getServiceRules(): Promise<ServiceRule[]> {
  return adminRequest<ServiceRule[]>('/admin/service-rules');
}

export async function saveServiceRule(data: Partial<ServiceRule>): Promise<ServiceRule> {
  const method = data.id ? 'PUT' : 'POST';
  const path = data.id ? `/admin/service-rules/${data.id}` : '/admin/service-rules';
  return adminRequest<ServiceRule>(path, { method, body: JSON.stringify(data) }).catch(() => {
    if (data.id) {
      const idx = MOCK_SERVICE_RULES.findIndex(r => r.id === data.id);
      if (idx >= 0) Object.assign(MOCK_SERVICE_RULES[idx], data);
      return MOCK_SERVICE_RULES[idx] as ServiceRule;
    } else {
      const newItem = { ...data, id: Date.now() } as ServiceRule;
      MOCK_SERVICE_RULES.push(newItem);
      return newItem;
    }
  });
}

export async function toggleServiceRule(id: number): Promise<void> {
  return adminRequest<void>(`/admin/service-rules/${id}/toggle`, { method: 'PATCH' }).catch(() => {
    const rule = MOCK_SERVICE_RULES.find(r => r.id === id);
    if (rule) rule.active = !rule.active;
  });
}

export async function deleteServiceRule(id: number): Promise<void> {
  return adminRequest<void>(`/admin/service-rules/${id}`, { method: 'DELETE' }).catch(() => {
    const idx = MOCK_SERVICE_RULES.findIndex(r => r.id === id);
    if (idx >= 0) MOCK_SERVICE_RULES.splice(idx, 1);
  });
}

// ─── 预约管理（增强版）Types & API ────────────────────────────────────────────

export type AppointmentType = 'OUTPATIENT' | 'REFERRAL' | 'FOLLOWUP' | 'CHECKUP';
export type AppointmentStatusEx = 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';

export interface AppointmentEnriched {
  id: number;
  appointmentNo: string;
  personaKey: string;
  patientName: string;
  appointmentType: AppointmentType;
  appointmentTypeName: string;
  hospitalName: string;
  department: string;
  appointmentDate: string;
  appointmentTime: string;
  status: AppointmentStatusEx;
  teamName: string | null;
  doctorName: string | null;
  linkedCareGapId: number | null;
  linkedCareGapCode: string | null;
  linkedCareGapName: string | null;
  resultJson: string | null;
  cancelReason: string | null;
  createdAt: string;
}

export interface AppointmentResultDto {
  findings: string;
  bp_systolic?: number;
  bp_diastolic?: number;
  hba1c?: number;
  ldl?: number;
  docUploaded?: boolean;
  closeLinkedCareGap: boolean;
}

const MOCK_APPOINTMENTS_ENRICHED: AppointmentEnriched[] = [
  // ── OUTPATIENT 挂号预约 ───────────────────────────────────────────────────
  { id:101, appointmentNo:'YPU-20260220-031', personaKey:'li_father', patientName:'李长护', appointmentType:'OUTPATIENT', appointmentTypeName:'挂号预约', hospitalName:'上海市杨浦区中医医院', department:'慢病门诊', appointmentDate:'2026-02-20', appointmentTime:'09:00', status:'COMPLETED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:'{"findings":"血压158/96，调整用药方案","bp_systolic":158,"bp_diastolic":96,"closeLinkedCareGap":false}', cancelReason:null, createdAt:'2026-02-18' },
  { id:102, appointmentNo:'YPU-20260225-044', personaKey:'li_mother', patientName:'李阿姨', appointmentType:'OUTPATIENT', appointmentTypeName:'挂号预约', hospitalName:'杨浦区中心医院', department:'心血管内科', appointmentDate:'2026-02-25', appointmentTime:'10:30', status:'COMPLETED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:'{"findings":"心电图正常，血压控制稳定","closeLinkedCareGap":false}', cancelReason:null, createdAt:'2026-02-22' },
  { id:103, appointmentNo:'YPU-20260303-012', personaKey:'li_main', patientName:'李健', appointmentType:'OUTPATIENT', appointmentTypeName:'挂号预约', hospitalName:'上海市杨浦区中医医院', department:'全科', appointmentDate:'2026-03-03', appointmentTime:'14:00', status:'CONFIRMED', teamName:'大桥街道家医团队', doctorName:'陈医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:null, cancelReason:null, createdAt:'2026-03-01' },
  { id:104, appointmentNo:'YPU-20260308-021', personaKey:'li_father', patientName:'李长护', appointmentType:'OUTPATIENT', appointmentTypeName:'挂号预约', hospitalName:'杨浦区中心医院', department:'内分泌科', appointmentDate:'2026-03-08', appointmentTime:'09:30', status:'CONFIRMED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:null, cancelReason:null, createdAt:'2026-03-02' },
  { id:105, appointmentNo:'YPU-20260228-018', personaKey:'li_mother', patientName:'李阿姨', appointmentType:'OUTPATIENT', appointmentTypeName:'挂号预约', hospitalName:'上海市杨浦区中医医院', department:'慢病门诊', appointmentDate:'2026-02-28', appointmentTime:'10:00', status:'NO_SHOW', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:null, cancelReason:null, createdAt:'2026-02-25' },
  // ── REFERRAL 专科转诊 ─────────────────────────────────────────────────────
  { id:201, appointmentNo:'YPU-20260218-055', personaKey:'li_father', patientName:'李长护', appointmentType:'REFERRAL', appointmentTypeName:'专科转诊', hospitalName:'上海市第六人民医院', department:'肾内科', appointmentDate:'2026-02-18', appointmentTime:'13:30', status:'COMPLETED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:'{"findings":"肾功能轻度受损，建议每3月复查creatinine","docUploaded":true,"closeLinkedCareGap":false}', cancelReason:null, createdAt:'2026-02-15' },
  { id:202, appointmentNo:'YPU-20260307-033', personaKey:'li_father', patientName:'李长护', appointmentType:'REFERRAL', appointmentTypeName:'专科转诊', hospitalName:'复旦大学附属华山医院', department:'内分泌科', appointmentDate:'2026-03-07', appointmentTime:'08:30', status:'CONFIRMED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:null, cancelReason:null, createdAt:'2026-03-01' },
  { id:203, appointmentNo:'YPU-20260315-041', personaKey:'li_mother', patientName:'李阿姨', appointmentType:'REFERRAL', appointmentTypeName:'专科转诊', hospitalName:'上海市第六人民医院', department:'心血管内科', appointmentDate:'2026-03-15', appointmentTime:'10:00', status:'CONFIRMED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:null, cancelReason:null, createdAt:'2026-03-05' },
  { id:204, appointmentNo:'YPU-20260222-062', personaKey:'li_main', patientName:'李健', appointmentType:'REFERRAL', appointmentTypeName:'专科转诊', hospitalName:'杨浦区中心医院', department:'泌尿外科', appointmentDate:'2026-02-22', appointmentTime:'14:30', status:'CANCELLED', teamName:'大桥街道家医团队', doctorName:'陈医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:null, cancelReason:'患者主动取消，自行就诊', createdAt:'2026-02-18' },
  { id:205, appointmentNo:'YPU-20260320-071', personaKey:'li_father', patientName:'李长护', appointmentType:'REFERRAL', appointmentTypeName:'专科转诊', hospitalName:'上海市第六人民医院', department:'眼科', appointmentDate:'2026-03-20', appointmentTime:'09:00', status:'CONFIRMED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:11, linkedCareGapCode:'DM_FOOT_EXAM_ANNUAL', linkedCareGapName:'年度足部检查', resultJson:null, cancelReason:null, createdAt:'2026-03-10' },
  // ── FOLLOWUP 季度随访 ─────────────────────────────────────────────────────
  { id:301, appointmentNo:'YPU-20260221-008', personaKey:'li_father', patientName:'李长护', appointmentType:'FOLLOWUP', appointmentTypeName:'季度随访', hospitalName:'和平里社区卫生服务中心', department:'家医随访室', appointmentDate:'2026-02-21', appointmentTime:'09:00', status:'COMPLETED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:2, linkedCareGapCode:'HTN_BP_MEAS_Q3', linkedCareGapName:'季度血压测量', resultJson:'{"bp_systolic":138,"bp_diastolic":84,"findings":"血压较上次改善，继续现有方案","closeLinkedCareGap":true}', cancelReason:null, createdAt:'2026-02-19' },
  { id:302, appointmentNo:'YPU-20260226-017', personaKey:'li_father', patientName:'李长护', appointmentType:'FOLLOWUP', appointmentTypeName:'季度随访', hospitalName:'和平里社区卫生服务中心', department:'家医随访室', appointmentDate:'2026-02-26', appointmentTime:'10:00', status:'COMPLETED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:7, linkedCareGapCode:'DM_HBA1C_Q3', linkedCareGapName:'季度糖化血红蛋白检测', resultJson:'{"hba1c":7.4,"findings":"糖化略高，加强饮食管理","closeLinkedCareGap":true}', cancelReason:null, createdAt:'2026-02-24' },
  { id:303, appointmentNo:'YPU-20260310-022', personaKey:'li_mother', patientName:'李阿姨', appointmentType:'FOLLOWUP', appointmentTypeName:'季度随访', hospitalName:'和平里社区卫生服务中心', department:'家医随访室', appointmentDate:'2026-03-10', appointmentTime:'09:30', status:'CONFIRMED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:9, linkedCareGapCode:'HTN_MED_ADHERENCE', linkedCareGapName:'降压药依从性评估', resultJson:null, cancelReason:null, createdAt:'2026-03-05' },
  { id:304, appointmentNo:'YPU-20260318-036', personaKey:'li_main', patientName:'李健', appointmentType:'FOLLOWUP', appointmentTypeName:'季度随访', hospitalName:'大桥街道社区卫生服务中心', department:'家医随访室', appointmentDate:'2026-03-18', appointmentTime:'14:00', status:'CONFIRMED', teamName:'大桥街道家医团队', doctorName:'陈医生', linkedCareGapId:8, linkedCareGapCode:'HTN_RENAL_MONITOR', linkedCareGapName:'肾功能监测', resultJson:null, cancelReason:null, createdAt:'2026-03-08' },
  { id:305, appointmentNo:'YPU-20260224-009', personaKey:'li_mother', patientName:'李阿姨', appointmentType:'FOLLOWUP', appointmentTypeName:'季度随访', hospitalName:'和平里社区卫生服务中心', department:'家医随访室', appointmentDate:'2026-02-24', appointmentTime:'10:00', status:'NO_SHOW', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:null, cancelReason:null, createdAt:'2026-02-21' },
  { id:306, appointmentNo:'YPU-20260325-044', personaKey:'li_father', patientName:'李长护', appointmentType:'FOLLOWUP', appointmentTypeName:'季度随访', hospitalName:'和平里社区卫生服务中心', department:'家医随访室', appointmentDate:'2026-03-25', appointmentTime:'09:00', status:'CONFIRMED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:10, linkedCareGapCode:'DM_BLOOD_GLUCOSE_SELF', linkedCareGapName:'自我血糖监测指导', resultJson:null, cancelReason:null, createdAt:'2026-03-15' },
  // ── CHECKUP 年度体检 ──────────────────────────────────────────────────────
  { id:401, appointmentNo:'YPU-20260119-004', personaKey:'li_main', patientName:'李健', appointmentType:'CHECKUP', appointmentTypeName:'年度体检', hospitalName:'杨浦区中心医院', department:'体检中心', appointmentDate:'2026-01-19', appointmentTime:'08:00', status:'COMPLETED', teamName:'大桥街道家医团队', doctorName:'陈医生', linkedCareGapId:14, linkedCareGapCode:'HTN_CV_RISK_ANNUAL', linkedCareGapName:'年度心血管风险评估', resultJson:'{"findings":"年度体检完成，心血管风险中危，建议控制血压","ldl":3.1,"docUploaded":true,"closeLinkedCareGap":true}', cancelReason:null, createdAt:'2026-01-10' },
  { id:402, appointmentNo:'YPU-20260128-011', personaKey:'li_father', patientName:'李长护', appointmentType:'CHECKUP', appointmentTypeName:'年度体检', hospitalName:'杨浦区中心医院', department:'体检中心', appointmentDate:'2026-01-28', appointmentTime:'08:00', status:'COMPLETED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:4, linkedCareGapCode:'DM_LIPID_ANNUAL', linkedCareGapName:'年度血脂检测', resultJson:'{"findings":"血脂偏高，LDL 4.2，建议他汀类药物","ldl":4.2,"docUploaded":true,"closeLinkedCareGap":true}', cancelReason:null, createdAt:'2026-01-20' },
  { id:403, appointmentNo:'YPU-20260412-018', personaKey:'li_mother', patientName:'李阿姨', appointmentType:'CHECKUP', appointmentTypeName:'年度体检', hospitalName:'杨浦区中心医院', department:'体检中心', appointmentDate:'2026-04-12', appointmentTime:'08:00', status:'CONFIRMED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:null, cancelReason:null, createdAt:'2026-03-20' },
  { id:404, appointmentNo:'YPU-20260315-029', personaKey:'li_main', patientName:'李健', appointmentType:'CHECKUP', appointmentTypeName:'年度体检', hospitalName:'上海市杨浦区中医医院', department:'体检中心', appointmentDate:'2026-03-15', appointmentTime:'08:30', status:'CANCELLED', teamName:'大桥街道家医团队', doctorName:'陈医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:null, cancelReason:'体检中心预约已满，改期至4月', createdAt:'2026-03-05' },
  { id:405, appointmentNo:'YPU-20260320-037', personaKey:'li_father', patientName:'李长护', appointmentType:'CHECKUP', appointmentTypeName:'年度体检', hospitalName:'杨浦区中心医院', department:'体检中心', appointmentDate:'2026-03-20', appointmentTime:'08:00', status:'CONFIRMED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:15, linkedCareGapCode:'HTN_ECG_ANNUAL', linkedCareGapName:'年度心电图检查', resultJson:null, cancelReason:null, createdAt:'2026-03-10' },
  { id:406, appointmentNo:'YPU-20260405-052', personaKey:'li_main', patientName:'李健', appointmentType:'CHECKUP', appointmentTypeName:'年度体检', hospitalName:'杨浦区中心医院', department:'体检中心', appointmentDate:'2026-04-05', appointmentTime:'08:00', status:'CONFIRMED', teamName:'大桥街道家医团队', doctorName:'陈医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:null, cancelReason:null, createdAt:'2026-03-25' },
];

export async function getAppointmentsEnriched(): Promise<AppointmentEnriched[]> {
  const page = await getAppointmentsEnrichedPage({ page: 1, size: 100 });
  return page.content ?? [];
}

export interface AppointmentSummary {
  total: number;
  confirmedCount: number;
  completedCount: number;
  cancelledCount: number;
  dateRange: string;
}

export async function getAppointmentsEnrichedPage(
  query: Pick<PaginationQuery, 'page' | 'size' | 'dateRange' | 'sort'> = {},
): Promise<PageData<AppointmentEnriched>> {
  return adminRequest<PageData<AppointmentEnriched>>(`/admin/appointments${buildQuery({
    page: query.page,
    size: query.size,
    dateRange: query.dateRange,
    sort: query.sort,
  })}`);
}

export async function getAppointmentSummary(dateRange = '30d'): Promise<AppointmentSummary> {
  return adminRequest<AppointmentSummary>(`/admin/appointments/summary${buildQuery({ dateRange })}`);
}

export async function updateAppointmentResult(id: number, dto: AppointmentResultDto): Promise<void> {
  return adminRequest<void>(`/admin/appointments/${id}/result`, {
    method: 'POST', body: JSON.stringify(dto),
  }).catch(() => { /* optimistic update handled by caller */ });
}

// ═══════════════════════════════════════════════════════════════════════════════
// DISEASE MANAGEMENT ENGINE — Types & Mock Data
// 15 disease rulebooks: HTN / DM / CHD / COPD / STROKE / HEALTHY_ADULT / CHILDREN / DEM / HF / FX / CKD / SMI / LUNG / CRC / GC
// ═══════════════════════════════════════════════════════════════════════════════

export type DiseaseCode =
  | 'HTN_G3_comp'
  | 'DM_comp'
  | 'CHD_PCI_post'
  | 'COPD'
  | 'STROKE_rehab'
  | 'HEALTHY_ADULT'
  | 'CHILDREN'
  | 'DEM'
  | 'HF'
  | 'FX'
  | 'CKD'
  | 'SMI'
  | 'LUNG'
  | 'CRC'
  | 'GC';

export type PopulationTier = 'QUEUE' | 'HIGH_RISK';

export interface IdentificationCondition {
  source: string;
  field: string;
  op: 'contains' | 'contains_any' | 'equals' | 'gte' | 'lte' | 'in' | 'in_value_set' | 'exists';
  value?: string | number | string[];
  value_set?: string;
  min_count_12m?: number;
  within_days?: number;
  label?: string;
}

export interface IdentificationRule {
  any_of?: IdentificationCondition[];
  all_of?: IdentificationCondition[];
}

export interface DiseaseQueueRule {
  code: string;
  name: string;
  diseaseCode: DiseaseCode;
  tier: PopulationTier;
  identificationRules: IdentificationRule;
  targetCount: number;
  currentCount: number;
  enrolledCount: number;
  parentAudienceTag?: string;  // 关联的 AudienceTag.value（标签库入口识别层）
}

export interface MilestoneStep {
  stepId: string;
  taskCode: string;
  taskName: string;
  evidenceCode: string;
  deadlineDays: number;
  reminderDays: number[];
}

export interface MilestoneTemplate {
  milestoneId: string;
  name: string;
  diseaseCode: DiseaseCode;
  steps: MilestoneStep[];
  timeWindowDays: number;
  escalationPolicy: string;
}

export interface EvidenceRule {
  code: string;
  name: string;
  diseaseCode: DiseaseCode;
  sourceType: 'INSURANCE_DB' | 'PLATFORM_DB';
  sourceTable: string;
  sourceField: string;
  matchType: 'ICD' | 'KEYWORD' | 'RANGE' | 'COUNT' | 'EXISTS';
  matchValue: string;
  timeWindowDays: number;
}

export interface BenefitItem {
  code: string;
  name: string;
  tier: 'LOW' | 'MED' | 'HIGH';
  category: string;
  diseaseCode?: string;
  value: number;
  unit: string;
  validDays: number;
}

export interface RewardStrategy {
  code: string;
  name: string;
  milestoneId: string;
  stepId: string;
  populationTier: PopulationTier;
  benefitCodes: string[];
  totalCapValue: number;
}

export interface BenefitMatrix {
  populationTag: string;
  milestoneId: string;
  stepId: string;
  rewardStrategyCode: string;
  priority: number;
}

export interface DiseaseRulebook {
  diseaseCode: DiseaseCode;
  diseaseName: string;
  diseaseNameEn: string;
  color: string;
  queueRules: DiseaseQueueRule[];
  milestones: MilestoneTemplate[];
  evidenceRules: EvidenceRule[];
  benefitItems: BenefitItem[];
  rewardStrategies: RewardStrategy[];
  benefitMatrix: BenefitMatrix[];
}

// ─── Mock Data ───────────────────────────────────────────────────────────────

const MOCK_DISEASE_RULEBOOKS: DiseaseRulebook[] = [

  // ══════════════════════════════════════════════════════════
  // 1. HTN_G3_comp — 高血压3级+并发症
  // ══════════════════════════════════════════════════════════
  {
    diseaseCode: 'HTN_G3_comp',
    diseaseName: '高血压3级（含并发症）',
    diseaseNameEn: 'Hypertension Grade 3 with Complications',
    color: 'red',
    queueRules: [
      {
        code: 'HN_HTN_G3_COMP_QUEUE',
        name: '门慢特-高血压3级队列',
        diseaseCode: 'HTN_G3_comp',
        tier: 'QUEUE',
        identificationRules: {
          any_of: [
            { source: 'mdcs_fund_list_opsp_trt_d', field: 'OPSP_DISE_NAME', op: 'contains', value: '高血压3级', label: '门慢特病种名称包含"高血压3级"' },
            { source: 'setl_diag_list_d', field: 'DIAG_CODE', op: 'in', value: ['I10', 'I11', 'I12', 'I13'], min_count_12m: 2, label: '近12个月高血压诊断(I10-I13)≥2次' },
          ],
        },
        targetCount: 1200,
        currentCount: 1080,
        enrolledCount: 960,
        parentAudienceTag: 'V01_hypertension',
      },
      {
        code: 'HN_HTN_G3_HIGH_RISK',
        name: '高血压高危子队列',
        diseaseCode: 'HTN_G3_comp',
        tier: 'HIGH_RISK',
        identificationRules: {
          all_of: [
            { source: 'mdcs_fund_list_opsp_trt_d', field: 'OPSP_DISE_NAME', op: 'contains', value: '高血压3级', label: '已入门慢特高血压3级队列' },
            { source: 'setl_detl_d', field: 'HOSP_LVL', op: 'exists', within_days: 180, label: '近180天有住院记录（高血压相关并发症）' },
          ],
        },
        targetCount: 320,
        currentCount: 298,
        enrolledCount: 268,
        parentAudienceTag: 'V01_hypertension',
      },
    ],
    milestones: [
      {
        milestoneId: 'MS_HTN_01',
        name: '入组与首次评估',
        diseaseCode: 'HTN_G3_comp',
        timeWindowDays: 7,
        escalationPolicy: '7天未完成转人工随访',
        steps: [
          { stepId: 'HTN_S01', taskCode: 'T_HTN_001', taskName: '完成首次评估问卷/用药清单确认', evidenceCode: 'EV_HTN_BASE_ASSESS', deadlineDays: 7, reminderDays: [1, 3, 7] },
          { stepId: 'HTN_S02', taskCode: 'T_HTN_002', taskName: '7天家庭血压测量（≥5天有效记录）', evidenceCode: 'EV_HTN_BP_7D', deadlineDays: 7, reminderDays: [1, 2, 3, 4, 5, 6, 7] },
        ],
      },
      {
        milestoneId: 'MS_HTN_02',
        name: '30天随访与用药连续性',
        diseaseCode: 'HTN_G3_comp',
        timeWindowDays: 30,
        escalationPolicy: '30天未完成推送挂号协助',
        steps: [
          { stepId: 'HTN_S03', taskCode: 'T_HTN_003', taskName: '30天内完成1次随访/问诊（含线上）', evidenceCode: 'EV_HTN_FOLLOWUP_30D', deadlineDays: 30, reminderDays: [7, 14, 21] },
          { stepId: 'HTN_S04', taskCode: 'T_HTN_004', taskName: '30天内出现降压药购药/处方结算记录', evidenceCode: 'EV_HTN_DRUG_30D', deadlineDays: 30, reminderDays: [1, 7, 14, 21] },
        ],
      },
      {
        milestoneId: 'MS_HTN_03',
        name: '90天关键检查补齐',
        diseaseCode: 'HTN_G3_comp',
        timeWindowDays: 90,
        escalationPolicy: '超期触发Care Gap告警',
        steps: [
          { stepId: 'HTN_S05', taskCode: 'T_HTN_005', taskName: '90天内完成肾功能/电解质/血脂检查', evidenceCode: 'EV_HTN_LAB_90D', deadlineDays: 90, reminderDays: [14, 30, 60] },
          { stepId: 'HTN_S06', taskCode: 'T_HTN_006', taskName: '90天内完成心电图检查', evidenceCode: 'EV_HTN_ECG_90D', deadlineDays: 90, reminderDays: [14, 30, 60] },
        ],
      },
    ],
    evidenceRules: [
      { code: 'EV_HTN_BASE_ASSESS', name: '首次评估问卷完成', diseaseCode: 'HTN_G3_comp', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'HTN_ONBOARD', timeWindowDays: 7 },
      { code: 'EV_HTN_BP_7D', name: '7天家庭血压记录≥5条', diseaseCode: 'HTN_G3_comp', sourceType: 'PLATFORM_DB', sourceTable: 'vital_measurements', sourceField: 'measurement_type', matchType: 'COUNT', matchValue: 'BP|count>=5|days=7', timeWindowDays: 7 },
      { code: 'EV_HTN_FOLLOWUP_30D', name: '30天内随访/问诊记录', diseaseCode: 'HTN_G3_comp', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|ONLINE_CONSULT', timeWindowDays: 30 },
      { code: 'EV_HTN_DRUG_30D', name: '30天降压药购药记录', diseaseCode: 'HTN_G3_comp', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'MED_LIST_CODG', matchType: 'KEYWORD', matchValue: '降压药目录集合', timeWindowDays: 30 },
      { code: 'EV_HTN_LAB_90D', name: '90天肾功能/血脂检查', diseaseCode: 'HTN_G3_comp', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '肾功能|电解质|血脂', timeWindowDays: 90 },
      { code: 'EV_HTN_ECG_90D', name: '90天心电图检查', diseaseCode: 'HTN_G3_comp', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '心电图', timeWindowDays: 90 },
    ],
    benefitItems: [
      { code: 'BEN_ONLINE_CONSULT_1', name: '在线问诊 1次', tier: 'LOW', category: '健康咨询', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_PHARM_COUPON_20', name: '购药券 20元', tier: 'MED', category: '购药券', value: 20, unit: '元', validDays: 30 },
      { code: 'BEN_REPORT_INTERPRET_1', name: '检验报告解读 1次', tier: 'LOW', category: '健康咨询', value: 1, unit: '次', validDays: 14 },
      { code: 'BEN_APPT_ASSIST_1', name: '复诊/挂号协助 1次', tier: 'MED', category: '挂号协助', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_ACCOMPANY_1', name: '陪诊服务 1次', tier: 'HIGH', category: '陪诊', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_LIFE_COUPON_10', name: '生活券 10元', tier: 'LOW', category: '生活券', value: 10, unit: '元', validDays: 14 },
    ],
    rewardStrategies: [
      { code: 'RP_HTN_S01_STD', name: '首次评估完成-标准', milestoneId: 'MS_HTN_01', stepId: 'HTN_S01', populationTier: 'QUEUE', benefitCodes: ['BEN_ONLINE_CONSULT_1'], totalCapValue: 0 },
      { code: 'RP_HTN_S01_HR', name: '首次评估完成-高危', milestoneId: 'MS_HTN_01', stepId: 'HTN_S01', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_ONLINE_CONSULT_1', 'BEN_APPT_ASSIST_1'], totalCapValue: 0 },
      { code: 'RP_HTN_S02_STD', name: '7天血压记录-标准', milestoneId: 'MS_HTN_01', stepId: 'HTN_S02', populationTier: 'QUEUE', benefitCodes: ['BEN_LIFE_COUPON_10'], totalCapValue: 10 },
      { code: 'RP_HTN_S02_HR', name: '7天血压记录-高危', milestoneId: 'MS_HTN_01', stepId: 'HTN_S02', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_LIFE_COUPON_10', 'BEN_ONLINE_CONSULT_1'], totalCapValue: 10 },
      { code: 'RP_HTN_S03_STD', name: '30天随访完成-标准', milestoneId: 'MS_HTN_02', stepId: 'HTN_S03', populationTier: 'QUEUE', benefitCodes: ['BEN_PHARM_COUPON_20'], totalCapValue: 20 },
      { code: 'RP_HTN_S03_HR', name: '30天随访完成-高危', milestoneId: 'MS_HTN_02', stepId: 'HTN_S03', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_PHARM_COUPON_20', 'BEN_APPT_ASSIST_1'], totalCapValue: 20 },
      { code: 'RP_HTN_S04_STD', name: '续药记录-标准', milestoneId: 'MS_HTN_02', stepId: 'HTN_S04', populationTier: 'QUEUE', benefitCodes: ['BEN_LIFE_COUPON_10'], totalCapValue: 10 },
      { code: 'RP_HTN_S04_HR', name: '续药记录-高危', milestoneId: 'MS_HTN_02', stepId: 'HTN_S04', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_PHARM_COUPON_20'], totalCapValue: 20 },
      { code: 'RP_HTN_S05_STD', name: '90天检查包-标准', milestoneId: 'MS_HTN_03', stepId: 'HTN_S05', populationTier: 'QUEUE', benefitCodes: ['BEN_REPORT_INTERPRET_1'], totalCapValue: 0 },
      { code: 'RP_HTN_S05_HR', name: '90天检查包-高危', milestoneId: 'MS_HTN_03', stepId: 'HTN_S05', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_REPORT_INTERPRET_1', 'BEN_PHARM_COUPON_20'], totalCapValue: 20 },
      { code: 'RP_HTN_S06_STD', name: '心电图完成-标准', milestoneId: 'MS_HTN_03', stepId: 'HTN_S06', populationTier: 'QUEUE', benefitCodes: ['BEN_LIFE_COUPON_10'], totalCapValue: 10 },
      { code: 'RP_HTN_S06_HR', name: '心电图完成-高危', milestoneId: 'MS_HTN_03', stepId: 'HTN_S06', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_ACCOMPANY_1'], totalCapValue: 0 },
    ],
    benefitMatrix: [
      { populationTag: 'HN_HTN_G3_COMP_QUEUE', milestoneId: 'MS_HTN_01', stepId: 'HTN_S01', rewardStrategyCode: 'RP_HTN_S01_STD', priority: 1 },
      { populationTag: 'HN_HTN_G3_HIGH_RISK', milestoneId: 'MS_HTN_01', stepId: 'HTN_S01', rewardStrategyCode: 'RP_HTN_S01_HR', priority: 1 },
      { populationTag: 'HN_HTN_G3_COMP_QUEUE', milestoneId: 'MS_HTN_01', stepId: 'HTN_S02', rewardStrategyCode: 'RP_HTN_S02_STD', priority: 1 },
      { populationTag: 'HN_HTN_G3_HIGH_RISK', milestoneId: 'MS_HTN_01', stepId: 'HTN_S02', rewardStrategyCode: 'RP_HTN_S02_HR', priority: 1 },
      { populationTag: 'HN_HTN_G3_COMP_QUEUE', milestoneId: 'MS_HTN_02', stepId: 'HTN_S03', rewardStrategyCode: 'RP_HTN_S03_STD', priority: 1 },
      { populationTag: 'HN_HTN_G3_HIGH_RISK', milestoneId: 'MS_HTN_02', stepId: 'HTN_S03', rewardStrategyCode: 'RP_HTN_S03_HR', priority: 1 },
      { populationTag: 'HN_HTN_G3_COMP_QUEUE', milestoneId: 'MS_HTN_02', stepId: 'HTN_S04', rewardStrategyCode: 'RP_HTN_S04_STD', priority: 1 },
      { populationTag: 'HN_HTN_G3_HIGH_RISK', milestoneId: 'MS_HTN_02', stepId: 'HTN_S04', rewardStrategyCode: 'RP_HTN_S04_HR', priority: 1 },
      { populationTag: 'HN_HTN_G3_COMP_QUEUE', milestoneId: 'MS_HTN_03', stepId: 'HTN_S05', rewardStrategyCode: 'RP_HTN_S05_STD', priority: 1 },
      { populationTag: 'HN_HTN_G3_HIGH_RISK', milestoneId: 'MS_HTN_03', stepId: 'HTN_S05', rewardStrategyCode: 'RP_HTN_S05_HR', priority: 1 },
      { populationTag: 'HN_HTN_G3_COMP_QUEUE', milestoneId: 'MS_HTN_03', stepId: 'HTN_S06', rewardStrategyCode: 'RP_HTN_S06_STD', priority: 1 },
      { populationTag: 'HN_HTN_G3_HIGH_RISK', milestoneId: 'MS_HTN_03', stepId: 'HTN_S06', rewardStrategyCode: 'RP_HTN_S06_HR', priority: 1 },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // 2. DM_comp — 糖尿病（含并发症）
  // ══════════════════════════════════════════════════════════
  {
    diseaseCode: 'DM_comp',
    diseaseName: '糖尿病（含并发症）',
    diseaseNameEn: 'Diabetes Mellitus with Complications',
    color: 'orange',
    queueRules: [
      {
        code: 'HN_DM_COMP_QUEUE',
        name: '门慢特-糖尿病队列',
        diseaseCode: 'DM_comp',
        tier: 'QUEUE',
        identificationRules: {
          any_of: [
            { source: 'mdcs_fund_list_opsp_trt_d', field: 'OPSP_DISE_NAME', op: 'contains', value: '糖尿病', label: '门慢特病种名称包含"糖尿病"' },
            { source: 'setl_diag_list_d', field: 'DIAG_CODE', op: 'in', value: ['E10', 'E11', 'E12', 'E13', 'E14'], min_count_12m: 2, label: '近12个月糖尿病诊断(E10-E14)≥2次' },
          ],
        },
        targetCount: 980,
        currentCount: 856,
        enrolledCount: 780,
        parentAudienceTag: 'V02_diabetes',
      },
      {
        code: 'HN_DM_HIGH_RISK',
        name: '糖尿病高危子队列',
        diseaseCode: 'DM_comp',
        tier: 'HIGH_RISK',
        identificationRules: {
          all_of: [
            { source: 'mdcs_fund_list_opsp_trt_d', field: 'OPSP_DISE_NAME', op: 'contains', value: '糖尿病', label: '已入糖尿病队列' },
            { source: 'setl_diag_list_d', field: 'DIAG_CODE', op: 'in', value: ['E10.2', 'E11.2', 'E10.4', 'E11.4'], label: '伴有肾病/视网膜病等并发症诊断' },
          ],
        },
        targetCount: 240,
        currentCount: 218,
        enrolledCount: 196,
        parentAudienceTag: 'V02_diabetes',
      },
    ],
    milestones: [
      {
        milestoneId: 'MS_DM_01',
        name: '入组与首次评估',
        diseaseCode: 'DM_comp',
        timeWindowDays: 7,
        escalationPolicy: '7天未完成转人工随访',
        steps: [
          { stepId: 'DM_S01', taskCode: 'T_DM_001', taskName: '完成糖尿病首次评估（并发症/用药/血糖监测方式）', evidenceCode: 'EV_DM_BASE_ASSESS', deadlineDays: 7, reminderDays: [1, 3, 7] },
          { stepId: 'DM_S02', taskCode: 'T_DM_002', taskName: '7天血糖记录打卡（≥5天）或完成教育课程', evidenceCode: 'EV_DM_BG_7D', deadlineDays: 7, reminderDays: [1, 2, 3, 4, 5, 6, 7] },
        ],
      },
      {
        milestoneId: 'MS_DM_02',
        name: '90天用药与随访',
        diseaseCode: 'DM_comp',
        timeWindowDays: 90,
        escalationPolicy: '30天未随访推送挂号协助；90天未完成升级高危',
        steps: [
          { stepId: 'DM_S03', taskCode: 'T_DM_003', taskName: '30天内完成1次随访/问诊', evidenceCode: 'EV_DM_FOLLOWUP_30D', deadlineDays: 30, reminderDays: [7, 14, 21] },
          { stepId: 'DM_S04', taskCode: 'T_DM_004', taskName: '30天内出现降糖药/胰岛素购药记录', evidenceCode: 'EV_DM_DRUG_30D', deadlineDays: 30, reminderDays: [1, 7, 14, 21] },
        ],
      },
      {
        milestoneId: 'MS_DM_03',
        name: '180天关键检查补齐',
        diseaseCode: 'DM_comp',
        timeWindowDays: 180,
        escalationPolicy: '超期触发Care Gap告警并推送陪诊（高危）',
        steps: [
          { stepId: 'DM_S05', taskCode: 'T_DM_005', taskName: '180天内完成糖化血红蛋白检查', evidenceCode: 'EV_DM_HBA1C_180D', deadlineDays: 180, reminderDays: [30, 60, 120] },
          { stepId: 'DM_S06', taskCode: 'T_DM_006', taskName: '180天内完成肾功能+尿白蛋白筛查', evidenceCode: 'EV_DM_RENAL_UACR_180D', deadlineDays: 180, reminderDays: [30, 60, 120] },
          { stepId: 'DM_S07', taskCode: 'T_DM_007', taskName: '180天内完成眼底检查（或眼科复诊）', evidenceCode: 'EV_DM_EYE_180D', deadlineDays: 180, reminderDays: [30, 60, 120] },
        ],
      },
    ],
    evidenceRules: [
      { code: 'EV_DM_BASE_ASSESS', name: '糖尿病首次评估完成', diseaseCode: 'DM_comp', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'DM_ONBOARD', timeWindowDays: 7 },
      { code: 'EV_DM_BG_7D', name: '7天血糖记录≥5条', diseaseCode: 'DM_comp', sourceType: 'PLATFORM_DB', sourceTable: 'vital_measurements', sourceField: 'measurement_type', matchType: 'COUNT', matchValue: 'BLOOD_GLUCOSE|count>=5|days=7', timeWindowDays: 7 },
      { code: 'EV_DM_FOLLOWUP_30D', name: '30天随访记录', diseaseCode: 'DM_comp', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|ONLINE_CONSULT', timeWindowDays: 30 },
      { code: 'EV_DM_DRUG_30D', name: '30天降糖药购药记录', diseaseCode: 'DM_comp', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'MED_LIST_CODG', matchType: 'KEYWORD', matchValue: '降糖药|胰岛素目录集合', timeWindowDays: 30 },
      { code: 'EV_DM_HBA1C_180D', name: '180天糖化血红蛋白检查', diseaseCode: 'DM_comp', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '糖化血红蛋白|HbA1c', timeWindowDays: 180 },
      { code: 'EV_DM_RENAL_UACR_180D', name: '180天肾功能+尿白蛋白/肌酐比值(UACR)', diseaseCode: 'DM_comp', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '肾功能|尿微量白蛋白', timeWindowDays: 180 },
      { code: 'EV_DM_EYE_180D', name: '180天眼底检查', diseaseCode: 'DM_comp', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '眼底|眼科', timeWindowDays: 180 },
    ],
    benefitItems: [
      { code: 'BEN_ONLINE_CONSULT_1', name: '在线问诊 1次', tier: 'LOW', category: '健康咨询', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_PHARM_COUPON_30', name: '购药券 30元（降糖药/胰岛素）', tier: 'MED', category: '购药券', value: 30, unit: '元', validDays: 30 },
      { code: 'BEN_STRIP_COUPON', name: '血糖试纸/针头券 1份', tier: 'LOW', category: '购药券', value: 1, unit: '份', validDays: 30 },
      { code: 'BEN_EYE_CHECK_COUPON', name: '眼底检查券 1次', tier: 'MED', category: '体检优惠', value: 1, unit: '次', validDays: 60 },
      { code: 'BEN_REPORT_INTERPRET_1', name: '检验报告解读 1次', tier: 'LOW', category: '健康咨询', value: 1, unit: '次', validDays: 14 },
      { code: 'BEN_ACCOMPANY_1', name: '陪诊服务 1次', tier: 'HIGH', category: '陪诊', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_LIFE_COUPON_10', name: '生活券 10元', tier: 'LOW', category: '生活券', value: 10, unit: '元', validDays: 14 },
    ],
    rewardStrategies: [
      { code: 'RP_DM_S01_STD', name: '首次评估-标准', milestoneId: 'MS_DM_01', stepId: 'DM_S01', populationTier: 'QUEUE', benefitCodes: ['BEN_ONLINE_CONSULT_1'], totalCapValue: 0 },
      { code: 'RP_DM_S01_HR', name: '首次评估-高危', milestoneId: 'MS_DM_01', stepId: 'DM_S01', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_ONLINE_CONSULT_1', 'BEN_STRIP_COUPON'], totalCapValue: 0 },
      { code: 'RP_DM_S02_STD', name: '血糖打卡-标准', milestoneId: 'MS_DM_01', stepId: 'DM_S02', populationTier: 'QUEUE', benefitCodes: ['BEN_LIFE_COUPON_10'], totalCapValue: 10 },
      { code: 'RP_DM_S02_HR', name: '血糖打卡-高危', milestoneId: 'MS_DM_01', stepId: 'DM_S02', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_STRIP_COUPON', 'BEN_LIFE_COUPON_10'], totalCapValue: 10 },
      { code: 'RP_DM_S03_STD', name: '30天随访-标准', milestoneId: 'MS_DM_02', stepId: 'DM_S03', populationTier: 'QUEUE', benefitCodes: ['BEN_PHARM_COUPON_30'], totalCapValue: 30 },
      { code: 'RP_DM_S03_HR', name: '30天随访-高危', milestoneId: 'MS_DM_02', stepId: 'DM_S03', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_PHARM_COUPON_30', 'BEN_ONLINE_CONSULT_1'], totalCapValue: 30 },
      { code: 'RP_DM_S05_STD', name: '糖化检查-标准', milestoneId: 'MS_DM_03', stepId: 'DM_S05', populationTier: 'QUEUE', benefitCodes: ['BEN_REPORT_INTERPRET_1'], totalCapValue: 0 },
      { code: 'RP_DM_S05_HR', name: '糖化检查-高危', milestoneId: 'MS_DM_03', stepId: 'DM_S05', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_REPORT_INTERPRET_1', 'BEN_PHARM_COUPON_30'], totalCapValue: 30 },
      { code: 'RP_DM_S07_STD', name: '眼底检查-标准', milestoneId: 'MS_DM_03', stepId: 'DM_S07', populationTier: 'QUEUE', benefitCodes: ['BEN_EYE_CHECK_COUPON'], totalCapValue: 0 },
      { code: 'RP_DM_S07_HR', name: '眼底检查-高危', milestoneId: 'MS_DM_03', stepId: 'DM_S07', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_EYE_CHECK_COUPON', 'BEN_ACCOMPANY_1'], totalCapValue: 0 },
    ],
    benefitMatrix: [
      { populationTag: 'HN_DM_COMP_QUEUE', milestoneId: 'MS_DM_01', stepId: 'DM_S01', rewardStrategyCode: 'RP_DM_S01_STD', priority: 1 },
      { populationTag: 'HN_DM_HIGH_RISK', milestoneId: 'MS_DM_01', stepId: 'DM_S01', rewardStrategyCode: 'RP_DM_S01_HR', priority: 1 },
      { populationTag: 'HN_DM_COMP_QUEUE', milestoneId: 'MS_DM_01', stepId: 'DM_S02', rewardStrategyCode: 'RP_DM_S02_STD', priority: 1 },
      { populationTag: 'HN_DM_HIGH_RISK', milestoneId: 'MS_DM_01', stepId: 'DM_S02', rewardStrategyCode: 'RP_DM_S02_HR', priority: 1 },
      { populationTag: 'HN_DM_COMP_QUEUE', milestoneId: 'MS_DM_02', stepId: 'DM_S03', rewardStrategyCode: 'RP_DM_S03_STD', priority: 1 },
      { populationTag: 'HN_DM_HIGH_RISK', milestoneId: 'MS_DM_02', stepId: 'DM_S03', rewardStrategyCode: 'RP_DM_S03_HR', priority: 1 },
      { populationTag: 'HN_DM_COMP_QUEUE', milestoneId: 'MS_DM_03', stepId: 'DM_S05', rewardStrategyCode: 'RP_DM_S05_STD', priority: 1 },
      { populationTag: 'HN_DM_HIGH_RISK', milestoneId: 'MS_DM_03', stepId: 'DM_S05', rewardStrategyCode: 'RP_DM_S05_HR', priority: 1 },
      { populationTag: 'HN_DM_COMP_QUEUE', milestoneId: 'MS_DM_03', stepId: 'DM_S07', rewardStrategyCode: 'RP_DM_S07_STD', priority: 1 },
      { populationTag: 'HN_DM_HIGH_RISK', milestoneId: 'MS_DM_03', stepId: 'DM_S07', rewardStrategyCode: 'RP_DM_S07_HR', priority: 1 },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // 3. CHD_PCI_post — 冠心病PCI术后
  // ══════════════════════════════════════════════════════════
  {
    diseaseCode: 'CHD_PCI_post',
    diseaseName: '冠心病（PCI术后）',
    diseaseNameEn: 'Coronary Heart Disease Post-PCI',
    color: 'rose',
    queueRules: [
      { code: 'CHD_QUEUE', name: '门慢特-冠心病队列', diseaseCode: 'CHD_PCI_post', tier: 'QUEUE',
        identificationRules: { any_of: [
          { source: 'mdcs_fund_list_opsp_trt_d', field: 'OPSP_DISE_NAME', op: 'contains', value: '冠心病', label: '门慢特病种名称包含"冠心病"' },
          { source: 'setl_diag_list_d', field: 'DIAG_CODE', op: 'in', value: ['I20','I21','I22','I23','I24','I25'], min_count_12m: 2, label: '近12个月缺血性心脏病诊断≥2次' },
        ]},
        targetCount: 620, currentCount: 548, enrolledCount: 492, parentAudienceTag: 'V04_post_mi' },
      { code: 'CHD_HIGH', name: 'PCI术后高危子队列', diseaseCode: 'CHD_PCI_post', tier: 'HIGH_RISK',
        identificationRules: { any_of: [
          { source: 'mdcs_fund_list_opsp_trt_d', field: 'OPSP_DISE_NAME', op: 'contains', value: '介入', label: '门慢特含"介入/PCI"' },
          { source: 'setl_detl_d', field: 'MED_LIST_CODG', op: 'in_value_set', value_set: '冠脉支架耗材目录', within_days: 365, label: '近365天有支架耗材结算' },
        ]},
        targetCount: 180, currentCount: 164, enrolledCount: 148, parentAudienceTag: 'V04_post_mi' },
    ],
    milestones: [
      { milestoneId: 'MS_CHD_01', name: '入组与术后早期评估', diseaseCode: 'CHD_PCI_post', timeWindowDays: 7, escalationPolicy: '7天未完成转人工随访',
        steps: [
          { stepId: 'CHD_S01', taskCode: 'T_CHD_001', taskName: '完成首次评估（症状/用药/危险因素）', evidenceCode: 'EV_CHD_BASE_ASSESS', deadlineDays: 7, reminderDays: [1,3,7] },
          { stepId: 'CHD_S02', taskCode: 'T_CHD_002', taskName: '术后/入组7天内完成随访/问诊', evidenceCode: 'EV_CHD_FOLLOWUP_7D', deadlineDays: 7, reminderDays: [1,3,5,7] },
        ] },
      { milestoneId: 'MS_CHD_02', name: '30天用药连续性', diseaseCode: 'CHD_PCI_post', timeWindowDays: 30, escalationPolicy: '未购药推送挂号协助',
        steps: [
          { stepId: 'CHD_S03', taskCode: 'T_CHD_003', taskName: '30天内出现二级预防关键药购药记录', evidenceCode: 'EV_CHD_KEY_DRUG_30D', deadlineDays: 30, reminderDays: [1,7,14,21] },
          { stepId: 'CHD_S04', taskCode: 'T_CHD_004', taskName: '30天内完成1次复诊/随访', evidenceCode: 'EV_CHD_FOLLOWUP_30D', deadlineDays: 30, reminderDays: [7,14,21] },
        ] },
      { milestoneId: 'MS_CHD_03', name: '12周血脂复查与康复', diseaseCode: 'CHD_PCI_post', timeWindowDays: 84, escalationPolicy: '超期触发Care Gap告警',
        steps: [
          { stepId: 'CHD_S05', taskCode: 'T_CHD_005', taskName: '12周内完成血脂复查', evidenceCode: 'EV_CHD_LIPID_LIVER_12W', deadlineDays: 84, reminderDays: [14,42,70] },
          { stepId: 'CHD_S06', taskCode: 'T_CHD_006', taskName: '12周内完成心脏康复评估/训练≥1次', evidenceCode: 'EV_CHD_REHAB_12W', deadlineDays: 84, reminderDays: [14,42,70] },
        ] },
      { milestoneId: 'MS_CHD_04', name: '高危特有：1-2月强化随访', diseaseCode: 'CHD_PCI_post',
        timeWindowDays: 60, escalationPolicy: '逾期转工单督办',
        steps: [
          { stepId: 'CHD_S07', taskCode: 'T_CHD_007', taskName: '60天内完成一次强化随访（评估症状、依从性、副作用）', evidenceCode: 'EV_CHD_FOLLOWUP_60D', deadlineDays: 60, reminderDays: [7, 14, 21] },
        ],
      },
      { milestoneId: 'MS_CHD_05', name: '6月中期随访与实验室复查', diseaseCode: 'CHD_PCI_post',
        timeWindowDays: 180, escalationPolicy: '未完成提醒；必要时服务端协助',
        steps: [
          { stepId: 'CHD_S08', taskCode: 'T_CHD_008', taskName: '6月内完成一次复诊/问诊', evidenceCode: 'EV_CHD_FOLLOWUP_6M', deadlineDays: 180, reminderDays: [14, 42, 84] },
          { stepId: 'CHD_S09', taskCode: 'T_CHD_009', taskName: '6月内完成实验室复查（血常规/生化全套）', evidenceCode: 'EV_CHD_LABS_6M', deadlineDays: 180, reminderDays: [14, 42, 84] },
        ],
      },
      { milestoneId: 'MS_CHD_06', name: '9月强化随访', diseaseCode: 'CHD_PCI_post',
        timeWindowDays: 270, escalationPolicy: '未完成触达加密；叠加缺口任务',
        steps: [
          { stepId: 'CHD_S10', taskCode: 'T_CHD_010', taskName: '9月内完成一次随访（复查血脂与肝肾功能趋势）', evidenceCode: 'EV_CHD_FOLLOWUP_9M', deadlineDays: 270, reminderDays: [14, 42, 70] },
        ],
      },
      { milestoneId: 'MS_CHD_07', name: '12月年度复查与重分层', diseaseCode: 'CHD_PCI_post',
        timeWindowDays: 365, escalationPolicy: '未完成标记年度未闭环，次年优先触达',
        steps: [
          { stepId: 'CHD_S11', taskCode: 'T_CHD_011', taskName: '12月年度随访评估与重分层', evidenceCode: 'EV_CHD_FOLLOWUP_12M', deadlineDays: 365, reminderDays: [30, 90, 180] },
          { stepId: 'CHD_S12', taskCode: 'T_CHD_012', taskName: '12月年度实验室+心电图等复查', evidenceCode: 'EV_CHD_LABS_12M', deadlineDays: 365, reminderDays: [30, 90, 180] },
        ],
      },
    ],
    evidenceRules: [
      { code: 'EV_CHD_BASE_ASSESS', name: '冠心病首次评估', diseaseCode: 'CHD_PCI_post', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'CHD_ONBOARD', timeWindowDays: 7 },
      { code: 'EV_CHD_FOLLOWUP_7D', name: '7天随访记录', diseaseCode: 'CHD_PCI_post', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|ONLINE_CONSULT', timeWindowDays: 7 },
      { code: 'EV_CHD_KEY_DRUG_30D', name: '30天关键药（抗血小板/他汀）购药记录', diseaseCode: 'CHD_PCI_post', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'MED_LIST_CODG', matchType: 'KEYWORD', matchValue: '抗血小板|他汀目录', timeWindowDays: 30 },
      { code: 'EV_CHD_FOLLOWUP_30D', name: '30天复诊/随访记录', diseaseCode: 'CHD_PCI_post', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'REVISIT|FOLLOWUP', timeWindowDays: 30 },
      { code: 'EV_CHD_LIPID_LIVER_12W', name: '12周血脂谱+肝酶复查', diseaseCode: 'CHD_PCI_post', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '血脂|LDL|胆固醇|肝功能|转氨酶', timeWindowDays: 84 },
      { code: 'EV_CHD_REHAB_12W', name: '12周心脏康复记录', diseaseCode: 'CHD_PCI_post', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'CARDIAC_REHAB', timeWindowDays: 84 },
      { code: 'EV_CHD_FOLLOWUP_60D', name: '60天强化随访（高危）', diseaseCode: 'CHD_PCI_post', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|ONLINE_CONSULT', timeWindowDays: 60 },
      { code: 'EV_CHD_FOLLOWUP_6M', name: '6月随访/问诊记录', diseaseCode: 'CHD_PCI_post', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|REVISIT', timeWindowDays: 180 },
      { code: 'EV_CHD_LABS_6M', name: '6月实验室复查（血常规/生化全套）', diseaseCode: 'CHD_PCI_post', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '血常规|生化|血脂|肝肾功能', timeWindowDays: 180 },
      { code: 'EV_CHD_FOLLOWUP_9M', name: '9月随访记录', diseaseCode: 'CHD_PCI_post', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|REVISIT', timeWindowDays: 270 },
      { code: 'EV_CHD_FOLLOWUP_12M', name: '12月年度随访', diseaseCode: 'CHD_PCI_post', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|REVISIT', timeWindowDays: 365 },
      { code: 'EV_CHD_LABS_12M', name: '12月年度实验室+心电图', diseaseCode: 'CHD_PCI_post', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '血常规|生化|血脂|肝肾功能|心电图', timeWindowDays: 365 },
    ],
    benefitItems: [
      { code: 'BEN_ONLINE_CONSULT_1', name: '在线问诊 1次', tier: 'LOW', category: '健康咨询', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_APPT_ASSIST_1', name: '复诊/挂号协助 1次', tier: 'MED', category: '挂号协助', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_PHARM_COUPON_30', name: '购药券 30元（调脂/抗血小板）', tier: 'MED', category: '购药券', value: 30, unit: '元', validDays: 30 },
      { code: 'BEN_REHAB_COURSE', name: '心脏康复课程券 1份', tier: 'HIGH', category: '康复护理', value: 1, unit: '份', validDays: 60 },
      { code: 'BEN_REPORT_INTERPRET_1', name: '报告解读 1次', tier: 'LOW', category: '健康咨询', value: 1, unit: '次', validDays: 14 },
      { code: 'BEN_ACCOMPANY_1', name: '陪诊服务 1次', tier: 'HIGH', category: '陪诊', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_LIFE_COUPON_10', name: '生活券 10元', tier: 'LOW', category: '生活券', value: 10, unit: '元', validDays: 14 },
    ],
    rewardStrategies: [
      { code: 'RP_CHD_S01_STD', name: '首次评估-标准', milestoneId: 'MS_CHD_01', stepId: 'CHD_S01', populationTier: 'QUEUE', benefitCodes: ['BEN_ONLINE_CONSULT_1'], totalCapValue: 0 },
      { code: 'RP_CHD_S01_HR', name: '首次评估-高危', milestoneId: 'MS_CHD_01', stepId: 'CHD_S01', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_ONLINE_CONSULT_1', 'BEN_APPT_ASSIST_1'], totalCapValue: 0 },
      { code: 'RP_CHD_S03_STD', name: '购药记录-标准', milestoneId: 'MS_CHD_02', stepId: 'CHD_S03', populationTier: 'QUEUE', benefitCodes: ['BEN_PHARM_COUPON_30'], totalCapValue: 30 },
      { code: 'RP_CHD_S03_HR', name: '购药记录-高危', milestoneId: 'MS_CHD_02', stepId: 'CHD_S03', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_PHARM_COUPON_30', 'BEN_APPT_ASSIST_1'], totalCapValue: 30 },
      { code: 'RP_CHD_S06_STD', name: '康复启动-标准', milestoneId: 'MS_CHD_03', stepId: 'CHD_S06', populationTier: 'QUEUE', benefitCodes: ['BEN_REHAB_COURSE'], totalCapValue: 0 },
      { code: 'RP_CHD_S06_HR', name: '康复启动-高危', milestoneId: 'MS_CHD_03', stepId: 'CHD_S06', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_REHAB_COURSE', 'BEN_ACCOMPANY_1'], totalCapValue: 0 },
      { code: 'RP_CHD_S07_HR', name: '60天强化随访-高危', milestoneId: 'MS_CHD_04', stepId: 'CHD_S07', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_ONLINE_CONSULT_1', 'BEN_APPT_ASSIST_1'], totalCapValue: 0 },
      { code: 'RP_CHD_S08_STD', name: '6月随访-标准', milestoneId: 'MS_CHD_05', stepId: 'CHD_S08', populationTier: 'QUEUE', benefitCodes: ['BEN_ONLINE_CONSULT_1'], totalCapValue: 0 },
      { code: 'RP_CHD_S08_HR', name: '6月随访-高危', milestoneId: 'MS_CHD_05', stepId: 'CHD_S08', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_ONLINE_CONSULT_1', 'BEN_ACCOMPANY_1'], totalCapValue: 0 },
      { code: 'RP_CHD_S09_STD', name: '6月实验室-标准', milestoneId: 'MS_CHD_05', stepId: 'CHD_S09', populationTier: 'QUEUE', benefitCodes: ['BEN_REPORT_INTERPRET_1'], totalCapValue: 0 },
      { code: 'RP_CHD_S10_STD', name: '9月随访-标准', milestoneId: 'MS_CHD_06', stepId: 'CHD_S10', populationTier: 'QUEUE', benefitCodes: ['BEN_LIFE_COUPON_10'], totalCapValue: 10 },
      { code: 'RP_CHD_S11_STD', name: '年度随访-标准', milestoneId: 'MS_CHD_07', stepId: 'CHD_S11', populationTier: 'QUEUE', benefitCodes: ['BEN_REPORT_INTERPRET_1'], totalCapValue: 0 },
      { code: 'RP_CHD_S12_STD', name: '年度实验室-标准', milestoneId: 'MS_CHD_07', stepId: 'CHD_S12', populationTier: 'QUEUE', benefitCodes: ['BEN_REPORT_INTERPRET_1'], totalCapValue: 0 },
    ],
    benefitMatrix: [
      { populationTag: 'CHD_QUEUE', milestoneId: 'MS_CHD_01', stepId: 'CHD_S01', rewardStrategyCode: 'RP_CHD_S01_STD', priority: 1 },
      { populationTag: 'CHD_HIGH', milestoneId: 'MS_CHD_01', stepId: 'CHD_S01', rewardStrategyCode: 'RP_CHD_S01_HR', priority: 1 },
      { populationTag: 'CHD_QUEUE', milestoneId: 'MS_CHD_02', stepId: 'CHD_S03', rewardStrategyCode: 'RP_CHD_S03_STD', priority: 1 },
      { populationTag: 'CHD_HIGH', milestoneId: 'MS_CHD_02', stepId: 'CHD_S03', rewardStrategyCode: 'RP_CHD_S03_HR', priority: 1 },
      { populationTag: 'CHD_QUEUE', milestoneId: 'MS_CHD_03', stepId: 'CHD_S06', rewardStrategyCode: 'RP_CHD_S06_STD', priority: 1 },
      { populationTag: 'CHD_HIGH', milestoneId: 'MS_CHD_03', stepId: 'CHD_S06', rewardStrategyCode: 'RP_CHD_S06_HR', priority: 1 },
      { populationTag: 'CHD_HIGH', milestoneId: 'MS_CHD_04', stepId: 'CHD_S07', rewardStrategyCode: 'RP_CHD_S07_HR', priority: 1 },
      { populationTag: 'CHD_QUEUE', milestoneId: 'MS_CHD_05', stepId: 'CHD_S08', rewardStrategyCode: 'RP_CHD_S08_STD', priority: 1 },
      { populationTag: 'CHD_HIGH', milestoneId: 'MS_CHD_05', stepId: 'CHD_S08', rewardStrategyCode: 'RP_CHD_S08_HR', priority: 1 },
      { populationTag: 'CHD_QUEUE', milestoneId: 'MS_CHD_05', stepId: 'CHD_S09', rewardStrategyCode: 'RP_CHD_S09_STD', priority: 1 },
      { populationTag: 'CHD_QUEUE', milestoneId: 'MS_CHD_06', stepId: 'CHD_S10', rewardStrategyCode: 'RP_CHD_S10_STD', priority: 1 },
      { populationTag: 'CHD_QUEUE', milestoneId: 'MS_CHD_07', stepId: 'CHD_S11', rewardStrategyCode: 'RP_CHD_S11_STD', priority: 1 },
      { populationTag: 'CHD_QUEUE', milestoneId: 'MS_CHD_07', stepId: 'CHD_S12', rewardStrategyCode: 'RP_CHD_S12_STD', priority: 1 },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // 4. COPD — 慢阻肺
  // ══════════════════════════════════════════════════════════
  {
    diseaseCode: 'COPD',
    diseaseName: '慢性阻塞性肺疾病（慢阻肺）',
    diseaseNameEn: 'Chronic Obstructive Pulmonary Disease',
    color: 'blue',
    queueRules: [
      { code: 'HN_COPD_QUEUE', name: '门慢特-慢阻肺队列', diseaseCode: 'COPD', tier: 'QUEUE',
        identificationRules: { any_of: [
          { source: 'mdcs_fund_list_opsp_trt_d', field: 'OPSP_DISE_NAME', op: 'contains', value: '慢阻肺', label: '门慢特包含"慢阻肺"' },
          { source: 'setl_diag_list_d', field: 'DIAG_CODE', op: 'in', value: ['J44','J44.0','J44.1'], min_count_12m: 2, label: '近12个月慢阻肺诊断≥2次' },
        ]},
        targetCount: 480, currentCount: 412, enrolledCount: 376, parentAudienceTag: 'R01_copd' },
      { code: 'HN_COPD_HIGH_RISK', name: '慢阻肺高危（频繁急性加重）', diseaseCode: 'COPD', tier: 'HIGH_RISK',
        identificationRules: { all_of: [
          { source: 'mdcs_fund_list_opsp_trt_d', field: 'OPSP_DISE_NAME', op: 'contains', value: '慢阻肺' },
          { source: 'setl_detl_d', field: 'HOSP_LVL', op: 'exists', within_days: 180, label: '近180天有住院（急性加重）' },
        ]},
        targetCount: 120, currentCount: 108, enrolledCount: 96, parentAudienceTag: 'R01_copd' },
    ],
    milestones: [
      { milestoneId: 'MS_COPD_01', name: '入组教育与评估', diseaseCode: 'COPD', timeWindowDays: 7, escalationPolicy: '7天未完成转人工',
        steps: [
          { stepId: 'COPD_S01', taskCode: 'T_COPD_001', taskName: '完成首次评估（症状量表+用药+吸烟史）', evidenceCode: 'EV_COPD_BASE_ASSESS', deadlineDays: 7, reminderDays: [1,3,7] },
          { stepId: 'COPD_S02', taskCode: 'T_COPD_002', taskName: '完成吸入装置教学课程并通过测验', evidenceCode: 'EV_COPD_EDU_PASS', deadlineDays: 7, reminderDays: [1,3,7] },
        ] },
      { milestoneId: 'MS_COPD_02', name: '30天规范用药', diseaseCode: 'COPD', timeWindowDays: 30, escalationPolicy: '未购吸入药提醒续方',
        steps: [
          { stepId: 'COPD_S03', taskCode: 'T_COPD_003', taskName: '30天内出现吸入药购药/处方结算记录', evidenceCode: 'EV_COPD_DRUG_30D', deadlineDays: 30, reminderDays: [1,7,14,21] },
        ] },
      { milestoneId: 'MS_COPD_03', name: '90天检查与预防', diseaseCode: 'COPD', timeWindowDays: 365, escalationPolicy: '超期推送肺功能检查协助',
        steps: [
          { stepId: 'COPD_S04', taskCode: 'T_COPD_004', taskName: '90天内完成肺功能检查', evidenceCode: 'EV_COPD_SPIRO_90D', deadlineDays: 90, reminderDays: [14,30,60] },
          { stepId: 'COPD_S05', taskCode: 'T_COPD_005', taskName: '365天内完成流感或肺炎球菌疫苗接种', evidenceCode: 'EV_COPD_VACCINE_365D', deadlineDays: 365, reminderDays: [30,90,180] },
        ] },
    ],
    evidenceRules: [
      { code: 'EV_COPD_BASE_ASSESS', name: '慢阻肺首次评估', diseaseCode: 'COPD', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'COPD_ONBOARD', timeWindowDays: 7 },
      { code: 'EV_COPD_EDU_PASS', name: '吸入装置教学通过', diseaseCode: 'COPD', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'COPD_INHALER_EDU', timeWindowDays: 7 },
      { code: 'EV_COPD_DRUG_30D', name: '30天吸入药购药记录', diseaseCode: 'COPD', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'MED_LIST_CODG', matchType: 'KEYWORD', matchValue: '吸入制剂|布地奈德|沙美特罗', timeWindowDays: 30 },
      { code: 'EV_COPD_SPIRO_90D', name: '90天肺功能检查', diseaseCode: 'COPD', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '肺功能|肺通气', timeWindowDays: 90 },
      { code: 'EV_COPD_VACCINE_365D', name: '年度疫苗接种', diseaseCode: 'COPD', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '流感疫苗|肺炎球菌疫苗', timeWindowDays: 365 },
    ],
    benefitItems: [
      { code: 'BEN_LIFE_COUPON_10', name: '生活券 10元', tier: 'LOW', category: '生活券', value: 10, unit: '元', validDays: 14 },
      { code: 'BEN_ONLINE_CONSULT_1', name: '在线问诊 1次', tier: 'LOW', category: '健康咨询', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_PHARM_COUPON_20', name: '购药券 20元（吸入制剂）', tier: 'MED', category: '购药券', value: 20, unit: '元', validDays: 30 },
      { code: 'BEN_SPIRO_COUPON', name: '肺功能检查券 1次', tier: 'MED', category: '体检优惠', value: 1, unit: '次', validDays: 60 },
      { code: 'BEN_REPORT_INTERPRET_1', name: '检查报告解读 1次', tier: 'LOW', category: '健康咨询', value: 1, unit: '次', validDays: 14 },
      { code: 'BEN_VACCINE_COUPON', name: '疫苗接种优惠/预约协助 1次', tier: 'MED', category: '疾病预防', value: 1, unit: '次', validDays: 90 },
    ],
    rewardStrategies: [
      { code: 'RP_COPD_S01_STD', name: '首次评估-标准', milestoneId: 'MS_COPD_01', stepId: 'COPD_S01', populationTier: 'QUEUE', benefitCodes: ['BEN_ONLINE_CONSULT_1'], totalCapValue: 0 },
      { code: 'RP_COPD_S02_STD', name: '教育通过-标准', milestoneId: 'MS_COPD_01', stepId: 'COPD_S02', populationTier: 'QUEUE', benefitCodes: ['BEN_LIFE_COUPON_10'], totalCapValue: 10 },
      { code: 'RP_COPD_S03_STD', name: '吸入药续方-标准', milestoneId: 'MS_COPD_02', stepId: 'COPD_S03', populationTier: 'QUEUE', benefitCodes: ['BEN_PHARM_COUPON_20'], totalCapValue: 20 },
      { code: 'RP_COPD_S04_STD', name: '肺功能完成-标准', milestoneId: 'MS_COPD_03', stepId: 'COPD_S04', populationTier: 'QUEUE', benefitCodes: ['BEN_SPIRO_COUPON', 'BEN_REPORT_INTERPRET_1'], totalCapValue: 0 },
      { code: 'RP_COPD_S05_STD', name: '疫苗接种-标准', milestoneId: 'MS_COPD_03', stepId: 'COPD_S05', populationTier: 'QUEUE', benefitCodes: ['BEN_VACCINE_COUPON'], totalCapValue: 0 },
    ],
    benefitMatrix: [
      { populationTag: 'HN_COPD_QUEUE', milestoneId: 'MS_COPD_01', stepId: 'COPD_S01', rewardStrategyCode: 'RP_COPD_S01_STD', priority: 1 },
      { populationTag: 'HN_COPD_QUEUE', milestoneId: 'MS_COPD_01', stepId: 'COPD_S02', rewardStrategyCode: 'RP_COPD_S02_STD', priority: 1 },
      { populationTag: 'HN_COPD_QUEUE', milestoneId: 'MS_COPD_02', stepId: 'COPD_S03', rewardStrategyCode: 'RP_COPD_S03_STD', priority: 1 },
      { populationTag: 'HN_COPD_QUEUE', milestoneId: 'MS_COPD_03', stepId: 'COPD_S04', rewardStrategyCode: 'RP_COPD_S04_STD', priority: 1 },
      { populationTag: 'HN_COPD_QUEUE', milestoneId: 'MS_COPD_03', stepId: 'COPD_S05', rewardStrategyCode: 'RP_COPD_S05_STD', priority: 1 },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // 5. STROKE_rehab — 脑卒中后康复
  // ══════════════════════════════════════════════════════════
  {
    diseaseCode: 'STROKE_rehab',
    diseaseName: '脑卒中后康复',
    diseaseNameEn: 'Stroke Rehabilitation',
    color: 'purple',
    queueRules: [
      { code: 'HN_STROKE_REHAB_QUEUE', name: '脑卒中康复队列', diseaseCode: 'STROKE_rehab', tier: 'QUEUE',
        identificationRules: { any_of: [
          { source: 'mdcs_fund_list_opsp_trt_d', field: 'OPSP_DISE_NAME', op: 'contains', value: '脑卒中', label: '门慢特含"脑卒中"' },
          { source: 'setl_diag_list_d', field: 'DIAG_CODE', op: 'in', value: ['I60','I61','I62','I63','I64'], label: '脑卒中相关诊断（I60-I64）' },
        ]},
        targetCount: 380, currentCount: 328, enrolledCount: 296, parentAudienceTag: 'V05_stroke_rehab' },
      { code: 'HN_STROKE_HIGH_RISK', name: '脑卒中高危（近期发病）', diseaseCode: 'STROKE_rehab', tier: 'HIGH_RISK',
        identificationRules: { all_of: [
          { source: 'setl_diag_list_d', field: 'DIAG_CODE', op: 'in', value: ['I60','I61','I62','I63','I64'] },
          { source: 'setl_detl_d', field: 'HOSP_LVL', op: 'exists', within_days: 90, label: '近90天有住院（急性发作）' },
        ]},
        targetCount: 96, currentCount: 84, enrolledCount: 72, parentAudienceTag: 'V05_stroke_rehab' },
    ],
    milestones: [
      { milestoneId: 'MS_STROKE_01', name: '早期评估与建档', diseaseCode: 'STROKE_rehab', timeWindowDays: 14, escalationPolicy: '14天未完成转电话随访',
        steps: [
          { stepId: 'STR_S01', taskCode: 'T_STR_001', taskName: '14天内完成康复评估（或首次康复门诊）', evidenceCode: 'EV_STR_REHAB_ASSESS', deadlineDays: 14, reminderDays: [1,3,7,14] },
          { stepId: 'STR_S02', taskCode: 'T_STR_002', taskName: '完成卒中二级预防评估问卷', evidenceCode: 'EV_STR_PREVENTION_ASSESS', deadlineDays: 14, reminderDays: [1,3,7,14] },
        ] },
      { milestoneId: 'MS_STROKE_02', name: '30天康复训练起量', diseaseCode: 'STROKE_rehab', timeWindowDays: 30, escalationPolicy: '训练不达标推送陪诊',
        steps: [
          { stepId: 'STR_S03', taskCode: 'T_STR_003', taskName: '30天内完成康复训练≥4次（打卡≥8次）', evidenceCode: 'EV_STR_REHAB_TRAIN_30D', deadlineDays: 30, reminderDays: [7,14,21] },
        ] },
      { milestoneId: 'MS_STROKE_03', name: '90天随访复盘与预警', diseaseCode: 'STROKE_rehab', timeWindowDays: 90, escalationPolicy: '未随访升级高危关注',
        steps: [
          { stepId: 'STR_S04', taskCode: 'T_STR_004', taskName: '30天内完成1次随访/问诊', evidenceCode: 'EV_STR_FOLLOWUP_30D', deadlineDays: 30, reminderDays: [7,14,21] },
          { stepId: 'STR_S05', taskCode: 'T_STR_005', taskName: '90天内完成危险因素复盘（血压/血脂/用药）', evidenceCode: 'EV_STR_RISK_REVIEW_90D', deadlineDays: 90, reminderDays: [30,60] },
        ] },
    ],
    evidenceRules: [
      { code: 'EV_STR_REHAB_ASSESS', name: '康复评估完成', diseaseCode: 'STROKE_rehab', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'REHAB_ASSESS', timeWindowDays: 14 },
      { code: 'EV_STR_PREVENTION_ASSESS', name: '二级预防评估问卷', diseaseCode: 'STROKE_rehab', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'STROKE_PREVENTION', timeWindowDays: 14 },
      { code: 'EV_STR_REHAB_TRAIN_30D', name: '30天康复训练打卡', diseaseCode: 'STROKE_rehab', sourceType: 'PLATFORM_DB', sourceTable: 'vital_measurements', sourceField: 'measurement_type', matchType: 'COUNT', matchValue: 'REHAB_CHECKIN|count>=4|days=30', timeWindowDays: 30 },
      { code: 'EV_STR_FOLLOWUP_30D', name: '30天随访记录', diseaseCode: 'STROKE_rehab', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP', timeWindowDays: 30 },
      { code: 'EV_STR_RISK_REVIEW_90D', name: '90天危险因素复盘', diseaseCode: 'STROKE_rehab', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'STROKE_RISK_REVIEW', timeWindowDays: 90 },
    ],
    benefitItems: [
      { code: 'BEN_REHAB_ASSESS_COUPON', name: '康复评估体验券 1次', tier: 'MED', category: '康复护理', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_REHAB_TRAIN_SUBSIDY', name: '康复训练补贴券 1份', tier: 'MED', category: '康复护理', value: 1, unit: '份', validDays: 60 },
      { code: 'BEN_ONLINE_CONSULT_1', name: '在线问诊 1次', tier: 'LOW', category: '健康咨询', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_ACCOMPANY_1', name: '陪诊服务 1次', tier: 'HIGH', category: '陪诊', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_LIFE_COUPON_10', name: '生活券 10元', tier: 'LOW', category: '生活券', value: 10, unit: '元', validDays: 14 },
      { code: 'BEN_REPORT_INTERPRET_1', name: '检查报告解读 1次', tier: 'LOW', category: '健康咨询', value: 1, unit: '次', validDays: 14 },
    ],
    rewardStrategies: [
      { code: 'RP_STR_S01_STD', name: '康复评估-标准', milestoneId: 'MS_STROKE_01', stepId: 'STR_S01', populationTier: 'QUEUE', benefitCodes: ['BEN_REHAB_ASSESS_COUPON'], totalCapValue: 0 },
      { code: 'RP_STR_S01_HR', name: '康复评估-高危', milestoneId: 'MS_STROKE_01', stepId: 'STR_S01', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_REHAB_ASSESS_COUPON', 'BEN_ACCOMPANY_1'], totalCapValue: 0 },
      { code: 'RP_STR_S03_STD', name: '康复训练打卡-标准', milestoneId: 'MS_STROKE_02', stepId: 'STR_S03', populationTier: 'QUEUE', benefitCodes: ['BEN_REHAB_TRAIN_SUBSIDY'], totalCapValue: 0 },
      { code: 'RP_STR_S03_HR', name: '康复训练打卡-高危', milestoneId: 'MS_STROKE_02', stepId: 'STR_S03', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_REHAB_TRAIN_SUBSIDY', 'BEN_LIFE_COUPON_10'], totalCapValue: 10 },
    ],
    benefitMatrix: [
      { populationTag: 'HN_STROKE_REHAB_QUEUE', milestoneId: 'MS_STROKE_01', stepId: 'STR_S01', rewardStrategyCode: 'RP_STR_S01_STD', priority: 1 },
      { populationTag: 'HN_STROKE_HIGH_RISK', milestoneId: 'MS_STROKE_01', stepId: 'STR_S01', rewardStrategyCode: 'RP_STR_S01_HR', priority: 1 },
      { populationTag: 'HN_STROKE_REHAB_QUEUE', milestoneId: 'MS_STROKE_02', stepId: 'STR_S03', rewardStrategyCode: 'RP_STR_S03_STD', priority: 1 },
      { populationTag: 'HN_STROKE_HIGH_RISK', milestoneId: 'MS_STROKE_02', stepId: 'STR_S03', rewardStrategyCode: 'RP_STR_S03_HR', priority: 1 },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // 6. HEALTHY_ADULT — 健康成人主动健康
  // ══════════════════════════════════════════════════════════
  {
    diseaseCode: 'HEALTHY_ADULT',
    diseaseName: '健康成人主动健康',
    diseaseNameEn: 'Healthy Adult Proactive Health',
    color: 'green',
    queueRules: [
      { code: 'HL_HEALTHY_STRICT', name: '参保健康成人队列', diseaseCode: 'HEALTHY_ADULT', tier: 'QUEUE',
        identificationRules: { all_of: [
          { source: 'insured_basic', field: 'INSUR_TYPE', op: 'in', value: ['职工', '居民'], label: '已参保' },
          { source: 'setl_diag_list_d', field: 'DIAG_CODE', op: 'exists', within_days: 365, label: '近365天无慢病诊断' },
        ]},
        targetCount: 8600, currentCount: 7820, enrolledCount: 6480, parentAudienceTag: 'L0_healthy' },
      { code: 'HL_CV_RISK_MID', name: '心血管中危人群', diseaseCode: 'HEALTHY_ADULT', tier: 'HIGH_RISK',
        identificationRules: { all_of: [
          { source: 'health_assessments', field: 'cv_risk_score', op: 'gte', value: 5, label: '心血管风险评分≥5分' },
          { source: 'vital_measurements', field: 'measurement_type', op: 'exists', label: '已有血压测量记录' },
        ]},
        targetCount: 1240, currentCount: 1108, enrolledCount: 960, parentAudienceTag: 'L1_high_risk' },
    ],
    milestones: [
      { milestoneId: 'MS_HL_ONBOARD_30D', name: '30天主动健康启动', diseaseCode: 'HEALTHY_ADULT', timeWindowDays: 30, escalationPolicy: '14天未完成推送运动激励',
        steps: [
          { stepId: 'HL_S01', taskCode: 'T_HL_ASSESS', taskName: '完成健康风险自评并生成清单', evidenceCode: 'EV_HL_ASSESS_SUBMIT', deadlineDays: 3, reminderDays: [1, 2, 3] },
          { stepId: 'HL_S02', taskCode: 'T_HL_ACTIVITY_7D', taskName: '连续7天运动达标', evidenceCode: 'EV_HL_ACTIVITY_7D', deadlineDays: 14, reminderDays: [1,2,3,4,5,6,7] },
          { stepId: 'HL_S03', taskCode: 'T_HL_EXAM_APPT', taskName: '预约一次体检/筛查', evidenceCode: 'EV_HL_CHECK_APPT', deadlineDays: 30, reminderDays: [7, 14, 21] },
        ] },
      { milestoneId: 'MS_HL_SCREEN_ANNUAL', name: '年度体检与筛查完成', diseaseCode: 'HEALTHY_ADULT', timeWindowDays: 365, escalationPolicy: '每季度推送一次体检券',
        steps: [
          { stepId: 'HL_S04', taskCode: 'T_HL_COUPON_CLAIM', taskName: '领取体检券并预约', evidenceCode: 'EV_HL_COUPON_CLAIM', deadlineDays: 7, reminderDays: [1, 3, 7] },
          { stepId: 'HL_S05', taskCode: 'T_HL_EXAM_ANNUAL', taskName: '完成到检（体检发生）', evidenceCode: 'EV_HL_EXAM_DONE', deadlineDays: 60, reminderDays: [7, 14, 30] },
          { stepId: 'HL_S06', taskCode: 'T_HL_REPORT_REVIEW', taskName: '查看报告并完成解读', evidenceCode: 'EV_HL_REPORT_REVIEW', deadlineDays: 30, reminderDays: [3, 7, 14] },
        ] },
    ],
    evidenceRules: [
      { code: 'EV_HL_ASSESS_SUBMIT', name: '健康自评问卷提交', diseaseCode: 'HEALTHY_ADULT', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'HEALTH_SELF_EVAL', timeWindowDays: 3 },
      { code: 'EV_HL_ACTIVITY_7D', name: '连续7天运动达标', diseaseCode: 'HEALTHY_ADULT', sourceType: 'PLATFORM_DB', sourceTable: 'vital_measurements', sourceField: 'measurement_type', matchType: 'COUNT', matchValue: 'STEPS|count>=7|days=7', timeWindowDays: 7 },
      { code: 'EV_HL_CHECK_APPT', name: '体检预约完成', diseaseCode: 'HEALTHY_ADULT', sourceType: 'PLATFORM_DB', sourceTable: 'appointments', sourceField: 'appointment_type', matchType: 'KEYWORD', matchValue: 'CHECKUP', timeWindowDays: 30 },
      { code: 'EV_HL_COUPON_CLAIM', name: '体检券领取', diseaseCode: 'HEALTHY_ADULT', sourceType: 'PLATFORM_DB', sourceTable: 'benefit_records', sourceField: 'benefit_type', matchType: 'KEYWORD', matchValue: 'CHECKUP_COUPON', timeWindowDays: 7 },
      { code: 'EV_HL_EXAM_DONE', name: '体检到检完成', diseaseCode: 'HEALTHY_ADULT', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '体检|健康检查', timeWindowDays: 60 },
      { code: 'EV_HL_REPORT_REVIEW', name: '体检报告解读完成', diseaseCode: 'HEALTHY_ADULT', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'REPORT_REVIEW', timeWindowDays: 30 },
    ],
    benefitItems: [
      { code: 'BEN_DRINK_10', name: '饮品券 10元', tier: 'LOW', category: '生活券', value: 10, unit: '元', validDays: 8 },
      { code: 'BEN_SUPERMARKET_20', name: '超市券 20元', tier: 'LOW', category: '生活券', value: 20, unit: '元', validDays: 16 },
      { code: 'BEN_BIKE_7D', name: '共享单车会员7天', tier: 'LOW', category: '运动生活方式', value: 7, unit: '天', validDays: 5 },
      { code: 'BEN_SPORT_7D', name: '运动会员 7天', tier: 'LOW', category: '运动生活方式', value: 7, unit: '天', validDays: 8 },
      { code: 'BEN_VISION', name: '验光服务券', tier: 'MED', category: '体检优惠', value: 1, unit: '次', validDays: 15 },
      { code: 'BEN_ORAL', name: '口腔检查券', tier: 'MED', category: '体检优惠', value: 1, unit: '次', validDays: 25 },
      { code: 'BEN_REPORT_REVIEW_HL', name: '体检报告解读 1次', tier: 'MED', category: '健康咨询', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_ONLINE_CONSULT_HL', name: '线上健康咨询 1次', tier: 'LOW', category: '健康咨询', value: 1, unit: '次', validDays: 20 },
    ],
    rewardStrategies: [
      { code: 'RP_HL_S01_STD', name: '健康自评-标准', milestoneId: 'MS_HL_ONBOARD_30D', stepId: 'HL_S01', populationTier: 'QUEUE', benefitCodes: ['BEN_DRINK_10'], totalCapValue: 10 },
      { code: 'RP_HL_S02_STD', name: '运动打卡-标准', milestoneId: 'MS_HL_ONBOARD_30D', stepId: 'HL_S02', populationTier: 'QUEUE', benefitCodes: ['BEN_BIKE_7D', 'BEN_DRINK_10'], totalCapValue: 10 },
      { code: 'RP_HL_S05_STD', name: '体检到检-标准', milestoneId: 'MS_HL_SCREEN_ANNUAL', stepId: 'HL_S05', populationTier: 'QUEUE', benefitCodes: ['BEN_SUPERMARKET_20'], totalCapValue: 20 },
      { code: 'RP_HL_S06_STD', name: '报告解读-标准', milestoneId: 'MS_HL_SCREEN_ANNUAL', stepId: 'HL_S06', populationTier: 'QUEUE', benefitCodes: ['BEN_REPORT_REVIEW_HL'], totalCapValue: 0 },
    ],
    benefitMatrix: [
      { populationTag: 'HL_HEALTHY_STRICT', milestoneId: 'MS_HL_ONBOARD_30D', stepId: 'HL_S01', rewardStrategyCode: 'RP_HL_S01_STD', priority: 1 },
      { populationTag: 'HL_HEALTHY_STRICT', milestoneId: 'MS_HL_ONBOARD_30D', stepId: 'HL_S02', rewardStrategyCode: 'RP_HL_S02_STD', priority: 1 },
      { populationTag: 'HL_HEALTHY_STRICT', milestoneId: 'MS_HL_SCREEN_ANNUAL', stepId: 'HL_S05', rewardStrategyCode: 'RP_HL_S05_STD', priority: 1 },
      { populationTag: 'HL_HEALTHY_STRICT', milestoneId: 'MS_HL_SCREEN_ANNUAL', stepId: 'HL_S06', rewardStrategyCode: 'RP_HL_S06_STD', priority: 1 },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // 7. CHILDREN — 儿童健康管理
  // ══════════════════════════════════════════════════════════
  {
    diseaseCode: 'CHILDREN',
    diseaseName: '儿童健康管理',
    diseaseNameEn: 'Pediatric Health Management',
    color: 'teal',
    queueRules: [
      { code: 'CH_0_6', name: '0-6岁儿童队列', diseaseCode: 'CHILDREN', tier: 'QUEUE',
        identificationRules: { all_of: [
          { source: 'insured_basic', field: 'AGE', op: 'lte', value: 6, label: '年龄≤6岁' },
          { source: 'insured_basic', field: 'INSUR_TYPE', op: 'in', value: ['居民'], label: '已参居民医保' },
        ]},
        targetCount: 3200, currentCount: 2840, enrolledCount: 2560, parentAudienceTag: 'child' },
      { code: 'CH_7_17', name: '7-17岁青少年队列', diseaseCode: 'CHILDREN', tier: 'HIGH_RISK',
        identificationRules: { all_of: [
          { source: 'insured_basic', field: 'AGE', op: 'gte', value: 7, label: '年龄≥7岁' },
          { source: 'insured_basic', field: 'AGE', op: 'lte', value: 17, label: '年龄≤17岁' },
          { source: 'insured_basic', field: 'INSUR_TYPE', op: 'in', value: ['居民'] },
        ]},
        targetCount: 2800, currentCount: 2520, enrolledCount: 2240, parentAudienceTag: 'child' },
    ],
    milestones: [
      { milestoneId: 'MS_CH_ONBOARD_14D', name: '14天建档与机构选择', diseaseCode: 'CHILDREN', timeWindowDays: 14, escalationPolicy: '14天未完成电话联系家属',
        steps: [
          { stepId: 'CH_S01', taskCode: 'T_CH_AUTH', taskName: '家属代办：补充儿童信息并完成授权', evidenceCode: 'EV_CH_AUTH_OK', deadlineDays: 3, reminderDays: [1, 2, 3] },
          { stepId: 'CH_S02', taskCode: 'T_CH_APPT', taskName: '选择社区机构并完成首次预约', evidenceCode: 'EV_CH_APPT_OK', deadlineDays: 14, reminderDays: [3, 7, 14] },
        ] },
      { milestoneId: 'MS_CH_WELLCHILD_AGE', name: '当期儿保体检闭环', diseaseCode: 'CHILDREN', timeWindowDays: 30, escalationPolicy: '超期提醒家属',
        steps: [
          { stepId: 'CH_S03', taskCode: 'T_CH_COUPON_CLAIM', taskName: '领取儿保服务权益/券', evidenceCode: 'EV_CH_COUPON_CLAIM', deadlineDays: 7, reminderDays: [1, 3, 7] },
          { stepId: 'CH_S04', taskCode: 'T_CH_WELLCHILD_DUE', taskName: '完成当期儿保到检', evidenceCode: 'EV_CH_WELLCHILD_DONE', deadlineDays: 30, reminderDays: [7, 14, 21] },
          { stepId: 'CH_S05', taskCode: 'T_CH_GUIDANCE_READ', taskName: '结果回传与指导确认', evidenceCode: 'EV_CH_GUIDANCE_OK', deadlineDays: 14, reminderDays: [3, 7, 14] },
        ] },
      { milestoneId: 'MS_CH_VACCINE_AGE', name: '当龄免疫规划完成', diseaseCode: 'CHILDREN', timeWindowDays: 60, escalationPolicy: '超期推送疫苗提醒',
        steps: [
          { stepId: 'CH_S06', taskCode: 'T_CH_VACCINE_DUE', taskName: '完成当龄应种疫苗', evidenceCode: 'EV_CH_VACCINE_DONE', deadlineDays: 60, reminderDays: [7, 14, 30] },
        ] },
    ],
    evidenceRules: [
      { code: 'EV_CH_AUTH_OK', name: '儿童建档授权完成', diseaseCode: 'CHILDREN', sourceType: 'PLATFORM_DB', sourceTable: 'member_profiles', sourceField: 'guardian_authorized', matchType: 'EXISTS', matchValue: 'true', timeWindowDays: 3 },
      { code: 'EV_CH_APPT_OK', name: '儿保预约完成', diseaseCode: 'CHILDREN', sourceType: 'PLATFORM_DB', sourceTable: 'appointments', sourceField: 'appointment_type', matchType: 'KEYWORD', matchValue: 'WELLCHILD', timeWindowDays: 14 },
      { code: 'EV_CH_COUPON_CLAIM', name: '儿保券领取', diseaseCode: 'CHILDREN', sourceType: 'PLATFORM_DB', sourceTable: 'benefit_records', sourceField: 'benefit_type', matchType: 'KEYWORD', matchValue: 'WELLCHILD_COUPON', timeWindowDays: 7 },
      { code: 'EV_CH_WELLCHILD_DONE', name: '儿保到检完成', diseaseCode: 'CHILDREN', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '儿童健康检查|儿保', timeWindowDays: 30 },
      { code: 'EV_CH_GUIDANCE_OK', name: '儿保指导确认', diseaseCode: 'CHILDREN', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'WELLCHILD_GUIDANCE', timeWindowDays: 14 },
      { code: 'EV_CH_VACCINE_DONE', name: '疫苗接种完成', diseaseCode: 'CHILDREN', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '免疫规划|疫苗接种', timeWindowDays: 60 },
    ],
    benefitItems: [
      { code: 'BEN_MOM_BABY_20', name: '母婴用品券 20元', tier: 'LOW', category: '生活券', value: 20, unit: '元', validDays: 16 },
      { code: 'BEN_SUPERMARKET_20', name: '超市券 20元', tier: 'LOW', category: '生活券', value: 20, unit: '元', validDays: 16 },
      { code: 'BEN_PED_ONLINE', name: '线上儿科咨询 1次', tier: 'LOW', category: '健康咨询', value: 1, unit: '次', validDays: 25 },
      { code: 'BEN_VISION_CHILD', name: '儿童视力检查券', tier: 'MED', category: '体检优惠', value: 1, unit: '次', validDays: 20 },
      { code: 'BEN_FLUORIDE', name: '口腔涂氟券', tier: 'MED', category: '体检优惠', value: 1, unit: '次', validDays: 25 },
      { code: 'BEN_WELLCHILD_COUPON', name: '儿童健康检查券', tier: 'MED', category: '体检优惠', value: 1, unit: '次', validDays: 30 },
    ],
    rewardStrategies: [
      { code: 'RP_CH_S01_STD', name: '建档授权-标准', milestoneId: 'MS_CH_ONBOARD_14D', stepId: 'CH_S01', populationTier: 'QUEUE', benefitCodes: ['BEN_PED_ONLINE'], totalCapValue: 0 },
      { code: 'RP_CH_S04_STD', name: '儿保到检-标准', milestoneId: 'MS_CH_WELLCHILD_AGE', stepId: 'CH_S04', populationTier: 'QUEUE', benefitCodes: ['BEN_WELLCHILD_COUPON', 'BEN_MOM_BABY_20'], totalCapValue: 20 },
      { code: 'RP_CH_S06_STD', name: '疫苗接种-标准', milestoneId: 'MS_CH_VACCINE_AGE', stepId: 'CH_S06', populationTier: 'QUEUE', benefitCodes: ['BEN_SUPERMARKET_20'], totalCapValue: 20 },
    ],
    benefitMatrix: [
      { populationTag: 'CH_0_6', milestoneId: 'MS_CH_ONBOARD_14D', stepId: 'CH_S01', rewardStrategyCode: 'RP_CH_S01_STD', priority: 1 },
      { populationTag: 'CH_0_6', milestoneId: 'MS_CH_WELLCHILD_AGE', stepId: 'CH_S04', rewardStrategyCode: 'RP_CH_S04_STD', priority: 1 },
      { populationTag: 'CH_0_6', milestoneId: 'MS_CH_VACCINE_AGE', stepId: 'CH_S06', rewardStrategyCode: 'RP_CH_S06_STD', priority: 1 },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // 8. DEM — 老年期痴呆/认知障碍
  // ══════════════════════════════════════════════════════════
  {
    diseaseCode: 'DEM',
    diseaseName: '老年期痴呆/认知障碍',
    diseaseNameEn: 'Dementia / Cognitive Impairment',
    color: 'purple',
    queueRules: [
      {
        code: 'DEM_SCREEN_65P',
        name: '65岁及以上认知初筛人群',
        diseaseCode: 'DEM',
        tier: 'QUEUE',
        identificationRules: {
          all_of: [
            { source: 'member_profile', field: 'age', op: 'gte', value: 65, label: '年龄≥65岁' },
          ],
        },
        targetCount: 800,
        currentCount: 620,
        enrolledCount: 510,
        parentAudienceTag: 'N03_dementia_risk',
      },
      {
        code: 'DEM_HIGHCARE',
        name: '确诊痴呆/高照护需求人群',
        diseaseCode: 'DEM',
        tier: 'HIGH_RISK',
        identificationRules: {
          any_of: [
            { source: 'setl_diag_list_d', field: 'DIAG_CODE', op: 'in', value: ['F00', 'F01', 'F02', 'F03', 'G30'], min_count_12m: 1, label: '痴呆相关诊断(F00-F03/G30)≥1次' },
          ],
        },
        targetCount: 180,
        currentCount: 142,
        enrolledCount: 118,
        parentAudienceTag: 'N03_dementia_risk',
      },
    ],
    milestones: [
      {
        milestoneId: 'MS_DEM_01',
        name: '年度认知初筛',
        diseaseCode: 'DEM',
        timeWindowDays: 30,
        escalationPolicy: '30天未完成转人工随访',
        steps: [
          { stepId: 'DEM_S01', taskCode: 'T_DEM_001', taskName: '认知初筛预约/完成', evidenceCode: 'EV_DEM_SCREEN_30D', deadlineDays: 30, reminderDays: [7, 14, 21] },
        ],
      },
      {
        milestoneId: 'MS_DEM_02',
        name: '疑似异常进一步评估',
        diseaseCode: 'DEM',
        timeWindowDays: 30,
        escalationPolicy: '30天未完成推送专科挂号协助',
        steps: [
          { stepId: 'DEM_S02', taskCode: 'T_DEM_002', taskName: '完善认知评估/专科就诊', evidenceCode: 'EV_DEM_EVAL_30D', deadlineDays: 30, reminderDays: [7, 14, 21] },
        ],
      },
      {
        milestoneId: 'MS_DEM_03',
        name: '照护需求首次评估',
        diseaseCode: 'DEM',
        timeWindowDays: 30,
        escalationPolicy: '30天未完成触发长护险申请协助',
        steps: [
          { stepId: 'DEM_S03', taskCode: 'T_DEM_003', taskName: '照护需求评估', evidenceCode: 'EV_DEM_CARE_30D', deadlineDays: 30, reminderDays: [7, 14, 21] },
          { stepId: 'DEM_S04', taskCode: 'T_DEM_004', taskName: '照护者教育', evidenceCode: 'EV_DEM_CAREGIVER_EDU', deadlineDays: 30, reminderDays: [7, 14] },
        ],
      },
      {
        milestoneId: 'MS_DEM_04',
        name: '6月照护复评',
        diseaseCode: 'DEM',
        timeWindowDays: 180,
        escalationPolicy: '超期触发Care Gap告警',
        steps: [
          { stepId: 'DEM_S05', taskCode: 'T_DEM_005', taskName: '6月照护复评', evidenceCode: 'EV_DEM_REVIEW_6M', deadlineDays: 180, reminderDays: [30, 90, 150] },
        ],
      },
      {
        milestoneId: 'MS_DEM_05',
        name: '年度总评估',
        diseaseCode: 'DEM',
        timeWindowDays: 365,
        escalationPolicy: '超期推送年度评估挂号协助',
        steps: [
          { stepId: 'DEM_S06', taskCode: 'T_DEM_006', taskName: '12月年度重筛/总评估', evidenceCode: 'EV_DEM_ANNUAL_12M', deadlineDays: 365, reminderDays: [30, 90, 180, 270] },
        ],
      },
    ],
    evidenceRules: [
      { code: 'EV_DEM_SCREEN_30D', name: '30天内认知初筛完成', diseaseCode: 'DEM', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'DEM_SCREEN', timeWindowDays: 30 },
      { code: 'EV_DEM_EVAL_30D', name: '30天内完成进一步评估或专科就诊', diseaseCode: 'DEM', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '认知评估|神经内科', timeWindowDays: 30 },
      { code: 'EV_DEM_CARE_30D', name: '30天内完成照护评估', diseaseCode: 'DEM', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'DEM_CARE_EVAL', timeWindowDays: 30 },
      { code: 'EV_DEM_CAREGIVER_EDU', name: '家属教育完成', diseaseCode: 'DEM', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'DEM_CAREGIVER_EDU', timeWindowDays: 30 },
      { code: 'EV_DEM_REVIEW_6M', name: '6月复评完成', diseaseCode: 'DEM', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'DEM_REVIEW', timeWindowDays: 180 },
      { code: 'EV_DEM_ANNUAL_12M', name: '12月年度评估完成', diseaseCode: 'DEM', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'DEM_ANNUAL', timeWindowDays: 365 },
    ],
    benefitItems: [
      { code: 'BEN_DEM_ONLINE_CONSULT', name: '在线问诊 1次', tier: 'LOW', category: '健康咨询', diseaseCode: 'DEM', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_DEM_APPT_ASSIST', name: '挂号协助 1次', tier: 'MED', category: '挂号协助', diseaseCode: 'DEM', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_DEM_CARE_CONSULT', name: '照护咨询 1次', tier: 'MED', category: '健康咨询', diseaseCode: 'DEM', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_DEM_LTC_ASSIST', name: '长护险申请协助', tier: 'HIGH', category: '政策申请', diseaseCode: 'DEM', value: 1, unit: '次', validDays: 60 },
    ],
    rewardStrategies: [
      { code: 'RP_DEM_S01_STD', name: '认知初筛完成-标准', milestoneId: 'MS_DEM_01', stepId: 'DEM_S01', populationTier: 'QUEUE', benefitCodes: ['BEN_DEM_ONLINE_CONSULT'], totalCapValue: 0 },
      { code: 'RP_DEM_S03_HR', name: '照护评估完成-高危', milestoneId: 'MS_DEM_03', stepId: 'DEM_S03', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_DEM_CARE_CONSULT', 'BEN_DEM_LTC_ASSIST'], totalCapValue: 0 },
      { code: 'RP_DEM_S06_HR', name: '年度总评估-高危', milestoneId: 'MS_DEM_05', stepId: 'DEM_S06', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_DEM_APPT_ASSIST'], totalCapValue: 0 },
    ],
    benefitMatrix: [
      { populationTag: 'DEM_SCREEN_65P', milestoneId: 'MS_DEM_01', stepId: 'DEM_S01', rewardStrategyCode: 'RP_DEM_S01_STD', priority: 1 },
      { populationTag: 'DEM_HIGHCARE', milestoneId: 'MS_DEM_03', stepId: 'DEM_S03', rewardStrategyCode: 'RP_DEM_S03_HR', priority: 1 },
      { populationTag: 'DEM_HIGHCARE', milestoneId: 'MS_DEM_05', stepId: 'DEM_S06', rewardStrategyCode: 'RP_DEM_S06_HR', priority: 1 },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // 9. HF — 慢性心力衰竭
  // ══════════════════════════════════════════════════════════
  {
    diseaseCode: 'HF',
    diseaseName: '慢性心力衰竭',
    diseaseNameEn: 'Chronic Heart Failure',
    color: 'rose',
    queueRules: [
      {
        code: 'HF_QUEUE',
        name: '慢性心力衰竭管理队列',
        diseaseCode: 'HF',
        tier: 'QUEUE',
        identificationRules: {
          any_of: [
            { source: 'setl_diag_list_d', field: 'DIAG_CODE', op: 'in', value: ['I50', 'I50.0', 'I50.1', 'I50.9'], min_count_12m: 1, label: '近12个月心力衰竭诊断(I50)≥1次' },
          ],
        },
        targetCount: 560,
        currentCount: 438,
        enrolledCount: 370,
        parentAudienceTag: 'V07_heart_failure',
      },
      {
        code: 'HF_HIGH',
        name: '慢性心力衰竭高危管理组',
        diseaseCode: 'HF',
        tier: 'HIGH_RISK',
        identificationRules: {
          all_of: [
            { source: 'setl_diag_list_d', field: 'DIAG_CODE', op: 'in', value: ['I50', 'I50.0', 'I50.1', 'I50.9'], label: '已入心衰队列' },
            { source: 'setl_detl_d', field: 'HOSP_LVL', op: 'exists', within_days: 90, label: '近90天有住院记录（心衰急性加重）' },
          ],
        },
        targetCount: 140,
        currentCount: 112,
        enrolledCount: 94,
        parentAudienceTag: 'V07_heart_failure_severe',
      },
    ],
    milestones: [
      {
        milestoneId: 'MS_HF_01',
        name: '出院后7天随访',
        diseaseCode: 'HF',
        timeWindowDays: 7,
        escalationPolicy: '7天未完成转人工随访',
        steps: [
          { stepId: 'HF_S01', taskCode: 'T_HF_001', taskName: '7天随访/问诊', evidenceCode: 'EV_HF_FOLLOWUP_7D', deadlineDays: 7, reminderDays: [1, 3, 5, 7] },
        ],
      },
      {
        milestoneId: 'MS_HF_02',
        name: '30天药物与复诊',
        diseaseCode: 'HF',
        timeWindowDays: 30,
        escalationPolicy: '30天未完成推送挂号协助',
        steps: [
          { stepId: 'HF_S02', taskCode: 'T_HF_002', taskName: '关键药续方/购药（利尿剂/β受体阻滞剂/RASI/SGLT2）', evidenceCode: 'EV_HF_KEY_DRUG_30D', deadlineDays: 30, reminderDays: [1, 7, 14, 21] },
          { stepId: 'HF_S03', taskCode: 'T_HF_003', taskName: '30天复诊/问诊', evidenceCode: 'EV_HF_FOLLOWUP_30D', deadlineDays: 30, reminderDays: [7, 14, 21] },
        ],
      },
      {
        milestoneId: 'MS_HF_03',
        name: '3月关键实验室复查',
        diseaseCode: 'HF',
        timeWindowDays: 84,
        escalationPolicy: '超期触发Care Gap告警',
        steps: [
          { stepId: 'HF_S04', taskCode: 'T_HF_004', taskName: '3月关键实验室复查（NT-proBNP/肾功能/电解质）', evidenceCode: 'EV_HF_LABS_3M', deadlineDays: 84, reminderDays: [14, 30, 60] },
        ],
      },
      {
        milestoneId: 'MS_HF_04',
        name: '6月中期复查',
        diseaseCode: 'HF',
        timeWindowDays: 180,
        escalationPolicy: '超期触发Care Gap告警',
        steps: [
          { stepId: 'HF_S05', taskCode: 'T_HF_005', taskName: '6月随访', evidenceCode: 'EV_HF_FOLLOWUP_6M', deadlineDays: 180, reminderDays: [30, 90, 150] },
          { stepId: 'HF_S06', taskCode: 'T_HF_006', taskName: '6月复查/心电图/超声心动图', evidenceCode: 'EV_HF_CHECK_6M', deadlineDays: 180, reminderDays: [30, 90, 150] },
        ],
      },
      {
        milestoneId: 'MS_HF_05',
        name: '9月依从性强化',
        diseaseCode: 'HF',
        timeWindowDays: 270,
        escalationPolicy: '超期推送陪诊（高危）',
        steps: [
          { stepId: 'HF_S07', taskCode: 'T_HF_007', taskName: '9月依从性强化随访', evidenceCode: 'EV_HF_FOLLOWUP_9M', deadlineDays: 270, reminderDays: [30, 90, 180, 240] },
        ],
      },
      {
        milestoneId: 'MS_HF_06',
        name: '12月年度总评估',
        diseaseCode: 'HF',
        timeWindowDays: 365,
        escalationPolicy: '超期推送年度挂号协助',
        steps: [
          { stepId: 'HF_S08', taskCode: 'T_HF_008', taskName: '12月年度随访', evidenceCode: 'EV_HF_ANNUAL_12M', deadlineDays: 365, reminderDays: [30, 90, 180, 270] },
          { stepId: 'HF_S09', taskCode: 'T_HF_009', taskName: '12月年度复查（心脏超声/NT-proBNP）', evidenceCode: 'EV_HF_ANNUAL_12M', deadlineDays: 365, reminderDays: [30, 90, 180, 270] },
        ],
      },
    ],
    evidenceRules: [
      { code: 'EV_HF_FOLLOWUP_7D', name: '7天随访完成', diseaseCode: 'HF', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|ONLINE_CONSULT', timeWindowDays: 7 },
      { code: 'EV_HF_KEY_DRUG_30D', name: '关键药记录（30天不断档）', diseaseCode: 'HF', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'MED_LIST_CODG', matchType: 'KEYWORD', matchValue: '利尿剂|β受体阻滞剂|RASI|SGLT2', timeWindowDays: 30 },
      { code: 'EV_HF_FOLLOWUP_30D', name: '30天随访', diseaseCode: 'HF', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|ONLINE_CONSULT', timeWindowDays: 30 },
      { code: 'EV_HF_LABS_3M', name: '3月实验室复查完成', diseaseCode: 'HF', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: 'NT-proBNP|肾功能|电解质', timeWindowDays: 84 },
      { code: 'EV_HF_FOLLOWUP_6M', name: '6月随访', diseaseCode: 'HF', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|ONLINE_CONSULT', timeWindowDays: 180 },
      { code: 'EV_HF_CHECK_6M', name: '6月复查完成（心电图/超声）', diseaseCode: 'HF', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '心脏超声|超声心动|心电图', timeWindowDays: 180 },
      { code: 'EV_HF_FOLLOWUP_9M', name: '9月随访完成', diseaseCode: 'HF', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|ONLINE_CONSULT', timeWindowDays: 270 },
      { code: 'EV_HF_ANNUAL_12M', name: '年度评估完成', diseaseCode: 'HF', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'ANNUAL_REVIEW', timeWindowDays: 365 },
    ],
    benefitItems: [
      { code: 'BEN_HF_ONLINE_CONSULT', name: '在线问诊 1次', tier: 'LOW', category: '健康咨询', diseaseCode: 'HF', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_HF_PHARM_COUPON', name: '购药券 20元', tier: 'MED', category: '购药券', diseaseCode: 'HF', value: 20, unit: '元', validDays: 30 },
      { code: 'BEN_HF_APPT_ASSIST', name: '挂号协助 1次', tier: 'MED', category: '挂号协助', diseaseCode: 'HF', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_HF_ACCOMPANY', name: '陪诊服务 1次', tier: 'HIGH', category: '陪诊', diseaseCode: 'HF', value: 1, unit: '次', validDays: 30 },
    ],
    rewardStrategies: [
      { code: 'RP_HF_S01_HR', name: '7天随访-高危', milestoneId: 'MS_HF_01', stepId: 'HF_S01', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_HF_ONLINE_CONSULT', 'BEN_HF_APPT_ASSIST'], totalCapValue: 0 },
      { code: 'RP_HF_S02_STD', name: '续药记录-标准', milestoneId: 'MS_HF_02', stepId: 'HF_S02', populationTier: 'QUEUE', benefitCodes: ['BEN_HF_PHARM_COUPON'], totalCapValue: 20 },
      { code: 'RP_HF_S02_HR', name: '续药记录-高危', milestoneId: 'MS_HF_02', stepId: 'HF_S02', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_HF_PHARM_COUPON', 'BEN_HF_ONLINE_CONSULT'], totalCapValue: 20 },
      { code: 'RP_HF_S07_HR', name: '9月强化随访-高危', milestoneId: 'MS_HF_05', stepId: 'HF_S07', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_HF_ACCOMPANY'], totalCapValue: 0 },
    ],
    benefitMatrix: [
      { populationTag: 'HF_HIGH', milestoneId: 'MS_HF_01', stepId: 'HF_S01', rewardStrategyCode: 'RP_HF_S01_HR', priority: 1 },
      { populationTag: 'HF_QUEUE', milestoneId: 'MS_HF_02', stepId: 'HF_S02', rewardStrategyCode: 'RP_HF_S02_STD', priority: 1 },
      { populationTag: 'HF_HIGH', milestoneId: 'MS_HF_02', stepId: 'HF_S02', rewardStrategyCode: 'RP_HF_S02_HR', priority: 1 },
      { populationTag: 'HF_HIGH', milestoneId: 'MS_HF_05', stepId: 'HF_S07', rewardStrategyCode: 'RP_HF_S07_HR', priority: 1 },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // 10. FX — 老年髋部/脆性骨折
  // ══════════════════════════════════════════════════════════
  {
    diseaseCode: 'FX',
    diseaseName: '老年髋部骨折/脆性骨折后',
    diseaseNameEn: 'Hip / Fragility Fracture',
    color: 'amber',
    queueRules: [
      {
        code: 'FX_QUEUE',
        name: '老年髋部骨折/脆性骨折后管理队列',
        diseaseCode: 'FX',
        tier: 'QUEUE',
        identificationRules: {
          any_of: [
            { source: 'setl_diag_list_d', field: 'DIAG_CODE', op: 'in', value: ['S72', 'S72.0', 'S72.1', 'M80'], min_count_12m: 1, label: '近12个月髋部骨折/脆性骨折诊断≥1次' },
          ],
        },
        targetCount: 320,
        currentCount: 248,
        enrolledCount: 196,
        parentAudienceTag: 'N01_fracture_rehab',
      },
      {
        code: 'FX_HIGH',
        name: '高跌倒/高失能风险管理组',
        diseaseCode: 'FX',
        tier: 'HIGH_RISK',
        identificationRules: {
          all_of: [
            { source: 'setl_diag_list_d', field: 'DIAG_CODE', op: 'in', value: ['S72', 'S72.0', 'S72.1'], label: '已入骨折队列' },
            { source: 'member_profile', field: 'age', op: 'gte', value: 75, label: '年龄≥75岁（高失能风险）' },
          ],
        },
        targetCount: 80,
        currentCount: 64,
        enrolledCount: 52,
        parentAudienceTag: 'N01_fracture_rehab',
      },
    ],
    milestones: [
      {
        milestoneId: 'MS_FX_01',
        name: '出院后7天随访',
        diseaseCode: 'FX',
        timeWindowDays: 7,
        escalationPolicy: '7天未完成转人工随访',
        steps: [
          { stepId: 'FX_S01', taskCode: 'T_FX_001', taskName: '出院后7天随访', evidenceCode: 'EV_FX_FOLLOWUP_7D', deadlineDays: 7, reminderDays: [1, 3, 5, 7] },
        ],
      },
      {
        milestoneId: 'MS_FX_02',
        name: '30天康复启动',
        diseaseCode: 'FX',
        timeWindowDays: 30,
        escalationPolicy: '30天未完成推送康复协助',
        steps: [
          { stepId: 'FX_S02', taskCode: 'T_FX_002', taskName: '30天康复训练/评估', evidenceCode: 'EV_FX_REHAB_30D', deadlineDays: 30, reminderDays: [7, 14, 21] },
        ],
      },
      {
        milestoneId: 'MS_FX_03',
        name: '3月骨健康评估',
        diseaseCode: 'FX',
        timeWindowDays: 84,
        escalationPolicy: '超期触发Care Gap告警',
        steps: [
          { stepId: 'FX_S03', taskCode: 'T_FX_003', taskName: '3月骨健康实验室检查（血钙/磷/25-羟维生素D）', evidenceCode: 'EV_FX_BONE_LABS_3M', deadlineDays: 84, reminderDays: [14, 30, 60] },
        ],
      },
      {
        milestoneId: 'MS_FX_04',
        name: '6月功能/骨健康复评',
        diseaseCode: 'FX',
        timeWindowDays: 180,
        escalationPolicy: '超期触发Care Gap告警',
        steps: [
          { stepId: 'FX_S04', taskCode: 'T_FX_004', taskName: '6月功能复评（ADL/步行能力）', evidenceCode: 'EV_FX_FUNC_6M', deadlineDays: 180, reminderDays: [30, 90, 150] },
          { stepId: 'FX_S05', taskCode: 'T_FX_005', taskName: '6月骨密度/骨健康复查（DXA）', evidenceCode: 'EV_FX_DXA_6M', deadlineDays: 180, reminderDays: [30, 90, 150] },
        ],
      },
      {
        milestoneId: 'MS_FX_05',
        name: '12月年度评估',
        diseaseCode: 'FX',
        timeWindowDays: 365,
        escalationPolicy: '超期推送年度挂号协助',
        steps: [
          { stepId: 'FX_S06', taskCode: 'T_FX_006', taskName: '12月年度评估', evidenceCode: 'EV_FX_ANNUAL_12M', deadlineDays: 365, reminderDays: [30, 90, 180, 270] },
        ],
      },
    ],
    evidenceRules: [
      { code: 'EV_FX_FOLLOWUP_7D', name: '7天随访完成', diseaseCode: 'FX', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|ONLINE_CONSULT', timeWindowDays: 7 },
      { code: 'EV_FX_REHAB_30D', name: '30天康复评估/训练完成', diseaseCode: 'FX', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'REHAB|PHYSICAL_THERAPY', timeWindowDays: 30 },
      { code: 'EV_FX_BONE_LABS_3M', name: '3月骨健康实验室检查完成', diseaseCode: 'FX', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '血钙|血磷|25-羟维生素D|维生素D', timeWindowDays: 84 },
      { code: 'EV_FX_FUNC_6M', name: '6月功能复评完成', diseaseCode: 'FX', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'FX_FUNC_EVAL', timeWindowDays: 180 },
      { code: 'EV_FX_DXA_6M', name: '6月骨密度/骨健康复查完成', diseaseCode: 'FX', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: 'DXA|骨密度', timeWindowDays: 180 },
      { code: 'EV_FX_ANNUAL_12M', name: '年度评估完成', diseaseCode: 'FX', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'FX_ANNUAL', timeWindowDays: 365 },
    ],
    benefitItems: [
      { code: 'BEN_FX_ONLINE_CONSULT', name: '在线问诊 1次', tier: 'LOW', category: '健康咨询', diseaseCode: 'FX', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_FX_REHAB_COUPON', name: '康复服务券 30元', tier: 'MED', category: '康复服务', diseaseCode: 'FX', value: 30, unit: '元', validDays: 30 },
      { code: 'BEN_FX_APPT_ASSIST', name: '挂号协助 1次', tier: 'MED', category: '挂号协助', diseaseCode: 'FX', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_FX_LTC_ASSIST', name: '长护险申请协助', tier: 'HIGH', category: '政策申请', diseaseCode: 'FX', value: 1, unit: '次', validDays: 60 },
    ],
    rewardStrategies: [
      { code: 'RP_FX_S01_HR', name: '7天随访-高危', milestoneId: 'MS_FX_01', stepId: 'FX_S01', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_FX_ONLINE_CONSULT', 'BEN_FX_APPT_ASSIST'], totalCapValue: 0 },
      { code: 'RP_FX_S02_STD', name: '康复启动-标准', milestoneId: 'MS_FX_02', stepId: 'FX_S02', populationTier: 'QUEUE', benefitCodes: ['BEN_FX_REHAB_COUPON'], totalCapValue: 30 },
      { code: 'RP_FX_S02_HR', name: '康复启动-高危', milestoneId: 'MS_FX_02', stepId: 'FX_S02', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_FX_REHAB_COUPON', 'BEN_FX_LTC_ASSIST'], totalCapValue: 30 },
    ],
    benefitMatrix: [
      { populationTag: 'FX_HIGH', milestoneId: 'MS_FX_01', stepId: 'FX_S01', rewardStrategyCode: 'RP_FX_S01_HR', priority: 1 },
      { populationTag: 'FX_QUEUE', milestoneId: 'MS_FX_02', stepId: 'FX_S02', rewardStrategyCode: 'RP_FX_S02_STD', priority: 1 },
      { populationTag: 'FX_HIGH', milestoneId: 'MS_FX_02', stepId: 'FX_S02', rewardStrategyCode: 'RP_FX_S02_HR', priority: 1 },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // 11. CKD — 慢性肾脏病
  // ══════════════════════════════════════════════════════════
  {
    diseaseCode: 'CKD',
    diseaseName: '慢性肾脏病',
    diseaseNameEn: 'Chronic Kidney Disease',
    color: 'cyan',
    queueRules: [
      {
        code: 'CKD_QUEUE',
        name: '慢性肾脏病管理队列',
        diseaseCode: 'CKD',
        tier: 'QUEUE',
        identificationRules: {
          any_of: [
            { source: 'setl_diag_list_d', field: 'DIAG_CODE', op: 'in', value: ['N18', 'N18.1', 'N18.2', 'N18.3', 'N18.4', 'N18.5'], min_count_12m: 2, label: '近12个月CKD诊断(N18)≥2次' },
          ],
        },
        targetCount: 480,
        currentCount: 362,
        enrolledCount: 298,
        parentAudienceTag: 'K01_ckd_early',
      },
      {
        code: 'CKD_HIGH',
        name: '慢性肾脏病高危管理组',
        diseaseCode: 'CKD',
        tier: 'HIGH_RISK',
        identificationRules: {
          any_of: [
            { source: 'setl_diag_list_d', field: 'DIAG_CODE', op: 'in', value: ['N18.4', 'N18.5'], label: 'CKD G4/G5期（eGFR<30）' },
            { source: 'setl_detl_d', field: 'HOSP_LVL', op: 'exists', within_days: 90, label: '近90天有住院记录（高钾/急性加重）' },
          ],
        },
        targetCount: 120,
        currentCount: 94,
        enrolledCount: 76,
        parentAudienceTag: 'K02_ckd_dialysis_prep',
      },
    ],
    milestones: [
      {
        milestoneId: 'MS_CKD_01',
        name: '30天基线与药物安全',
        diseaseCode: 'CKD',
        timeWindowDays: 30,
        escalationPolicy: '30天未完成转人工随访',
        steps: [
          { stepId: 'CKD_S01', taskCode: 'T_CKD_001', taskName: '基线评估/检验（肾功能/eGFR/UACR/血钾）', evidenceCode: 'EV_CKD_BASE_30D', deadlineDays: 30, reminderDays: [7, 14, 21] },
          { stepId: 'CKD_S02', taskCode: 'T_CKD_002', taskName: '关键药续方/随访（RAS抑制剂/SGLT2）', evidenceCode: 'EV_CKD_KEY_DRUG_30D', deadlineDays: 30, reminderDays: [1, 7, 14, 21] },
        ],
      },
      {
        milestoneId: 'MS_CKD_02',
        name: '3月关键复查',
        diseaseCode: 'CKD',
        timeWindowDays: 84,
        escalationPolicy: '超期触发Care Gap告警',
        steps: [
          { stepId: 'CKD_S03', taskCode: 'T_CKD_003', taskName: '3月关键复查（eGFR/UACR/血钾/碳酸氢根）', evidenceCode: 'EV_CKD_LABS_3M', deadlineDays: 84, reminderDays: [14, 30, 60] },
        ],
      },
      {
        milestoneId: 'MS_CKD_03',
        name: '6月中期复查',
        diseaseCode: 'CKD',
        timeWindowDays: 180,
        escalationPolicy: '超期触发Care Gap告警',
        steps: [
          { stepId: 'CKD_S04', taskCode: 'T_CKD_004', taskName: '6月复诊', evidenceCode: 'EV_CKD_FOLLOWUP_6M', deadlineDays: 180, reminderDays: [30, 90, 150] },
          { stepId: 'CKD_S05', taskCode: 'T_CKD_005', taskName: '6月中期复查（血红蛋白/钙磷/白蛋白）', evidenceCode: 'EV_CKD_LABS_6M', deadlineDays: 180, reminderDays: [30, 90, 150] },
        ],
      },
      {
        milestoneId: 'MS_CKD_04',
        name: '9月营养强化',
        diseaseCode: 'CKD',
        timeWindowDays: 270,
        escalationPolicy: '超期推送营养咨询',
        steps: [
          { stepId: 'CKD_S06', taskCode: 'T_CKD_006', taskName: '9月营养/依从性随访', evidenceCode: 'EV_CKD_NUTRI_9M', deadlineDays: 270, reminderDays: [30, 90, 180, 240] },
        ],
      },
      {
        milestoneId: 'MS_CKD_05',
        name: '12月年度总评估',
        diseaseCode: 'CKD',
        timeWindowDays: 365,
        escalationPolicy: '超期推送年度挂号协助',
        steps: [
          { stepId: 'CKD_S07', taskCode: 'T_CKD_007', taskName: '12月年度评估', evidenceCode: 'EV_CKD_ANNUAL_12M', deadlineDays: 365, reminderDays: [30, 90, 180, 270] },
        ],
      },
    ],
    evidenceRules: [
      { code: 'EV_CKD_BASE_30D', name: '基线评估完成（30天内≥2类关键检验）', diseaseCode: 'CKD', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: 'eGFR|肾功能|UACR|尿白蛋白|血钾', timeWindowDays: 30 },
      { code: 'EV_CKD_KEY_DRUG_30D', name: '关键药记录', diseaseCode: 'CKD', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'MED_LIST_CODG', matchType: 'KEYWORD', matchValue: 'ACEI|ARB|SGLT2抑制剂', timeWindowDays: 30 },
      { code: 'EV_CKD_LABS_3M', name: '3月关键复查完成', diseaseCode: 'CKD', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: 'eGFR|肾功能|UACR|血钾|碳酸氢根', timeWindowDays: 84 },
      { code: 'EV_CKD_FOLLOWUP_6M', name: '6月复诊', diseaseCode: 'CKD', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|ONLINE_CONSULT', timeWindowDays: 180 },
      { code: 'EV_CKD_LABS_6M', name: '6月关键复查', diseaseCode: 'CKD', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '血红蛋白|钙磷|白蛋白|肾功能', timeWindowDays: 180 },
      { code: 'EV_CKD_NUTRI_9M', name: '9月营养/依从性随访完成', diseaseCode: 'CKD', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'NUTRITION|FOLLOWUP', timeWindowDays: 270 },
      { code: 'EV_CKD_ANNUAL_12M', name: '年度评估完成', diseaseCode: 'CKD', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'CKD_ANNUAL', timeWindowDays: 365 },
    ],
    benefitItems: [
      { code: 'BEN_CKD_ONLINE_CONSULT', name: '在线问诊 1次', tier: 'LOW', category: '健康咨询', diseaseCode: 'CKD', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_CKD_LABS_COUPON', name: '检验折扣券 20元', tier: 'MED', category: '检验优惠', diseaseCode: 'CKD', value: 20, unit: '元', validDays: 30 },
      { code: 'BEN_CKD_NUTRI_CONSULT', name: '营养咨询 1次', tier: 'MED', category: '营养咨询', diseaseCode: 'CKD', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_CKD_APPT_ASSIST', name: '挂号协助 1次', tier: 'HIGH', category: '挂号协助', diseaseCode: 'CKD', value: 1, unit: '次', validDays: 30 },
    ],
    rewardStrategies: [
      { code: 'RP_CKD_S01_STD', name: '基线检验-标准', milestoneId: 'MS_CKD_01', stepId: 'CKD_S01', populationTier: 'QUEUE', benefitCodes: ['BEN_CKD_LABS_COUPON'], totalCapValue: 20 },
      { code: 'RP_CKD_S01_HR', name: '基线检验-高危', milestoneId: 'MS_CKD_01', stepId: 'CKD_S01', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_CKD_LABS_COUPON', 'BEN_CKD_APPT_ASSIST'], totalCapValue: 20 },
      { code: 'RP_CKD_S06_HR', name: '营养强化-高危', milestoneId: 'MS_CKD_04', stepId: 'CKD_S06', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_CKD_NUTRI_CONSULT'], totalCapValue: 0 },
    ],
    benefitMatrix: [
      { populationTag: 'CKD_QUEUE', milestoneId: 'MS_CKD_01', stepId: 'CKD_S01', rewardStrategyCode: 'RP_CKD_S01_STD', priority: 1 },
      { populationTag: 'CKD_HIGH', milestoneId: 'MS_CKD_01', stepId: 'CKD_S01', rewardStrategyCode: 'RP_CKD_S01_HR', priority: 1 },
      { populationTag: 'CKD_HIGH', milestoneId: 'MS_CKD_04', stepId: 'CKD_S06', rewardStrategyCode: 'RP_CKD_S06_HR', priority: 1 },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // 12. SMI — 严重精神障碍
  // ══════════════════════════════════════════════════════════
  {
    diseaseCode: 'SMI',
    diseaseName: '严重精神障碍',
    diseaseNameEn: 'Severe Mental Illness',
    color: 'violet',
    queueRules: [
      {
        code: 'SMI_QUEUE',
        name: '严重精神障碍管理队列',
        diseaseCode: 'SMI',
        tier: 'QUEUE',
        identificationRules: {
          any_of: [
            { source: 'setl_diag_list_d', field: 'DIAG_CODE', op: 'in', value: ['F20', 'F25', 'F22', 'F31', 'F06', 'F70'], min_count_12m: 1, label: '近12个月严重精神障碍诊断≥1次' },
            { source: 'member_profile', field: 'SMI_REG_FLAG', op: 'equals', value: '1', label: '已纳入社区严重精神障碍管理名单' },
          ],
        },
        targetCount: 260,
        currentCount: 198,
        enrolledCount: 165,
        parentAudienceTag: 'F01_smi_stable',
      },
      {
        code: 'SMI_HIGH',
        name: '严重精神障碍高危管理组',
        diseaseCode: 'SMI',
        tier: 'HIGH_RISK',
        identificationRules: {
          all_of: [
            { source: 'member_profile', field: 'SMI_REG_FLAG', op: 'equals', value: '1', label: '已纳管' },
            { source: 'member_profile', field: 'RISK_FLAG', op: 'in', value: ['3', '4', '5'], label: '危险性评估3级及以上' },
          ],
        },
        targetCount: 60,
        currentCount: 48,
        enrolledCount: 38,
        parentAudienceTag: 'F02_smi_severe',
      },
    ],
    milestones: [
      {
        milestoneId: 'MS_SMI_01',
        name: '30天基线评估',
        diseaseCode: 'SMI',
        timeWindowDays: 30,
        escalationPolicy: '30天未完成转人工随访',
        steps: [
          { stepId: 'SMI_S01', taskCode: 'T_SMI_001', taskName: '基线评估/家属联络', evidenceCode: 'EV_SMI_BASE_30D', deadlineDays: 30, reminderDays: [7, 14, 21] },
        ],
      },
      {
        milestoneId: 'MS_SMI_02',
        name: '30天高危随访',
        diseaseCode: 'SMI',
        timeWindowDays: 30,
        escalationPolicy: '30天未完成升级干预',
        steps: [
          { stepId: 'SMI_S02', taskCode: 'T_SMI_002', taskName: '30天高危随访', evidenceCode: 'EV_SMI_FOLLOWUP_30D', deadlineDays: 30, reminderDays: [7, 14, 21] },
          { stepId: 'SMI_S03', taskCode: 'T_SMI_003', taskName: '药物持续性核对（精神类关键药）', evidenceCode: 'EV_SMI_MED_30D', deadlineDays: 30, reminderDays: [1, 7, 14, 21] },
        ],
      },
      {
        milestoneId: 'MS_SMI_03',
        name: '3月季度随访',
        diseaseCode: 'SMI',
        timeWindowDays: 90,
        escalationPolicy: '超期触发Care Gap告警',
        steps: [
          { stepId: 'SMI_S04', taskCode: 'T_SMI_004', taskName: '3月季度随访', evidenceCode: 'EV_SMI_FOLLOWUP_3M', deadlineDays: 90, reminderDays: [14, 30, 60] },
        ],
      },
      {
        milestoneId: 'MS_SMI_04',
        name: '6月身心共病监测',
        diseaseCode: 'SMI',
        timeWindowDays: 180,
        escalationPolicy: '超期触发Care Gap告警',
        steps: [
          { stepId: 'SMI_S05', taskCode: 'T_SMI_005', taskName: '6月体格/实验室监测（体重/血压/血糖/血脂）', evidenceCode: 'EV_SMI_METAB_6M', deadlineDays: 180, reminderDays: [30, 90, 150] },
        ],
      },
      {
        milestoneId: 'MS_SMI_05',
        name: '9月支持强化',
        diseaseCode: 'SMI',
        timeWindowDays: 270,
        escalationPolicy: '超期推送家属支持服务',
        steps: [
          { stepId: 'SMI_S06', taskCode: 'T_SMI_006', taskName: '9月依从性/家属支持随访', evidenceCode: 'EV_SMI_SUPPORT_9M', deadlineDays: 270, reminderDays: [30, 90, 180, 240] },
        ],
      },
      {
        milestoneId: 'MS_SMI_06',
        name: '12月年度评估',
        diseaseCode: 'SMI',
        timeWindowDays: 365,
        escalationPolicy: '超期推送年度评估协助',
        steps: [
          { stepId: 'SMI_S07', taskCode: 'T_SMI_007', taskName: '12月年度评估', evidenceCode: 'EV_SMI_ANNUAL_12M', deadlineDays: 365, reminderDays: [30, 90, 180, 270] },
        ],
      },
    ],
    evidenceRules: [
      { code: 'EV_SMI_BASE_30D', name: '30天基线评估完成', diseaseCode: 'SMI', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'SMI_ONBOARD', timeWindowDays: 30 },
      { code: 'EV_SMI_FOLLOWUP_30D', name: '30天随访', diseaseCode: 'SMI', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|ONLINE_CONSULT', timeWindowDays: 30 },
      { code: 'EV_SMI_MED_30D', name: '30天药物记录（精神类关键药）', diseaseCode: 'SMI', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'MED_LIST_CODG', matchType: 'KEYWORD', matchValue: '抗精神病药|情感稳定剂|抗抑郁药', timeWindowDays: 30 },
      { code: 'EV_SMI_FOLLOWUP_3M', name: '3月随访完成', diseaseCode: 'SMI', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|ONLINE_CONSULT', timeWindowDays: 90 },
      { code: 'EV_SMI_METAB_6M', name: '6月身心共病监测完成', diseaseCode: 'SMI', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '血糖|血脂|血压|体重|肝功能', timeWindowDays: 180 },
      { code: 'EV_SMI_SUPPORT_9M', name: '9月支持随访完成', diseaseCode: 'SMI', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|FAMILY_SUPPORT', timeWindowDays: 270 },
      { code: 'EV_SMI_ANNUAL_12M', name: '年度评估完成', diseaseCode: 'SMI', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'SMI_ANNUAL', timeWindowDays: 365 },
    ],
    benefitItems: [
      { code: 'BEN_SMI_ONLINE_CONSULT', name: '在线问诊 1次', tier: 'LOW', category: '健康咨询', diseaseCode: 'SMI', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_SMI_PHARM_COUPON', name: '购药券 20元', tier: 'MED', category: '购药券', diseaseCode: 'SMI', value: 20, unit: '元', validDays: 30 },
      { code: 'BEN_SMI_FAMILY_SUPPORT', name: '家属支持服务 1次', tier: 'HIGH', category: '家庭支持', diseaseCode: 'SMI', value: 1, unit: '次', validDays: 30 },
    ],
    rewardStrategies: [
      { code: 'RP_SMI_S02_HR', name: '高危随访-高危', milestoneId: 'MS_SMI_02', stepId: 'SMI_S02', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_SMI_ONLINE_CONSULT', 'BEN_SMI_PHARM_COUPON'], totalCapValue: 20 },
      { code: 'RP_SMI_S03_STD', name: '关键药核对-标准', milestoneId: 'MS_SMI_02', stepId: 'SMI_S03', populationTier: 'QUEUE', benefitCodes: ['BEN_SMI_PHARM_COUPON'], totalCapValue: 20 },
      { code: 'RP_SMI_S06_HR', name: '家属支持-高危', milestoneId: 'MS_SMI_05', stepId: 'SMI_S06', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_SMI_FAMILY_SUPPORT'], totalCapValue: 0 },
    ],
    benefitMatrix: [
      { populationTag: 'SMI_HIGH', milestoneId: 'MS_SMI_02', stepId: 'SMI_S02', rewardStrategyCode: 'RP_SMI_S02_HR', priority: 1 },
      { populationTag: 'SMI_QUEUE', milestoneId: 'MS_SMI_02', stepId: 'SMI_S03', rewardStrategyCode: 'RP_SMI_S03_STD', priority: 1 },
      { populationTag: 'SMI_HIGH', milestoneId: 'MS_SMI_05', stepId: 'SMI_S06', rewardStrategyCode: 'RP_SMI_S06_HR', priority: 1 },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // 13. LUNG — 肺癌筛查与治疗后随访
  // ══════════════════════════════════════════════════════════
  {
    diseaseCode: 'LUNG',
    diseaseName: '肺癌（高风险筛查与治疗后随访）',
    diseaseNameEn: 'Lung Cancer Screening & Post-Treatment Follow-up',
    color: 'slate',
    queueRules: [
      {
        code: 'LUNG_SCREEN_HIGH',
        name: '肺癌高风险筛查人群',
        diseaseCode: 'LUNG',
        tier: 'QUEUE',
        identificationRules: {
          all_of: [
            { source: 'member_profile', field: 'age', op: 'gte', value: 40, label: '年龄≥40岁' },
            { source: 'member_profile', field: 'SMOKING_HISTORY', op: 'exists', label: '有吸烟史' },
          ],
        },
        targetCount: 420,
        currentCount: 336,
        enrolledCount: 274,
        parentAudienceTag: 'R03_lung_cancer_screen',
      },
      {
        code: 'LUNG_POSTTX',
        name: '肺癌治疗后随访',
        diseaseCode: 'LUNG',
        tier: 'HIGH_RISK',
        identificationRules: {
          any_of: [
            { source: 'setl_diag_list_d', field: 'DIAG_CODE', op: 'in', value: ['C34', 'C34.0', 'C34.1', 'C34.2', 'C34.3', 'C34.8', 'C34.9'], min_count_12m: 1, label: '肺癌诊断(C34)且有治疗记录' },
          ],
        },
        targetCount: 95,
        currentCount: 72,
        enrolledCount: 58,
        parentAudienceTag: 'R03_lung_cancer_screen',
      },
    ],
    milestones: [
      {
        milestoneId: 'MS_LUNG_01',
        name: '年度LDCT筛查',
        diseaseCode: 'LUNG',
        timeWindowDays: 30,
        escalationPolicy: '30天未完成推送检查预约协助',
        steps: [
          { stepId: 'LUNG_S01', taskCode: 'T_LUNG_001', taskName: '年度LDCT筛查预约/完成', evidenceCode: 'EV_LUNG_LDCT_30D', deadlineDays: 30, reminderDays: [7, 14, 21] },
        ],
      },
      {
        milestoneId: 'MS_LUNG_02',
        name: '异常结果专科评估',
        diseaseCode: 'LUNG',
        timeWindowDays: 30,
        escalationPolicy: '30天未就诊触发紧急随访',
        steps: [
          { stepId: 'LUNG_S02', taskCode: 'T_LUNG_002', taskName: '异常结果专科就诊/完善检查', evidenceCode: 'EV_LUNG_ABN_30D', deadlineDays: 30, reminderDays: [3, 7, 14, 21] },
        ],
      },
      {
        milestoneId: 'MS_LUNG_03',
        name: '3月治疗后随访',
        diseaseCode: 'LUNG',
        timeWindowDays: 90,
        escalationPolicy: '超期触发Care Gap告警',
        steps: [
          { stepId: 'LUNG_S03', taskCode: 'T_LUNG_003', taskName: '3月治疗后随访', evidenceCode: 'EV_LUNG_FU_3M', deadlineDays: 90, reminderDays: [14, 30, 60] },
        ],
      },
      {
        milestoneId: 'MS_LUNG_04',
        name: '6月治疗后随访',
        diseaseCode: 'LUNG',
        timeWindowDays: 180,
        escalationPolicy: '超期触发Care Gap告警',
        steps: [
          { stepId: 'LUNG_S04', taskCode: 'T_LUNG_004', taskName: '6月治疗后随访', evidenceCode: 'EV_LUNG_FU_6M', deadlineDays: 180, reminderDays: [30, 90, 150] },
        ],
      },
      {
        milestoneId: 'MS_LUNG_05',
        name: '12月年度评估',
        diseaseCode: 'LUNG',
        timeWindowDays: 365,
        escalationPolicy: '超期推送年度筛查挂号协助',
        steps: [
          { stepId: 'LUNG_S05', taskCode: 'T_LUNG_005', taskName: '12月年度复评/随访', evidenceCode: 'EV_LUNG_ANNUAL_12M', deadlineDays: 365, reminderDays: [30, 90, 180, 270] },
        ],
      },
    ],
    evidenceRules: [
      { code: 'EV_LUNG_LDCT_30D', name: '30天内LDCT完成', diseaseCode: 'LUNG', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: 'LDCT|低剂量CT|肺部CT', timeWindowDays: 30 },
      { code: 'EV_LUNG_ABN_30D', name: '30天内专科评估或进一步检查完成', diseaseCode: 'LUNG', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: 'PET-CT|支气管镜|穿刺|病理', timeWindowDays: 30 },
      { code: 'EV_LUNG_FU_3M', name: '3月随访完成', diseaseCode: 'LUNG', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|ONCOLOGY_VISIT', timeWindowDays: 90 },
      { code: 'EV_LUNG_FU_6M', name: '6月随访完成', diseaseCode: 'LUNG', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|ONCOLOGY_VISIT', timeWindowDays: 180 },
      { code: 'EV_LUNG_ANNUAL_12M', name: '年度评估完成', diseaseCode: 'LUNG', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'LUNG_ANNUAL', timeWindowDays: 365 },
    ],
    benefitItems: [
      { code: 'BEN_LUNG_LDCT_COUPON', name: 'LDCT检查券 50元', tier: 'MED', category: '检查优惠', diseaseCode: 'LUNG', value: 50, unit: '元', validDays: 30 },
      { code: 'BEN_LUNG_APPT_ASSIST', name: '专科挂号协助 1次', tier: 'MED', category: '挂号协助', diseaseCode: 'LUNG', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_LUNG_ACCOMPANY', name: '陪诊服务 1次', tier: 'HIGH', category: '陪诊', diseaseCode: 'LUNG', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_LUNG_ONLINE_CONSULT', name: '在线问诊 1次', tier: 'LOW', category: '健康咨询', diseaseCode: 'LUNG', value: 1, unit: '次', validDays: 30 },
    ],
    rewardStrategies: [
      { code: 'RP_LUNG_S01_STD', name: 'LDCT筛查完成-标准', milestoneId: 'MS_LUNG_01', stepId: 'LUNG_S01', populationTier: 'QUEUE', benefitCodes: ['BEN_LUNG_LDCT_COUPON'], totalCapValue: 50 },
      { code: 'RP_LUNG_S02_HR', name: '异常结果就诊-高危', milestoneId: 'MS_LUNG_02', stepId: 'LUNG_S02', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_LUNG_APPT_ASSIST', 'BEN_LUNG_ACCOMPANY'], totalCapValue: 0 },
      { code: 'RP_LUNG_S03_HR', name: '3月随访-高危', milestoneId: 'MS_LUNG_03', stepId: 'LUNG_S03', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_LUNG_ONLINE_CONSULT'], totalCapValue: 0 },
    ],
    benefitMatrix: [
      { populationTag: 'LUNG_SCREEN_HIGH', milestoneId: 'MS_LUNG_01', stepId: 'LUNG_S01', rewardStrategyCode: 'RP_LUNG_S01_STD', priority: 1 },
      { populationTag: 'LUNG_POSTTX', milestoneId: 'MS_LUNG_02', stepId: 'LUNG_S02', rewardStrategyCode: 'RP_LUNG_S02_HR', priority: 1 },
      { populationTag: 'LUNG_POSTTX', milestoneId: 'MS_LUNG_03', stepId: 'LUNG_S03', rewardStrategyCode: 'RP_LUNG_S03_HR', priority: 1 },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // 14. CRC — 结直肠癌筛查与治疗后随访
  // ══════════════════════════════════════════════════════════
  {
    diseaseCode: 'CRC',
    diseaseName: '结直肠癌（高风险筛查与治疗后随访）',
    diseaseNameEn: 'Colorectal Cancer Screening & Post-Treatment Follow-up',
    color: 'teal',
    queueRules: [
      {
        code: 'CRC_SCREEN_HIGH',
        name: '结直肠癌高风险筛查人群',
        diseaseCode: 'CRC',
        tier: 'QUEUE',
        identificationRules: {
          any_of: [
            { source: 'member_profile', field: 'age', op: 'gte', value: 45, label: '年龄≥45岁（高风险起始年龄）' },
            { source: 'member_profile', field: 'FAMILY_HISTORY', op: 'contains', value: '结直肠癌', label: '有结直肠癌家族史' },
            { source: 'member_profile', field: 'POLYP_HISTORY', op: 'exists', label: '有息肉史' },
          ],
        },
        targetCount: 380,
        currentCount: 302,
        enrolledCount: 244,
        parentAudienceTag: 'R04_crc_screen',
      },
      {
        code: 'CRC_POSTTX',
        name: '结直肠癌治疗后随访',
        diseaseCode: 'CRC',
        tier: 'HIGH_RISK',
        identificationRules: {
          any_of: [
            { source: 'setl_diag_list_d', field: 'DIAG_CODE', op: 'in', value: ['C18', 'C19', 'C20', 'C21'], min_count_12m: 1, label: '结直肠癌诊断(C18-C21)且有治疗记录' },
          ],
        },
        targetCount: 88,
        currentCount: 66,
        enrolledCount: 52,
        parentAudienceTag: 'R04_crc_screen',
      },
    ],
    milestones: [
      {
        milestoneId: 'MS_CRC_01',
        name: '年度高风险筛查',
        diseaseCode: 'CRC',
        timeWindowDays: 30,
        escalationPolicy: '30天未完成推送检查预约协助',
        steps: [
          { stepId: 'CRC_S01', taskCode: 'T_CRC_001', taskName: '年度FIT/肠镜筛查预约/完成', evidenceCode: 'EV_CRC_SCREEN_30D', deadlineDays: 30, reminderDays: [7, 14, 21] },
        ],
      },
      {
        milestoneId: 'MS_CRC_02',
        name: '阳性结果肠镜与病理',
        diseaseCode: 'CRC',
        timeWindowDays: 30,
        escalationPolicy: '30天未就诊触发紧急随访',
        steps: [
          { stepId: 'CRC_S02', taskCode: 'T_CRC_002', taskName: '阳性结果肠镜/病理', evidenceCode: 'EV_CRC_COLON_30D', deadlineDays: 30, reminderDays: [3, 7, 14, 21] },
        ],
      },
      {
        milestoneId: 'MS_CRC_03',
        name: '3月治疗后随访',
        diseaseCode: 'CRC',
        timeWindowDays: 90,
        escalationPolicy: '超期触发Care Gap告警',
        steps: [
          { stepId: 'CRC_S03', taskCode: 'T_CRC_003', taskName: '3月治疗后随访', evidenceCode: 'EV_CRC_FU_3M', deadlineDays: 90, reminderDays: [14, 30, 60] },
        ],
      },
      {
        milestoneId: 'MS_CRC_04',
        name: '6月中期随访',
        diseaseCode: 'CRC',
        timeWindowDays: 180,
        escalationPolicy: '超期触发Care Gap告警',
        steps: [
          { stepId: 'CRC_S04', taskCode: 'T_CRC_004', taskName: '6月治疗后随访', evidenceCode: 'EV_CRC_FU_6M', deadlineDays: 180, reminderDays: [30, 90, 150] },
        ],
      },
      {
        milestoneId: 'MS_CRC_05',
        name: '12月年度评估',
        diseaseCode: 'CRC',
        timeWindowDays: 365,
        escalationPolicy: '超期推送年度筛查挂号协助',
        steps: [
          { stepId: 'CRC_S05', taskCode: 'T_CRC_005', taskName: '12月年度评估', evidenceCode: 'EV_CRC_ANNUAL_12M', deadlineDays: 365, reminderDays: [30, 90, 180, 270] },
        ],
      },
    ],
    evidenceRules: [
      { code: 'EV_CRC_SCREEN_30D', name: '30天内筛查完成（FIT或肠镜）', diseaseCode: 'CRC', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: 'FIT|粪便免疫|肠镜|结肠镜', timeWindowDays: 30 },
      { code: 'EV_CRC_COLON_30D', name: '30天内肠镜/病理完成', diseaseCode: 'CRC', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '肠镜|结肠镜|病理', timeWindowDays: 30 },
      { code: 'EV_CRC_FU_3M', name: '3月随访完成', diseaseCode: 'CRC', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|ONCOLOGY_VISIT', timeWindowDays: 90 },
      { code: 'EV_CRC_FU_6M', name: '6月随访完成', diseaseCode: 'CRC', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|ONCOLOGY_VISIT', timeWindowDays: 180 },
      { code: 'EV_CRC_ANNUAL_12M', name: '年度评估完成', diseaseCode: 'CRC', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'CRC_ANNUAL', timeWindowDays: 365 },
    ],
    benefitItems: [
      { code: 'BEN_CRC_SCREEN_COUPON', name: '肠镜/FIT筛查券 40元', tier: 'MED', category: '检查优惠', diseaseCode: 'CRC', value: 40, unit: '元', validDays: 30 },
      { code: 'BEN_CRC_APPT_ASSIST', name: '专科挂号协助 1次', tier: 'MED', category: '挂号协助', diseaseCode: 'CRC', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_CRC_ACCOMPANY', name: '陪诊服务 1次', tier: 'HIGH', category: '陪诊', diseaseCode: 'CRC', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_CRC_ONLINE_CONSULT', name: '在线问诊 1次', tier: 'LOW', category: '健康咨询', diseaseCode: 'CRC', value: 1, unit: '次', validDays: 30 },
    ],
    rewardStrategies: [
      { code: 'RP_CRC_S01_STD', name: '筛查完成-标准', milestoneId: 'MS_CRC_01', stepId: 'CRC_S01', populationTier: 'QUEUE', benefitCodes: ['BEN_CRC_SCREEN_COUPON'], totalCapValue: 40 },
      { code: 'RP_CRC_S02_HR', name: '阳性就诊-高危', milestoneId: 'MS_CRC_02', stepId: 'CRC_S02', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_CRC_APPT_ASSIST', 'BEN_CRC_ACCOMPANY'], totalCapValue: 0 },
      { code: 'RP_CRC_S03_HR', name: '3月随访-高危', milestoneId: 'MS_CRC_03', stepId: 'CRC_S03', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_CRC_ONLINE_CONSULT'], totalCapValue: 0 },
    ],
    benefitMatrix: [
      { populationTag: 'CRC_SCREEN_HIGH', milestoneId: 'MS_CRC_01', stepId: 'CRC_S01', rewardStrategyCode: 'RP_CRC_S01_STD', priority: 1 },
      { populationTag: 'CRC_POSTTX', milestoneId: 'MS_CRC_02', stepId: 'CRC_S02', rewardStrategyCode: 'RP_CRC_S02_HR', priority: 1 },
      { populationTag: 'CRC_POSTTX', milestoneId: 'MS_CRC_03', stepId: 'CRC_S03', rewardStrategyCode: 'RP_CRC_S03_HR', priority: 1 },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // 15. GC — 胃癌筛查与治疗后随访
  // ══════════════════════════════════════════════════════════
  {
    diseaseCode: 'GC',
    diseaseName: '胃癌（高风险筛查与治疗后随访）',
    diseaseNameEn: 'Gastric Cancer Screening & Post-Treatment Follow-up',
    color: 'emerald',
    queueRules: [
      {
        code: 'GC_SCREEN_HIGH',
        name: '胃癌高风险筛查人群',
        diseaseCode: 'GC',
        tier: 'QUEUE',
        identificationRules: {
          any_of: [
            { source: 'member_profile', field: 'age', op: 'gte', value: 45, label: '年龄≥45岁' },
            { source: 'member_profile', field: 'HP_FLAG', op: 'equals', value: '1', label: '幽门螺杆菌感染高风险' },
            { source: 'member_profile', field: 'FAMILY_HISTORY', op: 'contains', value: '胃癌', label: '有胃癌家族史' },
          ],
        },
        targetCount: 340,
        currentCount: 268,
        enrolledCount: 210,
        parentAudienceTag: 'R05_gc_screen',
      },
      {
        code: 'GC_POSTTX',
        name: '胃癌治疗后随访',
        diseaseCode: 'GC',
        tier: 'HIGH_RISK',
        identificationRules: {
          any_of: [
            { source: 'setl_diag_list_d', field: 'DIAG_CODE', op: 'in', value: ['C16', 'C16.0', 'C16.1', 'C16.2', 'C16.3', 'C16.9'], min_count_12m: 1, label: '胃癌诊断(C16)且有治疗记录' },
          ],
        },
        targetCount: 72,
        currentCount: 54,
        enrolledCount: 43,
        parentAudienceTag: 'R05_gc_screen',
      },
    ],
    milestones: [
      {
        milestoneId: 'MS_GC_01',
        name: '年度胃镜筛查',
        diseaseCode: 'GC',
        timeWindowDays: 30,
        escalationPolicy: '30天未完成推送检查预约协助',
        steps: [
          { stepId: 'GC_S01', taskCode: 'T_GC_001', taskName: '年度胃镜筛查预约/完成', evidenceCode: 'EV_GC_SCREEN_30D', deadlineDays: 30, reminderDays: [7, 14, 21] },
        ],
      },
      {
        milestoneId: 'MS_GC_02',
        name: '异常结果评估',
        diseaseCode: 'GC',
        timeWindowDays: 30,
        escalationPolicy: '30天未就诊触发紧急随访',
        steps: [
          { stepId: 'GC_S02', taskCode: 'T_GC_002', taskName: '异常结果病理/专科就诊', evidenceCode: 'EV_GC_ABN_30D', deadlineDays: 30, reminderDays: [3, 7, 14, 21] },
        ],
      },
      {
        milestoneId: 'MS_GC_03',
        name: '3月治疗后随访',
        diseaseCode: 'GC',
        timeWindowDays: 90,
        escalationPolicy: '超期触发Care Gap告警',
        steps: [
          { stepId: 'GC_S03', taskCode: 'T_GC_003', taskName: '3月治疗后随访', evidenceCode: 'EV_GC_FU_3M', deadlineDays: 90, reminderDays: [14, 30, 60] },
        ],
      },
      {
        milestoneId: 'MS_GC_04',
        name: '6月中期随访',
        diseaseCode: 'GC',
        timeWindowDays: 180,
        escalationPolicy: '超期触发Care Gap告警',
        steps: [
          { stepId: 'GC_S04', taskCode: 'T_GC_004', taskName: '6月治疗后随访', evidenceCode: 'EV_GC_FU_6M', deadlineDays: 180, reminderDays: [30, 90, 150] },
        ],
      },
      {
        milestoneId: 'MS_GC_05',
        name: '12月年度评估',
        diseaseCode: 'GC',
        timeWindowDays: 365,
        escalationPolicy: '超期推送年度筛查挂号协助',
        steps: [
          { stepId: 'GC_S05', taskCode: 'T_GC_005', taskName: '12月年度评估', evidenceCode: 'EV_GC_ANNUAL_12M', deadlineDays: 365, reminderDays: [30, 90, 180, 270] },
        ],
      },
    ],
    evidenceRules: [
      { code: 'EV_GC_SCREEN_30D', name: '30天内胃镜/筛查完成', diseaseCode: 'GC', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '胃镜|内镜|幽门螺杆菌', timeWindowDays: 30 },
      { code: 'EV_GC_ABN_30D', name: '30天内病理或专科就诊完成', diseaseCode: 'GC', sourceType: 'INSURANCE_DB', sourceTable: 'setl_detl_d', sourceField: 'HILIST_NAME', matchType: 'KEYWORD', matchValue: '胃镜活检|病理|消化内科', timeWindowDays: 30 },
      { code: 'EV_GC_FU_3M', name: '3月随访完成', diseaseCode: 'GC', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|ONCOLOGY_VISIT', timeWindowDays: 90 },
      { code: 'EV_GC_FU_6M', name: '6月随访完成', diseaseCode: 'GC', sourceType: 'PLATFORM_DB', sourceTable: 'medical_visit_records', sourceField: 'visit_type', matchType: 'KEYWORD', matchValue: 'FOLLOWUP|ONCOLOGY_VISIT', timeWindowDays: 180 },
      { code: 'EV_GC_ANNUAL_12M', name: '年度评估完成', diseaseCode: 'GC', sourceType: 'PLATFORM_DB', sourceTable: 'health_assessments', sourceField: 'assessment_type', matchType: 'KEYWORD', matchValue: 'GC_ANNUAL', timeWindowDays: 365 },
    ],
    benefitItems: [
      { code: 'BEN_GC_SCREEN_COUPON', name: '胃镜筛查券 50元', tier: 'MED', category: '检查优惠', diseaseCode: 'GC', value: 50, unit: '元', validDays: 30 },
      { code: 'BEN_GC_APPT_ASSIST', name: '专科挂号协助 1次', tier: 'MED', category: '挂号协助', diseaseCode: 'GC', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_GC_ACCOMPANY', name: '陪诊服务 1次', tier: 'HIGH', category: '陪诊', diseaseCode: 'GC', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_GC_NUTRI_CONSULT', name: '营养咨询 1次', tier: 'MED', category: '营养咨询', diseaseCode: 'GC', value: 1, unit: '次', validDays: 30 },
      { code: 'BEN_GC_ONLINE_CONSULT', name: '在线问诊 1次', tier: 'LOW', category: '健康咨询', diseaseCode: 'GC', value: 1, unit: '次', validDays: 30 },
    ],
    rewardStrategies: [
      { code: 'RP_GC_S01_STD', name: '胃镜筛查完成-标准', milestoneId: 'MS_GC_01', stepId: 'GC_S01', populationTier: 'QUEUE', benefitCodes: ['BEN_GC_SCREEN_COUPON'], totalCapValue: 50 },
      { code: 'RP_GC_S02_HR', name: '异常结果就诊-高危', milestoneId: 'MS_GC_02', stepId: 'GC_S02', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_GC_APPT_ASSIST', 'BEN_GC_ACCOMPANY'], totalCapValue: 0 },
      { code: 'RP_GC_S03_HR', name: '3月随访-高危', milestoneId: 'MS_GC_03', stepId: 'GC_S03', populationTier: 'HIGH_RISK', benefitCodes: ['BEN_GC_NUTRI_CONSULT'], totalCapValue: 0 },
    ],
    benefitMatrix: [
      { populationTag: 'GC_SCREEN_HIGH', milestoneId: 'MS_GC_01', stepId: 'GC_S01', rewardStrategyCode: 'RP_GC_S01_STD', priority: 1 },
      { populationTag: 'GC_POSTTX', milestoneId: 'MS_GC_02', stepId: 'GC_S02', rewardStrategyCode: 'RP_GC_S02_HR', priority: 1 },
      { populationTag: 'GC_POSTTX', milestoneId: 'MS_GC_03', stepId: 'GC_S03', rewardStrategyCode: 'RP_GC_S03_HR', priority: 1 },
    ],
  },
];

// ─── API Functions ────────────────────────────────────────────────────────────

export const getDiseaseRulebooks = (): Promise<DiseaseRulebook[]> =>
  adminRequest<DiseaseRulebook[]>('/admin/disease/rulebooks')
    .catch(() => MOCK_DISEASE_RULEBOOKS);

export const getDiseaseRulebook = (code: DiseaseCode): Promise<DiseaseRulebook> =>
  adminRequest<DiseaseRulebook>(`/admin/disease/rulebooks/${code}`);

export const getBenefitItems = (): Promise<BenefitItem[]> =>
  adminRequest<BenefitItem[]>('/admin/disease/benefits');

export const getRewardStrategies = (): Promise<RewardStrategy[]> =>
  adminRequest<RewardStrategy[]>('/admin/disease/reward-strategies')
    .catch(() => MOCK_DISEASE_RULEBOOKS.flatMap((rulebook) => rulebook.rewardStrategies));

export const getBenefitMatrix = (): Promise<BenefitMatrix[]> =>
  adminRequest<BenefitMatrix[]>('/admin/disease/benefit-matrix');

export const saveBenefitItem = (item: BenefitItem): Promise<void> =>
  adminRequest<void>('/admin/disease/benefits', { method: 'POST', body: JSON.stringify(item) })
    .catch(() => { /* optimistic */ });

export const saveRewardStrategy = (strategy: RewardStrategy): Promise<void> =>
  adminRequest<void>('/admin/disease/reward-strategies', { method: 'POST', body: JSON.stringify(strategy) })
    .catch(() => { /* optimistic */ });

export const updateDiseaseQueueRule = (ruleCode: string, data: Partial<DiseaseQueueRule>): Promise<void> =>
  adminRequest<void>(`/admin/disease/queues/${ruleCode}`, { method: 'PUT', body: JSON.stringify(data) })
    .catch(() => {});

export const saveMilestoneTemplate = (template: MilestoneTemplate): Promise<void> =>
  adminRequest<void>('/admin/disease/milestones', { method: 'POST', body: JSON.stringify(template) })
    .catch(() => {});

export const saveEvidenceRule = (rule: EvidenceRule): Promise<void> =>
  adminRequest<void>('/admin/disease/evidence', { method: 'POST', body: JSON.stringify(rule) })
    .catch(() => {});

export const updateBenefitItem = (code: string, data: Partial<BenefitItem>): Promise<void> =>
  adminRequest<void>(`/admin/disease/benefits/${code}`, { method: 'PUT', body: JSON.stringify(data) })
    .catch(() => {});

export const updateRewardStrategyByCode = (code: string, data: Partial<RewardStrategy>): Promise<void> =>
  adminRequest<void>(`/admin/disease/rewards/${code}`, { method: 'PUT', body: JSON.stringify(data) })
    .catch(() => {});

// ─── Benefits / Point Accounts ────────────────────────────────────────────────
export interface BenefitGrant {
  id: number;
  grantNo: string;
  personaKey: string;
  personaName?: string;
  sourceType: 'MILESTONE' | 'TASK' | 'SIGNUP' | 'MANUAL' | 'CARE_GAP';
  sourceRef?: string;
  grantType: 'POINTS' | 'VOUCHER' | 'CASH_BACK' | 'PREMIUM_DISCOUNT';
  amount: number;
  description?: string;
  expiresAt?: string;
  status: 'GRANTED' | 'REDEEMED' | 'EXPIRED' | 'CANCELLED';
  grantedAt: string;
  redeemedAt?: string;
  adminNote?: string;
  createdBy?: string;
}

export interface PointAccount {
  personaKey: string;
  balance: number;
  totalEarned: number;
  totalRedeemed: number;
  recentGrants?: BenefitGrant[];
}

export interface ManualGrantRequest {
  personaKey: string;
  personaName?: string;
  grantType: string;
  amount: number;
  description: string;
  expiresAt?: string;
  adminNote?: string;
}

const MOCK_GRANTS: BenefitGrant[] = [
  { id:1, grantNo:'BG20260301001', personaKey:'li_main', personaName:'李健', sourceType:'SIGNUP', grantType:'POINTS', amount:100, description:'完成家医签约，获赠100积分', expiresAt:'2026-12-31', status:'GRANTED', grantedAt:'2026-03-01T10:00:00' },
  { id:2, grantNo:'BG20260301002', personaKey:'li_main', personaName:'李健', sourceType:'TASK', sourceRef:'task_bp_monitor', grantType:'POINTS', amount:50, description:'连续7天血压监测达标，获赠50积分', expiresAt:'2026-12-31', status:'GRANTED', grantedAt:'2026-03-02T09:30:00' },
  { id:3, grantNo:'BG20260301003', personaKey:'li_main', personaName:'李健', sourceType:'TASK', grantType:'POINTS', amount:30, description:'本月步数挑战达标，获赠30积分', expiresAt:'2026-12-31', status:'REDEEMED', grantedAt:'2026-02-28T08:00:00' },
  { id:4, grantNo:'BG20260301004', personaKey:'li_father', personaName:'李父', sourceType:'MILESTONE', sourceRef:'ms_htn_step1', grantType:'POINTS', amount:80, description:'高血压管理第一阶段达标，获赠80积分', expiresAt:'2026-12-31', status:'GRANTED', grantedAt:'2026-03-01T14:00:00' },
  { id:5, grantNo:'BG20260301005', personaKey:'li_mother', personaName:'李母', sourceType:'CARE_GAP', sourceRef:'gap_hba1c_check', grantType:'POINTS', amount:60, description:'完成HbA1c检测Care Gap，获赠60积分', expiresAt:'2026-12-31', status:'GRANTED', grantedAt:'2026-03-03T11:00:00' },
  { id:6, grantNo:'BG20260301006', personaKey:'li_mother', personaName:'李母', sourceType:'MANUAL', grantType:'VOUCHER', amount:50, description:'管理员手动发放：满意度调研奖励代金券', expiresAt:'2026-06-30', status:'GRANTED', grantedAt:'2026-03-04T10:00:00' },
];

const MOCK_ACCOUNTS: Record<string, PointAccount> = {
  li_main:   { personaKey:'li_main',   balance:320, totalEarned:450, totalRedeemed:130 },
  li_father: { personaKey:'li_father', balance:180, totalEarned:180, totalRedeemed:0 },
  li_mother: { personaKey:'li_mother', balance:260, totalEarned:310, totalRedeemed:50 },
};

export const getAllBenefitGrants = async (): Promise<BenefitGrant[]> =>
  adminRequest<BenefitGrant[]>('/admin/benefits');

export const manualGrantBenefit = async (req: ManualGrantRequest): Promise<BenefitGrant> => {
  try {
    const r = await adminRequest<BenefitGrant>('/admin/benefits/manual', { method: 'POST', body: JSON.stringify(req) });
    return r;
  } catch {
    return { id: Date.now(), grantNo: `BG${Date.now()}`, ...req, sourceType: 'MANUAL', status: 'GRANTED', grantedAt: new Date().toISOString() } as BenefitGrant;
  }
};

export const getBenefitAccount = async (personaKey: string): Promise<PointAccount> =>
  adminRequest<PointAccount>(`/health/${personaKey}/benefit-account`);

export const getBenefitGrantsByPersona = async (personaKey: string): Promise<BenefitGrant[]> =>
  adminRequest<BenefitGrant[]>(`/health/${personaKey}/benefit-grants`);

// ─── Task Completion ──────────────────────────────────────────────────────────
export interface TaskCompletionResult {
  taskId: number;
  taskName: string;
  pointsEarned: number;
  message: string;
}

export const completeTask = (personaKey: string, taskId: number): Promise<TaskCompletionResult> =>
  adminRequest<TaskCompletionResult>(`/health/${personaKey}/tasks/${taskId}/complete`, { method: 'POST' });

// ─── 商保服务包（Care Package）──────────────────────────────────────────────

export interface CarePackageTierItem {
  serviceCode: string;
  serviceName: string;
  frequency: string;
}

export interface CarePackageTier {
  tierId: 'BASIC' | 'PLUS' | 'PREMIUM';
  tierName: string;
  badge?: string;
  pricing: string;
  pricingNote?: string;
  ltcFundDesc?: string;
  items: CarePackageTierItem[];
  ctaLabel: string;
  ctaPage: string;
}

export interface CarePackage {
  packageId: 'PKG_SEVERE_LTC' | 'PKG_PREVENT_REHAB';
  packageName: string;
  targetDesc: string;
  assessmentTiers: ('SEVERE' | 'MODERATE' | 'MILD')[];
  themeColor: 'orange' | 'green';
  tiers: CarePackageTier[];
  addOns: { serviceCode: string; serviceName: string; desc: string }[];
  status: '发布' | '草稿';
}

const MOCK_CARE_PACKAGES: CarePackage[] = [
  {
    packageId: 'PKG_SEVERE_LTC',
    packageName: '重度失能居家权益卡',
    targetDesc: '适用于通过长护险失能评估（重度）的居家参保人',
    assessmentTiers: ['SEVERE'],
    themeColor: 'orange',
    tiers: [
      {
        tierId: 'BASIC',
        tierName: '基础版',
        pricing: '长护基金待遇',
        pricingNote: '无需额外付费',
        ltcFundDesc: '全护包≥30h/月 · 专护包≥16h/月 · 基础生活照料 + 护士督导',
        items: [
          { serviceCode: 'S037', serviceName: '医护风险评估建档',     frequency: '1次' },
          { serviceCode: 'S038', serviceName: '线上医护随访',         frequency: '1次/月' },
          { serviceCode: 'S039', serviceName: '护理关键操作教学',     frequency: '1次/季' },
          { serviceCode: 'S040', serviceName: '互联网康复评估与指导', frequency: '1次/季' },
          { serviceCode: 'S041', serviceName: '互联网药物管理',       frequency: '1次/月' },
        ],
        ctaLabel: '查看当前待遇',
        ctaPage: 'ltc-apply',
      },
      {
        tierId: 'PLUS',
        tierName: '升级版',
        badge: '热门推荐',
        pricing: '¥299/月',
        pricingNote: '含基础版全部待遇',
        ltcFundDesc: '全护包≥30h/月 · 专护包≥16h/月 · 基础生活照料 + 护士督导',
        items: [
          { serviceCode: 'S037', serviceName: '医护风险评估建档',         frequency: '1次' },
          { serviceCode: 'S038', serviceName: '线上医护随访',             frequency: '1次/月' },
          { serviceCode: 'S039', serviceName: '护理关键操作教学',         frequency: '1次/季' },
          { serviceCode: 'S040', serviceName: '互联网康复评估与指导',     frequency: '1次/季' },
          { serviceCode: 'S041', serviceName: '互联网药物管理',           frequency: '1次/月' },
          { serviceCode: 'S042', serviceName: '喘息照护扩容(小时包)',     frequency: '+10h/月' },
          { serviceCode: 'S043', serviceName: '基础医疗护理(上门)',       frequency: '1次/月' },
          { serviceCode: 'S044', serviceName: '个性化康复方案+上门指导', frequency: '1次/月' },
          { serviceCode: 'S045', serviceName: '慢病基础管理(线上)',       frequency: '1次/月' },
          { serviceCode: 'S046', serviceName: '互联网开药+免费邮寄',     frequency: '1次/月' },
        ],
        ctaLabel: '咨询升级版',
        ctaPage: 'product-recommendation',
      },
      {
        tierId: 'PREMIUM',
        tierName: '豪华版',
        badge: '全方位托底',
        pricing: '¥599/月',
        pricingNote: '含升级版全部待遇',
        ltcFundDesc: '全护包≥30h/月 · 专护包≥16h/月 · 基础生活照料 + 护士督导',
        items: [
          { serviceCode: 'S037', serviceName: '医护风险评估建档',         frequency: '1次' },
          { serviceCode: 'S038', serviceName: '线上医护随访',             frequency: '1次/月' },
          { serviceCode: 'S039', serviceName: '护理关键操作教学',         frequency: '1次/季' },
          { serviceCode: 'S040', serviceName: '互联网康复评估与指导',     frequency: '1次/季' },
          { serviceCode: 'S041', serviceName: '互联网药物管理',           frequency: '1次/月' },
          { serviceCode: 'S042', serviceName: '喘息照护扩容(小时包)',     frequency: '+30h/月' },
          { serviceCode: 'S043', serviceName: '基础医疗护理(上门)',       frequency: '1次/月' },
          { serviceCode: 'S044', serviceName: '个性化康复方案+上门指导', frequency: '1次/月' },
          { serviceCode: 'S045', serviceName: '慢病基础管理(线上)',       frequency: '1次/月' },
          { serviceCode: 'S046', serviceName: '互联网开药+免费邮寄',     frequency: '1次/月' },
          { serviceCode: 'S047', serviceName: '康复设备租赁',             frequency: '1种/月' },
          { serviceCode: 'S048', serviceName: 'MDT远程多学科会诊',       frequency: '1次/季' },
          { serviceCode: 'S049', serviceName: '24小时医康养团队服务',     frequency: '7×24' },
          { serviceCode: 'S050', serviceName: '绿色转诊优先',             frequency: '随需' },
        ],
        ctaLabel: '定制豪华版',
        ctaPage: 'product-recommendation',
      },
    ],
    addOns: [
      { serviceCode: 'S051', serviceName: '24小时居家护士', desc: '重度失能突发应对' },
      { serviceCode: 'S048', serviceName: 'MDT多学科会诊', desc: '复杂病情诊疗方向' },
      { serviceCode: 'S052', serviceName: '康复工程与辅具', desc: '辅具适配与定制' },
      { serviceCode: 'S047', serviceName: '康复设备租赁',   desc: '单月按需租赁' },
    ],
    status: '发布',
  },
  {
    packageId: 'PKG_PREVENT_REHAB',
    packageName: '防失能康复服务包',
    targetDesc: '适用于轻中度失能或有防滑落需求的参保人',
    assessmentTiers: ['MODERATE', 'MILD'],
    themeColor: 'green',
    tiers: [
      {
        tierId: 'BASIC',
        tierName: '基础版',
        pricing: '¥199/月',
        items: [
          { serviceCode: 'S053', serviceName: '上门肢体康复',             frequency: '2次/月' },
          { serviceCode: 'S054', serviceName: '线上认知训练(商保)',       frequency: '1次/周' },
          { serviceCode: 'S055', serviceName: '上门生活能力训练',         frequency: '2次/月' },
          { serviceCode: 'S056', serviceName: '慢病精细化管理(线上)',     frequency: '1次/月' },
          { serviceCode: 'S057', serviceName: '康复复评与方案更新',       frequency: '1次/季' },
          { serviceCode: 'S058', serviceName: '康复工程定制服务(家属培训)', frequency: '1次/季' },
        ],
        ctaLabel: '咨询基础版',
        ctaPage: 'product-recommendation',
      },
      {
        tierId: 'PLUS',
        tierName: '升级版',
        badge: '热门推荐',
        pricing: '¥399/月',
        pricingNote: '含基础版全部服务',
        items: [
          { serviceCode: 'S053', serviceName: '上门肢体康复',             frequency: '4次/月' },
          { serviceCode: 'S054', serviceName: '线上认知训练(商保)',       frequency: '1次/周' },
          { serviceCode: 'S055', serviceName: '上门生活能力训练',         frequency: '2次/月' },
          { serviceCode: 'S056', serviceName: '慢病精细化管理(线上)',     frequency: '1次/月' },
          { serviceCode: 'S057', serviceName: '康复复评与方案更新',       frequency: '1次/季' },
          { serviceCode: 'S043', serviceName: '基础医疗护理(上门)',       frequency: '1次/月' },
          { serviceCode: 'S044', serviceName: '个性化康复方案+上门指导', frequency: '1次/月' },
          { serviceCode: 'S046', serviceName: '互联网开药+免费邮寄',     frequency: '1次/月' },
        ],
        ctaLabel: '咨询升级版',
        ctaPage: 'product-recommendation',
      },
      {
        tierId: 'PREMIUM',
        tierName: '豪华版',
        badge: '全方位托底',
        pricing: '¥699/月',
        pricingNote: '含升级版全部服务',
        items: [
          { serviceCode: 'S053', serviceName: '上门肢体康复',             frequency: '8次/月' },
          { serviceCode: 'S054', serviceName: '线上认知训练(商保)',       frequency: '1次/周' },
          { serviceCode: 'S055', serviceName: '上门生活能力训练',         frequency: '2次/月' },
          { serviceCode: 'S056', serviceName: '慢病精细化管理(线上)',     frequency: '1次/月' },
          { serviceCode: 'S057', serviceName: '康复复评与方案更新',       frequency: '1次/季' },
          { serviceCode: 'S043', serviceName: '基础医疗护理(上门)',       frequency: '1次/月' },
          { serviceCode: 'S044', serviceName: '个性化康复方案+上门指导', frequency: '1次/月' },
          { serviceCode: 'S046', serviceName: '互联网开药+免费邮寄',     frequency: '1次/月' },
          { serviceCode: 'S047', serviceName: '康复设备租赁',             frequency: '1种/月' },
          { serviceCode: 'S048', serviceName: 'MDT远程多学科会诊',       frequency: '1次/季' },
          { serviceCode: 'S049', serviceName: '24小时医康养团队服务',     frequency: '7×24' },
          { serviceCode: 'S050', serviceName: '绿色转诊优先',             frequency: '随需' },
          { serviceCode: 'S058', serviceName: '康复工程定制服务',         frequency: '随需' },
        ],
        ctaLabel: '定制豪华版',
        ctaPage: 'product-recommendation',
      },
    ],
    addOns: [
      { serviceCode: 'S051', serviceName: '24小时居家护士', desc: '重度失能突发应对' },
      { serviceCode: 'S048', serviceName: 'MDT多学科会诊', desc: '复杂病情诊疗方向' },
      { serviceCode: 'S052', serviceName: '康复工程与辅具', desc: '辅具适配与定制' },
      { serviceCode: 'S047', serviceName: '康复设备租赁',   desc: '单月按需租赁' },
    ],
    status: '发布',
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// 签约人头费风险调节（上海专属）
// ─────────────────────────────────────────────────────────────────────────────

export type CapGroupKey = 'EMP_HR' | 'RES_HR' | 'EMP_LTC' | 'RES_LTC';

export interface CapBaseRate {
  groupKey: CapGroupKey;
  label: string;
  baseRate: number;       // 元/人/月
  isLtc: boolean;
}

export interface CapAgeWeight    { ageRange: string; weight: number; }
export interface CapHospWeight   { hospTimes: string; weight: number; }
export interface CapDxWeight     { dxCount: string; weight: number; }
export interface CapLtcWeight    { ltcLevel: string; weight: number; }

export interface CapNormParams {
  groupKey: CapGroupKey;
  avgRawWeight: number;   // district-level average raw weight (batch-calculated, read-only)
  updatedAt: string;
}

export interface CapCareCoordParams {
  fixedTeamFee: number;   // 元/月 固定团队费
  feePerHR: number;       // 元/人/月 高危管理费
  feePerLTC: number;      // 元/人/月 长护管理费
  feePerTask: number;     // 元/任务 任务完成费
}

/** One row in the team budget calculator */
export interface CapTeamGroup {
  groupKey: CapGroupKey;
  label: string;
  count: number;           // 人数
  // Factor inputs (all averages for this group)
  avgAgeWeight: number;    // w_age (user inputs directly or picks from dropdown)
  avgHospWeight: number;   // w_hosp
  avgDxWeight: number;     // w_dx
  avgLtcWeight: number;    // w_ltc (ignored for non-LTC groups, set to 1)
}

export interface CapMonthlyRecord {
  id: number;
  teamName: string;
  yearMonth: string;       // "2026-01"
  groups: {
    groupKey: CapGroupKey;
    count: number;
    riskWeight: number;    // display-rounded; subBudget is the authoritative value
    subBudget: number;
  }[];
  careCoordFee: number;
  totalBudget: number;
  prepaidAmount: number;   // totalBudget × 90%，月度预付
  retainedAmount: number;  // totalBudget × 10%，绩效留存
  actualCost?: number;     // 实际发生成本（年度清算后填入）
  savingOrLoss?: number;   // totalBudget - actualCost（正=节余，负=超支）
}

// ── 拨付与清算机制 ─────────────────────────────────────────────────────────────

export interface CapSharingTier {
  label: string;
  minRatio: number;        // 节余占 Budget 的下限（含）
  maxRatio: number;        // 节余占 Budget 的上限（不含，Infinity=无上限）
  teamSharePct: number;    // 团队可获得的节余分成比例（%）
}

export const CAP_SHARING_TIERS: CapSharingTier[] = [
  { label: '节余 0–3% Budget',  minRatio: 0,    maxRatio: 0.03,      teamSharePct: 25 },
  { label: '节余 3–8% Budget',  minRatio: 0.03, maxRatio: 0.08,      teamSharePct: 50 },
  { label: '节余 > 8% Budget',  minRatio: 0.08, maxRatio: Infinity,   teamSharePct: 30 },  // 比例回落，防止过度控费
];

export const CAP_LOSS_CORRIDOR = {
  teamMaxLossPct: 3,                                    // 团队年度最大承担额 ≤ Budget × 3%
  individualStopLossLabel: 'P99 或组内 PMPM × 5倍',    // 单人止损线（不纳入超支共担）
};

export const CAP_SAVING_CAP_PCT = 5;  // 团队留用节余上限：≤ Budget × 5%

// ── 绩效考核体系 ────────────────────────────────────────────────────────────────

export interface CapKpiDimension {
  key: string;
  label: string;
  weight: number;          // 权重百分比，如 40
  color: string;           // Tailwind color token
  indicators: string[];
}

export const CAP_KPI_DIMENSIONS: CapKpiDimension[] = [
  {
    key: 'A', label: '长护闭环过程（家医参与）', weight: 40, color: 'purple',
    indicators: ['评估参与率', '护理计划更新率', 'LTC随访完成率', '复评触发核实率'],
  },
  {
    key: 'B', label: '风险与并发症管理结果', weight: 25, color: 'rose',
    indicators: ['跌倒/压疮/误吸发生率与响应率', '急诊率', '可避免住院率'],
  },
  {
    key: 'C', label: '基金与处方合理性', weight: 20, color: 'blue',
    indicators: ['预算偏差率', '不合理用药率', '门诊结构合理性'],
  },
  {
    key: 'D', label: '居民体验与投诉闭环', weight: 15, color: 'emerald',
    indicators: ['满意度', '投诉结案时效', '重复投诉率'],
  },
];

export interface CapKpiGrade {
  grade: 'A' | 'B' | 'C' | 'D';
  label: string;
  scoreRange: string;
  retentionPct: number;    // 10%留存发放比例（%）
  savingSharePct: number;  // 节余分成比例（%，叠加在走廊规则之上）
  lossSharePct: number;    // 走廊内超支共担比例（%）
}

export const CAP_KPI_GRADES: CapKpiGrade[] = [
  { grade: 'A', label: '优秀',   scoreRange: '≥ 90',   retentionPct: 100, savingSharePct: 50, lossSharePct: 10 },
  { grade: 'B', label: '良好',   scoreRange: '80–89',  retentionPct: 80,  savingSharePct: 40, lossSharePct: 15 },
  { grade: 'C', label: '合格',   scoreRange: '70–79',  retentionPct: 50,  savingSharePct: 20, lossSharePct: 25 },
  { grade: 'D', label: '不合格', scoreRange: '< 70',   retentionPct: 0,   savingSharePct: 0,  lossSharePct: 30 },
];

// ── S25: 五维 KPI 排行榜 / 明细 ──────────────────────────────────────────────

export interface KpiRankingItem {
  rank: number;
  doctorKey: string;
  doctorName?: string;
  totalScore: number;
  activeWeight: number;
  tier: string;
  maturity: string;
}

export const RANKING_COMPARABLE_THRESHOLD = 80;

export const isComparable = (item: KpiRankingItem) =>
  item.activeWeight >= RANKING_COMPARABLE_THRESHOLD;

export interface AdminKpiItemDetail {
  metricCode: string;
  metricName: string;
  weight: number;
  rawRate: number | null;
  weightedScore: number;
  numerator: number | null;
  denominator: number | null;
  detail: string | null;
}

export interface AdminKpiDetailResponse {
  doctorKey: string;
  period: string;
  totalScore: number;
  rawScore: number;
  activeWeight: number;
  tier: string;
  mode: string;
  rank?: number | null;
  totalDoctors?: number | null;
  maturity?: string | null;
  items: AdminKpiItemDetail[];
}

export interface AdminKpiResidentContribution {
  personaKey: string;
  residentName: string;
  teamName?: string | null;
  numerator: number;
  denominator: number;
  currentRate: number;
  targetRate: number;
  gapRate: number;
}

export interface AdminKpiResidentDrillResponse {
  doctorKey: string;
  metricCode: string;
  period: string;
  supported: boolean;
  message?: string | null;
  residents: AdminKpiResidentContribution[];
}

export async function getKpiRankings(period: string): Promise<KpiRankingItem[]> {
  return adminRequest<KpiRankingItem[]>(`/admin/kpi/rankings/${encodeURIComponent(period)}`);
}

export async function getAdminKpiDetail(doctorKey: string, period: string): Promise<AdminKpiDetailResponse> {
  return adminRequest<AdminKpiDetailResponse>(`/admin/kpi/${encodeURIComponent(doctorKey)}/scores/${encodeURIComponent(period)}/items`);
}

export async function getAdminKpiResidentDrill(
  doctorKey: string,
  metricCode: string,
  period: string,
): Promise<AdminKpiResidentDrillResponse> {
  return adminRequest<AdminKpiResidentDrillResponse>(
    `/admin/kpi/${encodeURIComponent(doctorKey)}/${encodeURIComponent(metricCode)}/residents?period=${encodeURIComponent(period)}`,
  );
}

export async function triggerKpiCalculateAll(period: string): Promise<{ calculated: number }> {
  return adminRequest<{ calculated: number }>(`/admin/kpi/calculate-all?period=${encodeURIComponent(period)}`, {
    method: 'POST',
  });
}

// ── Mock data ────────────────────────────────────────────────────────────────

export const CAP_BASE_RATES: CapBaseRate[] = [
  { groupKey: 'EMP_HR',  label: '职工·高危',   baseRate: 900,  isLtc: false },
  { groupKey: 'RES_HR',  label: '居民·高危',   baseRate: 700,  isLtc: false },
  { groupKey: 'EMP_LTC', label: '职工·长护',   baseRate: 2400, isLtc: true  },
  { groupKey: 'RES_LTC', label: '居民·长护',   baseRate: 2000, isLtc: true  },
];

export const CAP_AGE_WEIGHTS: CapAgeWeight[] = [
  { ageRange: '60–69岁', weight: 0.90 },
  { ageRange: '70–74岁', weight: 1.00 },
  { ageRange: '75–79岁', weight: 1.10 },
  { ageRange: '80–84岁', weight: 1.25 },
  { ageRange: '85岁+',   weight: 1.45 },
];

export const CAP_HOSP_WEIGHTS: CapHospWeight[] = [
  { hospTimes: '0次',  weight: 1.00 },
  { hospTimes: '1次',  weight: 1.25 },
  { hospTimes: '2次+', weight: 1.55 },
];

export const CAP_DX_WEIGHTS: CapDxWeight[] = [
  { dxCount: '0个病种命中', weight: 1.00 },
  { dxCount: '1个病种命中', weight: 1.15 },
  { dxCount: '2+病种命中',  weight: 1.30 },
];

export const CAP_LTC_WEIGHTS: CapLtcWeight[] = [
  { ltcLevel: 'L2–L3级', weight: 1.00 },
  { ltcLevel: 'L4级',    weight: 1.15 },
  { ltcLevel: 'L5–L6级', weight: 1.35 },
];

export const CAP_NORM_PARAMS: CapNormParams[] = [
  { groupKey: 'EMP_HR',  avgRawWeight: 1.59, updatedAt: '2026-03-01' },
  { groupKey: 'RES_HR',  avgRawWeight: 1.59, updatedAt: '2026-03-01' },
  { groupKey: 'EMP_LTC', avgRawWeight: 2.41, updatedAt: '2026-03-01' },
  { groupKey: 'RES_LTC', avgRawWeight: 2.54, updatedAt: '2026-03-01' },
];

export const CAP_CARE_COORD_PARAMS: CapCareCoordParams = {
  fixedTeamFee: 25000,
  feePerHR: 20,
  feePerLTC: 80,
  feePerTask: 10,
};

// 默认测算示例：对应文档「500人团队T」标准示例（杨浦人头费测算.docx 第六章）
// 实际 RiskWeight 由公式计算，与文档示例近似（文档用连续值，此处用离散下拉选项）
export const CAP_DEFAULT_TEAM_GROUPS: CapTeamGroup[] = [
  { groupKey: 'EMP_HR',  label: '职工·高危',  count: 220, avgAgeWeight: 1.10, avgHospWeight: 1.25, avgDxWeight: 1.15, avgLtcWeight: 1.00 },
  { groupKey: 'RES_HR',  label: '居民·高危',  count: 180, avgAgeWeight: 1.25, avgHospWeight: 1.00, avgDxWeight: 1.15, avgLtcWeight: 1.00 },
  { groupKey: 'EMP_LTC', label: '职工·长护',  count: 60,  avgAgeWeight: 1.25, avgHospWeight: 1.55, avgDxWeight: 1.30, avgLtcWeight: 1.15 },
  { groupKey: 'RES_LTC', label: '居民·长护',  count: 40,  avgAgeWeight: 1.45, avgHospWeight: 1.25, avgDxWeight: 1.30, avgLtcWeight: 1.15 },
];

// careCoordFee derived from CAP_CARE_COORD_PARAMS formula:
// N_task = N_HR×0.6 + N_LTC×1.0 + N_total×0.1 + N_LTC×0.05
// fee = 25000 + 20×N_HR + 80×N_LTC + 10×N_task
// prepaidAmount = totalBudget × 90%，retainedAmount = totalBudget × 10%
// actualCost: 已发生月份填入实际值；savingOrLoss = totalBudget - actualCost
export const CAP_MONTHLY_RECORDS: CapMonthlyRecord[] = [
  {
    id: 1, teamName: '杨浦区家医1号团队', yearMonth: '2026-01',
    groups: [
      { groupKey: 'EMP_HR',  count: 118, riskWeight: 0.86, subBudget:  91476 },
      { groupKey: 'RES_HR',  count: 276, riskWeight: 0.94, subBudget: 181776 },
      { groupKey: 'EMP_LTC', count: 34,  riskWeight: 0.83, subBudget:  67728 },
      { groupKey: 'RES_LTC', count: 61,  riskWeight: 1.05, subBudget: 128100 },
    ],
    careCoordFee: 44331,
    totalBudget:  513411,
    prepaidAmount:  462070,
    retainedAmount:  51341,
    actualCost:    490000,
    savingOrLoss:   23411,
  },
  {
    id: 2, teamName: '杨浦区家医1号团队', yearMonth: '2026-02',
    groups: [
      { groupKey: 'EMP_HR',  count: 120, riskWeight: 0.87, subBudget:  93960 },
      { groupKey: 'RES_HR',  count: 280, riskWeight: 0.95, subBudget: 186200 },
      { groupKey: 'EMP_LTC', count: 35,  riskWeight: 0.84, subBudget:  70560 },
      { groupKey: 'RES_LTC', count: 62,  riskWeight: 1.06, subBudget: 131440 },
    ],
    careCoordFee: 44676,
    totalBudget:  526836,
    prepaidAmount:  474152,
    retainedAmount:  52684,
    actualCost:    518000,
    savingOrLoss:    8836,
  },
  {
    id: 3, teamName: '杨浦区家医1号团队', yearMonth: '2026-03',
    groups: [
      { groupKey: 'EMP_HR',  count: 122, riskWeight: 0.88, subBudget:  96624 },
      { groupKey: 'RES_HR',  count: 283, riskWeight: 0.96, subBudget: 189936 },
      { groupKey: 'EMP_LTC', count: 35,  riskWeight: 0.85, subBudget:  71400 },
      { groupKey: 'RES_LTC', count: 64,  riskWeight: 1.07, subBudget: 136960 },
    ],
    careCoordFee: 44994,
    totalBudget:  539914,
    prepaidAmount:  485923,
    retainedAmount:  53991,
    // actualCost 待月末清算后填入
  },
];

// ─── 续保升级达标 — 产品门控规则 ─────────────────────────────────────────────

export interface UpgradeGateItem {
  gateType: 'HARD' | 'SOFT' | 'EXTRA';  // 硬门控 / 软指标 / 附加条件
  label: string;       // 门控名称，如"PDC ≥ 80%"
  description: string; // 详细说明
  dataSource: string;  // 数据来源，如"医保处方记录"
}

export interface ProductUpgradeGateConfig {
  productCode: string;
  populationLabel: string;  // 适用人群描述
  targetProductName: string; // 升级后产品名
  gates: UpgradeGateItem[];
  policyTimingNote: string;  // 时间节点说明
}

// 三类产品的门控规则 Mock 数据
export const UPGRADE_GATE_CONFIGS: ProductUpgradeGateConfig[] = [
  // 专病防治险（慢病人群）
  {
    productCode: 'SH_YINBAO',
    populationLabel: '慢病人群（高血压 / 糖尿病 / 冠心病）',
    targetProductName: '专病防治险（达标升级版）',
    policyTimingNote: '保单到期前45天触发达标计算，到期前30天专员审核，到期前15天通知参保人',
    gates: [
      { gateType: 'HARD', label: 'PDC ≥ 80%', description: '全年用药覆盖率不低于80%。PDC 是慢病住院风险最强单一预测因子，低于80%住院风险显著升高。', dataSource: '医保处方 + 药房取药记录' },
      { gateType: 'HARD', label: '年度必做筛查全部完成', description: '糖尿病：肾功能+眼底+心血管风险评估；高血压：肾功能+心电图+心血管风险评估。有异常不影响，关键是"做了"。', dataSource: '医院检查报告上传至健康档案' },
      { gateType: 'SOFT', label: '季度关键监测 ≥ 3/4 次', description: '全年4个季度完成至少3次监测（HbA1c / 血压季度上报）。允许1次缺失，降低外部因素导致失格。', dataSource: '健康档案上传（自报或医疗机构推送）' },
      { gateType: 'EXTRA', label: '无新发严重并发症', description: '年度内未新发：终末期肾病/失明/截肢（糖尿病）、脑卒中/心梗（高血压）等。发生严重并发症风险已大幅上升，需留在原险种。', dataSource: '医保结算数据（住院ICD编码核查）' },
    ],
  },
  {
    productCode: 'BJ_YINBAO',
    populationLabel: '慢病人群（高血压 / 糖尿病 / 冠心病）',
    targetProductName: '专病防治险北京版（达标升级版）',
    policyTimingNote: '保单到期前45天触发达标计算，到期前30天专员审核，到期前15天通知参保人',
    gates: [
      { gateType: 'HARD', label: 'PDC ≥ 80%', description: '全年用药覆盖率不低于80%。', dataSource: '医保处方 + 药房取药记录' },
      { gateType: 'HARD', label: '年度必做筛查全部完成', description: '糖尿病：肾功能+眼底+心血管风险评估；高血压：肾功能+心电图+心血管风险评估。', dataSource: '医院检查报告上传' },
      { gateType: 'SOFT', label: '季度关键监测 ≥ 3/4 次', description: '全年4个季度完成至少3次监测。', dataSource: '健康档案上传' },
      { gateType: 'EXTRA', label: '无新发严重并发症', description: '年度内未新发严重慢病并发症。', dataSource: '医保结算数据' },
    ],
  },
  {
    productCode: 'HN_YINBAO',
    populationLabel: '慢病人群（高血压 / 糖尿病 / 冠心病）',
    targetProductName: '专病防治险湖南版（达标升级版）',
    policyTimingNote: '保单到期前45天触发达标计算，到期前30天专员审核，到期前15天通知参保人',
    gates: [
      { gateType: 'HARD', label: 'PDC ≥ 80%', description: '全年用药覆盖率不低于80%。', dataSource: '医保处方 + 药房取药记录' },
      { gateType: 'HARD', label: '年度必做筛查全部完成', description: '相关慢病年度必做筛查项目全部完成。', dataSource: '医院检查报告上传' },
      { gateType: 'SOFT', label: '季度关键监测 ≥ 3/4 次', description: '全年4个季度完成至少3次监测。', dataSource: '健康档案上传' },
      { gateType: 'EXTRA', label: '无新发严重并发症', description: '年度内未新发严重慢病并发症。', dataSource: '医保结算数据' },
    ],
  },
  // 升级学平险 / 沪儿保（少儿）
  {
    productCode: 'BJ_XUEPINGXIAN',
    populationLabel: '健康少儿（18周岁以下）',
    targetProductName: '升级学平险北京版（达标升级版）',
    policyTimingNote: '保单到期前45天触发达标计算',
    gates: [
      { gateType: 'HARD', label: '年度视力检查完成并上传', description: '标准视力检查（裸眼视力+屈光度），建议含眼轴测量。完成即通过，结果不影响升级。', dataSource: '检查报告照片上传' },
      { gateType: 'HARD', label: '年度口腔检查完成并上传', description: '口腔健康检查（龋齿/咬合/萌牙状况）。完成即通过，有龋齿也通过。', dataSource: '就诊记录或检查报告上传' },
      { gateType: 'HARD', label: '年度BMI测量完成并上传', description: '身高+体重录入，系统自动计算BMI百分位。完成即通过，结果不影响升级。', dataSource: '家长在参保人端录入' },
      { gateType: 'HARD', label: '年度心理健康测评完成', description: 'SDQ优势与困难问卷（或PHQ-A）。完成即通过，测评结果不进入承保系统，仅用于健康管理干预。', dataSource: '参保人端线上测评' },
      { gateType: 'EXTRA', label: '非严重既往症', description: '在保期间无严重新发疾病（先天性心脏病手术、肿瘤等）。常见儿科疾病（哮喘/过敏）不影响。', dataSource: '医保就诊数据' },
    ],
  },
  {
    productCode: 'HN_XUEPINGXIAN',
    populationLabel: '健康少儿（18周岁以下）',
    targetProductName: '升级学平险湖南版（达标升级版）',
    policyTimingNote: '保单到期前45天触发达标计算',
    gates: [
      { gateType: 'HARD', label: '年度视力检查完成并上传', description: '标准视力检查完成即通过。', dataSource: '检查报告照片上传' },
      { gateType: 'HARD', label: '年度口腔检查完成并上传', description: '口腔健康检查完成即通过。', dataSource: '就诊记录上传' },
      { gateType: 'HARD', label: '年度BMI测量完成并上传', description: '身高+体重录入，完成即通过。', dataSource: '家长在参保人端录入' },
      { gateType: 'HARD', label: '年度心理健康测评完成', description: '心理健康筛查量表，完成即通过。', dataSource: '参保人端线上测评' },
      { gateType: 'EXTRA', label: '非严重既往症', description: '在保期间无严重新发疾病。', dataSource: '医保就诊数据' },
    ],
  },
  {
    productCode: 'SH_ERBAO',
    populationLabel: '健康少儿（18周岁以下）',
    targetProductName: '沪儿保（达标升级版）',
    policyTimingNote: '保单到期前45天触发达标计算',
    gates: [
      { gateType: 'HARD', label: '年度视力检查完成并上传', description: '标准视力检查完成即通过。', dataSource: '检查报告照片上传' },
      { gateType: 'HARD', label: '年度口腔检查完成并上传', description: '口腔健康检查完成即通过。', dataSource: '就诊记录上传' },
      { gateType: 'HARD', label: '年度BMI测量完成并上传', description: '身高+体重录入，完成即通过。', dataSource: '家长在参保人端录入' },
      { gateType: 'HARD', label: '年度心理健康测评完成', description: '心理健康筛查量表，完成即通过。', dataSource: '参保人端线上测评' },
      { gateType: 'EXTRA', label: '非严重既往症', description: '在保期间无严重新发疾病。', dataSource: '医保就诊数据' },
    ],
  },
  // 高端医疗险（健康成人）
  {
    productCode: 'SH_HIGH_END',
    populationLabel: '健康成人（无确诊慢病）',
    targetProductName: '高端医疗险上海版（特疾达标版）',
    policyTimingNote: '保单到期前45天触发达标计算',
    gates: [
      { gateType: 'HARD', label: '年度健康体检完成并上传', description: '全面年度体检（含血常规、生化、影像），上传报告。结果异常不影响通过。', dataSource: '体检报告上传（三甲或合作体检机构）' },
      { gateType: 'HARD', label: '适龄癌症早筛完成', description: '系统按年龄/性别推送适用筛查清单（如乳腺钼靶/肠镜/低剂量CT/PSA等），清单内项目全部完成。非筛查周期年份自动豁免。', dataSource: '检查报告上传' },
      { gateType: 'SOFT', label: '异常发现有随访记录', description: '无异常发现则自动通过；有异常发现需3个月内有复查或专科就诊记录上传。', dataSource: '复查报告或专科门诊记录上传' },
      { gateType: 'EXTRA', label: '非严重既往症', description: '在保期间无新确诊严重慢病（否则引导转专病产品）。', dataSource: '医保就诊数据' },
    ],
  },
  {
    productCode: 'BJ_GAODUAN',
    populationLabel: '健康成人（无确诊慢病）',
    targetProductName: '高端医疗险北京版（特疾达标版）',
    policyTimingNote: '保单到期前45天触发达标计算',
    gates: [
      { gateType: 'HARD', label: '年度健康体检完成并上传', description: '全面年度体检，上传报告，结果异常不影响通过。', dataSource: '体检报告上传' },
      { gateType: 'HARD', label: '适龄癌症早筛完成', description: '按年龄/性别完成适用早筛项目清单。', dataSource: '检查报告上传' },
      { gateType: 'SOFT', label: '异常发现有随访记录', description: '无异常自动通过；有异常需3个月内复查记录。', dataSource: '复查或专科就诊记录上传' },
      { gateType: 'EXTRA', label: '非严重既往症', description: '在保期间无新确诊严重慢病。', dataSource: '医保就诊数据' },
    ],
  },
  {
    productCode: 'HN_GAODUAN',
    populationLabel: '健康成人（无确诊慢病）',
    targetProductName: '高端医疗险湖南版（特疾达标版）',
    policyTimingNote: '保单到期前45天触发达标计算',
    gates: [
      { gateType: 'HARD', label: '年度健康体检完成并上传', description: '全面年度体检，上传报告。', dataSource: '体检报告上传' },
      { gateType: 'HARD', label: '适龄癌症早筛完成', description: '按年龄/性别完成适用早筛项目清单。', dataSource: '检查报告上传' },
      { gateType: 'SOFT', label: '异常发现有随访记录', description: '无异常自动通过；有异常需3个月内复查记录。', dataSource: '复查或专科就诊记录上传' },
      { gateType: 'EXTRA', label: '非严重既往症', description: '在保期间无新确诊严重慢病。', dataSource: '医保就诊数据' },
    ],
  },
];

export const getUpgradeGateConfig = (productCode: string): ProductUpgradeGateConfig | null =>
  UPGRADE_GATE_CONFIGS.find(c => c.productCode === productCode) ?? null;

// ─── 续保升级激励 — 工单 ──────────────────────────────────────────────────────

export interface RenewalWorkorderItem {
  id: string;
  personaKey: string;
  personaName: string;
  policyNo: string;
  productCode: string;
  productName: string;
  policyEndDate: string;     // 'YYYY-MM-DD'
  daysUntilExpiry: number;
  populationType: 'CHRONIC' | 'HEALTHY_ADULT' | 'CHILD';
  isEligible: boolean;
  failedGates: string[];     // 未通过门控名称列表
  // 关键证据字段（专员审核~30秒用）
  pdcValue?: number;         // 慢病专属
  annualScreeningDone?: boolean;
  quarterlyCount?: number;
  noNewComplication?: boolean;
  checkupDone?: boolean;     // 健康成人专属
  cancerScreeningDone?: boolean;
  visionDone?: boolean;      // 少儿专属
  dentalDone?: boolean;
  bmiDone?: boolean;
  mentalDone?: boolean;
  status: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  reviewedAt?: string;
}

const MOCK_RENEWAL_WORKORDERS: RenewalWorkorderItem[] = [
  {
    id: 'RW-2026-001',
    personaKey: 'li_mother',
    personaName: '王双控',
    policyNo: 'SH-YINBAO-20250318',
    productCode: 'SH_YINBAO',
    productName: '专病防治险（上海版）',
    policyEndDate: '2026-04-18',
    daysUntilExpiry: 29,
    populationType: 'CHRONIC',
    isEligible: true,
    failedGates: [],
    pdcValue: 87,
    annualScreeningDone: true,
    quarterlyCount: 4,
    noNewComplication: true,
    status: 'PENDING_REVIEW',
  },
  {
    id: 'RW-2026-002',
    personaKey: 'li_father',
    personaName: '李长护',
    policyNo: 'SH-YINBAO-20250322',
    productCode: 'SH_YINBAO',
    productName: '专病防治险（上海版）',
    policyEndDate: '2026-04-22',
    daysUntilExpiry: 33,
    populationType: 'CHRONIC',
    isEligible: false,
    failedGates: ['PDC ≥ 80%', '季度关键监测 ≥ 3/4 次'],
    pdcValue: 64,
    annualScreeningDone: true,
    quarterlyCount: 2,
    noNewComplication: true,
    status: 'PENDING_REVIEW',
  },
  {
    id: 'RW-2026-003',
    personaKey: 'li_child',
    personaName: '李小康',
    policyNo: 'SH-ERBAO-20250315',
    productCode: 'SH_ERBAO',
    productName: '沪儿保',
    policyEndDate: '2026-04-15',
    daysUntilExpiry: 26,
    populationType: 'CHILD',
    isEligible: true,
    failedGates: [],
    visionDone: true,
    dentalDone: true,
    bmiDone: true,
    mentalDone: true,
    status: 'PENDING_REVIEW',
  },
  {
    id: 'RW-2026-004',
    personaKey: 'li_main',
    personaName: '李健',
    policyNo: 'SH-HIGH-20250310',
    productCode: 'SH_HIGH_END',
    productName: '高端医疗险（上海版）',
    policyEndDate: '2026-04-10',
    daysUntilExpiry: 21,
    populationType: 'HEALTHY_ADULT',
    isEligible: true,
    failedGates: [],
    checkupDone: true,
    cancerScreeningDone: true,
    status: 'APPROVED',
    reviewedAt: '2026-03-19T14:30:00',
  },
];

export async function getRenewalWorkorders(): Promise<RenewalWorkorderItem[]> {
  return MOCK_RENEWAL_WORKORDERS;
}

// ── Pipeline Panorama (BF-01~05 全景调试) ──────────────────────────────────

export interface PipelineFullResult {
  personaKey: string;
  cfe: {
    diseaseIdentity: Record<string, boolean>;
    clinicalState: Record<string, boolean>;
  };
  stratification: {
    personaKey: string;
    mainLayer: string;
    matchedTags?: Array<{ value: string; label: string; layerCode: string }>;
    mainLayerDetail?: any[];
    audienceTags?: any[];
    diseaseProgramTags?: any[];
    episodeFlags?: any[];
    specialAccessFlags?: any[];
  };
  careGap: {
    eligible_gaps?: any[];
    [key: string]: any;
  };
  pathway: {
    personaKey: string;
    enrollments: Array<{
      pathwayCode: string;
      pathwayName: string;
      currentStageCode: string;
      currentStageName: string;
      status: string;
    }>;
    totalActive: number;
    newlyEnrolled: number;
    exited: number;
    stageTransitions: any[];
  };
  taskGeneration: {
    personaKey: string;
    generated: number;
    skippedDedup: number;
    skippedStageFilter: number;
    tasks: Array<{
      taskId: number;
      title: string;
      taskType: string;
      stageCode: string;
      generationSource: string;
      triggersRecalc: string;
    }>;
  };
}

export const runFullPipeline = (personaKey: string): Promise<PipelineFullResult> =>
  adminRequest<PipelineFullResult>(`/admin/pipeline/${personaKey}/run-full`, { method: 'POST' });

// ════════════════════════════════════════════════════════════════════════════
// Workflow · Plan / Bundle / Step (S5.3 管理端)
// 对应后端 /admin/workflow/* 端点(S4 交付) · 全局无过滤 · 含 admin-only 操作
// ════════════════════════════════════════════════════════════════════════════

export interface WorkflowPlanSummaryDto {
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

export interface WorkflowStepSummaryCountsDto {
  total: number;
  done: number;
  todo: number;
  skipped: number;
}

export interface WorkflowBundleSummaryDto {
  bundleInstanceId: number;
  bundleCode: string;
  status: string;
  priorityScore: number | null;
  completeDueAt: string | null;
  completionProgressPct: number | null;
  stepSummary: WorkflowStepSummaryCountsDto;
}

export interface WorkflowPlanDetailDto extends WorkflowPlanSummaryDto {
  goalSummary: string | null;
  ownerRole: string | null;
  startAt: string | null;
  reviewDueAt: string | null;
  completedAt: string | null;
  closeReasonText: string | null;
  approvalStatus: string | null;
  ruleVersion: string | null;
  bundleSummary: WorkflowBundleSummaryDto[];
}

export interface WorkflowStepDto {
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

export interface WorkflowBundleDetailDto {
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
  steps: WorkflowStepDto[];
}

export interface WorkflowPlanChangeLogDto {
  planChangeId: number;
  planId: number;
  changeType: string;
  beforeStateJson: string | null;
  afterStateJson: string | null;
  operatorId: string | null;
  operatorRole: string | null;
  reasonCode: string | null;
  reasonText: string | null;
  traceId: string | null;
  createdAt: string;
}

export interface WorkflowPlanEventDto {
  id: number;
  eventType: string;
  personaKey: string;
  eventSummary: string;
  eventData: string | null;
  occurredAt: string;
}

// ── 查询 ────────────────────────────────────────────────────────────

export const getAdminWorkflowPlans = (page = 1, size = 20): Promise<PageData<WorkflowPlanSummaryDto>> =>
  adminRequest<PageData<WorkflowPlanSummaryDto>>(`/admin/workflow/plans?page=${page}&size=${size}`);

export const getAdminWorkflowPlanDetail = (planId: number): Promise<WorkflowPlanDetailDto> =>
  adminRequest<WorkflowPlanDetailDto>(`/admin/workflow/plans/${planId}`);

export const getAdminWorkflowBundleDetail = (bundleId: number): Promise<WorkflowBundleDetailDto> =>
  adminRequest<WorkflowBundleDetailDto>(`/admin/workflow/bundles/${bundleId}`);

export const getAdminWorkflowPlanChangeLog = (planId: number): Promise<WorkflowPlanChangeLogDto[]> =>
  adminRequest<WorkflowPlanChangeLogDto[]>(`/admin/workflow/plans/${planId}/change-log`);

export const getAdminWorkflowPlanEvents = (planId: number): Promise<WorkflowPlanEventDto[]> =>
  adminRequest<WorkflowPlanEventDto[]>(`/admin/workflow/plans/${planId}/events`);

// ── 写操作 · operator 自动从 JWT 填入 ────────────────────────────────

export const adminCompleteWorkflowStep = (stepId: number): Promise<WorkflowStepDto> =>
  adminRequest<WorkflowStepDto>(`/admin/workflow/steps/${stepId}/complete`, { method: 'POST' });

export const adminSkipWorkflowStep = (stepId: number, reason: string): Promise<WorkflowStepDto> =>
  adminRequest<WorkflowStepDto>(`/admin/workflow/steps/${stepId}/skip`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });

export const adminOverrideCloseWorkflowBundle = (
  bundleId: number,
  reason: string,
): Promise<WorkflowBundleDetailDto> =>
  adminRequest<WorkflowBundleDetailDto>(`/admin/workflow/bundles/${bundleId}/override-close`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });

// admin only(医生端没有此操作)
export const adminReactivateWorkflowBundle = (
  bundleId: number,
  reason: string,
): Promise<WorkflowBundleDetailDto> =>
  adminRequest<WorkflowBundleDetailDto>(`/admin/workflow/bundles/${bundleId}/reactivate`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });

// admin only
export const adminCloseWorkflowPlan = (
  planId: number,
  closeCode: string,
  reasonText: string,
): Promise<WorkflowPlanDetailDto> =>
  adminRequest<WorkflowPlanDetailDto>(`/admin/workflow/plans/${planId}/close`, {
    method: 'POST',
    body: JSON.stringify({ closeCode, reasonText }),
  });

export const adminChangeWorkflowPlanPhase = (
  planId: number,
  newPhase: string,
  reasonText: string,
): Promise<WorkflowPlanDetailDto> =>
  adminRequest<WorkflowPlanDetailDto>(`/admin/workflow/plans/${planId}/phase`, {
    method: 'POST',
    body: JSON.stringify({ newPhase, reasonText }),
  });

// ════════════════════════════════════════════════════════════════════════════
// S5 补缺 A · profile_tasks 管理 (/admin/health-tasks)
// ════════════════════════════════════════════════════════════════════════════

export interface AdminHealthTaskDto {
  id: number;
  personaKey: string;
  title: string | null;
  taskType: string | null;
  priority: string | null;
  completed: boolean;
  displayStatus: string | null;
  sourceType: string | null;
  sourceId: number | null;
  generationSource: string | null;
  sourceRuleCode: string | null;
  pathwayCode: string | null;
  pathwayEnrollmentId: number | null;
  careGapInstanceId: number | null;
  stageCode: string | null;
  doctorKey: string | null;
  deadlineTime: string | null;
  dueDate: string | null;
}

export interface AdminHealthTaskQuery {
  personaKey?: string;
  doctorKey?: string;
  taskType?: string;
  completed?: boolean;
  displayStatus?: string;
  sourceType?: string;
  page?: number;
  size?: number;
}

export const getAdminHealthTasks = (q: AdminHealthTaskQuery = {}): Promise<PageData<AdminHealthTaskDto>> => {
  const params = new URLSearchParams();
  if (q.personaKey) params.set('personaKey', q.personaKey);
  if (q.doctorKey) params.set('doctorKey', q.doctorKey);
  if (q.taskType) params.set('taskType', q.taskType);
  if (q.completed !== undefined) params.set('completed', String(q.completed));
  if (q.displayStatus) params.set('displayStatus', q.displayStatus);
  if (q.sourceType) params.set('sourceType', q.sourceType);
  params.set('page', String(q.page ?? 1));
  params.set('size', String(q.size ?? 20));
  return adminRequest<PageData<AdminHealthTaskDto>>(`/admin/health-tasks?${params.toString()}`);
};

// ════════════════════════════════════════════════════════════════════════════
// S5 补缺 B · pathway_enrollment 管理 (/admin/pathway-enrollments)
// ════════════════════════════════════════════════════════════════════════════

export interface AdminPathwayEnrollmentDto {
  id: number;
  personaKey: string;
  pathwayCode: string;
  currentStageCode: string;
  status: string;
  stageChangeCount: number | null;
  enrolledAt: string | null;
  lastStageChangeAt: string | null;
  lastEvaluatedAt: string | null;
  exitReason: string | null;
  exitedAt: string | null;
  entryReasonJson: string | null;
}

export interface AdminPathwayEnrollmentQuery {
  personaKey?: string;
  pathwayCode?: string;
  status?: string;
  currentStageCode?: string;
  page?: number;
  size?: number;
}

export const getAdminPathwayEnrollments = (
  q: AdminPathwayEnrollmentQuery = {},
): Promise<PageData<AdminPathwayEnrollmentDto>> => {
  const params = new URLSearchParams();
  if (q.personaKey) params.set('personaKey', q.personaKey);
  if (q.pathwayCode) params.set('pathwayCode', q.pathwayCode);
  if (q.status) params.set('status', q.status);
  if (q.currentStageCode) params.set('currentStageCode', q.currentStageCode);
  params.set('page', String(q.page ?? 1));
  params.set('size', String(q.size ?? 20));
  return adminRequest<PageData<AdminPathwayEnrollmentDto>>(
    `/admin/pathway-enrollments?${params.toString()}`,
  );
};

// ── Orchestrate / Dry-run (S5.4) ─────────────────────────────────────

export interface WorkflowPlanDecisionSummaryDto {
  decisionType: string;
  planCode: string | null;
  targetPlanId: number | null;
  reasonCode: string | null;
}

export interface WorkflowDryRunPreviewDto {
  personaKey: string;
  executionId: string;
  signalsTriggered: string[];
  proposedBundles: string[];
  planDecisions: WorkflowPlanDecisionSummaryDto[];
  suppressedExisting: number;
}

export interface WorkflowOrchestrateResultDto extends WorkflowDryRunPreviewDto {
  activatedBundleInstanceIds: number[];
}

export const adminOrchestrateDryRun = (
  personaKey: string,
  realtime?: boolean,
): Promise<WorkflowDryRunPreviewDto> =>
  adminRequest<WorkflowDryRunPreviewDto>('/admin/workflow/orchestrate/dry-run', {
    method: 'POST',
    body: JSON.stringify({ personaKey, realtime: !!realtime }),
  });

export const adminOrchestrateExecute = (
  personaKey: string,
  realtime?: boolean,
): Promise<WorkflowOrchestrateResultDto> =>
  adminRequest<WorkflowOrchestrateResultDto>('/admin/workflow/orchestrate', {
    method: 'POST',
    body: JSON.stringify({ personaKey, realtime: !!realtime }),
  });
