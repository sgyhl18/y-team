import { CaregiverClient, VisitRecord, parseSopSteps } from './api';
import { CaregiverClientDisplay, EmergencyContact, OrderDisplay, OrderItemDisplay, RiskLevel } from './types';

function parseWindow(scheduledTime?: string | null): { start: string; end: string } {
  const [start = '--:--', end = '--:--'] = (scheduledTime ?? '').split('-');
  return { start, end };
}

function safeGender(value?: string | null): '男' | '女' {
  return value === '女' ? '女' : '男';
}

function safeText(value?: string | null): string {
  return value && value.trim().length > 0 ? value : '—';
}

function shortAddress(address?: string | null): string {
  const value = safeText(address);
  if (value === '—') return value;
  return value.length > 12 ? value.slice(-12) : value;
}

function deriveRiskLevel(tags: string[]): RiskLevel {
  if (tags.includes('跌倒风险') && tags.includes('压疮风险')) return '红';
  if (tags.length > 0) return '黄';
  return '蓝';
}

function deriveRiskBand(tags: string[], target: string): '低' | '中' | '高' {
  return tags.includes(target) ? '高' : tags.length > 0 ? '中' : '低';
}

function mapVisitStatus(status: string): OrderDisplay['status'] {
  switch (status) {
    case 'scheduled':
      return 'ACCEPTED';
    case 'checked_in':
      return 'IN_SERVICE';
    case 'completed':
    case 'patient_confirmed':
      return 'COMPLETED';
    default:
      return 'ACCEPTED';
  }
}

function mapVisitAction(action: NonNullable<VisitRecord['actions']>[number]): OrderItemDisplay {
  return {
    id: action.id,
    name: action.actionName,
    category: (action.category as OrderItemDisplay['category']) ?? '生活照护',
    requiredRole: action.requiredRole ? safeParseRoles(action.requiredRole) : '照护师',
    duration: action.duration ?? 20,
    billTo: action.payer === 'WC' ? '工伤基金' : '基金',
    doctorOrderStatus: action.needOrder ? '已开具' : '不需要',
    consentStatus: action.needConsent ? '已签署' : '不需要',
    sopSteps: parseSopSteps(action.sopStepsJson),
    status: 'NOT_STARTED',
    structuredType: action.structuredType ?? undefined,
  };
}

function safeParseRoles(rolesJson: string): string {
  try {
    const arr = JSON.parse(rolesJson);
    return Array.isArray(arr) && arr.length > 0 ? String(arr[0]) : '照护师';
  } catch {
    return rolesJson || '照护师';
  }
}

export function visitToOrderDisplay(visit: VisitRecord): OrderDisplay {
  return {
    id: visit.id,
    orderType: visit.serviceType === 'WC' ? 'WC' : 'LTCI',
    clientName: safeText(visit.patientName || visit.patientKey),
    clientAge: visit.age ?? null,
    clientGender: '男',
    clientId: visit.patientKey,
    address: safeText(null),
    addressShort: '—',
    riskLevel: '蓝',
    riskTags: [],
    serviceWindow: parseWindow(visit.scheduledTime),
    status: mapVisitStatus(visit.status),
    planId: visit.carePlanId ? `P${visit.carePlanId}` : null,
    items: (visit.actions ?? []).map(mapVisitAction),
    teamMembers: [{ name: '陈慧敏', role: '照护师', isMe: true }],
    emergencyContacts: [],
    distance: 0,
  };
}

export function clientToDisplay(client: CaregiverClient): CaregiverClientDisplay {
  const riskTags = client.riskTags ?? [];
  const emergencyContacts: EmergencyContact[] = client.emergencyName
    ? [{
        name: client.emergencyName,
        relation: client.emergencyRelation ?? '家属',
        phone: client.emergencyPhone ?? '—',
        priority: 1,
      }]
    : [];
  return {
    id: client.id ?? client.patientKey,
    patientKey: client.patientKey,
    name: client.name ?? client.patientKey,
    age: client.age ?? null,
    gender: safeGender(client.gender),
    address: safeText(client.address),
    addressShort: shortAddress(client.address),
    riskLevel: deriveRiskLevel(riskTags),
    riskTags,
    chronicTags: client.ltcLevel ? [`长护${client.ltcLevel}`] : [],
    fallRisk: deriveRiskBand(riskTags, '跌倒风险'),
    pressureUlcerRisk: deriveRiskBand(riskTags, '压疮风险'),
    aspirationRisk: deriveRiskBand(riskTags, '误吸风险'),
    cognitiveRisk: deriveRiskBand(riskTags, '认知障碍'),
    planStatus: client.planStatus === 'active' ? '有效' : client.planStatus === 'paused' ? '暂停' : '待复评',
    lastServiceDate: client.lastServiceDate ?? '—',
    emergencyContacts,
    doorNote: '—',
    allergy: '—',
    planItems: client.careplanItems ?? [],
    contraindications: '—',
    devices: [],
    recentRecords: [],
  };
}
