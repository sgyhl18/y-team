const BASE_URL = (import.meta as any).env?.VITE_API_BASE_URL || '';
const TOKEN_KEY = 'hgi_caregiver_token';

export function saveCaregiverToken(token: string) { localStorage.setItem(TOKEN_KEY, token); }
export function getCaregiverToken() { return localStorage.getItem(TOKEN_KEY); }
export function clearCaregiverToken() { localStorage.removeItem(TOKEN_KEY); }

async function caregiverRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getCaregiverToken();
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
    clearCaregiverToken();
    window.location.reload();
    throw new Error('登录已过期，请重新登录');
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (json.code !== 200) throw new Error(json.msg || 'API error');
  return json.data as T;
}

export interface CaregiverLoginResponse {
  accessToken: string;
  tokenType: string;
  personaKey: string;
  name: string;
  role: string;
}

export async function caregiverLogin(phone: string, password: string): Promise<CaregiverLoginResponse> {
  const res = await fetch(`${BASE_URL}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, password }),
    signal: AbortSignal.timeout(5000),
  });
  const json = await res.json();
  if (json.code === 200 && json.data.role === 'ROLE_CAREGIVER') {
    saveCaregiverToken(json.data.accessToken);
    return json.data as CaregiverLoginResponse;
  }
  if (json.code === 200) throw new Error('该账号不是照护师账号');
  throw new Error(json.msg || '登录失败');
}

export interface VisitAction {
  id: number;
  actionName: string;
  description: string;
  sequenceNo: number;
  serviceCode?: string;
  structuredType?: string;
  category?: string;
  requiredRole?: string;
  duration?: number;
  payer?: string;
  needOrder?: boolean;
  needConsent?: boolean;
  sopStepsJson?: string;
}

export interface VisitRecord {
  id: number;
  carePlanId: number;
  patientKey: string;
  patientName: string;
  patientPhone: string;
  age?: number | null;
  ltcLevel: string;
  visitDate: string;
  scheduledTime: string;
  status: string;
  executionJson: string | null;
  caregiverNote: string | null;
  patientConfirmed: boolean;
  patientConfirmTime: string | null;
  // detail only
  actions?: VisitAction[];
  serviceType?: string;
  frequency?: string;
}

export interface ActionExecution {
  id: number;
  visitId: number;
  actionId: number;
  serviceCode: string | null;
  actionName: string;
  structuredType: string | null;
  status: 'started' | 'completed' | 'skipped';
  startedAt: string | null;
  completedAt: string | null;
  actualDurationSec: number | null;
  structuredData: string | null;
  evidenceJson: string | null;
  caregiverNote: string | null;
  category?: string;
  plannedDuration?: number;
}

export type ExecutionViewStatus = ActionExecution['status'] | 'not_started';

export const getTodayVisits = (): Promise<VisitRecord[]> =>
  caregiverRequest<VisitRecord[]>('/caregiver/visits');

export const getWeekVisits = (): Promise<VisitRecord[]> =>
  caregiverRequest<VisitRecord[]>('/caregiver/visits/week');

export const getVisitDetail = (id: number): Promise<VisitRecord> =>
  caregiverRequest<VisitRecord>(`/caregiver/visits/${id}`);

export const startExecution = (visitId: number, actionId: number): Promise<ActionExecution> =>
  caregiverRequest<ActionExecution>(`/caregiver/visits/${visitId}/executions`, {
    method: 'POST',
    body: JSON.stringify({ actionId }),
  });

export const completeExecution = (
  executionId: number,
  body: { structuredData?: string; evidenceJson?: string; note?: string; durationSec?: number }
): Promise<ActionExecution> =>
  caregiverRequest<ActionExecution>(`/caregiver/executions/${executionId}/complete`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });

export const getVisitExecutions = (visitId: number): Promise<ActionExecution[]> =>
  caregiverRequest<ActionExecution[]>(`/caregiver/visits/${visitId}/executions`);

export const skipExecution = (visitId: number, actionId: number, reason: string): Promise<ActionExecution> =>
  caregiverRequest<ActionExecution>(`/caregiver/visits/${visitId}/executions/skip`, {
    method: 'POST',
    body: JSON.stringify({ actionId, reason }),
  });

export function parseSopSteps(json?: string): string[] {
  if (!json) return [];
  try {
    const arr = JSON.parse(json);
    return Array.isArray(arr)
      ? arr.map((step: any) => typeof step === 'string' ? step : step?.step || '').filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

export function safeParseRoles(rolesJson?: string): string {
  if (!rolesJson) return '照护师';
  try {
    const arr = JSON.parse(rolesJson);
    return Array.isArray(arr) && arr.length > 0 ? arr[0] : '照护师';
  } catch {
    return '照护师';
  }
}

export function parseStructuredData(json: string | null): { type: string; payload: Record<string, unknown> } | null {
  if (!json) return null;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function parseEvidence(json: string | null): Array<{ type: string; url: string; label: string; ts: string }> {
  if (!json) return [];
  try {
    return JSON.parse(json);
  } catch {
    return [];
  }
}

export function getExecutionViewStatus(actionId: number, executions: ActionExecution[]): ExecutionViewStatus {
  const execution = executions.find((item) => item.actionId === actionId);
  return execution ? execution.status : 'not_started';
}

export const checkIn = (id: number): Promise<{ id: number; status: string }> =>
  caregiverRequest(`/caregiver/visits/${id}/checkin`, { method: 'PATCH', body: '{}' });

export const completeVisit = (id: number, executionJson: string, note: string): Promise<{ id: number; status: string }> =>
  caregiverRequest(`/caregiver/visits/${id}/complete`, {
    method: 'PATCH',
    body: JSON.stringify({ executionJson, note }),
  });

export interface CaregiverClient {
  id: string;
  patientKey: string;
  name: string;
  phone: string;
  ltcLevel: string | null;
  serviceType: string | null;
  frequency: string | null;
  planStatus: string;
  planId: number;
  lastServiceDate: string | null;
  totalVisits: number;
  age?: number;
  gender?: '男' | '女';
  address?: string;
  riskTags?: string[];
  emergencyName?: string;
  emergencyPhone?: string;
  emergencyRelation?: string;
  careplanItems?: string[];
}

export const getCaregiverClients = (): Promise<CaregiverClient[]> =>
  caregiverRequest<CaregiverClient[]>('/caregiver/clients');

export async function getCaregiverCarePlan(patientKey: string): Promise<any[]> {
  const res = await fetch(`${BASE_URL}/api/v1/admin/ltc/care-plans?personaKey=${patientKey}`, {
    headers: { Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY) || ''}` },
  });
  const json = await res.json();
  if (!res.ok || json.code !== 200) {
    throw new Error(json.msg || `HTTP ${res.status}`);
  }
  return json.data ?? [];
}

export interface IncidentReportPayload {
  clientName: string;
  incidentType: string;
  severity: string;
  incidentTime: string;
  description?: string;
  actionsTaken?: string;
  needSupport?: boolean;
}

export interface IncidentReportRecord extends IncidentReportPayload {
  id: number;
  caregiverKey: string;
  createdAt: string;
}

export const submitIncidentReport = (body: IncidentReportPayload): Promise<IncidentReportRecord> =>
  caregiverRequest<IncidentReportRecord>('/caregiver/incidents', {
    method: 'POST',
    body: JSON.stringify(body),
  });

export const rejectOrder = (orderId: number, body: { reason: string }) =>
  caregiverRequest<{ orderId: number; status: string; reason: string; monthlyRejectCount: number }>(
    `/caregiver/orders/${orderId}/reject`,
    { method: 'POST', body: JSON.stringify(body) },
  );

export const requestSupport = (visitId: number, scenarios: string[]) =>
  caregiverRequest<{ requestId: number; visitId: number; scenarios: string[] }>(
    `/caregiver/visits/${visitId}/support-request`,
    { method: 'POST', body: JSON.stringify({ scenarios }) },
  );

export const acceptSupport = (visitId: number) =>
  caregiverRequest<{ visitId: number; acceptorKey: string; accepted: boolean }>(
    `/caregiver/visits/${visitId}/support-accept`,
    { method: 'POST' },
  );

export const logCallAttempt = (incidentId: number, body: { phone: string; relation: string }) =>
  caregiverRequest<{ logged: boolean }>(
    `/caregiver/incidents/${incidentId}/call-log`,
    { method: 'POST', body: JSON.stringify(body) },
  );

export type AvailabilityStatus = 'AVAILABLE' | 'PAUSED';

export const updateCaregiverAvailability = (body: {
  status: AvailabilityStatus;
  pausedUntil?: string;
}) =>
  caregiverRequest<{ caregiverKey: string; availabilityStatus: AvailabilityStatus; pausedUntil: string | null }>(
    '/caregiver/availability',
    { method: 'POST', body: JSON.stringify(body) },
  );

export const checkinWithQr = (visitId: number, token: string) =>
  caregiverRequest<{ visitId: number; status: string; checkinMethod: string; checkedInAt: string }>(
    `/caregiver/visits/${visitId}/checkin-qr`,
    { method: 'POST', body: JSON.stringify({ token }) },
  );

export async function submitCheckinPhoto(visitId: number, photo: File): Promise<{ reviewId: string; status: string }> {
  const token = getCaregiverToken();
  const formData = new FormData();
  formData.append('photo', photo);
  const res = await fetch(`${BASE_URL}/api/v1/caregiver/visits/${visitId}/checkin-photo`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: formData,
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (json.code !== 200) throw new Error(json.msg || 'API error');
  return json.data as { reviewId: string; status: string };
}

export interface CaregiverMeResponse {
  availabilityStatus?: AvailabilityStatus;
  pausedUntil?: string | null;
  profile: {
    caregiverKey: string;
    name: string;
    phone: string | null;
    institution: string | null;
    certLevel: string | null;
    tags: string[];
    bio: string | null;
  };
  summaryKpi: {
    monthlyIncome: number;
    completedOrders: number;
    onTimeRate: number;
    qcScore: number;
  };
  performanceKpi: {
    overallScore: number;
    grade: string;
    percentile: number;
    serviceCompletionRate: number;
    onTimeArrivalRate: number;
    evidenceCompletionRate: number;
    customerRating: number;
    settledAmount: number;
    settledCount: number;
    pendingAmount: number;
    pendingCount: number;
  };
}

export async function getCaregiverMe(): Promise<CaregiverMeResponse> {
  return caregiverRequest<CaregiverMeResponse>('/caregiver/me');
}
