// 家医端 API 客户端
// 对应后端 Spring Boot /api/v1，doctor credentials: 13700137000 / doctor123

const BASE = (import.meta as any).env?.VITE_API_BASE_URL ?? 'http://localhost:8080';
const API = `${BASE}/api/v1`;

const TOKEN_KEY = 'doctor_token';

export interface PageData<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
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

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

function setToken(t: string) {
  localStorage.setItem(TOKEN_KEY, t);
}

/** 分 -> 元，全项目唯一金额格式化入口 */
export const formatYuan = (fen: number) => `¥ ${(fen / 100).toLocaleString()}`;

// ── Generic fetch wrapper ──────────────────────────────────────────────────
async function req<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API}${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...((opts.headers as Record<string, string>) ?? {}),
    },
  });
  const json = await res.json();
  if (json.code !== 200) throw new Error(json.msg ?? 'API error');
  return json.data as T;
}

// ── Auth ───────────────────────────────────────────────────────────────────
export async function doctorLogin(): Promise<boolean> {
  try {
    const data = await req<{ accessToken: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone: '13700137000', password: 'doctor123' }),
    });
    setToken(data.accessToken);
    return true;
  } catch {
    return false;
  }
}

// ── Doctor tasks ───────────────────────────────────────────────────────────
export interface ApiTask {
  id: number;
  patientKey: string;
  patientName?: string;
  patientPhone?: string;
  insuranceType?: string;
  diseaseName: string;
  dueDate: string;
  status: string;           // pending | called | completed | waiting_resident
  callNote?: string;
  lastVisitDate?: string;
  createdAt: string;
  // V13 new fields (may be null for legacy rows)
  taskNo?: string;
  taskType?: string;        // 红 | 黄 | 蓝
  reason?: string;
  triggerSource?: string;
  isGapTask?: boolean;
  gapInstanceId?: number | null;
  visitType?: string;
  templateName?: string;
  pushToPatient?: boolean;
  patientTaskId?: number;
}

// Map backend status → frontend Chinese status
export function mapTaskStatus(s: string): string {
  switch (s) {
    case 'pending':          return '待处理';
    case 'called':           return '处理中';
    case 'completed':        return '已完成';
    case 'abnormal_closed':  return '异常结案';
    case 'waiting_resident': return '待居民配合';
    default:                 return '待处理';
  }
}

// Compute remaining time display from dueDate
export function dueDateToTime(dueDate: string): string {
  try {
    const due = new Date(dueDate);
    const now = new Date();
    const diffMs = due.getTime() - now.getTime();
    if (diffMs < 0) return '逾期';
    const diffH = Math.round(diffMs / 3600000);
    if (diffH < 24) return `${diffH}h`;
    return `${Math.round(diffH / 24)}天`;
  } catch {
    return '—';
  }
}

export async function getDoctorTasksPage(page = 1, size = 20, status?: string): Promise<PageData<ApiTask>> {
  return req<PageData<ApiTask>>(`/doctor/tasks${buildQuery({ status, page, size })}`);
}

export async function getDoctorTasks(status?: string): Promise<ApiTask[]> {
  const result = await getDoctorTasksPage(1, 100, status);
  return result.content ?? [];
}

export interface DoctorCareGapItem {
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

export async function getDoctorCareGapsPage(page = 1, size = 20): Promise<PageData<DoctorCareGapItem>> {
  return req<PageData<DoctorCareGapItem>>(`/doctor/care-gaps${buildQuery({ page, size })}`);
}

export async function getDoctorCareGaps(): Promise<DoctorCareGapItem[]> {
  const result = await getDoctorCareGapsPage(1, 100);
  return result.content ?? [];
}

export interface TaskStats {
  todayPending: number;
  overdue: number;
  completed: number;
}

export interface PriorityTask {
  taskId: number;
  patientKey: string;
  patientName: string;
  taskType: string;
  diseaseName: string;
  reason: string;
  dueDate: string | null;
  taskNo: string | null;
  remainingHours: number | null;
  urgencyLabel: string;
}

export interface DoctorMeProfile {
  doctorKey: string;
  name: string;
  title: string | null;
  department: string | null;
  specialty: string | null;
  serviceArea: string | null;
  bio: string | null;
  institution?: string;
  monthlyIncome?: number;
  incomeGrowth?: string;
  closureRate?: number;
  timelyRate?: number;
  qcPassRate?: number;
  teamSize?: number;
  teamOnlineToday?: number;
}

export async function getDoctorTaskStats(): Promise<TaskStats> {
  return req<TaskStats>('/doctor/tasks/stats');
}

export async function getDoctorPriorityTasks(): Promise<PriorityTask[]> {
  return req<PriorityTask[]>('/doctor/tasks/priority');
}

export async function getDoctorMe(): Promise<DoctorMeProfile> {
  return req<DoctorMeProfile>('/doctor/me');
}

export interface DoctorConversation {
  conversationKey: string;
  residentKey: string;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
}

export async function getDoctorConversations(): Promise<DoctorConversation[]> {
  return req<DoctorConversation[]>('/doctor/conversations');
}

export interface PushNotification {
  id: number;
  type: string;
  title: string;
  desc: string;
  time: string;
  status: string;
  patientKey: string;
  patientName?: string;
  detail: {
    taskType: string;
    templateName: string;
    deadline: string;
    triggerSource: string;
    visitType: string;
  };
}

export async function getDoctorNotifications(): Promise<PushNotification[]> {
  return req<PushNotification[]>('/doctor/notifications');
}

export interface TrackedTask {
  id: number;
  patientKey: string;
  name: string;
  type: string;
  time: string;
  deadline: string;
  status: string;
  reminders: number;
  taskType: string;
}

export async function getDoctorTaskTracking(): Promise<TrackedTask[]> {
  return req<TrackedTask[]>('/doctor/task-tracking');
}

export async function sendTaskReminder(taskId: string | number): Promise<{ taskId: number; sent: boolean; fallbackWindowMinutes: number }> {
  return req(`/doctor/tasks/${taskId}/remind`, { method: 'POST' });
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  type: string;
  institution: string;
  specialty: string;
  phone: string;
  isMe: boolean;
}

export interface TeamInfo {
  members: TeamMember[];
  teamSize: number;
  teamName: string;
  institution: string;
}

export async function getDoctorTeam(): Promise<TeamInfo> {
  return req<TeamInfo>('/doctor/team');
}

export interface LabReportFinding {
  name: string;
  value: string;
  ref: string;
  abnormal: boolean;
}

export interface LabReport {
  id: number;
  date: string;
  type: string;
  hospital: string;
  source: string;
  status: string;
  summary: string;
  findings: LabReportFinding[];
}

export async function getPatientLabReports(key: string): Promise<LabReport[]> {
  return req<LabReport[]>(`/health/${key}/lab-reports`);
}

export interface SettlementRecord {
  id: number;
  taskNo: string | null;
  settlementType: string;
  residentDesc: string;
  amount: number;
  status: string;
  settledDate: string | null;
  completedAt: string | null;
  qScore: number | null;
  qGrade: string | null;
  rejectReason: string | null;
}

export interface QualityDimensionItem {
  name: string;
  value: string;
  target: string;
  ok: boolean;
  score: number;
  total: number;
}

export interface QualityDimension {
  dimension: string;
  dimensionName: string;
  score: number;
  total: number;
  items: QualityDimensionItem[];
}

export interface PerformanceStatsResponse {
  periodMonth: string;
  settledTotal: number;
  pendingTotal: number;
  settlements: SettlementRecord[];
  qualityDimensions: QualityDimension[];
}

export async function getDoctorPerformance(month = '2024-02'): Promise<PerformanceStatsResponse> {
  return req<PerformanceStatsResponse>(`/doctor/performance?month=${encodeURIComponent(month)}`);
}

export interface KpiScoreSummary {
  periodMonth: string;
  totalScore: number;
  activeWeight: number;
  scoreTier: string;
  settlementMode: string;
}

export interface KpiScoreItemDetail {
  metricCode: string;
  metricName: string;
  weight: number;
  rawRate: number | null;
  weightedScore: number;
  numerator: number | null;
  denominator: number | null;
  detail: string | null;
}

export interface KpiDetailResponse {
  doctorKey: string;
  period: string;
  totalScore: number;
  rawScore: number;
  activeWeight: number;
  tier: string;
  mode: string;
  rank: number | null;
  totalDoctors: number | null;
  maturity: string | null;
  items: KpiScoreItemDetail[];
}

export async function getDoctorKpiScores(): Promise<KpiScoreSummary[]> {
  return req<KpiScoreSummary[]>('/doctor/kpi/scores');
}

export async function getDoctorKpiDetail(period: string): Promise<KpiDetailResponse> {
  return req<KpiDetailResponse>(`/doctor/kpi/scores/${encodeURIComponent(period)}/items`);
}

export interface SettlementDetailResponse {
  id: number;
  taskNo: string | null;
  settlementType: string;
  residentDesc: string;
  amount: number;
  status: string;
  settledDate: string | null;
  completedAt: string | null;
  serviceTime: string | null;
  processType: string | null;
  qScore: number | null;
  qGrade: string | null;
  auditRate: string | null;
  auditResult: string | null;
  auditAt: string | null;
  auditBy: string | null;
  rejectReason: string | null;
  evidence: {
    gps: boolean;
    photo: number;
    audio: number;
    audioIssue: boolean;
  };
}

export async function getDoctorSettlement(id: number): Promise<SettlementDetailResponse> {
  return req<SettlementDetailResponse>(`/doctor/settlements/${id}`);
}

export async function updateDoctorTask(
  id: number,
  body: { status?: string; callNote?: string },
): Promise<void> {
  return req<void>(`/doctor/tasks/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

// ── Doctor residents list ──────────────────────────────────────────────────
export interface DoctorResident {
  personaKey: string;
  name: string;
  gender: '男' | '女';
  age: number;
  riskColor: '红' | '黄' | '蓝';
  tags: string[];
  latestBp?: string;
  latestBg?: string;
  annualCost?: number;
  lastFollowupDate?: string | null;
  hasAbnormal7d?: boolean;
  // D-06 决策(brainstorm-decisions.md): 红色预警分两类独立信号
  // careGapOverdueCount: CARE GAP 升级到 OVERDUE 的实例数(→ 🔴 红点)
  // ltcHardTriggerCount: LTC 硬触发条件命中数(→ ⚠️ 三角)
  // 两者不合并,前端 UI 用不同图标区分
  careGapOverdueCount?: number;
  ltcHardTriggerCount?: number;
  teamName?: string;
  doctorName?: string;
  populationCategory?: string;
  isLtcEligible?: boolean;
}

export async function getDoctorResidentsPage(page = 1, size = 20, keyword?: string): Promise<PageData<DoctorResident>> {
  return req<PageData<DoctorResident>>(`/doctor/residents${buildQuery({ keyword, page, size })}`);
}

export async function getDoctorResidents(keyword?: string): Promise<DoctorResident[]> {
  const result = await getDoctorResidentsPage(1, 100, keyword);
  return result.content ?? [];
}

export interface BatchNotifyRequest {
  residentKeys: string[];
  ruleId: string;
  ruleName: string;
  channel: string;
  templateContent: string;
}

export interface BatchNotifyResult {
  created: number;
  channel: string;
  ruleId: string;
}

export async function postBatchNotify(request: BatchNotifyRequest): Promise<BatchNotifyResult> {
  return req<BatchNotifyResult>('/doctor/batch-notify', {
    method: 'POST',
    body: JSON.stringify(request),
  });
}

// ── Doctor patients ────────────────────────────────────────────────────────
export interface ApiPatient {
  personaKey: string;
  name: string;
  birthDate: string;
  gender: string;
  insuranceType: string;
  phone: string;
  diseases: { diseaseName: string; icdCode: string; severity: string }[];
}

export async function getDoctorPatient(key: string): Promise<ApiPatient> {
  return req<ApiPatient>(`/doctor/patients/${key}`);
}

export interface PatientCostData {
  annualTotal: number;
  visits: {
    id: number;
    visitDate: string | null;
    hospitalName: string | null;
    department: string | null;
    visitType: string | null;
    totalAmount: number | null;
    selfPayAmount: number | null;
    reimbursedAmount: number | null;
    diagnosisName: string | null;
  }[];
}

export async function getPatientCosts(key: string): Promise<PatientCostData> {
  return req<PatientCostData>(`/doctor/patients/${key}/costs`);
}

export interface PatientMedication {
  id: number;
  drugName: string | null;
  dosage: string | null;
  frequency: string | null;
  startDate: string | null;
  source: string | null;
  sourceLabel?: string | null;
  includedInPdc?: boolean;
  category: string | null;
  pdcRatio?: number | null;
  icdCode?: string | null;
}

export async function getPatientMeds(key: string): Promise<PatientMedication[]> {
  return req<PatientMedication[]>(`/doctor/patients/${key}/medications`);
}

export interface PdcScoreData {
  pdcRatio: number;
  includedSources: string[];
  calculationNote: string;
  medicationCount?: number;
}

export async function getPatientPdcScore(key: string): Promise<PdcScoreData> {
  return req<PdcScoreData>(`/health/${key}/pdc-score`);
}

// ── Patient vitals ─────────────────────────────────────────────────────────
export async function getPatientVitals(key: string, metric: string) {
  return req(`/health/${key}/vitals/${metric}`);
}

export interface DoctorRecordVitalBody {
  metricType: string;
  value1: number;
  value2?: number;
  unit: string;
  source: string;
  measuredAt?: string;
}

export async function recordDoctorPatientVital(key: string, body: DoctorRecordVitalBody) {
  return req(`/health/${key}/vitals`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export interface KpiDeductionItem {
  id: string;
  reason: string;
  points: number;
  occurredAt: string;
}

// 家医 KPI 五维 — 规则源 frontend/rules/18-doctor-kpi-rules.md（2026-04-18 芹芹拍板）
// 权重硬禁区：A:30 / B:25 / C:20 / D:15 / E:10
// Round 2 约束：totalScore = normalizedScore（归一化，E 不拉低分数）
export interface DoctorKpiSummary {
  doctorId: string;
  currentPeriod: string;
  totalScore: number;          // = normalizedScore（对外展示分数）
  rawScore: number;            // 未归一化原始分（审计用）
  normalizedScore: number;     // 归一化分数 = rawScore × 100 / activeWeight
  activeWeight: number;        // 启用维度权重和（Round 2 E 未启用 → 90）
  aOutcomeScore: number;       // A 结果与关键检查（30）
  bCareGapScore: number;       // B CARE GAP 闭环（25）
  cTimelinessScore: number;    // C 任务时效（20）
  dFollowupScore: number;      // D 随访质量（15）— Round 2 D1 transitional / D2 placeholder
  eSatisfactionScore: number;  // E 居民满意度（10）— Round 2 placeholder 返 0
  bonusPoints: number;         // Round 2 暂返 0（第三阶段实现）
  deductionTotal: number;
  deductionItems: KpiDeductionItem[];
  closureRate?: number | null; // B1 gapClosure 的 rawRate
  onTimeRate?: number | null;  // C2 onTimeCompletion 的 rawRate
  previousTotalScore?: number | null;
}

export async function getDoctorKpiSummary(doctorId: string): Promise<DoctorKpiSummary> {
  return req<DoctorKpiSummary>(`/doctor/${encodeURIComponent(doctorId)}/kpi-summary`);
}

// ── Cross-end: followup dispatch ───────────────────────────────────────────
export interface DispatchFollowupReq {
  patientKey: string;
  visitType: string;
  templateName: string;
  deadline: string;
  pushToPatient: boolean;
  note?: string;
}

export interface DispatchFollowupRes {
  followupTaskId: number;
  profileTaskId: number | null;
}

export async function dispatchFollowup(body: DispatchFollowupReq): Promise<DispatchFollowupRes> {
  return req<DispatchFollowupRes>('/doctor/crossend/followup/dispatch', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

// ── Cross-end: red task complete with service confirmation ─────────────────
export interface CompleteTaskReq {
  verificationMethod: string;
  checklistItems: string[];
  interventions: string[];
  serviceNote?: string;
  evidenceJson?: string;
  locationJson?: string;
}

export interface CompleteTaskRes {
  completionId: number;
  profileTaskId: number;
  status: string;
}

export async function completeTaskWithConfirmation(
  taskId: string | number,
  body: CompleteTaskReq,
): Promise<CompleteTaskRes> {
  return req<CompleteTaskRes>(`/doctor/crossend/tasks/${taskId}/complete`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

// ── Cross-end: yellow task dispatch metric upload ──────────────────────────
export interface DispatchUploadReq {
  patientKey: string;
  metricType: 'blood_pressure' | 'blood_glucose';
  deadline: string;
  instruction?: string;
  autoEscalateHours?: number;
}

export interface DispatchUploadRes {
  patientProfileTaskId: number;
  deadline: string;
}

export async function dispatchMetricUpload(
  taskId: string | number,
  body: DispatchUploadReq,
): Promise<DispatchUploadRes> {
  return req<DispatchUploadRes>(`/doctor/crossend/tasks/${taskId}/dispatch-upload`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

// ── Cross-end: referral ────────────────────────────────────────────────────
export interface CreateReferralReq {
  patientKey: string;
  mode: 'referral' | 'escalate' | 'delegate';
  targetName?: string;
  targetRole?: string;
  targetInstitution?: string;
  targetDepartment?: string;
  suggestedSpecialistName?: string;
  isRedFlag?: boolean;
  urgencyLevel?: 'ROUTINE' | 'URGENT' | 'CRITICAL';
  consultMode?: 'OFFLINE' | 'REMOTE' | 'ADVICE';
  followupRequired?: boolean;
  urgency: string;
  reason: string;
}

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
  urgencyLevel?: string | null;
  isRedFlag?: boolean | null;
  lane?: string | null;
  consultMode?: string | null;
  consultSlaHours?: number | null;
  followupRequired?: boolean | null;
  status: string;
  createdAt: string;
}

export async function createReferral(body: CreateReferralReq): Promise<ApiReferral> {
  return req<ApiReferral>('/doctor/crossend/referrals', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function getDoctorReferrals(patientKey?: string): Promise<ApiReferral[]> {
  const qs = patientKey ? `?patientKey=${encodeURIComponent(patientKey)}` : '';
  return req<ApiReferral[]>(`/doctor/crossend/referrals${qs}`);
}

export async function updateReferral(
  id: number,
  body: { status: string; note?: string },
): Promise<ApiReferral> {
  return req<ApiReferral>(`/doctor/crossend/referrals/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

// ════════════════════════════════════════════════════════════════════════════
// Workflow · Plan / Bundle / Step (S5.2 医生端)
// 对应后端 /doctor/workflow/* 端点(S4 交付) · 签约范围自动过滤
// ════════════════════════════════════════════════════════════════════════════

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

export interface PlanChangeLogDto {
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

export interface PlanEventDto {
  id: number;
  eventType: string;
  personaKey: string;
  eventSummary: string;
  eventData: string | null;
  occurredAt: string;
}

// ── 查询(签约范围自动过滤) ────────────────────────────────────────────

export async function getDoctorWorkflowPlans(
  page = 1,
  size = 20,
): Promise<PageData<PlanSummaryDto>> {
  return req<PageData<PlanSummaryDto>>(`/doctor/workflow/plans${buildQuery({ page, size })}`);
}

export async function getDoctorPlanDetail(planId: number): Promise<PlanDetailDto> {
  return req<PlanDetailDto>(`/doctor/workflow/plans/${planId}`);
}

export async function getDoctorBundleDetail(bundleId: number): Promise<BundleDetailDto> {
  return req<BundleDetailDto>(`/doctor/workflow/bundles/${bundleId}`);
}

export async function getDoctorPlanChangeLog(planId: number): Promise<PlanChangeLogDto[]> {
  return req<PlanChangeLogDto[]>(`/doctor/workflow/plans/${planId}/change-log`);
}

export async function getDoctorPlanEvents(planId: number): Promise<PlanEventDto[]> {
  return req<PlanEventDto[]>(`/doctor/workflow/plans/${planId}/events`);
}

// ── 写操作 · operator 从 JWT 自动填入 override_log / plan_change_log ─────────

export async function completeWorkflowStep(stepId: number): Promise<StepDto> {
  return req<StepDto>(`/doctor/workflow/steps/${stepId}/complete`, { method: 'POST' });
}

export async function skipWorkflowStep(stepId: number, reason: string): Promise<StepDto> {
  return req<StepDto>(`/doctor/workflow/steps/${stepId}/skip`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export async function overrideCloseWorkflowBundle(
  bundleId: number,
  reason: string,
): Promise<BundleDetailDto> {
  return req<BundleDetailDto>(`/doctor/workflow/bundles/${bundleId}/override-close`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export async function changeWorkflowPlanPhase(
  planId: number,
  newPhase: string,
  reasonText: string,
): Promise<PlanDetailDto> {
  return req<PlanDetailDto>(`/doctor/workflow/plans/${planId}/phase`, {
    method: 'POST',
    body: JSON.stringify({ newPhase, reasonText }),
  });
}
