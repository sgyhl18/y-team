// Complete TypeScript types for the caregiver app

export enum PageId {
  // Main tabs
  TODAY = 'TODAY',
  ORDER_LIST = 'ORDER_LIST',
  SERVICE = 'SERVICE',
  CLIENT_LIST = 'CLIENT_LIST',
  ME_HOME = 'ME_HOME',
  // Order flow
  ORDER_DETAIL = 'ORDER_DETAIL',
  CHECK_IN = 'CHECK_IN',
  CLIENT_VERIFY = 'CLIENT_VERIFY',
  TRANSFER_REQUEST = 'TRANSFER_REQUEST',
  // Service flow
  SERVICE_CONTROL = 'SERVICE_CONTROL',
  SERVICE_ITEM_LIFE = 'SERVICE_ITEM_LIFE',
  SERVICE_ITEM_CLINICAL = 'SERVICE_ITEM_CLINICAL',
  SERVICE_ITEM_REHAB = 'SERVICE_ITEM_REHAB',
  SERVICE_ITEM_BP = 'SERVICE_ITEM_BP',
  CHECK_OUT = 'CHECK_OUT',
  ORDER_COMPLETE = 'ORDER_COMPLETE',
  // Support
  INCIDENT_REPORT = 'INCIDENT_REPORT',
  ADD_SERVICE = 'ADD_SERVICE',
  // Client
  CLIENT_PROFILE = 'CLIENT_PROFILE',
  // Me
  PERFORMANCE = 'PERFORMANCE',
  CERT_CENTER = 'CERT_CENTER',
}

export type NavTab = '今日' | '订单' | '服务' | '客户' | '我的';

export type RiskLevel = '红' | '黄' | '蓝';
export type OrderType = 'LTCI' | 'SELF' | 'CI' | 'WC';
export type OrderStatus =
  | 'PENDING_ACCEPT'
  | 'ACCEPTED'
  | 'EN_ROUTE'
  | 'CHECKED_IN'
  | 'IN_SERVICE'
  | 'PENDING_SIGN'
  | 'COMPLETED'
  | 'UNDER_REVIEW'
  | 'SETTLED'
  | 'CANCELLED'
  | 'EXCEPTION';
export type ItemStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'DONE' | 'NOT_DONE' | 'BLOCKED';
export type ItemCategory = '生活照护' | '临床护理' | '康复' | '评估随访' | '专护' | '指标监测';

export interface ServiceItem {
  id: string;
  name: string;
  category: ItemCategory;
  requiredRole: string;
  duration: number; // minutes
  billTo: '基金' | '自费' | '商保';
  doctorOrderStatus: '不需要' | '已具备' | '缺失';
  consentStatus: '不需要' | '已签' | '缺失';
  sopSteps?: string[];
  status: ItemStatus;
  startTime?: string;
  endTime?: string;
  evidence?: string[]; // photo URLs
  note?: string;
}

export interface EmergencyContact {
  name: string;
  relation: string;
  phone: string;
  priority?: number;
}

export interface TeamMember {
  name: string;
  role: string;
  isMe: boolean;
}

export interface OrderItemDisplay {
  id: number;
  name: string;
  category: ItemCategory | string;
  requiredRole: string;
  duration: number;
  billTo: '基金' | '自费' | '商保' | '工伤基金';
  doctorOrderStatus: '不需要' | '已具备' | '缺失' | '已开具' | '需要';
  consentStatus: '不需要' | '已签' | '缺失' | '已签署' | '需要';
  sopSteps: string[];
  status: ItemStatus;
  startTime?: string;
  endTime?: string;
  note?: string;
  structuredType?: string;
}

export interface OrderDisplay {
  id: number;
  orderType: OrderType;
  clientName: string;
  clientAge: number | null;
  clientGender: '男' | '女';
  clientId: string;
  address: string;
  addressShort: string;
  riskLevel: RiskLevel;
  riskTags: string[];
  serviceWindow: { start: string; end: string };
  status: OrderStatus;
  planId: string | null;
  items: OrderItemDisplay[];
  teamMembers: TeamMember[];
  emergencyContacts: EmergencyContact[];
  distance: number;
}

export interface ServiceHistoryRecord {
  date: string;
  items: string;
  duration: string;
  status: string;
}

export interface CaregiverClientDisplay {
  id: string;
  patientKey: string;
  name: string;
  age: number | null;
  gender: '男' | '女';
  address: string;
  addressShort: string;
  riskLevel: RiskLevel;
  riskTags: string[];
  chronicTags: string[];
  fallRisk: '低' | '中' | '高';
  pressureUlcerRisk: '低' | '中' | '高';
  aspirationRisk: '低' | '中' | '高';
  cognitiveRisk: '低' | '中' | '高';
  planStatus: '有效' | '待复评' | '暂停';
  lastServiceDate: string;
  emergencyContacts: EmergencyContact[];
  doorNote: string;
  allergy: string;
  planItems: string[];
  contraindications: string;
  devices: string[];
  recentRecords: ServiceHistoryRecord[];
}

export interface Order {
  id: string;
  orderType: OrderType;
  clientName: string;
  clientAge: number;
  clientGender: '男' | '女';
  clientId: string;
  address: string;
  addressShort: string;
  riskLevel: RiskLevel;
  riskTags: string[];
  serviceWindow: { start: string; end: string };
  status: OrderStatus;
  planId: string | null;
  items: ServiceItem[];
  teamMembers: TeamMember[];
  emergencyContacts: EmergencyContact[];
  distance: number; // km
}

export interface Client {
  id: string;
  name: string;
  age: number;
  gender: '男' | '女';
  address: string;
  addressShort: string;
  riskLevel: RiskLevel;
  riskTags: string[];
  chronicTags: string[];
  fallRisk: '低' | '中' | '高';
  pressureUlcerRisk: '低' | '中' | '高';
  aspirationRisk: '低' | '中' | '高';
  cognitiveRisk: '低' | '中' | '高';
  planStatus: '有效' | '待复评' | '暂停';
  lastServiceDate: string;
  emergencyContacts: EmergencyContact[];
  doorNote: string;
  allergy: string;
  planItems: string[];
  contraindications: string;
  devices: string[];
}
