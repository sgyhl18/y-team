import React, { useState, useMemo, useCallback } from 'react';
import {
  ClipboardList, Plus, Download, Search, X, Clock, AlertTriangle,
  CheckCircle, XCircle, Send, Eye, Phone, Zap, Shield,
  CheckSquare, Filter, AlertCircle, User, Users, Calendar,
  Check, RotateCcw, ChevronRight, ChevronDown,
} from 'lucide-react';

// ─────────────────────────────────────────────────────────────────────────────
// Agentic Types & Mock Data
// ─────────────────────────────────────────────────────────────────────────────

interface AgenticWorkOrder {
  id: string;
  isAgentic: boolean;
  triggeredBy: string;
  patientName: string;
  patientSummary: string;
  urgency: 'red' | 'yellow';
  recommendedAction: string;
  autoAssignedTo: string;
  createdAt: string;
}

const AGENTIC_ORDERS: AgenticWorkOrder[] = [
  {
    id: 'AGT-001',
    isAgentic: true,
    triggeredBy: '血压连续异常预警（5天>160mmHg）',
    patientName: '王大爷',
    patientSummary: '72岁，高血压3级，独居。连续5天收缩压>162mmHg，用药依从性下降，氨氯地平漏服3次，本月随访逾期12天。',
    urgency: 'red',
    recommendedAction: '1周内安排随访，评估用药方案，考虑转专科',
    autoAssignedTo: '张医生',
    createdAt: '2026-03-02 09:15',
  },
  {
    id: 'AGT-002',
    isAgentic: true,
    triggeredBy: '血糖波动预警（连续3天>8.5mmol/L）',
    patientName: '李阿姨',
    patientSummary: '65岁，糖尿病2型。近3天空腹血糖>8.5mmol/L，饮食日记显示碳水摄入增加，HbA1c预估偏高。',
    urgency: 'yellow',
    recommendedAction: '2周内随访，加强饮食宣教，评估是否调整二甲双胍剂量',
    autoAssignedTo: '张医生',
    createdAt: '2026-03-02 09:30',
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Local Types
// ─────────────────────────────────────────────────────────────────────────────

type WoType   = 'ARCHIVE' | 'FOLLOWUP_HTN' | 'FOLLOWUP_DM' | 'FOLLOWUP_JOINT' | 'EDU' | 'MEDICATION' | 'CAREGAP' | 'REFERRAL';
type WoStatus = 'PENDING_ACCEPT' | 'IN_PROGRESS' | 'PENDING_QC' | 'DONE' | 'REJECTED' | 'CLOSED' | 'CANCELLED';
type Priority = 'ROUTINE' | 'URGENT';

interface WorkOrderTask {
  role:       string;
  taskName:   string;
  status:     'DONE' | 'IN_PROGRESS' | 'PENDING';
  assignee:   string;
  acceptTime: string | null;
}

interface EvidenceItem {
  key:      string;
  label:    string;
  required: boolean;
  uploaded: boolean;
}

interface AuditLog {
  time:   string;
  actor:  string;
  action: string;
  note:   string;
}

interface WorkOrder {
  woId:             string;
  woType:           WoType;
  residentName:     string;
  residentId:       string;
  age:              number;
  chronicTags:      string[];
  teamName:         string;
  doctorName:       string;
  doctorPhone:      string;
  contractId:       string;
  priority:         Priority;
  windowFrom:       string;   // ISO
  windowTo:         string;   // ISO
  slaDeadline:      string;   // ISO
  status:           WoStatus;
  evidenceComplete: number;   // 0-100
  careGapId:        string | null;
  createdAt:        string;
  remark:           string;
  tasks:            WorkOrderTask[];
  evidence:         EvidenceItem[];
  logs:             AuditLog[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Constants & Maps
// ─────────────────────────────────────────────────────────────────────────────

const TYPE_MAP: Record<WoType, { label: string; color: string }> = {
  ARCHIVE:        { label: '建档',     color: 'bg-blue-50 text-blue-600'       },
  FOLLOWUP_HTN:   { label: 'HTN随访',  color: 'bg-emerald-50 text-emerald-600' },
  FOLLOWUP_DM:    { label: 'DM随访',   color: 'bg-cyan-50 text-cyan-600'       },
  FOLLOWUP_JOINT: { label: '联合随访', color: 'bg-teal-50 text-teal-600'       },
  EDU:            { label: '健康教育', color: 'bg-purple-50 text-purple-600'   },
  MEDICATION:     { label: '用药管理', color: 'bg-indigo-50 text-indigo-600'   },
  CAREGAP:        { label: 'Care Gap', color: 'bg-red-50 text-red-600'         },
  REFERRAL:       { label: '转诊',     color: 'bg-orange-50 text-orange-600'   },
};

const STATUS_MAP: Record<WoStatus, { label: string; color: string }> = {
  PENDING_ACCEPT: { label: '待接单', color: 'bg-amber-100 text-amber-700'     },
  IN_PROGRESS:    { label: '进行中', color: 'bg-blue-100 text-blue-700'       },
  PENDING_QC:     { label: '待质控', color: 'bg-purple-100 text-purple-700'   },
  DONE:           { label: '已完成', color: 'bg-emerald-100 text-emerald-700' },
  REJECTED:       { label: '已驳回', color: 'bg-red-100 text-red-700'         },
  CLOSED:         { label: '已关闭', color: 'bg-gray-100 text-gray-500'       },
  CANCELLED:      { label: '已取消', color: 'bg-gray-100 text-gray-400'       },
};

const STEP_STATUSES: WoStatus[] = ['PENDING_ACCEPT', 'IN_PROGRESS', 'PENDING_QC', 'DONE'];

const TEAMS   = ['和平里家医团队', '控江路家医团队', '大桥街道家医团队'];
const DOCTORS = ['张医生', '李医生', '陈医生', '王医生'];

const MOCK_RESIDENTS = [
  { name: '李建国', id: 'R001', age: 67, tags: ['HTN', 'DM'] },
  { name: '王秀英', id: 'R002', age: 72, tags: ['HTN'] },
  { name: '陈大明', id: 'R003', age: 55, tags: ['DM'] },
  { name: '张国强', id: 'R004', age: 63, tags: ['HTN', 'DM'] },
  { name: '刘明华', id: 'R005', age: 58, tags: ['HTN'] },
];

// ─────────────────────────────────────────────────────────────────────────────
// SLA Helpers
// ─────────────────────────────────────────────────────────────────────────────

function slaInfo(deadline: string): { label: string; color: string; icon: React.ReactNode } {
  const now     = Date.now();
  const dl      = new Date(deadline).getTime();
  const diffH   = (dl - now) / 3_600_000;

  if (diffH < 0) {
    const h = Math.abs(Math.round(diffH));
    return {
      label: `超时${h}h`,
      color: 'text-red-600 bg-red-50',
      icon:  <AlertTriangle className="w-3 h-3" />,
    };
  }
  if (diffH <= 2) {
    const h = Math.round(diffH * 10) / 10;
    return {
      label: `剩余${h}h`,
      color: 'text-orange-600 bg-orange-50',
      icon:  <Clock className="w-3 h-3" />,
    };
  }
  const h = Math.round(diffH);
  return {
    label: `剩余${h}h`,
    color: 'text-emerald-600 bg-emerald-50',
    icon:  <Clock className="w-3 h-3" />,
  };
}

function evidenceColor(pct: number): string {
  if (pct === 100) return 'bg-emerald-400';
  if (pct >= 50)  return 'bg-orange-400';
  return 'bg-red-400';
}

// ─────────────────────────────────────────────────────────────────────────────
// Mock 20 Work Orders
// ─────────────────────────────────────────────────────────────────────────────

const MOCK_TASKS_A: WorkOrderTask[] = [
  { role: '医生',   taskName: '完成随访问诊', status: 'DONE',        assignee: '张医生', acceptTime: '2026-03-01 09:05' },
  { role: '护士',   taskName: '录入随访数据', status: 'IN_PROGRESS', assignee: '李护士', acceptTime: '2026-03-01 09:30' },
  { role: '公卫',   taskName: '健康教育',     status: 'PENDING',     assignee: '待分配', acceptTime: null },
];
const MOCK_TASKS_B: WorkOrderTask[] = [
  { role: '医生',   taskName: '完成建档评估', status: 'DONE',        assignee: '陈医生', acceptTime: '2026-02-28 14:10' },
  { role: '护士',   taskName: '录入基本信息', status: 'DONE',        assignee: '王护士', acceptTime: '2026-02-28 14:20' },
];
const MOCK_TASKS_C: WorkOrderTask[] = [
  { role: '医生',   taskName: '转诊审批',     status: 'IN_PROGRESS', assignee: '李医生', acceptTime: '2026-03-01 08:00' },
  { role: '护士',   taskName: '预约协调',     status: 'PENDING',     assignee: '待分配', acceptTime: null },
];

const MOCK_EV_A: EvidenceItem[] = [
  { key: 'sign',   label: '签收确认',   required: true,  uploaded: true  },
  { key: 'form',   label: '随访表单',   required: true,  uploaded: false },
  { key: 'gps',    label: 'GPS打卡记录', required: true, uploaded: true  },
  { key: 'audio',  label: '音频记录',   required: false, uploaded: false },
];
const MOCK_EV_B: EvidenceItem[] = [
  { key: 'sign',   label: '签收确认',   required: true,  uploaded: true  },
  { key: 'form',   label: '建档表单',   required: true,  uploaded: true  },
  { key: 'photo',  label: '现场照片',   required: false, uploaded: true  },
];
const MOCK_EV_C: EvidenceItem[] = [
  { key: 'ref',    label: '转诊单',     required: true,  uploaded: true  },
  { key: 'hist',   label: '病历摘要',   required: true,  uploaded: false },
  { key: 'consent',label: '知情同意',   required: true,  uploaded: false },
];

const MOCK_LOGS_A: AuditLog[] = [
  { time: '2026-03-01 08:00', actor: '系统',   action: '工单创建', note: '由Care Gap触发自动创建' },
  { time: '2026-03-01 08:30', actor: '张医生', action: '派单',     note: '派单给李医生' },
  { time: '2026-03-01 09:00', actor: '李医生', action: '接单',     note: '确认接单，预计09:30到达' },
  { time: '2026-03-01 11:00', actor: '李医生', action: '提交',     note: '随访完成，提交质控' },
  { time: '2026-03-01 11:30', actor: '质控员', action: '待审核',   note: '进入质控队列' },
];

function makeDeadline(hoursFromNow: number): string {
  const d = new Date(Date.now() + hoursFromNow * 3_600_000);
  return d.toISOString();
}

const MOCK_ORDERS: WorkOrder[] = [
  {
    woId: 'WO2026001', woType: 'FOLLOWUP_HTN', residentName: '李建国', residentId: 'R001', age: 67,
    chronicTags: ['HTN', 'DM'], teamName: '和平里家医团队', doctorName: '张医生', doctorPhone: '138****8888',
    contractId: 'C2024001', priority: 'URGENT', windowFrom: '2026-03-01 09:00', windowTo: '2026-03-01 11:00',
    slaDeadline: makeDeadline(1.2), status: 'IN_PROGRESS', evidenceComplete: 60, careGapId: 'CG001',
    createdAt: '2026-02-28', remark: '高血压控制差，需重点评估', tasks: MOCK_TASKS_A, evidence: MOCK_EV_A, logs: MOCK_LOGS_A,
  },
  {
    woId: 'WO2026002', woType: 'REFERRAL', residentName: '张国强', residentId: 'R004', age: 63,
    chronicTags: ['HTN', 'DM'], teamName: '控江路家医团队', doctorName: '李医生', doctorPhone: '136****7777',
    contractId: 'C2024003', priority: 'URGENT', windowFrom: '2026-03-01 14:00', windowTo: '2026-03-01 16:00',
    slaDeadline: makeDeadline(-2), status: 'PENDING_ACCEPT', evidenceComplete: 0, careGapId: null,
    createdAt: '2026-03-01', remark: '转诊至上海市一，急诊专科评估', tasks: MOCK_TASKS_C, evidence: MOCK_EV_C, logs: MOCK_LOGS_A,
  },
  {
    woId: 'WO2026003', woType: 'ARCHIVE', residentName: '陈大明', residentId: 'R003', age: 55,
    chronicTags: ['DM'], teamName: '控江路家医团队', doctorName: '陈医生', doctorPhone: '139****9999',
    contractId: 'C2024004', priority: 'ROUTINE', windowFrom: '2026-03-02 10:00', windowTo: '2026-03-02 12:00',
    slaDeadline: makeDeadline(26), status: 'PENDING_ACCEPT', evidenceComplete: 0, careGapId: null,
    createdAt: '2026-03-01', remark: '新签约居民建档', tasks: MOCK_TASKS_B, evidence: MOCK_EV_B, logs: MOCK_LOGS_A,
  },
  {
    woId: 'WO2026004', woType: 'EDU', residentName: '王秀英', residentId: 'R002', age: 72,
    chronicTags: ['HTN'], teamName: '和平里家医团队', doctorName: '张医生', doctorPhone: '138****8888',
    contractId: 'C2024001', priority: 'ROUTINE', windowFrom: '2026-02-25 15:00', windowTo: '2026-02-25 16:00',
    slaDeadline: makeDeadline(-48), status: 'DONE', evidenceComplete: 100, careGapId: null,
    createdAt: '2026-02-24', remark: '低盐低脂饮食健康教育', tasks: MOCK_TASKS_B, evidence: MOCK_EV_B, logs: MOCK_LOGS_A,
  },
  {
    woId: 'WO2026005', woType: 'CAREGAP', residentName: '李建国', residentId: 'R001', age: 67,
    chronicTags: ['HTN', 'DM'], teamName: '和平里家医团队', doctorName: '张医生', doctorPhone: '138****8888',
    contractId: 'C2024001', priority: 'ROUTINE', windowFrom: '2026-03-05 09:00', windowTo: '2026-03-05 11:00',
    slaDeadline: makeDeadline(72), status: 'PENDING_ACCEPT', evidenceComplete: 0, careGapId: 'CG002',
    createdAt: '2026-03-01', remark: 'HbA1c检测逾期，需完成本季度采血', tasks: MOCK_TASKS_A, evidence: MOCK_EV_A, logs: MOCK_LOGS_A,
  },
  {
    woId: 'WO2026006', woType: 'FOLLOWUP_DM', residentName: '刘明华', residentId: 'R005', age: 58,
    chronicTags: ['HTN'], teamName: '大桥街道家医团队', doctorName: '陈医生', doctorPhone: '135****5555',
    contractId: 'C2024005', priority: 'URGENT', windowFrom: '2026-03-01 08:00', windowTo: '2026-03-01 10:00',
    slaDeadline: makeDeadline(1.8), status: 'IN_PROGRESS', evidenceComplete: 30, careGapId: null,
    createdAt: '2026-02-28', remark: '血糖偏高，加急随访', tasks: MOCK_TASKS_C, evidence: MOCK_EV_C, logs: MOCK_LOGS_A,
  },
  {
    woId: 'WO2026007', woType: 'FOLLOWUP_JOINT', residentName: '张国强', residentId: 'R004', age: 63,
    chronicTags: ['HTN', 'DM'], teamName: '控江路家医团队', doctorName: '李医生', doctorPhone: '136****7777',
    contractId: 'C2024003', priority: 'ROUTINE', windowFrom: '2026-03-08 10:00', windowTo: '2026-03-08 12:00',
    slaDeadline: makeDeadline(168), status: 'PENDING_QC', evidenceComplete: 80, careGapId: 'CG003',
    createdAt: '2026-02-28', remark: '联合随访，需科室协作', tasks: MOCK_TASKS_A, evidence: MOCK_EV_A, logs: MOCK_LOGS_A,
  },
  {
    woId: 'WO2026008', woType: 'MEDICATION', residentName: '王秀英', residentId: 'R002', age: 72,
    chronicTags: ['HTN'], teamName: '和平里家医团队', doctorName: '张医生', doctorPhone: '138****8888',
    contractId: 'C2024001', priority: 'ROUTINE', windowFrom: '2026-03-03 14:00', windowTo: '2026-03-03 15:00',
    slaDeadline: makeDeadline(50), status: 'PENDING_ACCEPT', evidenceComplete: 0, careGapId: null,
    createdAt: '2026-03-01', remark: '降压药合规性核查', tasks: MOCK_TASKS_B, evidence: MOCK_EV_B, logs: MOCK_LOGS_A,
  },
  {
    woId: 'WO2026009', woType: 'FOLLOWUP_HTN', residentName: '陈大明', residentId: 'R003', age: 55,
    chronicTags: ['DM'], teamName: '控江路家医团队', doctorName: '李医生', doctorPhone: '136****7777',
    contractId: 'C2024004', priority: 'URGENT', windowFrom: '2026-03-01 10:00', windowTo: '2026-03-01 11:30',
    slaDeadline: makeDeadline(0.5), status: 'IN_PROGRESS', evidenceComplete: 45, careGapId: 'CG004',
    createdAt: '2026-03-01', remark: '血压突然升高，紧急随访', tasks: MOCK_TASKS_A, evidence: MOCK_EV_A, logs: MOCK_LOGS_A,
  },
  {
    woId: 'WO2026010', woType: 'ARCHIVE', residentName: '刘明华', residentId: 'R005', age: 58,
    chronicTags: ['HTN'], teamName: '大桥街道家医团队', doctorName: '陈医生', doctorPhone: '135****5555',
    contractId: 'C2024005', priority: 'ROUTINE', windowFrom: '2026-02-20 09:00', windowTo: '2026-02-20 11:00',
    slaDeadline: makeDeadline(-240), status: 'DONE', evidenceComplete: 100, careGapId: null,
    createdAt: '2026-02-18', remark: '续签年度建档更新', tasks: MOCK_TASKS_B, evidence: MOCK_EV_B, logs: MOCK_LOGS_A,
  },
  {
    woId: 'WO2026011', woType: 'REFERRAL', residentName: '李建国', residentId: 'R001', age: 67,
    chronicTags: ['HTN', 'DM'], teamName: '和平里家医团队', doctorName: '张医生', doctorPhone: '138****8888',
    contractId: 'C2024001', priority: 'URGENT', windowFrom: '2026-02-26 13:00', windowTo: '2026-02-26 14:00',
    slaDeadline: makeDeadline(-72), status: 'REJECTED', evidenceComplete: 40, careGapId: null,
    createdAt: '2026-02-25', remark: '肾科转诊，表单不完整被驳回', tasks: MOCK_TASKS_C, evidence: MOCK_EV_C, logs: MOCK_LOGS_A,
  },
  {
    woId: 'WO2026012', woType: 'EDU', residentName: '张国强', residentId: 'R004', age: 63,
    chronicTags: ['HTN', 'DM'], teamName: '控江路家医团队', doctorName: '李医生', doctorPhone: '136****7777',
    contractId: 'C2024003', priority: 'ROUTINE', windowFrom: '2026-03-06 15:00', windowTo: '2026-03-06 16:00',
    slaDeadline: makeDeadline(120), status: 'PENDING_ACCEPT', evidenceComplete: 0, careGapId: null,
    createdAt: '2026-03-01', remark: '糖尿病饮食控制教育', tasks: MOCK_TASKS_B, evidence: MOCK_EV_B, logs: MOCK_LOGS_A,
  },
  {
    woId: 'WO2026013', woType: 'CAREGAP', residentName: '王秀英', residentId: 'R002', age: 72,
    chronicTags: ['HTN'], teamName: '和平里家医团队', doctorName: '张医生', doctorPhone: '138****8888',
    contractId: 'C2024001', priority: 'ROUTINE', windowFrom: '2026-03-10 10:00', windowTo: '2026-03-10 11:00',
    slaDeadline: makeDeadline(216), status: 'PENDING_ACCEPT', evidenceComplete: 0, careGapId: 'CG005',
    createdAt: '2026-03-01', remark: '血压随访逾期处理', tasks: MOCK_TASKS_A, evidence: MOCK_EV_A, logs: MOCK_LOGS_A,
  },
  {
    woId: 'WO2026014', woType: 'FOLLOWUP_DM', residentName: '陈大明', residentId: 'R003', age: 55,
    chronicTags: ['DM'], teamName: '控江路家医团队', doctorName: '陈医生', doctorPhone: '139****9999',
    contractId: 'C2024004', priority: 'ROUTINE', windowFrom: '2026-03-04 09:00', windowTo: '2026-03-04 10:30',
    slaDeadline: makeDeadline(72), status: 'IN_PROGRESS', evidenceComplete: 70, careGapId: null,
    createdAt: '2026-03-01', remark: '季度DM随访', tasks: MOCK_TASKS_A, evidence: MOCK_EV_A, logs: MOCK_LOGS_A,
  },
  {
    woId: 'WO2026015', woType: 'MEDICATION', residentName: '张国强', residentId: 'R004', age: 63,
    chronicTags: ['HTN', 'DM'], teamName: '控江路家医团队', doctorName: '李医生', doctorPhone: '136****7777',
    contractId: 'C2024003', priority: 'URGENT', windowFrom: '2026-03-01 11:00', windowTo: '2026-03-01 12:00',
    slaDeadline: makeDeadline(-0.5), status: 'PENDING_QC', evidenceComplete: 90, careGapId: null,
    createdAt: '2026-02-28', remark: '多药并用安全核查，情况复杂', tasks: MOCK_TASKS_B, evidence: MOCK_EV_B, logs: MOCK_LOGS_A,
  },
  {
    woId: 'WO2026016', woType: 'ARCHIVE', residentName: '李建国', residentId: 'R001', age: 67,
    chronicTags: ['HTN', 'DM'], teamName: '和平里家医团队', doctorName: '张医生', doctorPhone: '138****8888',
    contractId: 'C2024001', priority: 'ROUTINE', windowFrom: '2026-02-01 10:00', windowTo: '2026-02-01 12:00',
    slaDeadline: makeDeadline(-700), status: 'CLOSED', evidenceComplete: 60, careGapId: null,
    createdAt: '2026-01-31', remark: '年度信息更新，主动关闭', tasks: MOCK_TASKS_B, evidence: MOCK_EV_B, logs: MOCK_LOGS_A,
  },
  {
    woId: 'WO2026017', woType: 'FOLLOWUP_HTN', residentName: '刘明华', residentId: 'R005', age: 58,
    chronicTags: ['HTN'], teamName: '大桥街道家医团队', doctorName: '陈医生', doctorPhone: '135****5555',
    contractId: 'C2024005', priority: 'ROUTINE', windowFrom: '2026-03-01 16:00', windowTo: '2026-03-01 17:00',
    slaDeadline: makeDeadline(4), status: 'IN_PROGRESS', evidenceComplete: 20, careGapId: null,
    createdAt: '2026-03-01', remark: '', tasks: MOCK_TASKS_A, evidence: MOCK_EV_A, logs: MOCK_LOGS_A,
  },
  {
    woId: 'WO2026018', woType: 'EDU', residentName: '李建国', residentId: 'R001', age: 67,
    chronicTags: ['HTN', 'DM'], teamName: '和平里家医团队', doctorName: '张医生', doctorPhone: '138****8888',
    contractId: 'C2024001', priority: 'ROUTINE', windowFrom: '2026-02-15 14:00', windowTo: '2026-02-15 15:00',
    slaDeadline: makeDeadline(-380), status: 'DONE', evidenceComplete: 100, careGapId: null,
    createdAt: '2026-02-14', remark: '糖尿病并发症预防教育', tasks: MOCK_TASKS_B, evidence: MOCK_EV_B, logs: MOCK_LOGS_A,
  },
  {
    woId: 'WO2026019', woType: 'CAREGAP', residentName: '陈大明', residentId: 'R003', age: 55,
    chronicTags: ['DM'], teamName: '控江路家医团队', doctorName: '李医生', doctorPhone: '136****7777',
    contractId: 'C2024004', priority: 'URGENT', windowFrom: '2026-03-02 08:00', windowTo: '2026-03-02 09:30',
    slaDeadline: makeDeadline(18), status: 'PENDING_ACCEPT', evidenceComplete: 0, careGapId: 'CG006',
    createdAt: '2026-03-01', remark: '血脂检测Gap加急处理', tasks: MOCK_TASKS_C, evidence: MOCK_EV_C, logs: MOCK_LOGS_A,
  },
  {
    woId: 'WO2026020', woType: 'REFERRAL', residentName: '王秀英', residentId: 'R002', age: 72,
    chronicTags: ['HTN'], teamName: '和平里家医团队', doctorName: '张医生', doctorPhone: '138****8888',
    contractId: 'C2024001', priority: 'ROUTINE', windowFrom: '2026-03-07 10:00', windowTo: '2026-03-07 12:00',
    slaDeadline: makeDeadline(140), status: 'PENDING_QC', evidenceComplete: 85, careGapId: null,
    createdAt: '2026-03-01', remark: '心内科复查转诊', tasks: MOCK_TASKS_C, evidence: MOCK_EV_C, logs: MOCK_LOGS_A,
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Toast
// ─────────────────────────────────────────────────────────────────────────────

interface ToastMsg { id: number; text: string; type: 'success' | 'error' | 'info' }

let _toastSeq = 0;

const Toast: React.FC<{ toasts: ToastMsg[]; onRemove: (id: number) => void }> = ({ toasts, onRemove }) => (
  <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-2 pointer-events-none">
    {toasts.map(t => (
      <div
        key={t.id}
        className={`pointer-events-auto flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-sm font-bold text-white
          ${t.type === 'success' ? 'bg-emerald-500' : t.type === 'error' ? 'bg-red-500' : 'bg-blue-500'}`}
      >
        {t.type === 'success' && <CheckCircle className="w-4 h-4 shrink-0" />}
        {t.type === 'error'   && <XCircle     className="w-4 h-4 shrink-0" />}
        {t.type === 'info'    && <AlertCircle className="w-4 h-4 shrink-0" />}
        <span>{t.text}</span>
        <button onClick={() => onRemove(t.id)} className="ml-1 opacity-70 hover:opacity-100">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    ))}
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// Status machine step indicator
// ─────────────────────────────────────────────────────────────────────────────

const StatusStepper: React.FC<{ status: WoStatus }> = ({ status }) => {
  const isTerminal = status === 'REJECTED' || status === 'CLOSED' || status === 'CANCELLED';
  const currentIdx = STEP_STATUSES.indexOf(status as WoStatus);

  return (
    <div className="flex items-center gap-1 flex-wrap">
      {STEP_STATUSES.map((s, i) => {
        const isDone   = !isTerminal && currentIdx > i;
        const isActive = !isTerminal && currentIdx === i;
        return (
          <React.Fragment key={s}>
            <div className="flex flex-col items-center gap-0.5 min-w-[52px]">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black border-2
                ${isDone    ? 'bg-emerald-500 border-emerald-500 text-white'
                : isActive  ? 'bg-blue-600 border-blue-600 text-white'
                :             'bg-white border-gray-200 text-gray-300'}`}>
                {isDone ? <Check className="w-3 h-3" /> : i + 1}
              </div>
              <span className={`text-[10px] font-bold
                ${isDone ? 'text-emerald-600' : isActive ? 'text-blue-600' : 'text-gray-300'}`}>
                {STATUS_MAP[s].label}
              </span>
            </div>
            {i < STEP_STATUSES.length - 1 && (
              <div className={`flex-1 h-0.5 mb-3 min-w-[8px] ${isDone ? 'bg-emerald-400' : 'bg-gray-200'}`} />
            )}
          </React.Fragment>
        );
      })}

      {isTerminal && (
        <div className={`ml-2 flex items-center gap-1 px-2 py-1 rounded-lg
          ${status === 'REJECTED' ? 'bg-red-50' : 'bg-gray-50'}`}>
          <XCircle className={`w-3 h-3 ${status === 'REJECTED' ? 'text-red-500' : 'text-gray-400'}`} />
          <span className={`text-[10px] font-black ${status === 'REJECTED' ? 'text-red-600' : 'text-gray-400'}`}>
            {STATUS_MAP[status].label}
          </span>
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Shared select / input style
// ─────────────────────────────────────────────────────────────────────────────

const SEL = 'w-full text-sm border border-gray-200 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-blue-400 bg-white';
const INP = 'w-full text-sm border border-gray-200 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-blue-400';
const LBL = 'block text-xs font-black text-gray-500 mb-1';

// ─────────────────────────────────────────────────────────────────────────────
// Create Work Order Modal
// ─────────────────────────────────────────────────────────────────────────────

interface CreateModalProps {
  onClose:  () => void;
  onSubmit: (wo: WorkOrder) => void;
}

const CreateModal: React.FC<CreateModalProps> = ({ onClose, onSubmit }) => {
  const [residentIdx,  setResidentIdx]  = useState(0);
  const [woType,       setWoType]       = useState<WoType>('FOLLOWUP_HTN');
  const [priority,     setPriority]     = useState<Priority>('ROUTINE');
  const [teamIdx,      setTeamIdx]      = useState(0);
  const [doctorIdx,    setDoctorIdx]    = useState(0);
  const [windowFrom,   setWindowFrom]   = useState('');
  const [windowTo,     setWindowTo]     = useState('');
  const [isVisit,      setIsVisit]      = useState(false);
  const [address,      setAddress]      = useState('');
  const [careGapId,    setCareGapId]    = useState('');
  const [remark,       setRemark]       = useState('');
  const [dispatchMode, setDispatchMode] = useState<'auto' | 'manual' | 'strategy'>('auto');

  const res = MOCK_RESIDENTS[residentIdx];

  const MOCK_EV_NEW: EvidenceItem[] = [
    { key: 'sign', label: '签收确认', required: true,  uploaded: false },
    { key: 'form', label: '服务表单', required: true,  uploaded: false },
  ];
  const MOCK_TASKS_NEW: WorkOrderTask[] = [
    { role: '医生', taskName: '执行任务', status: 'PENDING', assignee: DOCTORS[doctorIdx], acceptTime: null },
  ];
  const MOCK_LOGS_NEW: AuditLog[] = [
    { time: new Date().toISOString().slice(0, 16).replace('T', ' '), actor: '系统', action: '工单创建', note: '手动创建' },
  ];

  const handleSubmit = () => {
    if (!windowFrom || !windowTo) return;
    const wo: WorkOrder = {
      woId:             `WO${Date.now()}`,
      woType,
      residentName:     res.name,
      residentId:       res.id,
      age:              res.age,
      chronicTags:      res.tags,
      teamName:         TEAMS[teamIdx],
      doctorName:       DOCTORS[doctorIdx],
      doctorPhone:      '138****0000',
      contractId:       `C-NEW-${Date.now()}`,
      priority,
      windowFrom,
      windowTo,
      slaDeadline:      makeDeadline(24),
      status:           'PENDING_ACCEPT',
      evidenceComplete: 0,
      careGapId:        careGapId || null,
      createdAt:        new Date().toISOString().slice(0, 10),
      remark:           remark + (isVisit ? ` 上门地址：${address}` : ''),
      tasks:            MOCK_TASKS_NEW,
      evidence:         MOCK_EV_NEW,
      logs:             MOCK_LOGS_NEW,
    };
    onSubmit(wo);
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-2xl w-[520px] max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="font-black text-gray-900 flex items-center gap-2 text-sm">
            <Plus className="w-4 h-4 text-blue-600" /> 新建工单
          </h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Resident */}
          <div>
            <label className={LBL}>居民 *</label>
            <select value={residentIdx} onChange={e => setResidentIdx(+e.target.value)} className={SEL}>
              {MOCK_RESIDENTS.map((r, i) => (
                <option key={r.id} value={i}>{r.name}（{r.age}岁 {r.tags.join('/')}）</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LBL}>工单类型 *</label>
              <select value={woType} onChange={e => setWoType(e.target.value as WoType)} className={SEL}>
                {(Object.entries(TYPE_MAP) as [WoType, { label: string }][]).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={LBL}>优先级</label>
              <select value={priority} onChange={e => setPriority(e.target.value as Priority)} className={SEL}>
                <option value="ROUTINE">常规</option>
                <option value="URGENT">加急</option>
              </select>
            </div>
          </div>

          <div>
            <label className={LBL}>关联 Care Gap（可选）</label>
            <select value={careGapId} onChange={e => setCareGapId(e.target.value)} className={SEL}>
              <option value="">无</option>
              <option value="CG001">CG001 — 血压随访（高血压）</option>
              <option value="CG002">CG002 — HbA1c检测（糖尿病）</option>
              <option value="CG003">CG003 — 血脂检测</option>
              <option value="CG004">CG004 — 眼底检查</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LBL}>时间窗开始 *</label>
              <input type="datetime-local" value={windowFrom}
                onChange={e => setWindowFrom(e.target.value)} className={INP} />
            </div>
            <div>
              <label className={LBL}>时间窗结束 *</label>
              <input type="datetime-local" value={windowTo}
                onChange={e => setWindowTo(e.target.value)} className={INP} />
            </div>
          </div>

          {/* Visit toggle */}
          <div>
            <label className={LBL}>是否上门</label>
            <div className="flex gap-2">
              {[['是', true], ['否', false]].map(([lbl, val]) => (
                <button key={String(val)}
                  onClick={() => setIsVisit(val as boolean)}
                  className={`px-4 py-1.5 text-xs font-bold rounded-xl border transition-colors
                    ${isVisit === val ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-500 border-gray-200'}`}>
                  {lbl as string}
                </button>
              ))}
            </div>
            {isVisit && (
              <input type="text" value={address} onChange={e => setAddress(e.target.value)}
                placeholder="请输入上门地址" className={`${INP} mt-2`} />
            )}
          </div>

          {/* Dispatch mode */}
          <div>
            <label className={LBL}>派单方式</label>
            <div className="flex gap-2 flex-wrap">
              {([['auto', '责任医生（自动）'], ['manual', '指定人员'], ['strategy', '按策略分配']] as const).map(([v, lbl]) => (
                <button key={v} onClick={() => setDispatchMode(v)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-colors
                    ${dispatchMode === v ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-500 border-gray-200'}`}>
                  {lbl}
                </button>
              ))}
            </div>
            {dispatchMode === 'manual' && (
              <div className="grid grid-cols-2 gap-3 mt-2">
                <div>
                  <label className={LBL}>归属团队</label>
                  <select value={teamIdx} onChange={e => setTeamIdx(+e.target.value)} className={SEL}>
                    {TEAMS.map((t, i) => <option key={t} value={i}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className={LBL}>执行医生</label>
                  <select value={doctorIdx} onChange={e => setDoctorIdx(+e.target.value)} className={SEL}>
                    {DOCTORS.map((d, i) => <option key={d} value={i}>{d}</option>)}
                  </select>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className={LBL}>备注</label>
            <textarea value={remark} onChange={e => setRemark(e.target.value)}
              rows={2} placeholder="可填写特殊说明..."
              className={`${INP} resize-none`} />
          </div>
        </div>

        <div className="flex gap-3 px-6 pb-6">
          <button onClick={onClose}
            className="flex-1 py-2 text-sm font-bold bg-gray-100 text-gray-600 rounded-xl hover:bg-gray-200">
            取消
          </button>
          <button onClick={handleSubmit}
            disabled={!windowFrom || !windowTo}
            className="flex-1 py-2 text-sm font-black bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-40">
            创建工单
          </button>
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Assign Modal
// ─────────────────────────────────────────────────────────────────────────────

interface AssignModalProps {
  wo:       WorkOrder;
  onClose:  () => void;
  onSubmit: (doctor: string, team: string, reason: string) => void;
}

const AssignModal: React.FC<AssignModalProps> = ({ wo, onClose, onSubmit }) => {
  const [teamIdx,   setTeamIdx]   = useState(0);
  const [doctorIdx, setDoctorIdx] = useState(0);
  const [reason,    setReason]    = useState('');

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-2xl w-[400px]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="font-black text-gray-900 text-sm flex items-center gap-2">
            <Send className="w-4 h-4 text-blue-600" /> 派单 / 改派
          </h2>
          <button onClick={onClose}><X className="w-4 h-4 text-gray-500" /></button>
        </div>
        <div className="p-5 space-y-3">
          <p className="text-xs text-gray-400">工单：<span className="font-mono text-gray-700">{wo.woId}</span> — {wo.residentName}</p>
          <div>
            <label className={LBL}>执行团队</label>
            <select value={teamIdx} onChange={e => setTeamIdx(+e.target.value)} className={SEL}>
              {TEAMS.map((t, i) => <option key={t} value={i}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className={LBL}>执行人</label>
            <select value={doctorIdx} onChange={e => setDoctorIdx(+e.target.value)} className={SEL}>
              {DOCTORS.map((d, i) => <option key={d} value={i}>{d}</option>)}
            </select>
          </div>
          <div>
            <label className={LBL}>派单原因</label>
            <textarea value={reason} onChange={e => setReason(e.target.value)}
              rows={2} placeholder="可填写派单原因..." className={`${INP} resize-none`} />
          </div>
        </div>
        <div className="flex gap-3 px-5 pb-5">
          <button onClick={onClose}
            className="flex-1 py-2 text-sm font-bold bg-gray-100 text-gray-600 rounded-xl hover:bg-gray-200">
            取消
          </button>
          <button onClick={() => onSubmit(DOCTORS[doctorIdx], TEAMS[teamIdx], reason)}
            className="flex-1 py-2 text-sm font-black bg-blue-600 text-white rounded-xl hover:bg-blue-700">
            确认派单
          </button>
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Reschedule Modal
// ─────────────────────────────────────────────────────────────────────────────

interface RescheduleModalProps {
  wo:       WorkOrder;
  onClose:  () => void;
  onSubmit: (date: string, period: string, reason: string) => void;
}

const RescheduleModal: React.FC<RescheduleModalProps> = ({ wo, onClose, onSubmit }) => {
  const [date,   setDate]   = useState('');
  const [period, setPeriod] = useState<'AM' | 'PM'>('AM');
  const [reason, setReason] = useState('');

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-2xl w-[400px]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="font-black text-gray-900 text-sm flex items-center gap-2">
            <Calendar className="w-4 h-4 text-purple-600" /> 改期
          </h2>
          <button onClick={onClose}><X className="w-4 h-4 text-gray-500" /></button>
        </div>
        <div className="p-5 space-y-3">
          <p className="text-xs text-gray-400">工单：<span className="font-mono text-gray-700">{wo.woId}</span></p>
          <div>
            <label className={LBL}>新时间窗日期 *</label>
            <input type="date" value={date} onChange={e => setDate(e.target.value)} className={INP} />
          </div>
          <div>
            <label className={LBL}>时段</label>
            <div className="flex gap-2">
              {(['AM', 'PM'] as const).map(p => (
                <button key={p} onClick={() => setPeriod(p)}
                  className={`px-4 py-1.5 text-xs font-bold rounded-xl border transition-colors
                    ${period === p ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-gray-500 border-gray-200'}`}>
                  {p === 'AM' ? '上午' : '下午'}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={LBL}>改期原因</label>
            <textarea value={reason} onChange={e => setReason(e.target.value)}
              rows={2} placeholder="请说明改期原因..." className={`${INP} resize-none`} />
          </div>
        </div>
        <div className="flex gap-3 px-5 pb-5">
          <button onClick={onClose}
            className="flex-1 py-2 text-sm font-bold bg-gray-100 text-gray-600 rounded-xl hover:bg-gray-200">
            取消
          </button>
          <button onClick={() => onSubmit(date, period, reason)} disabled={!date}
            className="flex-1 py-2 text-sm font-black bg-purple-600 text-white rounded-xl hover:bg-purple-700 disabled:opacity-40">
            确认改期
          </button>
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// QC Reject Modal
// ─────────────────────────────────────────────────────────────────────────────

const REJECT_REASONS = ['表单不完整', '证据缺失', '数据异常', '其他'];

interface RejectModalProps {
  wo:       WorkOrder;
  onClose:  () => void;
  onSubmit: (reasons: string[], note: string) => void;
}

const RejectModal: React.FC<RejectModalProps> = ({ wo, onClose, onSubmit }) => {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [note,     setNote]     = useState('');

  const toggle = (r: string) => setSelected(prev => {
    const s = new Set(prev);
    s.has(r) ? s.delete(r) : s.add(r);
    return s;
  });

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-2xl w-[420px]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="font-black text-gray-900 text-sm flex items-center gap-2">
            <XCircle className="w-4 h-4 text-red-600" /> 质控驳回
          </h2>
          <button onClick={onClose}><X className="w-4 h-4 text-gray-500" /></button>
        </div>
        <div className="p-5 space-y-3">
          <p className="text-xs text-gray-400">工单：<span className="font-mono text-gray-700">{wo.woId}</span> — {wo.residentName}</p>
          <div>
            <label className={LBL}>驳回原因（可多选）*</label>
            <div className="flex flex-wrap gap-2 mt-1">
              {REJECT_REASONS.map(r => (
                <button key={r} onClick={() => toggle(r)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-colors
                    ${selected.has(r) ? 'bg-red-600 text-white border-red-600' : 'bg-white text-gray-500 border-gray-200'}`}>
                  {r}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={LBL}>补证要求说明</label>
            <textarea value={note} onChange={e => setNote(e.target.value)}
              rows={3} placeholder="请详细说明需要补充的材料..."
              className={`${INP} resize-none`} />
          </div>
        </div>
        <div className="flex gap-3 px-5 pb-5">
          <button onClick={onClose}
            className="flex-1 py-2 text-sm font-bold bg-gray-100 text-gray-600 rounded-xl hover:bg-gray-200">
            取消
          </button>
          <button onClick={() => onSubmit([...selected], note)}
            disabled={selected.size === 0}
            className="flex-1 py-2 text-sm font-black bg-red-600 text-white rounded-xl hover:bg-red-700 disabled:opacity-40">
            确认驳回
          </button>
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Detail Drawer
// ─────────────────────────────────────────────────────────────────────────────

interface DrawerProps {
  wo:       WorkOrder;
  onClose:  () => void;
  onUpdate: (updated: WorkOrder) => void;
  onToast:  (text: string, type: 'success' | 'error' | 'info') => void;
}

const DRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex items-start justify-between gap-2">
    <span className="text-xs text-gray-400 shrink-0">{label}</span>
    <div className="text-right">{children}</div>
  </div>
);

type DrawerTab = 'info' | 'tasks' | 'evidence' | 'logs';

const DetailDrawer: React.FC<DrawerProps> = ({ wo, onClose, onUpdate, onToast }) => {
  const [tab,          setTab]          = useState<DrawerTab>('info');
  const [showAssign,   setShowAssign]   = useState(false);
  const [showReschedule, setShowReschedule] = useState(false);
  const [showReject,   setShowReject]   = useState(false);

  const updateStatus = (status: WoStatus) => {
    const updated: WorkOrder = {
      ...wo,
      status,
      logs: [
        { time: new Date().toISOString().slice(0,16).replace('T',' '), actor: '操作员', action: STATUS_MAP[status].label, note: '手动操作' },
        ...wo.logs,
      ],
    };
    onUpdate(updated);
    onToast(`工单已更新为「${STATUS_MAP[status].label}」`, 'success');
    onClose();
  };

  const handleAssign = (doctor: string, team: string, reason: string) => {
    const updated: WorkOrder = {
      ...wo,
      doctorName: doctor,
      teamName:   team,
      status:     'IN_PROGRESS',
      logs: [
        { time: new Date().toISOString().slice(0,16).replace('T',' '), actor: '操作员', action: '派单', note: reason || `派单给 ${doctor}` },
        ...wo.logs,
      ],
    };
    onUpdate(updated);
    onToast(`已派单给 ${doctor}`, 'success');
    setShowAssign(false);
    onClose();
  };

  const handleReschedule = (date: string, period: string, reason: string) => {
    const newWindow = `${date} ${period === 'AM' ? '09:00' : '14:00'}`;
    const updated: WorkOrder = {
      ...wo,
      windowFrom: newWindow,
      logs: [
        { time: new Date().toISOString().slice(0,16).replace('T',' '), actor: '操作员', action: '改期', note: reason || `改期至 ${newWindow}` },
        ...wo.logs,
      ],
    };
    onUpdate(updated);
    onToast('工单时间窗已更新', 'success');
    setShowReschedule(false);
    onClose();
  };

  const handleReject = (reasons: string[], note: string) => {
    const updated: WorkOrder = {
      ...wo,
      status: 'REJECTED',
      logs: [
        { time: new Date().toISOString().slice(0,16).replace('T',' '), actor: '质控员', action: '驳回', note: reasons.join('、') + (note ? `；${note}` : '') },
        ...wo.logs,
      ],
    };
    onUpdate(updated);
    onToast('质控驳回已记录', 'error');
    setShowReject(false);
    onClose();
  };

  const sla = slaInfo(wo.slaDeadline);

  const TABS: { key: DrawerTab; label: string }[] = [
    { key: 'info',     label: '基本信息' },
    { key: 'tasks',    label: '任务拆分' },
    { key: 'evidence', label: '证据清单' },
    { key: 'logs',     label: '流转日志' },
  ];

  return (
    <>
      <div className="fixed inset-0 z-50 flex">
        <div className="flex-1 bg-black/30" onClick={onClose} />
        <div className="w-[560px] bg-white h-full shadow-2xl overflow-hidden flex flex-col">

          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
            <div className="flex items-center gap-2 flex-wrap">
              <ClipboardList className="w-4 h-4 text-blue-600 shrink-0" />
              <span className="font-mono text-xs text-gray-500">{wo.woId}</span>
              <span className={`text-xs font-bold px-2 py-0.5 rounded-lg ${TYPE_MAP[wo.woType].color}`}>
                {TYPE_MAP[wo.woType].label}
              </span>
              <span className={`text-xs font-bold px-2 py-0.5 rounded-lg ${STATUS_MAP[wo.status].color}`}>
                {STATUS_MAP[wo.status].label}
              </span>
              {wo.priority === 'URGENT' && (
                <span className="text-xs font-black text-red-600 bg-red-50 px-2 py-0.5 rounded-lg flex items-center gap-1">
                  <Zap className="w-3 h-3" /> 加急
                </span>
              )}
            </div>
            <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg shrink-0">
              <X className="w-4 h-4 text-gray-500" />
            </button>
          </div>

          {/* Status stepper */}
          <div className="px-6 py-3 bg-gray-50 border-b border-gray-100 shrink-0">
            <StatusStepper status={wo.status} />
          </div>

          {/* Tabs */}
          <div className="flex border-b border-gray-100 shrink-0 px-6">
            {TABS.map(t => (
              <button key={t.key} onClick={() => setTab(t.key)}
                className={`px-3 py-2.5 text-xs font-bold border-b-2 transition-colors
                  ${tab === t.key ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-400 hover:text-gray-600'}`}>
                {t.label}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">

            {tab === 'info' && (
              <>
                {/* Basic info */}
                <div className="bg-gray-50 rounded-2xl p-4 space-y-2">
                  <p className="text-xs font-black text-gray-600 mb-2">基本信息</p>
                  <DRow label="工单ID"><span className="text-xs font-mono text-gray-700">{wo.woId}</span></DRow>
                  <DRow label="类型"><span className={`text-xs font-bold px-2 py-0.5 rounded-lg ${TYPE_MAP[wo.woType].color}`}>{TYPE_MAP[wo.woType].label}</span></DRow>
                  <DRow label="优先级">
                    {wo.priority === 'URGENT'
                      ? <span className="text-xs font-black text-red-600">加急</span>
                      : <span className="text-xs text-gray-500">常规</span>}
                  </DRow>
                  <DRow label="创建时间"><span className="text-xs text-gray-700">{wo.createdAt}</span></DRow>
                  <DRow label="SLA截止">
                    <span className={`text-xs font-bold flex items-center gap-1 px-2 py-0.5 rounded-lg ${sla.color}`}>
                      {sla.icon} {sla.label}
                    </span>
                  </DRow>
                  {wo.remark && <DRow label="备注"><span className="text-xs text-gray-600 text-right max-w-[200px]">{wo.remark}</span></DRow>}
                </div>

                {/* Resident */}
                <div className="bg-blue-50 rounded-2xl p-4 space-y-2">
                  <p className="text-xs font-black text-blue-700 mb-2 flex items-center gap-1">
                    <User className="w-3.5 h-3.5" /> 居民信息
                  </p>
                  <DRow label="姓名"><span className="text-xs font-black text-gray-900">{wo.residentName}</span></DRow>
                  <DRow label="年龄"><span className="text-xs text-gray-700">{wo.age}岁</span></DRow>
                  <DRow label="慢病标签">
                    <div className="flex gap-1 justify-end flex-wrap">
                      {wo.chronicTags.map(t => (
                        <span key={t} className="text-[11px] bg-red-100 text-red-700 px-1.5 py-0.5 rounded-md font-bold">{t}</span>
                      ))}
                      {wo.chronicTags.length === 0 && <span className="text-xs text-gray-400">无</span>}
                    </div>
                  </DRow>
                  <DRow label="居民ID"><span className="text-xs font-mono text-gray-500">{wo.residentId}</span></DRow>
                </div>

                {/* Team */}
                <div className="bg-gray-50 rounded-2xl p-4 space-y-2">
                  <p className="text-xs font-black text-gray-700 mb-2 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> 执行团队
                  </p>
                  <DRow label="团队"><span className="text-xs text-gray-700">{wo.teamName}</span></DRow>
                  <DRow label="医生"><span className="text-xs font-bold text-gray-900">{wo.doctorName}</span></DRow>
                  <DRow label="联系方式">
                    <span className="text-xs text-gray-600 flex items-center gap-1">
                      <Phone className="w-3 h-3" /> {wo.doctorPhone}
                    </span>
                  </DRow>
                  <DRow label="关联签约ID"><span className="text-xs font-mono text-gray-500">{wo.contractId}</span></DRow>
                </div>

                {/* Time window */}
                <div className="bg-gray-50 rounded-2xl p-4 space-y-2">
                  <p className="text-xs font-black text-gray-700 mb-2 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> 时间窗
                  </p>
                  <div className="flex items-center gap-1 text-xs text-gray-600">
                    <span>{wo.windowFrom}</span>
                    <ChevronRight className="w-3 h-3 text-gray-400" />
                    <span>{wo.windowTo}</span>
                  </div>
                </div>

                {wo.careGapId && (
                  <div className="bg-red-50 border border-red-100 rounded-2xl p-3 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                    <div>
                      <p className="text-xs font-black text-red-700">关联 Care Gap</p>
                      <p className="text-xs font-mono text-red-600">{wo.careGapId}</p>
                    </div>
                  </div>
                )}
              </>
            )}

            {tab === 'tasks' && (
              <div>
                <p className="text-xs font-black text-gray-600 mb-3">子任务列表</p>
                <div className="space-y-2">
                  {wo.tasks.map((t, i) => (
                    <div key={i} className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-3 gap-2">
                      <div className="flex items-center gap-3">
                        <span className={`w-2 h-2 rounded-full shrink-0
                          ${t.status === 'DONE' ? 'bg-emerald-400' : t.status === 'IN_PROGRESS' ? 'bg-blue-400' : 'bg-gray-300'}`} />
                        <div>
                          <p className="text-xs font-bold text-gray-900">{t.taskName}</p>
                          <p className="text-[11px] text-gray-400">{t.role} · {t.assignee}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-lg
                          ${t.status === 'DONE' ? 'bg-emerald-100 text-emerald-700'
                          : t.status === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-700'
                          : 'bg-gray-100 text-gray-500'}`}>
                          {t.status === 'DONE' ? '已完成' : t.status === 'IN_PROGRESS' ? '进行中' : '待接单'}
                        </span>
                        {t.acceptTime && (
                          <p className="text-[10px] text-gray-400 mt-0.5">{t.acceptTime}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'evidence' && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-black text-gray-600">证据清单</p>
                  <div className="flex items-center gap-1 text-xs text-gray-400">
                    <Shield className="w-3.5 h-3.5" />
                    {wo.evidenceComplete}% 完整
                  </div>
                </div>
                <div className="bg-gray-100 rounded-full h-1.5 mb-4">
                  <div className={`h-1.5 rounded-full ${evidenceColor(wo.evidenceComplete)}`}
                    style={{ width: `${wo.evidenceComplete}%` }} />
                </div>
                <div className="space-y-2">
                  {wo.evidence.map((e) => (
                    <div key={e.key} className={`flex items-center justify-between rounded-xl px-4 py-3 border
                      ${e.uploaded ? 'bg-emerald-50 border-emerald-100' : e.required ? 'bg-red-50 border-red-100' : 'bg-gray-50 border-gray-100'}`}>
                      <div className="flex items-center gap-2">
                        {e.uploaded
                          ? <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                          : e.required
                          ? <XCircle    className="w-4 h-4 text-red-500 shrink-0" />
                          : <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />}
                        <span className="text-xs font-bold text-gray-800">{e.label}</span>
                        {e.required
                          ? <span className="text-[10px] text-gray-400">必须</span>
                          : <span className="text-[10px] text-gray-400">可选</span>}
                      </div>
                      <span className={`text-[11px] font-bold
                        ${e.uploaded ? 'text-emerald-600' : e.required ? 'text-red-600' : 'text-amber-500'}`}>
                        {e.uploaded ? '已上传' : '未上传'}
                      </span>
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => onToast('已向执行人发送补证提醒', 'info')}
                  className="mt-4 w-full py-2 text-xs font-bold bg-amber-50 text-amber-700 rounded-xl hover:bg-amber-100 border border-amber-200 flex items-center justify-center gap-1">
                  <Send className="w-3.5 h-3.5" /> 补证提醒
                </button>
              </div>
            )}

            {tab === 'logs' && (
              <div>
                <p className="text-xs font-black text-gray-600 mb-3">流转日志</p>
                <div className="relative">
                  <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-100" />
                  <div className="space-y-4 pl-10">
                    {wo.logs.map((lg, i) => (
                      <div key={i} className="relative">
                        <div className="absolute -left-[26px] top-1 w-3 h-3 rounded-full bg-blue-200 border-2 border-blue-400" />
                        <p className="text-[11px] text-gray-400">{lg.time} · {lg.actor}</p>
                        <p className="text-xs font-bold text-gray-800">{lg.action}</p>
                        {lg.note && <p className="text-[11px] text-gray-500 mt-0.5">{lg.note}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer actions */}
          {(wo.status === 'PENDING_ACCEPT' || wo.status === 'IN_PROGRESS' || wo.status === 'PENDING_QC') && (
            <div className="border-t border-gray-100 px-6 py-4 shrink-0">
              <div className="flex gap-2 flex-wrap">
                {wo.status === 'PENDING_ACCEPT' && (
                  <>
                    <button onClick={() => setShowAssign(true)}
                      className="flex-1 py-2 text-xs font-black bg-blue-600 text-white rounded-xl hover:bg-blue-700 flex items-center justify-center gap-1">
                      <Send className="w-3.5 h-3.5" /> 派单/改派
                    </button>
                    <button onClick={() => setShowReschedule(true)}
                      className="flex-1 py-2 text-xs font-bold bg-purple-100 text-purple-700 rounded-xl hover:bg-purple-200 flex items-center justify-center gap-1">
                      <RotateCcw className="w-3.5 h-3.5" /> 改期
                    </button>
                    <button onClick={() => updateStatus('CLOSED')}
                      className="flex-1 py-2 text-xs font-bold bg-gray-100 text-gray-600 rounded-xl hover:bg-gray-200">
                      关闭
                    </button>
                  </>
                )}
                {wo.status === 'IN_PROGRESS' && (
                  <>
                    <button onClick={() => setShowReschedule(true)}
                      className="flex-1 py-2 text-xs font-bold bg-purple-100 text-purple-700 rounded-xl hover:bg-purple-200 flex items-center justify-center gap-1">
                      <RotateCcw className="w-3.5 h-3.5" /> 改期
                    </button>
                    <button onClick={() => onToast('已向执行人发送催办通知', 'info')}
                      className="flex-1 py-2 text-xs font-bold bg-amber-100 text-amber-700 rounded-xl hover:bg-amber-200">
                      催办
                    </button>
                    <button onClick={() => { setTab('evidence'); onToast('已向执行人发送补证提醒', 'info'); }}
                      className="flex-1 py-2 text-xs font-bold bg-orange-100 text-orange-700 rounded-xl hover:bg-orange-200">
                      补证提醒
                    </button>
                    <button onClick={() => updateStatus('PENDING_QC')}
                      className="flex-1 py-2 text-xs font-black bg-blue-600 text-white rounded-xl hover:bg-blue-700">
                      提交质控
                    </button>
                  </>
                )}
                {wo.status === 'PENDING_QC' && (
                  <>
                    <button onClick={() => updateStatus('DONE')}
                      className="flex-1 py-2 text-xs font-black bg-emerald-500 text-white rounded-xl hover:bg-emerald-600 flex items-center justify-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" /> 质控通过
                    </button>
                    <button onClick={() => setShowReject(true)}
                      className="flex-1 py-2 text-xs font-bold bg-red-100 text-red-600 rounded-xl hover:bg-red-200 flex items-center justify-center gap-1">
                      <XCircle className="w-3.5 h-3.5" /> 驳回并要求补证
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {showAssign    && <AssignModal    wo={wo} onClose={() => setShowAssign(false)}    onSubmit={handleAssign} />}
      {showReschedule && <RescheduleModal wo={wo} onClose={() => setShowReschedule(false)} onSubmit={handleReschedule} />}
      {showReject    && <RejectModal    wo={wo} onClose={() => setShowReject(false)}    onSubmit={handleReject} />}
    </>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Agentic Orders Panel
// ─────────────────────────────────────────────────────────────────────────────

const AgenticOrdersPanel: React.FC<{ onToast: (text: string, type: 'success' | 'error' | 'info') => void }> = ({ onToast }) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedId(prev => prev === id ? null : id);
  };

  return (
    <div className="bg-white rounded-2xl border border-purple-100 shadow-sm overflow-hidden">
      {/* Panel header */}
      <div className="flex items-center gap-2 px-4 py-3 bg-purple-50 border-b border-purple-100">
        <Zap className="w-4 h-4 text-purple-600" />
        <span className="text-sm font-black text-purple-800">AI 自动生成工单</span>
        <span className="ml-1 bg-purple-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
          {AGENTIC_ORDERS.length}
        </span>
        <span className="text-xs text-purple-400 ml-1">由 Agentic 引擎实时触发</span>
      </div>

      {/* Orders list */}
      <div className="divide-y divide-purple-50">
        {AGENTIC_ORDERS.map(order => (
          <div key={order.id}>
            {/* Row */}
            <div
              className={`flex items-start gap-3 px-4 py-3 cursor-pointer hover:bg-purple-50/50 transition-colors
                ${order.urgency === 'red' ? 'border-l-4 border-l-red-400' : 'border-l-4 border-l-amber-400'}`}
              onClick={() => toggleExpand(order.id)}
            >
              {/* Left: badge + info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  {/* AI badge */}
                  <span className="bg-purple-100 text-purple-700 text-[9px] font-black px-2 py-0.5 rounded-full flex items-center gap-0.5">
                    <Zap className="w-2.5 h-2.5" /> AI 自动生成
                  </span>
                  <span className="font-mono text-xs text-gray-400">{order.id}</span>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-lg
                    ${order.urgency === 'red' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                    {order.urgency === 'red' ? '红色预警' : '黄色预警'}
                  </span>
                </div>
                <p className="text-sm font-bold text-gray-900">{order.patientName}</p>
                <p className="text-xs text-gray-400 mt-0.5 truncate">{order.triggeredBy}</p>
              </div>

              {/* Right: assignee + time + chevron */}
              <div className="flex flex-col items-end gap-1 shrink-0">
                <span className="text-xs font-bold text-gray-600">{order.autoAssignedTo}</span>
                <span className="text-[11px] text-gray-400">{order.createdAt}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-gray-400 transition-transform ${expandedId === order.id ? 'rotate-180' : ''}`}
                />
              </div>
            </div>

            {/* Expanded AI Summary */}
            {expandedId === order.id && (
              <div className="px-4 pb-4">
                <div className="bg-purple-50 border border-purple-100 rounded-xl p-3 space-y-2">
                  {/* Triggered by */}
                  <p className="text-[11px] text-gray-400 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3 text-purple-400" />
                    触发原因：{order.triggeredBy}
                  </p>

                  {/* AI Summary header */}
                  <div className="flex items-center gap-1.5">
                    <Zap className="w-3 h-3 text-purple-500" />
                    <span className="text-xs font-black text-purple-700">AI 患者摘要</span>
                  </div>

                  {/* Patient summary */}
                  <p className="text-xs text-gray-700 leading-relaxed">{order.patientSummary}</p>

                  {/* Recommended action */}
                  <div className="bg-white border border-purple-200 rounded-lg px-3 py-2">
                    <p className="text-[11px] text-gray-400 mb-0.5">建议处置</p>
                    <p className="text-xs font-bold text-gray-900">{order.recommendedAction}</p>
                  </div>

                  {/* Auto assigned + actions */}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-gray-500">
                      已自动分配：<span className="font-bold text-purple-700">{order.autoAssignedTo}</span>
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        onClick={e => { e.stopPropagation(); onToast(`已确认工单 ${order.id}，分配至${order.autoAssignedTo}`, 'success'); }}
                        className="text-[11px] px-2.5 py-1 bg-purple-600 text-white rounded-lg font-bold hover:bg-purple-700"
                      >
                        确认接单
                      </button>
                      <button
                        onClick={e => { e.stopPropagation(); onToast(`工单 ${order.id} 已转人工审核`, 'info'); }}
                        className="text-[11px] px-2.5 py-1 bg-gray-100 text-gray-600 rounded-lg font-bold hover:bg-gray-200"
                      >
                        转人工
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Main Page
// ─────────────────────────────────────────────────────────────────────────────

const MedWorkOrders: React.FC = () => {
  const [list,        setList]        = useState<WorkOrder[]>([...MOCK_ORDERS]);
  const [selected,    setSelected]    = useState<WorkOrder | null>(null);
  const [showCreate,  setShowCreate]  = useState(false);
  const [checked,     setChecked]     = useState<Set<string>>(new Set());
  const [toasts,      setToasts]      = useState<ToastMsg[]>([]);

  // Filters
  const [search,    setSearch]    = useState('');
  const [statusF,   setStatusF]   = useState<WoStatus | ''>('');
  const [typeF,     setTypeF]     = useState<WoType | ''>('');
  const [priorityF, setPriorityF] = useState<Priority | ''>('');
  const [slaF,      setSlaF]      = useState<'all' | 'soon' | 'overdue'>('all');
  const [evidenceF, setEvidenceF] = useState<'all' | 'low' | 'mid' | 'full'>('all');
  const [timeRange, setTimeRange] = useState<'today' | 'week' | 'month' | 'all'>('all');

  const addToast = useCallback((text: string, type: ToastMsg['type'] = 'success') => {
    const id = ++_toastSeq;
    setToasts(prev => [...prev, { id, text, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500);
  }, []);

  const removeToast = (id: number) => setToasts(prev => prev.filter(t => t.id !== id));

  const handleUpdate = (updated: WorkOrder) => {
    setList(prev => prev.map(w => w.woId === updated.woId ? updated : w));
    setSelected(null);
  };

  const handleCreate = (wo: WorkOrder) => {
    setList(prev => [wo, ...prev]);
    setShowCreate(false);
    addToast('工单创建成功', 'success');
  };

  const toggleCheck = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setChecked(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleAll = (visible: WorkOrder[]) => {
    const visIds = visible.map(w => w.woId);
    const allChecked = visIds.every(id => checked.has(id));
    setChecked(prev => {
      const next = new Set(prev);
      if (allChecked) visIds.forEach(id => next.delete(id));
      else            visIds.forEach(id => next.add(id));
      return next;
    });
  };

  const handleBatchClose = () => {
    if (checked.size === 0) return;
    setList(prev => prev.map(w => checked.has(w.woId) ? { ...w, status: 'CLOSED' as WoStatus } : w));
    addToast(`已批量关闭 ${checked.size} 条工单`, 'info');
    setChecked(new Set());
  };

  const handleBatchReschedule = () => {
    if (checked.size === 0) return;
    addToast(`已对 ${checked.size} 条工单发起改期（mock）`, 'info');
    setChecked(new Set());
  };

  const handleBatchAssign = () => {
    if (checked.size === 0) return;
    addToast(`已对 ${checked.size} 条工单发起批量派单（mock）`, 'info');
    setChecked(new Set());
  };

  // Stats
  const pendingCount   = list.filter(w => w.status === 'PENDING_ACCEPT').length;
  const progressCount  = list.filter(w => w.status === 'IN_PROGRESS').length;
  const qcCount        = list.filter(w => w.status === 'PENDING_QC').length;
  const doneMonthCount = list.filter(w => w.status === 'DONE').length;
  const todayStr       = new Date().toISOString().slice(0, 10);
  const todayDueCount  = list.filter(w => w.slaDeadline.startsWith(todayStr)).length;

  // Filtered list
  const filtered = useMemo(() => {
    const now = Date.now();
    return list.filter(w => {
      if (search && !w.residentName.includes(search) && !w.woId.includes(search)) return false;
      if (statusF   && w.status   !== statusF)   return false;
      if (typeF     && w.woType   !== typeF)     return false;
      if (priorityF && w.priority !== priorityF) return false;
      if (slaF === 'soon')    { const h = (new Date(w.slaDeadline).getTime() - now) / 3_600_000; if (h <= 0 || h > 2) return false; }
      if (slaF === 'overdue') { if (new Date(w.slaDeadline).getTime() >= now) return false; }
      if (evidenceF === 'low')  { if (w.evidenceComplete >= 50) return false; }
      if (evidenceF === 'mid')  { if (w.evidenceComplete < 50 || w.evidenceComplete >= 100) return false; }
      if (evidenceF === 'full') { if (w.evidenceComplete < 100) return false; }
      if (timeRange === 'today') { if (!w.windowFrom.startsWith(todayStr)) return false; }
      if (timeRange === 'week')  {
        const d = new Date(w.windowFrom); const now2 = new Date();
        const diff = (now2.getTime() - d.getTime()) / 86_400_000;
        if (diff > 7 || diff < 0) return false;
      }
      if (timeRange === 'month') {
        const month = new Date().toISOString().slice(0, 7);
        if (!w.windowFrom.startsWith(month)) return false;
      }
      return true;
    });
  }, [list, search, statusF, typeF, priorityF, slaF, evidenceF, timeRange, todayStr]);

  const allVisibleChecked = filtered.length > 0 && filtered.every(w => checked.has(w.woId));

  return (
    <div className="space-y-4">
      <Toast toasts={toasts} onRemove={removeToast} />

      {/* ── Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-orange-500" /> 医疗工单
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">建档 / 随访 / 健教 / 转诊 / Care Gap 工单管理</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => addToast('导出功能准备中（mock）', 'info')}
            className="flex items-center gap-1 text-xs font-bold px-3 py-1.5 bg-white text-gray-600 rounded-xl border border-gray-200 hover:bg-gray-50">
            <Download className="w-3.5 h-3.5" /> 导出工单
          </button>
          <button onClick={handleBatchReschedule}
            className={`flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-xl border transition-colors
              ${checked.size > 0 ? 'bg-purple-600 text-white border-purple-600 hover:bg-purple-700' : 'bg-white text-gray-300 border-gray-200 cursor-not-allowed'}`}>
            <RotateCcw className="w-3.5 h-3.5" /> 批量改期{checked.size > 0 ? `（${checked.size}）` : ''}
          </button>
          <button onClick={handleBatchAssign}
            className={`flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-xl border transition-colors
              ${checked.size > 0 ? 'bg-amber-500 text-white border-amber-500 hover:bg-amber-600' : 'bg-white text-gray-300 border-gray-200 cursor-not-allowed'}`}>
            <Send className="w-3.5 h-3.5" /> 批量派单{checked.size > 0 ? `（${checked.size}）` : ''}
          </button>
          <button onClick={() => setShowCreate(true)}
            className="flex items-center gap-1 text-xs font-black px-3 py-1.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700">
            <Plus className="w-3.5 h-3.5" /> 新建工单
          </button>
        </div>
      </div>

      {/* ── Stats cards ── */}
      <div className="grid grid-cols-5 gap-3">
        {[
          { label: '待接单',       val: pendingCount,   color: 'text-red-600',     bg: 'bg-red-50',     border: 'border-red-100',   filterVal: 'PENDING_ACCEPT' as WoStatus },
          { label: '进行中',       val: progressCount,  color: 'text-blue-600',    bg: 'bg-blue-50',    border: 'border-blue-100',  filterVal: 'IN_PROGRESS'   as WoStatus },
          { label: '待质控',       val: qcCount,        color: 'text-purple-600',  bg: 'bg-purple-50',  border: 'border-purple-100', filterVal: 'PENDING_QC'   as WoStatus },
          { label: '今日到期',     val: todayDueCount,  color: 'text-yellow-600',  bg: 'bg-yellow-50',  border: 'border-yellow-100', filterVal: '' as '' },
          { label: '已完成（本月）', val: doneMonthCount, color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-100', filterVal: 'DONE' as WoStatus },
        ].map(s => (
          <div key={s.label}
            onClick={() => setStatusF(prev => prev === s.filterVal ? '' : s.filterVal)}
            className={`bg-white rounded-2xl p-4 shadow-sm border ${s.border} cursor-pointer hover:shadow-md transition-shadow
              ${statusF === s.filterVal && s.filterVal ? 'ring-2 ring-blue-400' : ''}`}>
            <p className={`text-2xl font-black ${s.color}`}>{s.val}</p>
            <p className="text-xs text-gray-400 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* ── Agentic Orders Panel ── */}
      <AgenticOrdersPanel onToast={addToast} />

      {/* ── Filter bar ── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-3">
        {/* Row 1: search + time */}
        <div className="flex gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="居民姓名 / 工单ID"
              className="w-full text-sm pl-8 pr-3 py-2 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-400" />
          </div>
          <div className="flex gap-1">
            {([['today', '今日'], ['week', '本周'], ['month', '本月'], ['all', '全部']] as const).map(([v, lbl]) => (
              <button key={v} onClick={() => setTimeRange(v)}
                className={`px-3 py-2 text-xs font-bold rounded-xl border transition-colors
                  ${timeRange === v ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'}`}>
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {/* Row 2: dropdowns */}
        <div className="flex gap-2 flex-wrap items-center">
          <Filter className="w-3.5 h-3.5 text-gray-400 shrink-0" />

          <select value={statusF} onChange={e => setStatusF(e.target.value as WoStatus | '')}
            className="text-xs border border-gray-200 rounded-xl px-2.5 py-1.5 outline-none focus:ring-2 focus:ring-blue-400 bg-white text-gray-600">
            <option value="">状态：全部</option>
            {(Object.entries(STATUS_MAP) as [WoStatus, { label: string }][]).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>

          <select value={typeF} onChange={e => setTypeF(e.target.value as WoType | '')}
            className="text-xs border border-gray-200 rounded-xl px-2.5 py-1.5 outline-none focus:ring-2 focus:ring-blue-400 bg-white text-gray-600">
            <option value="">类型：全部</option>
            {(Object.entries(TYPE_MAP) as [WoType, { label: string }][]).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>

          <select value={priorityF} onChange={e => setPriorityF(e.target.value as Priority | '')}
            className="text-xs border border-gray-200 rounded-xl px-2.5 py-1.5 outline-none focus:ring-2 focus:ring-blue-400 bg-white text-gray-600">
            <option value="">优先级：全部</option>
            <option value="ROUTINE">常规</option>
            <option value="URGENT">加急</option>
          </select>

          <select value={slaF} onChange={e => setSlaF(e.target.value as typeof slaF)}
            className="text-xs border border-gray-200 rounded-xl px-2.5 py-1.5 outline-none focus:ring-2 focus:ring-blue-400 bg-white text-gray-600">
            <option value="all">SLA：全部</option>
            <option value="soon">即将超时（2h内）</option>
            <option value="overdue">已超时</option>
          </select>

          <select value={evidenceF} onChange={e => setEvidenceF(e.target.value as typeof evidenceF)}
            className="text-xs border border-gray-200 rounded-xl px-2.5 py-1.5 outline-none focus:ring-2 focus:ring-blue-400 bg-white text-gray-600">
            <option value="all">证据：全部</option>
            <option value="low">&lt;50%</option>
            <option value="mid">50-99%</option>
            <option value="full">完整</option>
          </select>

          {(search || statusF || typeF || priorityF || slaF !== 'all' || evidenceF !== 'all' || timeRange !== 'all') && (
            <button onClick={() => { setSearch(''); setStatusF(''); setTypeF(''); setPriorityF(''); setSlaF('all'); setEvidenceF('all'); setTimeRange('all'); }}
              className="text-xs text-gray-400 hover:text-red-500 flex items-center gap-1 ml-1">
              <X className="w-3.5 h-3.5" /> 重置
            </button>
          )}

          <span className="ml-auto text-xs text-gray-400">共 {filtered.length} 条</span>
        </div>
      </div>

      {/* ── Batch action bar ── */}
      {checked.size > 0 && (
        <div className="bg-blue-50 border border-blue-100 rounded-2xl px-4 py-3 flex items-center gap-3">
          <CheckSquare className="w-4 h-4 text-blue-600" />
          <span className="text-xs font-bold text-blue-700">已选 {checked.size} 条</span>
          <div className="flex gap-2 ml-auto">
            <button onClick={handleBatchAssign}
              className="text-xs font-bold px-3 py-1.5 bg-amber-500 text-white rounded-xl hover:bg-amber-600">
              批量派单
            </button>
            <button onClick={handleBatchReschedule}
              className="text-xs font-bold px-3 py-1.5 bg-purple-600 text-white rounded-xl hover:bg-purple-700">
              批量改期
            </button>
            <button onClick={handleBatchClose}
              className="text-xs font-bold px-3 py-1.5 bg-gray-600 text-white rounded-xl hover:bg-gray-700">
              批量关闭
            </button>
            <button onClick={() => setChecked(new Set())}
              className="text-xs font-bold px-3 py-1.5 bg-white text-gray-500 rounded-xl border border-gray-200 hover:bg-gray-50">
              取消选择
            </button>
          </div>
        </div>
      )}

      {/* ── Table ── */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-40 text-sm text-gray-300 gap-2">
            <ClipboardList className="w-8 h-8" />
            <span>暂无匹配工单</span>
          </div>
        ) : (
          <table className="w-full text-sm min-w-[900px]">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50 text-left">
                <th className="px-4 py-3 w-8">
                  <input type="checkbox" checked={allVisibleChecked}
                    onChange={() => toggleAll(filtered)} className="rounded" />
                </th>
                {['工单ID', '类型', '居民', '执行人', '优先级', '状态', 'SLA', '证据完整度', '创建时间', '操作'].map(h => (
                  <th key={h} className="px-3 py-3 text-xs font-black text-gray-500 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map(w => {
                const sla = slaInfo(w.slaDeadline);
                return (
                  <tr key={w.woId}
                    onClick={() => setSelected(w)}
                    className={`border-b border-gray-50 hover:bg-blue-50/30 cursor-pointer transition-colors
                      ${w.priority === 'URGENT' ? 'border-l-2 border-l-red-400' : ''}`}>

                    <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                      <input type="checkbox" checked={checked.has(w.woId)}
                        onChange={() => {}} onClick={e => toggleCheck(w.woId, e)} className="rounded" />
                    </td>

                    <td className="px-3 py-3">
                      <button onClick={e => { e.stopPropagation(); setSelected(w); }}
                        className="font-mono text-xs text-blue-600 hover:underline">{w.woId}</button>
                    </td>

                    <td className="px-3 py-3">
                      <span className={`text-xs font-bold px-2 py-1 rounded-lg whitespace-nowrap ${TYPE_MAP[w.woType].color}`}>
                        {TYPE_MAP[w.woType].label}
                      </span>
                    </td>

                    <td className="px-3 py-3">
                      <div className="font-bold text-gray-900 text-xs whitespace-nowrap">{w.residentName}</div>
                      <div className="text-[11px] text-gray-400">{w.residentId}</div>
                    </td>

                    <td className="px-3 py-3">
                      <div className="text-xs font-bold text-gray-700 whitespace-nowrap">{w.doctorName}</div>
                      <div className="text-[11px] text-gray-400">{w.teamName}</div>
                    </td>

                    <td className="px-3 py-3">
                      {w.priority === 'URGENT'
                        ? <span className="text-xs font-black text-red-600 bg-red-50 px-2 py-0.5 rounded-lg flex items-center gap-0.5 w-fit">
                            <Zap className="w-3 h-3" /> 加急
                          </span>
                        : <span className="text-xs text-gray-400">常规</span>}
                    </td>

                    <td className="px-3 py-3">
                      <span className={`text-xs font-bold px-2 py-1 rounded-lg whitespace-nowrap ${STATUS_MAP[w.status].color}`}>
                        {STATUS_MAP[w.status].label}
                      </span>
                    </td>

                    <td className="px-3 py-3">
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-lg flex items-center gap-1 w-fit whitespace-nowrap ${sla.color}`}>
                        {sla.icon} {sla.label}
                      </span>
                    </td>

                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1.5 min-w-[80px]">
                        <div className="flex-1 bg-gray-100 rounded-full h-1.5">
                          <div className={`h-1.5 rounded-full ${evidenceColor(w.evidenceComplete)}`}
                            style={{ width: `${w.evidenceComplete}%` }} />
                        </div>
                        <span className={`text-[11px] font-bold whitespace-nowrap
                          ${w.evidenceComplete === 100 ? 'text-emerald-600' : w.evidenceComplete >= 50 ? 'text-orange-500' : 'text-red-500'}`}>
                          {w.evidenceComplete}%
                        </span>
                      </div>
                    </td>

                    <td className="px-3 py-3 text-[11px] text-gray-400 whitespace-nowrap">{w.createdAt}</td>

                    {/* Dynamic action buttons */}
                    <td className="px-3 py-3" onClick={e => e.stopPropagation()}>
                      <div className="flex items-center gap-1 flex-nowrap">
                        {w.status === 'PENDING_ACCEPT' && (
                          <>
                            <button onClick={() => { setSelected(w); }}
                              className="text-[11px] px-2 py-1 bg-blue-50 text-blue-600 rounded-lg font-bold hover:bg-blue-100 whitespace-nowrap">
                              派单
                            </button>
                            <button onClick={() => { setSelected(w); addToast('请在详情中改期', 'info'); }}
                              className="text-[11px] px-2 py-1 bg-purple-50 text-purple-600 rounded-lg font-bold hover:bg-purple-100 whitespace-nowrap">
                              改期
                            </button>
                            <button onClick={() => { setList(prev => prev.map(o => o.woId === w.woId ? { ...o, status: 'CLOSED' as WoStatus } : o)); addToast('工单已关闭', 'info'); }}
                              className="text-[11px] px-2 py-1 bg-gray-100 text-gray-500 rounded-lg font-bold hover:bg-gray-200">
                              关闭
                            </button>
                          </>
                        )}
                        {w.status === 'IN_PROGRESS' && (
                          <>
                            <button onClick={() => { setSelected(w); addToast('请在详情中改期', 'info'); }}
                              className="text-[11px] px-2 py-1 bg-purple-50 text-purple-600 rounded-lg font-bold hover:bg-purple-100 whitespace-nowrap">
                              改期
                            </button>
                            <button onClick={() => addToast('已发送催办通知', 'info')}
                              className="text-[11px] px-2 py-1 bg-amber-50 text-amber-600 rounded-lg font-bold hover:bg-amber-100">
                              催办
                            </button>
                            <button onClick={() => addToast('已发送补证提醒', 'info')}
                              className="text-[11px] px-2 py-1 bg-orange-50 text-orange-600 rounded-lg font-bold hover:bg-orange-100 whitespace-nowrap">
                              补证
                            </button>
                          </>
                        )}
                        {w.status === 'PENDING_QC' && (
                          <>
                            <button onClick={() => { setList(prev => prev.map(o => o.woId === w.woId ? { ...o, status: 'DONE' as WoStatus } : o)); addToast('质控通过', 'success'); }}
                              className="text-[11px] px-2 py-1 bg-emerald-50 text-emerald-600 rounded-lg font-bold hover:bg-emerald-100 whitespace-nowrap">
                              质控通过
                            </button>
                            <button onClick={() => setSelected(w)}
                              className="text-[11px] px-2 py-1 bg-red-50 text-red-600 rounded-lg font-bold hover:bg-red-100">
                              驳回
                            </button>
                          </>
                        )}
                        <button onClick={() => setSelected(w)}
                          className="text-[11px] px-2 py-1 bg-gray-50 text-gray-600 rounded-lg font-bold hover:bg-gray-100">
                          <Eye className="w-3 h-3 inline" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Detail Drawer ── */}
      {selected && (
        <DetailDrawer
          wo={selected}
          onClose={() => setSelected(null)}
          onUpdate={handleUpdate}
          onToast={addToast}
        />
      )}

      {/* ── Create Modal ── */}
      {showCreate && (
        <CreateModal
          onClose={() => setShowCreate(false)}
          onSubmit={handleCreate}
        />
      )}
    </div>
  );
};

export default MedWorkOrders;
