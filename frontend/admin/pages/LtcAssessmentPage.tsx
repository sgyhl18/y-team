import React, { useState, useEffect, useRef } from 'react';
import {
  CheckCircle, Clock, AlertCircle, X, MapPin, Settings,
  FileText, BarChart2, ShieldCheck, User2, Phone, Camera,
  Search, Bell, AlertTriangle, Lock, Info, ClipboardCheck
} from 'lucide-react';
import type { AdminPage } from '../App';
import { getLtcAssessmentsPage, LtcAssessmentItem } from '../api';
import Pagination from '../components/Pagination';
import { EMPTY_MESSAGES, ErrorView, LoadingView, EmptyView } from '../../shared/StateViews';

// ─── Types ────────────────────────────────────────────────────────────────────

type TaskStatus = '待接受' | '已预约' | '已完成待审' | '已审核';
type SlaStatus = 'ok' | 'warn' | 'overdue';
type QcStatus = 'pending' | 'passed' | 'rejected' | 'needs_supplement';

interface AdlBreakdownItem {
  id: string;
  label: string;
  score: number;
  maxScore: number;
  desc: string;
}

interface CogBreakdownItem {
  id: string;
  label: string;
  score: number;
}

interface AssessmentResult {
  taskId?: string;
  applicantName?: string;
  assignedDoctor?: string;
  personaKey?: string;
  submittedAt?: string;
  gpsCoords?: string;
  gpsAddress?: string;
  gpsDistanceOk?: boolean;
  gpsTime?: string;
  photoCount?: number;
  assessDuration?: number;
  doctorNote?: string;
  adlTotal: number;
  adlBreakdown?: AdlBreakdownItem[];
  cogTotal?: number;
  cogBreakdown?: CogBreakdownItem[];
  disabilityLevel?: string;
  careLevel?: string;
  summary?: string;
}

interface AssessmentTask {
  id: string;
  appRef: string;
  clientName: string;
  clientGender: string;
  clientAge: number;
  clientAddress?: string;
  clientDisability?: string;
  clientDiseases?: string[];
  doctor: string;
  doctorTitle?: string;
  doctorOrg?: string;
  doctorCert?: string;
  doctorMonthlyCount?: number;
  doctorCompletionRate?: string;
  doctorSatisfaction?: string;
  dispatchTime: string;
  serviceWindow: string;
  deadline: string;
  status: TaskStatus;
  slaHours: number;
  slaStatus: SlaStatus;
  hasReport: boolean;
  gpsLat: string;
  gpsLng: string;
  gpsAccuracy: string;
  gpsCheckedIn: boolean;
  gpsAddress?: string;
  gpsDistanceOk?: boolean;
  photoCount: number;
  summary: string;
  assessmentResult?: AssessmentResult;
  qcStatus: QcStatus;
  qcRejectReasons?: string[];
  qcNote?: string;
  qcOperator?: string;
  qcTime?: string;
}

interface Props {
  onNavigate?: (page: AdminPage) => void;
}

// ─── Mock Data ────────────────────────────────────────────────────────────────

const MOCK_TASKS: AssessmentTask[] = [
  // ── 待接受 × 2 ──────────────────────────────────────────────────────────
  {
    id: 'TASK-2024-0892',
    appRef: 'APP-2024-0892',
    clientName: '王建国',
    clientGender: '男',
    clientAge: 75,
    clientAddress: '杨浦区控江路388号',
    clientDisability: '脑卒中后遗症，左侧肢体偏瘫，行动受限',
    clientDiseases: ['高血压', '脑卒中'],
    doctor: '张建国',
    doctorTitle: '主治医师',
    doctorOrg: 'XX社区卫生服务中心·杨浦区',
    doctorCert: '长护险评估师认证（有效期2025-12）',
    doctorMonthlyCount: 14,
    doctorCompletionRate: '96%',
    doctorSatisfaction: '4.8/5',
    dispatchTime: '2024-03-01 10:30',
    serviceWindow: '03/05 09:00-11:00',
    deadline: '明天 18:00',
    status: '待接受',
    slaHours: 3,
    slaStatus: 'warn',
    hasReport: false,
    gpsLat: '', gpsLng: '', gpsAccuracy: '',
    gpsCheckedIn: false,
    photoCount: 0,
    summary: '',
    qcStatus: 'pending',
  },
  {
    id: 'TASK-2024-0893',
    appRef: 'APP-2024-0893',
    clientName: '李秀英',
    clientGender: '女',
    clientAge: 82,
    clientAddress: '杨浦区延吉路56号',
    clientDisability: '股骨颈骨折术后，长期卧床，生活不能自理',
    clientDiseases: ['骨质疏松', '高血压', '冠心病'],
    doctor: '李文博',
    doctorTitle: '评估师',
    doctorOrg: 'XX医疗评估机构·杨浦区',
    doctorCert: '长护险评估师认证（有效期2026-06）',
    doctorMonthlyCount: 8,
    doctorCompletionRate: '98%',
    doctorSatisfaction: '4.9/5',
    dispatchTime: '2024-03-01 11:00',
    serviceWindow: '03/06 10:00-12:00',
    deadline: '已超时 2小时',
    status: '待接受',
    slaHours: -2,
    slaStatus: 'overdue',
    hasReport: false,
    gpsLat: '', gpsLng: '', gpsAccuracy: '',
    gpsCheckedIn: false,
    photoCount: 0,
    summary: '',
    qcStatus: 'pending',
  },
  // ── 已预约 × 2 ──────────────────────────────────────────────────────────
  {
    id: 'TASK-2024-0885',
    appRef: 'APP-2024-0885',
    clientName: '周丽华',
    clientGender: '女',
    clientAge: 79,
    clientAddress: '杨浦区国权路102号',
    clientDisability: '帕金森病晚期，震颤明显，步态不稳',
    clientDiseases: ['帕金森病', '2型糖尿病'],
    doctor: '张建国',
    doctorTitle: '主治医师',
    doctorOrg: 'XX社区卫生服务中心·杨浦区',
    doctorCert: '长护险评估师认证（有效期2025-12）',
    doctorMonthlyCount: 14,
    doctorCompletionRate: '96%',
    doctorSatisfaction: '4.8/5',
    dispatchTime: '2024-02-26 09:00',
    serviceWindow: '03/02 14:00-16:00',
    deadline: '03/02 14:00',
    status: '已预约',
    slaHours: 18,
    slaStatus: 'ok',
    hasReport: false,
    gpsLat: '', gpsLng: '', gpsAccuracy: '',
    gpsCheckedIn: false,
    photoCount: 0,
    summary: '',
    qcStatus: 'pending',
  },
  {
    id: 'TASK-2024-0882',
    appRef: 'APP-2024-0882',
    clientName: '赵四病',
    clientGender: '男',
    clientAge: 68,
    clientAddress: '杨浦区长阳路500号',
    clientDisability: '双下肢静脉血栓形成术后，行走困难，需辅助器具',
    clientDiseases: ['深静脉血栓', '高血压', '2型糖尿病'],
    doctor: '王志远',
    doctorTitle: '评估师',
    doctorOrg: 'XX养老评估中心·杨浦区',
    doctorCert: '长护险评估师认证（有效期2026-03）',
    doctorMonthlyCount: 18,
    doctorCompletionRate: '91%',
    doctorSatisfaction: '4.6/5',
    dispatchTime: '2024-02-27 09:00',
    serviceWindow: '03/03 10:00-12:00',
    deadline: '03/03 10:00',
    status: '已预约',
    slaHours: 26,
    slaStatus: 'ok',
    hasReport: false,
    gpsLat: '', gpsLng: '', gpsAccuracy: '',
    gpsCheckedIn: false,
    photoCount: 0,
    summary: '',
    qcStatus: 'pending',
  },
  // ── 已完成待审 × 2（一正常、一GPS异常可驳回）──────────────────────────
  {
    id: 'TASK-2024-0876',
    appRef: 'APP-2024-0876',
    clientName: '陈大伟',
    clientGender: '男',
    clientAge: 73,
    clientAddress: '杨浦区控江路166号',
    clientDisability: '慢性阻塞性肺疾病合并呼吸衰竭，活动后明显气促，日常活动严重受限',
    clientDiseases: ['COPD', '呼吸衰竭', '高血压'],
    doctor: '王志远',
    doctorTitle: '评估师',
    doctorOrg: 'XX养老评估中心·杨浦区',
    doctorCert: '长护险评估师认证（有效期2026-03）',
    doctorMonthlyCount: 18,
    doctorCompletionRate: '91%',
    doctorSatisfaction: '4.6/5',
    dispatchTime: '2024-02-21 14:00',
    serviceWindow: '02/28 10:00-12:00',
    deadline: '已完成',
    status: '已完成待审',
    slaHours: 99,
    slaStatus: 'ok',
    hasReport: true,
    gpsLat: '31.2742',
    gpsLng: '121.5107',
    gpsAccuracy: '12m',
    gpsCheckedIn: true,
    gpsAddress: '杨浦区控江路166号',
    gpsDistanceOk: true,
    photoCount: 3,
    summary: '患者长期卧床，意识清醒，配合度良好。生活自理能力严重受损，需全程辅助。认知状态评估显示轻度障碍，建议居家照护模式，重点关注压疮预防和跌倒风险管控。',
    assessmentResult: {
      taskId: 'TASK-2024-0876',
      applicantName: '陈大伟',
      assignedDoctor: '王志远',
      submittedAt: '2024-02-28T11:42:00.000Z',
      gpsCoords: '31.2742, 121.5107',
      gpsAddress: '杨浦区控江路166号',
      gpsDistanceOk: true,
      gpsTime: '2024/2/28 09:58:22',
      photoCount: 3,
      assessDuration: 45,
      doctorNote: '患者配合度良好，家属全程在场协助说明。居住环境基本整洁，无障碍设施不足，存在跌倒隐患。',
      adlTotal: 22,
      adlBreakdown: [
        { id: 'eating',   label: '进食',     score: 5,  maxScore: 15, desc: '需大量帮助' },
        { id: 'grooming', label: '修饰',     score: 0,  maxScore: 5,  desc: '需要帮助' },
        { id: 'bathing',  label: '洗澡',     score: 0,  maxScore: 5,  desc: '需要帮助' },
        { id: 'dressing', label: '穿衣',     score: 5,  maxScore: 10, desc: '需部分帮助' },
        { id: 'bowel',    label: '大便控制', score: 5,  maxScore: 10, desc: '偶有失禁' },
        { id: 'bladder',  label: '小便控制', score: 0,  maxScore: 10, desc: '完全失禁' },
        { id: 'toilet',   label: '如厕',     score: 0,  maxScore: 10, desc: '完全依赖' },
        { id: 'transfer', label: '床椅转移', score: 5,  maxScore: 15, desc: '需大量帮助' },
        { id: 'mobility', label: '平地行走', score: 0,  maxScore: 15, desc: '完全依赖' },
        { id: 'stairs',   label: '上下楼梯', score: 2,  maxScore: 10, desc: '需帮助' },
      ],
      cogTotal: 3,
      cogBreakdown: [
        { id: 'orientation', label: '时间/地点定向', score: 1 },
        { id: 'memory',      label: '近期记忆',     score: 1 },
        { id: 'execution',   label: '执行指令能力', score: 1 },
      ],
      disabilityLevel: '中度失能',
      careLevel: '二级护理',
      summary: '王志远上门评估完成（GPS：31.2742, 121.5107）。ADL总分22/100，认知评分3/6。评估结论：中度失能。建议护理等级：二级护理。',
    },
    qcStatus: 'pending',
  },
  {
    id: 'TASK-2024-0871',
    appRef: 'APP-2024-0871',
    clientName: '张美玲',
    clientGender: '女',
    clientAge: 77,
    clientAddress: '杨浦区隆昌路210号',
    clientDisability: '脑梗死后遗症，右侧肢体偏瘫，言语功能受损',
    clientDiseases: ['脑梗死', '高血压', '心房颤动'],
    doctor: '李文博',
    doctorTitle: '评估师',
    doctorOrg: 'XX医疗评估机构·杨浦区',
    doctorCert: '长护险评估师认证（有效期2026-06）',
    doctorMonthlyCount: 8,
    doctorCompletionRate: '98%',
    doctorSatisfaction: '4.9/5',
    dispatchTime: '2024-02-20 10:00',
    serviceWindow: '02/25 09:00-11:00',
    deadline: '已完成',
    status: '已完成待审',
    slaHours: 99,
    slaStatus: 'ok',
    hasReport: true,
    gpsLat: '31.2650',
    gpsLng: '121.5320',
    gpsAccuracy: '85m',
    gpsCheckedIn: true,
    gpsAddress: '杨浦区平凉路（偏移约750m）',
    gpsDistanceOk: false,           // ← GPS偏移过大，质控应驳回
    photoCount: 1,                   // ← 照片不足（要求≥2）
    summary: '患者右侧肢体活动受限，言语沟通困难，评估依赖家属协助翻译。',
    assessmentResult: {
      taskId: 'TASK-2024-0871',
      applicantName: '张美玲',
      assignedDoctor: '李文博',
      submittedAt: '2024-02-25T10:55:00.000Z',
      gpsCoords: '31.2650, 121.5320',
      gpsAddress: '杨浦区平凉路（偏移约750m）',
      gpsDistanceOk: false,
      gpsTime: '2024/2/25 09:03:11',
      photoCount: 1,
      assessDuration: 38,
      doctorNote: '评估期间患者情绪不稳定，部分项目无法完成标准测试，根据观察与家属描述综合评分。',
      adlTotal: 35,
      adlBreakdown: [
        { id: 'eating',   label: '进食',     score: 10, maxScore: 15, desc: '需少量帮助' },
        { id: 'grooming', label: '修饰',     score: 0,  maxScore: 5,  desc: '需要帮助' },
        { id: 'bathing',  label: '洗澡',     score: 0,  maxScore: 5,  desc: '需要帮助' },
        { id: 'dressing', label: '穿衣',     score: 5,  maxScore: 10, desc: '需部分帮助' },
        { id: 'bowel',    label: '大便控制', score: 5,  maxScore: 10, desc: '偶有失禁' },
        { id: 'bladder',  label: '小便控制', score: 5,  maxScore: 10, desc: '偶有失禁' },
        { id: 'toilet',   label: '如厕',     score: 5,  maxScore: 10, desc: '需帮助' },
        { id: 'transfer', label: '床椅转移', score: 5,  maxScore: 15, desc: '需大量帮助' },
        { id: 'mobility', label: '平地行走', score: 0,  maxScore: 15, desc: '完全依赖' },
        { id: 'stairs',   label: '上下楼梯', score: 0,  maxScore: 10, desc: '无法完成' },
      ],
      cogTotal: 4,
      cogBreakdown: [
        { id: 'orientation', label: '时间/地点定向', score: 2 },
        { id: 'memory',      label: '近期记忆',     score: 1 },
        { id: 'execution',   label: '执行指令能力', score: 1 },
      ],
      disabilityLevel: '轻度失能',
      careLevel: '一级护理',
      summary: '李文博上门评估完成。ADL总分35/100，认知评分4/6。评估结论：轻度失能。建议护理等级：一级护理。',
    },
    qcStatus: 'pending',
  },
  // ── 已审核 × 3（通过、驳回补充后重审通过、已驳回）──────────────────────
  {
    id: 'TASK-2024-0855',
    appRef: 'APP-2024-0855',
    clientName: '刘明珠',
    clientGender: '女',
    clientAge: 85,
    clientAddress: '杨浦区延吉路88号',
    clientDisability: '阿尔茨海默症中期，认知障碍明显，合并高龄衰弱综合征',
    clientDiseases: ['阿尔茨海默症', '高血压', '骨质疏松'],
    doctor: '李文博',
    doctorTitle: '评估师',
    doctorOrg: 'XX医疗评估机构·杨浦区',
    doctorCert: '长护险评估师认证（有效期2026-06）',
    doctorMonthlyCount: 8,
    doctorCompletionRate: '98%',
    doctorSatisfaction: '4.9/5',
    dispatchTime: '2024-02-11 09:00',
    serviceWindow: '02/15 09:00-11:00',
    deadline: '已完成',
    status: '已审核',
    slaHours: 99,
    slaStatus: 'ok',
    hasReport: true,
    gpsLat: '31.2801',
    gpsLng: '121.5203',
    gpsAccuracy: '8m',
    gpsCheckedIn: true,
    gpsAddress: '杨浦区延吉路88号',
    gpsDistanceOk: true,
    photoCount: 4,
    summary: '高龄患者，多病共存。失能程度评估为重度，建议居家照护加强型服务。',
    assessmentResult: {
      taskId: 'TASK-2024-0855',
      applicantName: '刘明珠',
      assignedDoctor: '李文博',
      submittedAt: '2024-02-15T10:38:00.000Z',
      gpsCoords: '31.2801, 121.5203',
      gpsAddress: '杨浦区延吉路88号',
      gpsDistanceOk: true,
      gpsTime: '2024/2/15 09:12:05',
      photoCount: 4,
      assessDuration: 52,
      doctorNote: '患者无法配合部分评估项目，根据家属描述及观察综合判断。居住环境存在安全隐患，地面湿滑，缺乏扶手设施。',
      adlTotal: 8,
      adlBreakdown: [
        { id: 'eating',   label: '进食',     score: 5,  maxScore: 15, desc: '需大量帮助' },
        { id: 'grooming', label: '修饰',     score: 0,  maxScore: 5,  desc: '需要帮助' },
        { id: 'bathing',  label: '洗澡',     score: 0,  maxScore: 5,  desc: '需要帮助' },
        { id: 'dressing', label: '穿衣',     score: 0,  maxScore: 10, desc: '完全依赖' },
        { id: 'bowel',    label: '大便控制', score: 0,  maxScore: 10, desc: '完全失禁' },
        { id: 'bladder',  label: '小便控制', score: 0,  maxScore: 10, desc: '完全失禁' },
        { id: 'toilet',   label: '如厕',     score: 0,  maxScore: 10, desc: '完全依赖' },
        { id: 'transfer', label: '床椅转移', score: 3,  maxScore: 15, desc: '需大量帮助' },
        { id: 'mobility', label: '平地行走', score: 0,  maxScore: 15, desc: '完全依赖' },
        { id: 'stairs',   label: '上下楼梯', score: 0,  maxScore: 10, desc: '无法完成' },
      ],
      cogTotal: 1,
      cogBreakdown: [
        { id: 'orientation', label: '时间/地点定向', score: 0 },
        { id: 'memory',      label: '近期记忆',     score: 1 },
        { id: 'execution',   label: '执行指令能力', score: 0 },
      ],
      disabilityLevel: '重度失能',
      careLevel: '三级护理',
      summary: '李文博上门评估完成。ADL总分8/100，认知评分1/6。评估结论：重度失能。建议护理等级：三级护理。',
    },
    qcStatus: 'passed',
    qcOperator: '李主任',
    qcNote: '评估材料完整，GPS核验通过，ADL评分与病情描述吻合，照片存档4张。待遇已激活。',
    qcTime: '2024-02-16 14:22',
  },
  {
    id: 'TASK-2024-0841',
    appRef: 'APP-2024-0841',
    clientName: '孙大明',
    clientGender: '男',
    clientAge: 71,
    clientAddress: '杨浦区定海路33号',
    clientDisability: '脊髓损伤截瘫，下肢完全失去功能，长期轮椅代步',
    clientDiseases: ['脊髓损伤', '神经源性膀胱', '压疮'],
    doctor: '张建国',
    doctorTitle: '主治医师',
    doctorOrg: 'XX社区卫生服务中心·杨浦区',
    doctorCert: '长护险评估师认证（有效期2025-12）',
    doctorMonthlyCount: 14,
    doctorCompletionRate: '96%',
    doctorSatisfaction: '4.8/5',
    dispatchTime: '2024-02-05 08:00',
    serviceWindow: '02/09 10:00-12:00',
    deadline: '已完成',
    status: '已审核',
    slaHours: 99,
    slaStatus: 'ok',
    hasReport: true,
    gpsLat: '31.2715',
    gpsLng: '121.5088',
    gpsAccuracy: '6m',
    gpsCheckedIn: true,
    gpsAddress: '杨浦区定海路33号',
    gpsDistanceOk: true,
    photoCount: 5,
    summary: '截瘫患者，下肢完全失去功能，ADL评分极低，压疮风险极高，需重点护理。',
    assessmentResult: {
      taskId: 'TASK-2024-0841',
      applicantName: '孙大明',
      assignedDoctor: '张建国',
      submittedAt: '2024-02-09T11:20:00.000Z',
      gpsCoords: '31.2715, 121.5088',
      gpsAddress: '杨浦区定海路33号',
      gpsDistanceOk: true,
      gpsTime: '2024/2/9 10:05:38',
      photoCount: 5,
      assessDuration: 60,
      doctorNote: '患者截瘫完全，精神状态良好，主动配合评估。家属照护意愿强烈，但照护技能不足。现有压疮1处（骶尾部Ⅱ期），需专业护理干预。',
      adlTotal: 5,
      adlBreakdown: [
        { id: 'eating',   label: '进食',     score: 5,  maxScore: 15, desc: '可自行完成' },
        { id: 'grooming', label: '修饰',     score: 0,  maxScore: 5,  desc: '需要帮助' },
        { id: 'bathing',  label: '洗澡',     score: 0,  maxScore: 5,  desc: '完全依赖' },
        { id: 'dressing', label: '穿衣',     score: 0,  maxScore: 10, desc: '完全依赖' },
        { id: 'bowel',    label: '大便控制', score: 0,  maxScore: 10, desc: '完全失禁' },
        { id: 'bladder',  label: '小便控制', score: 0,  maxScore: 10, desc: '完全失禁' },
        { id: 'toilet',   label: '如厕',     score: 0,  maxScore: 10, desc: '完全依赖' },
        { id: 'transfer', label: '床椅转移', score: 0,  maxScore: 15, desc: '完全依赖' },
        { id: 'mobility', label: '平地行走', score: 0,  maxScore: 15, desc: '完全依赖' },
        { id: 'stairs',   label: '上下楼梯', score: 0,  maxScore: 10, desc: '无法完成' },
      ],
      cogTotal: 6,
      cogBreakdown: [
        { id: 'orientation', label: '时间/地点定向', score: 2 },
        { id: 'memory',      label: '近期记忆',     score: 2 },
        { id: 'execution',   label: '执行指令能力', score: 2 },
      ],
      disabilityLevel: '重度失能',
      careLevel: '三级护理',
      summary: '张建国上门评估完成。ADL总分5/100，认知评分6/6（认知正常）。评估结论：重度失能。建议护理等级：三级护理，重点压疮管理。',
    },
    qcStatus: 'passed',
    qcOperator: '李主任',
    qcNote: '材料齐全，GPS与照片核验均通过，ADL评分与截瘫诊断相符，认知正常。待遇已激活。',
    qcTime: '2024-02-10 09:45',
  },
  {
    id: 'TASK-2024-0838',
    appRef: 'APP-2024-0838',
    clientName: '吴凤英',
    clientGender: '女',
    clientAge: 80,
    clientAddress: '杨浦区宁国路77号',
    clientDisability: '老年性黄斑变性致视力严重受损，合并膝关节退行性病变',
    clientDiseases: ['黄斑变性', '膝关节炎', '高血压'],
    doctor: '王志远',
    doctorTitle: '评估师',
    doctorOrg: 'XX养老评估中心·杨浦区',
    doctorCert: '长护险评估师认证（有效期2026-03）',
    doctorMonthlyCount: 18,
    doctorCompletionRate: '91%',
    doctorSatisfaction: '4.6/5',
    dispatchTime: '2024-02-01 09:00',
    serviceWindow: '02/06 14:00-16:00',
    deadline: '已驳回',
    status: '已审核',
    slaHours: 99,
    slaStatus: 'ok',
    hasReport: true,
    gpsLat: '31.2688',
    gpsLng: '121.5250',
    gpsAccuracy: '120m',
    gpsCheckedIn: true,
    gpsAddress: '杨浦区宁国路（偏移约900m）',
    gpsDistanceOk: false,
    photoCount: 0,
    summary: '视力严重受损患者，行走需辅助，评估结果存疑。',
    assessmentResult: {
      taskId: 'TASK-2024-0838',
      applicantName: '吴凤英',
      assignedDoctor: '王志远',
      submittedAt: '2024-02-06T15:30:00.000Z',
      gpsCoords: '31.2688, 121.5250',
      gpsAddress: '杨浦区宁国路（偏移约900m）',
      gpsDistanceOk: false,
      gpsTime: '2024/2/6 14:02:09',
      photoCount: 0,
      assessDuration: 22,
      doctorNote: '评估时间较短，未拍摄现场照片，GPS打卡偏差较大。',
      adlTotal: 55,
      adlBreakdown: [
        { id: 'eating',   label: '进食',     score: 15, maxScore: 15, desc: '完全独立' },
        { id: 'grooming', label: '修饰',     score: 5,  maxScore: 5,  desc: '完全独立' },
        { id: 'bathing',  label: '洗澡',     score: 0,  maxScore: 5,  desc: '需要帮助' },
        { id: 'dressing', label: '穿衣',     score: 5,  maxScore: 10, desc: '需部分帮助' },
        { id: 'bowel',    label: '大便控制', score: 10, maxScore: 10, desc: '完全控制' },
        { id: 'bladder',  label: '小便控制', score: 10, maxScore: 10, desc: '完全控制' },
        { id: 'toilet',   label: '如厕',     score: 5,  maxScore: 10, desc: '需帮助' },
        { id: 'transfer', label: '床椅转移', score: 5,  maxScore: 15, desc: '需大量帮助' },
        { id: 'mobility', label: '平地行走', score: 0,  maxScore: 15, desc: '完全依赖' },
        { id: 'stairs',   label: '上下楼梯', score: 0,  maxScore: 10, desc: '无法完成' },
      ],
      cogTotal: 5,
      cogBreakdown: [
        { id: 'orientation', label: '时间/地点定向', score: 2 },
        { id: 'memory',      label: '近期记忆',     score: 2 },
        { id: 'execution',   label: '执行指令能力', score: 1 },
      ],
      disabilityLevel: '轻度失能',
      careLevel: '一级护理',
      summary: '王志远上门评估完成。ADL总分55/100，认知评分5/6。评估结论：轻度失能。',
    },
    qcStatus: 'rejected',
    qcRejectReasons: ['GPS位置偏移超标（>500m）', '未上传现场照片', '评估时长不足（22分钟<30分钟下限）'],
    qcOperator: '李主任',
    qcNote: 'GPS打卡坐标偏离申请地址约900m，无上门照片佐证，评估时长仅22分钟明显不足，三项硬性质控未通过，退回重新上门评估。',
    qcTime: '2024-02-07 11:08',
  },
];

// ─── Status Config ──────────────────────────────────────────────────────────

const STATUS_CFG: Record<TaskStatus, { cls: string; border: string; dot: string }> = {
  '待接受':   { cls: 'bg-amber-100 text-amber-700',  border: 'border-l-amber-400',  dot: 'bg-amber-400' },
  '已预约':   { cls: 'bg-blue-100 text-blue-700',    border: 'border-l-blue-400',   dot: 'bg-blue-400' },
  '已完成待审': { cls: 'bg-indigo-100 text-indigo-700', border: 'border-l-indigo-400', dot: 'bg-indigo-400' },
  '已审核':   { cls: 'bg-green-100 text-green-700',  border: 'border-l-green-400',  dot: 'bg-green-400' },
};

const TAB_FILTER_DEFS: { label: string; status: TaskStatus | 'all' }[] = [
  { label: '全部',     status: 'all' },
  { label: '待接受',   status: '待接受' },
  { label: '已预约',   status: '已预约' },
  { label: '已完成待审', status: '已完成待审' },
  { label: '已审核',   status: '已审核' },
];

const RISK_LEVEL: Record<string, { cls: string; dot: string }> = {
  '红色': { cls: 'bg-red-100 text-red-700',    dot: 'bg-red-500' },
  '黄色': { cls: 'bg-amber-100 text-amber-700', dot: 'bg-amber-500' },
  '绿色': { cls: 'bg-green-100 text-green-700', dot: 'bg-green-500' },
};

// ─── Generation Steps ────────────────────────────────────────────────────────

const getGenSteps = (task: AssessmentTask | null) => {
  const level = task?.assessmentResult?.disabilityLevel ?? '失能等级待定';
  const careLevel = task?.assessmentResult?.careLevel ?? '护理等级待定';
  return [
    `读取评估结果（${level}，风险档案）`,
    `匹配基础方案模板 BASE_HOME_${careLevel.replace('护理', '')}...`,
    '叠加风险附加规则...',
    '角色配比计算...',
    '约束校验...',
  ];
};

// ─── Component ────────────────────────────────────────────────────────────────

const LtcAssessmentPage: React.FC<Props> = ({ onNavigate }) => {
  const [tabFilter, setTabFilter] = useState<TaskStatus | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string>('');
  const [tasks, setTasks] = useState<AssessmentTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [approvedIds, setApprovedIds] = useState<Set<string>>(new Set());
  const [generatingIds, setGeneratingIds] = useState<Set<string>>(new Set());
  const [genStepMap, setGenStepMap] = useState<Record<string, number>>({});
  const [rejectModal, setRejectModal] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const [detailTab, setDetailTab] = useState<'info' | 'report' | 'qc'>('info');
  const [qcAction, setQcAction] = useState<'pass' | 'reject' | 'supplement' | null>(null);
  const [qcChecks, setQcChecks] = useState({ gps: false, photo: false, adl: false, cog: false });
  const [qcRejectReasons, setQcRejectReasons] = useState<string[]>([]);
  const [qcNote, setQcNote] = useState('');
  const [qcPhotoModal, setQcPhotoModal] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [urgedIds, setUrgedIds] = useState<Set<string>>(new Set());
  const [urgeTimeMap, setUrgeTimeMap] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const intervalRef = useRef<Record<string, ReturnType<typeof setInterval>>>({});

  const filteredTasks = tasks.filter(t => {
    const matchSearch = searchText === '' ||
      t.clientName.includes(searchText) ||
      t.id.toLowerCase().includes(searchText.toLowerCase()) ||
      t.doctor.includes(searchText);
    const matchTab = tabFilter === 'all' || t.status === tabFilter;
    return matchSearch && matchTab;
  });
  const selected = tasks.find(t => t.id === selectedId) ?? null;

  useEffect(() => {
    // Read any newly dispatched task from LtcApplicationsPage
    try {
      const raw = localStorage.getItem('gryby_ltc_assessment_task');
      if (raw) {
        const dispatched = JSON.parse(raw) as {
          id: string;
          applicantName: string;
          applicantAge: number;
          assignedDoctor: string;
          dispatchedAt: string;
          mainDisability?: string;
        };
        const newTask: AssessmentTask = {
          id: dispatched.id,
          appRef: dispatched.id,
          clientName: dispatched.applicantName,
          clientGender: '—',
          clientAge: dispatched.applicantAge ?? 0,
          doctor: dispatched.assignedDoctor,
          dispatchTime: dispatched.dispatchedAt
            ? new Date(dispatched.dispatchedAt).toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '-').slice(0, 16)
            : '—',
          serviceWindow: '待预约',
          deadline: '待接受',
          status: '待接受',
          slaHours: 48,
          slaStatus: 'ok',
          hasReport: false,
          gpsLat: '', gpsLng: '', gpsAccuracy: '',
          gpsCheckedIn: false,
          photoCount: 0,
          summary: dispatched.mainDisability ? `主要失能情况：${dispatched.mainDisability}` : '',
          qcStatus: 'pending',
        };
        setTasks(prev => {
          // Avoid duplicates if effect fires twice
          if (prev.some(t => t.id === newTask.id)) return prev;
          return [newTask, ...prev];
        });
        setSelectedId(newTask.id);
        localStorage.removeItem('gryby_ltc_assessment_task');
      }
    } catch {
      // Malformed localStorage entry — ignore
    }

    // Read any completed assessment result from doctor frontend
    try {
      const resultRaw = localStorage.getItem('gryby_ltc_assessment_result');
      if (resultRaw) {
        const result = JSON.parse(resultRaw) as AssessmentResult;
        setTasks(prev => {
          const matchIdx = prev.findIndex(t => t.id === result.taskId || t.clientName === result.applicantName);
          if (matchIdx >= 0) {
            return prev.map(t => {
              if (t.id !== result.taskId && t.clientName !== result.applicantName) return t;
              return {
                ...t,
                status: '已完成待审' as const,
                hasReport: true,
                gpsLat: '121.5107', gpsLng: '31.2810', gpsAccuracy: '10m',
                summary: result.summary || t.summary,
                assessmentResult: result,
              };
            });
          }
          // 动态派单场景：MOCK_TASKS 无对应记录，直接插入新任务
          const newFromResult: AssessmentTask = {
            id: result.taskId ?? `ltc_result_${Date.now()}`,
            appRef: result.taskId ?? '—',
            clientName: result.applicantName ?? '—',
            clientGender: '—',
            clientAge: 0,
            doctor: result.assignedDoctor ?? '—',
            dispatchTime: result.submittedAt
              ? new Date(result.submittedAt).toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '-').slice(0, 16)
              : '—',
            serviceWindow: '—',
            deadline: '—',
            status: '已完成待审',
            slaHours: 48,
            slaStatus: 'ok',
            hasReport: true,
            gpsLat: result.gpsCoords?.split(',')[0] ?? '121.5107',
            gpsLng: result.gpsCoords?.split(',')[1] ?? '31.2810',
            gpsAccuracy: '10m',
            gpsCheckedIn: true,
            photoCount: result.photoCount ?? 0,
            summary: result.summary ?? '',
            qcStatus: 'pending',
            assessmentResult: result,
          };
          return [newFromResult, ...prev];
        });
        localStorage.removeItem('gryby_ltc_assessment_result');
      }
    } catch {
      // Malformed localStorage entry — ignore
    }

    setLoading(true);
    setError(false);
    getLtcAssessmentsPage({ page, size: 100 }).then(result => {
      const items = result.content ?? [];
      const STATUS_MAP: Record<string, TaskStatus> = {
        'PENDING': '待接受', 'SCHEDULED': '已预约', 'COMPLETED': '已完成待审', 'APPROVED': '已审核',
        '待接受': '待接受', '已预约': '已预约', '已完成待审': '已完成待审', '已审核': '已审核',
      };
      const mapped: AssessmentTask[] = items.map(it => ({
        id: it.id,
        appRef: it.id,
        clientName: it.patientName,
        clientGender: '—',
        clientAge: 0,
        clientAddress: it.address || undefined,
        clientDisability: it.disabilityDesc || undefined,
        clientDiseases: it.primaryDiseases ?? undefined,
        doctor: it.assessorName || '待分配',
        dispatchTime: it.scheduledDate || '—',
        serviceWindow: it.scheduledDate || '—',
        deadline: '—',
        status: STATUS_MAP[it.status] || '待接受',
        slaHours: 99,
        slaStatus: 'ok',
        hasReport: it.status === 'COMPLETED' || it.status === 'APPROVED' || it.status === '已完成待审' || it.status === '已审核',
        gpsLat: '', gpsLng: '', gpsAccuracy: '',
        gpsCheckedIn: false,
        gpsAddress: it.address || undefined,
        gpsDistanceOk: undefined,
        photoCount: 0,
        summary: it.ltcLevelResult ? `失能等级评估结果：${it.ltcLevelResult}` : '',
        qcStatus: 'pending',
        assessmentResult: it.adlScore != null ? {
          adlTotal: it.adlScore,
        } : undefined,
      }));
      setTotalPages(Math.max(result.totalPages || 1, 1));
      setTotalElements(result.totalElements || mapped.length);
      setTasks(mapped);
      setSelectedId(prev => prev && mapped.some(t => t.id === prev) ? prev : (mapped[0]?.id ?? ''));
    }).catch(() => {
      setTasks([]);
      setSelectedId('');
      setError(true);
    }).finally(() => setLoading(false));
  }, [page]);

  // Clean up intervals on unmount
  useEffect(() => {
    return () => {
      Object.values(intervalRef.current).forEach(clearInterval);
    };
  }, []);

  // Auto-fill QC checks when selected task changes
  useEffect(() => {
    if (selected) {
      setQcChecks({
        gps: selected.gpsDistanceOk ?? false,
        photo: selected.photoCount >= 2,
        adl: false,
        cog: (selected.assessmentResult?.cogBreakdown?.length ?? 0) >= 3,
      });
      setQcAction(null);
      setQcRejectReasons([]);
      setQcNote('');
    }
  }, [selected?.id]);

  // Reset detail tab when selection changes
  useEffect(() => {
    setDetailTab('info');
  }, [selectedId]);

  const doApprove = (id: string) => {
    // Mark as generating
    setGeneratingIds(prev => new Set([...prev, id]));
    setGenStepMap(prev => ({ ...prev, [id]: 0 }));
    setTasks(prev => prev.map(t => t.id === id ? { ...t, status: '已审核' } : t));

    // Advance step counter every 300ms
    let step = 0;
    intervalRef.current[id] = setInterval(() => {
      step += 1;
      setGenStepMap(prev => ({ ...prev, [id]: step }));
      const genStepsForTask = getGenSteps(tasks.find(t => t.id === id) ?? null);
      if (step >= genStepsForTask.length) {
        clearInterval(intervalRef.current[id]);
        delete intervalRef.current[id];
        // After steps complete, show the plan panel
        setGeneratingIds(prev => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        setApprovedIds(prev => new Set([...prev, id]));
        // 写入护理计划草稿 供 LtcCarePlansPage 消费
        setTasks(currentTasks => {
          const task = currentTasks.find(t => t.id === id);
          if (!task) return currentTasks;
          const ar = task.assessmentResult;
          const draft = {
            sourceTaskId: task.id,
            clientName: task.clientName,
            clientGender: task.clientGender,
            clientAge: task.clientAge,
            adlTotal: ar?.adlTotal ?? 0,
            disabilityLevel: ar?.disabilityLevel ?? '失能等级待定',
            careLevel: ar?.careLevel ?? '二级护理',
            cogTotal: ar?.cogTotal ?? 3,
            riskFall: true,
            riskPressure: false,
            riskAspiration: false,
            assessedAt: ar?.submittedAt ?? '—',
            qcPassedAt: new Date().toLocaleString('zh-CN', { hour12: false }),
            personaKey: ar?.personaKey ?? '',
          };
          try { localStorage.setItem('gryby_ltc_care_plan_draft', JSON.stringify(draft)); } catch {}
          return currentTasks;
        });
      }
    }, 300);
  };

  const doReject = (id: string) => {
    setTasks(prev => prev.map(t => t.id === id ? { ...t, status: '已预约' } : t));
    setRejectModal(null);
    setRejectNote('');
  };

  const isGenerating = selected ? generatingIds.has(selected.id) : false;
  const currentGenStep = selected ? (genStepMap[selected.id] ?? 0) : 0;

  if (loading) return <LoadingView text="正在加载照护计划" />;
  if (error) return <ErrorView text="照护计划加载失败，请刷新重试" />;
  if (tasks.length === 0) return <EmptyView text={EMPTY_MESSAGES.admin.lists} />;

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div>
        <h2 className="text-xl font-black text-gray-900">评估管理</h2>
        <p className="text-sm text-gray-400 mt-0.5">评估任务调度、结果审核与待遇激活</p>
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
          <p className="text-xs font-bold text-gray-400 mb-1">今日任务</p>
          <p className="text-2xl font-black text-blue-600">{totalElements || tasks.length}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-red-100 p-4">
          <div className="flex items-center gap-1.5 mb-1">
            <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
            <p className="text-xs font-bold text-red-500">SLA预警</p>
          </div>
          <p className="text-2xl font-black text-red-600">{tasks.filter(t => t.slaStatus === 'warn' || t.slaStatus === 'overdue').length}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
          <p className="text-xs font-bold text-gray-400 mb-1">待质控</p>
          <p className="text-2xl font-black text-indigo-600">{tasks.filter(t => t.status === '已完成待审').length}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
          <p className="text-xs font-bold text-gray-400 mb-1">本月通过率</p>
          <p className="text-2xl font-black text-green-600">89%</p>
        </div>
      </div>

      {/* Two-panel layout */}
      <div className="flex gap-5 items-start">
        {/* Left panel — Task List */}
        <div className="w-80 shrink-0 space-y-3">
          {/* Search box */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={searchText}
              onChange={e => setSearchText(e.target.value)}
              placeholder="搜索姓名/编号/医生..."
              className="w-full pl-9 pr-3 py-2 bg-white rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent"
            />
          </div>

          {/* Filter tabs */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-3 space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {TAB_FILTER_DEFS.map(({ label, status }) => {
                const count = status === 'all' ? tasks.length : tasks.filter(t => t.status === status).length;
                const overdueOnPending = status === '待接受' && tasks.some(t => t.status === '待接受' && t.slaStatus === 'overdue');
                return (
                  <button
                    key={status}
                    onClick={() => setTabFilter(status)}
                    className={`relative px-2.5 py-1 rounded-full text-xs font-bold border transition-all ${
                      tabFilter === status
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
                    }`}
                  >
                    {label}({count})
                    {overdueOnPending && (
                      <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-red-500 text-white text-[9px] font-black rounded-full flex items-center justify-center">
                        {tasks.filter(t => t.status === '待接受' && t.slaStatus === 'overdue').length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Task cards */}
          <div className="space-y-2 max-h-[calc(100vh-320px)] overflow-y-auto">
            {filteredTasks.map(task => {
              const cfg = STATUS_CFG[task.status];
              const isSelected = selectedId === task.id;
              const showSla = task.status !== '已完成待审' && task.status !== '已审核';
              const showGps = task.gpsCheckedIn || task.status !== '待接受';
              const showUrge = task.status === '待接受' && (task.slaStatus === 'warn' || task.slaStatus === 'overdue');
              return (
                <div
                  key={task.id}
                  onClick={() => setSelectedId(task.id)}
                  className={`bg-white rounded-xl border shadow-sm overflow-hidden cursor-pointer transition-colors border-l-4 ${cfg.border} ${
                    isSelected ? 'border-blue-200 bg-blue-50' : 'border-gray-100 hover:bg-gray-50'
                  }`}
                >
                  <div className="px-4 py-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono text-[10px] text-blue-600 font-bold">{task.id}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${cfg.cls}`}>{task.status}</span>
                    </div>
                    <p className="text-sm font-bold text-gray-900">{task.clientName} {task.clientGender}{task.clientAge}岁</p>
                    <p className="text-xs text-gray-400 mt-0.5">评估医生: {task.doctor} <span className="text-gray-300">(已派单)</span></p>
                    <p className="text-xs text-gray-400">上门窗口: {task.serviceWindow}</p>

                    {/* Bottom row: GPS + Photo + SLA */}
                    <div className="mt-2 flex items-center gap-2 flex-wrap">
                      {showGps && (
                        <span className={`inline-flex items-center gap-0.5 text-[10px] ${task.gpsCheckedIn ? 'text-green-500' : 'text-gray-300'}`}>
                          <MapPin className="w-3 h-3" />
                          {task.gpsCheckedIn ? '已打卡' : '未打卡'}
                        </span>
                      )}
                      {task.photoCount > 0 && (
                        <span className="text-[10px] text-gray-400">📷 {task.photoCount}张</span>
                      )}
                      {showSla && task.slaStatus === 'overdue' && (
                        <span className="px-1.5 py-0.5 bg-red-100 text-red-700 rounded text-[10px] font-bold">⚠ 超时 {Math.abs(task.slaHours)}h</span>
                      )}
                      {showSla && task.slaStatus === 'warn' && (
                        <span className="px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded text-[10px] font-bold">⏱ {task.slaHours}h后到期</span>
                      )}
                      {showSla && task.slaStatus === 'ok' && (
                        <span className="px-1.5 py-0.5 bg-green-100 text-green-700 rounded text-[10px] font-bold">✓ SLA</span>
                      )}
                    </div>

                    {/* Urge button */}
                    {showUrge && (
                      <div className="mt-2">
                        {urgedIds.has(task.id) ? (
                          <span className="text-[10px] text-gray-400">已催单 {urgeTimeMap[task.id]}</span>
                        ) : (
                          <button
                            onClick={e => {
                              e.stopPropagation();
                              setUrgedIds(prev => new Set([...prev, task.id]));
                              const now = new Date();
                              const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
                              setUrgeTimeMap(prev => ({ ...prev, [task.id]: timeStr }));
                              alert(`催单通知已推送至${task.doctor}医生`);
                            }}
                            className="px-2.5 py-1 bg-amber-100 text-amber-700 rounded-lg text-[10px] font-bold hover:bg-amber-200 transition-colors"
                          >
                            <Bell className="w-3 h-3 inline mr-0.5" />催单
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <Pagination
            currentPage={page}
            totalPages={totalPages}
            totalElements={totalElements || tasks.length}
            pageSize={100}
            onPageChange={setPage}
          />
        </div>

        {/* Right panel — Task Detail (3-tab) */}
        <div className="flex-1 min-w-0">
          {selected ? (
            <div className="space-y-4">
              {/* Tab bar */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 px-4 pt-3 pb-0">
                <div className="flex gap-0">
                  {([
                    { key: 'info' as const, icon: FileText, label: '基本信息' },
                    { key: 'report' as const, icon: BarChart2, label: '评估报告', disabled: !selected.hasReport },
                    { key: 'qc' as const, icon: ShieldCheck, label: '质控审核' },
                  ] as const).map(tab => {
                    const active = detailTab === tab.key;
                    const disabled = 'disabled' in tab && tab.disabled;
                    const showBadge = tab.key === 'qc' && selected.qcStatus === 'pending' && selected.hasReport;
                    return (
                      <button
                        key={tab.key}
                        disabled={disabled}
                        onClick={() => !disabled && setDetailTab(tab.key)}
                        className={`relative flex items-center gap-1.5 px-4 py-2.5 text-sm font-bold border-b-2 transition-colors ${
                          active
                            ? 'border-blue-600 text-blue-700'
                            : disabled
                            ? 'border-transparent text-gray-300 cursor-not-allowed'
                            : 'border-transparent text-gray-400 hover:text-gray-600 hover:border-gray-200'
                        }`}
                      >
                        <tab.icon className="w-4 h-4" />
                        {tab.label}
                        {disabled && <span className="text-[10px] text-gray-300 ml-0.5">(待上传)</span>}
                        {showBadge && (
                          <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ══ TAB 1 — 基本信息 ══ */}
              {detailTab === 'info' && (<div className="space-y-4">
                {/* Section A — 申请人档案 */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                <h3 className="text-sm font-black text-gray-700 mb-4 pb-2 border-b border-gray-100">申请人档案</h3>
                <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                  {[
                    { label: '申请人', value: selected.clientName },
                    { label: '性别/年龄', value: `${selected.clientGender} / ${selected.clientAge}岁` },
                    { label: '申请编号', value: selected.appRef },
                    { label: '任务编号', value: selected.id },
                    { label: '申请地址', value: selected.clientAddress || '—' },
                    { label: '主要失能', value: selected.clientDisability || '—' },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex gap-2">
                      <span className="text-gray-400 shrink-0 w-20">{label}</span>
                      <span className="text-gray-800 font-medium">{value}</span>
                    </div>
                  ))}
                  <div className="col-span-2 flex gap-2">
                    <span className="text-gray-400 shrink-0 w-20">基础疾病</span>
                    <div className="flex flex-wrap gap-1.5">
                      {(selected.clientDiseases && selected.clientDiseases.length > 0)
                        ? selected.clientDiseases.map(d => (
                          <span key={d} className="px-2 py-0.5 bg-red-50 text-red-600 rounded-full text-xs font-bold">{d}</span>
                        ))
                        : <span className="text-gray-300 text-xs">无</span>
                      }
                    </div>
                  </div>
                </div>
              </div>

              {/* Section B — 评估进度时间轴 */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                <h3 className="text-sm font-black text-gray-700 mb-4 pb-2 border-b border-gray-100">评估进度</h3>
                <div className="space-y-0">
                  {(() => {
                    type StepDef = { label: string; detail: string; done: boolean };
                    const steps: StepDef[] = [
                      { label: '申请提交', detail: `${selected.appRef} / ${selected.dispatchTime}`, done: true },
                      { label: '受理派单', detail: `${selected.doctor} / ${selected.dispatchTime}`, done: true },
                      { label: '医生接单', detail: selected.status === '待接受' ? `SLA剩余 ${selected.slaHours > 0 ? selected.slaHours + 'h' : '已超时'}` : `服务窗口 ${selected.serviceWindow}`, done: selected.status !== '待接受' },
                      { label: 'GPS打卡', detail: selected.gpsCheckedIn ? '已完成' : '待打卡', done: selected.gpsCheckedIn },
                      { label: '评估完成', detail: selected.hasReport && selected.assessmentResult?.submittedAt ? new Date(selected.assessmentResult.submittedAt).toLocaleString('zh-CN', { hour12: false }).slice(0, 16) : '待提交', done: selected.hasReport },
                      { label: '质控审核', detail: selected.qcStatus === 'passed' ? '已通过' : selected.qcStatus === 'rejected' ? '已驳回' : '待审核', done: selected.qcStatus === 'passed' || selected.qcStatus === 'rejected' },
                      { label: '结论落定', detail: selected.status === '已审核' ? '已确认' : '待确认', done: selected.status === '已审核' },
                    ];
                    const currentIdx = steps.findIndex(s => !s.done);
                    return steps.map((step, i) => {
                      const isDone = step.done;
                      const isCurrent = i === currentIdx;
                      const isFuture = !isDone && !isCurrent;
                      const dotColor = isDone ? 'bg-green-500' : isCurrent ? 'bg-amber-400' : 'bg-gray-200';
                      return (
                        <div key={step.label} className="flex items-start gap-3">
                          <div className="flex flex-col items-center shrink-0">
                            <div className={`w-3 h-3 rounded-full mt-0.5 ${dotColor} ${isCurrent ? 'ring-2 ring-amber-200' : ''}`} />
                            {i < steps.length - 1 && <div className={`w-0.5 h-8 mt-1 ${isDone ? 'bg-green-200' : 'bg-gray-100'}`} />}
                          </div>
                          <div className="pb-2">
                            <p className={`text-xs font-bold ${isFuture ? 'text-gray-300' : isDone ? 'text-gray-700' : 'text-amber-700'}`}>{step.label}</p>
                            <p className={`text-[11px] mt-0.5 ${isFuture ? 'text-gray-200' : 'text-gray-400'}`}>{step.detail}</p>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>

              {/* Section C — 派单医生信息卡 */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                <h3 className="text-sm font-black text-gray-700 mb-4 pb-2 border-b border-gray-100">派单医生</h3>
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                    <User2 className="w-6 h-6 text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-base font-black text-gray-900">{selected.doctor}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{selected.doctorTitle || '评估师'} / {selected.doctorOrg || '—'}</p>
                    {selected.doctorCert && <p className="text-[11px] text-blue-600 font-medium mt-1">{selected.doctorCert}</p>}
                    <div className="flex gap-4 mt-3 text-xs">
                      <div className="text-center">
                        <p className="text-lg font-black text-gray-800">{selected.doctorMonthlyCount ?? '—'}</p>
                        <p className="text-gray-400">本月评估量</p>
                      </div>
                      <div className="text-center">
                        <p className="text-lg font-black text-gray-800">{selected.doctorCompletionRate ?? '—'}</p>
                        <p className="text-gray-400">完成率</p>
                      </div>
                      <div className="text-center">
                        <p className="text-lg font-black text-gray-800">{selected.doctorSatisfaction ?? '—'}</p>
                        <p className="text-gray-400">满意度</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section D — SLA 状态卡 */}
              <div className={`rounded-xl shadow-sm border p-4 ${selected.slaStatus === 'ok' ? 'bg-green-50 border-green-200' : selected.slaStatus === 'warn' ? 'bg-amber-50 border-amber-200' : 'bg-red-50 border-red-200'}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className={`w-4 h-4 ${selected.slaStatus === 'ok' ? 'text-green-600' : selected.slaStatus === 'warn' ? 'text-amber-600' : 'text-red-600'}`} />
                    <span className={`text-sm font-black ${selected.slaStatus === 'ok' ? 'text-green-700' : selected.slaStatus === 'warn' ? 'text-amber-700' : 'text-red-700'}`}>
                      SLA {selected.slaStatus === 'ok' ? '正常' : selected.slaStatus === 'warn' ? '预警' : '超时'}
                    </span>
                  </div>
                  <span className={`text-sm font-black ${selected.slaStatus === 'overdue' ? 'text-red-700' : selected.slaStatus === 'warn' ? 'text-amber-700' : 'text-green-700'}`}>
                    {selected.slaHours > 0 ? `剩余 ${selected.slaHours} 小时` : `已超时 ${Math.abs(selected.slaHours)} 小时`}
                  </span>
                </div>
                <p className="text-[11px] text-gray-500 mt-2">SLA规则：受理后48小时内完成接单</p>
              </div>
              </div>)}

              {/* ══ TAB 2 — 评估报告 ══ */}
              {detailTab === 'report' && (<div className="space-y-4">
              {!selected.hasReport ? (
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 py-20 flex flex-col items-center justify-center text-gray-300">
                  <Clock className="w-10 h-10 mb-3" />
                  <p className="text-sm font-bold">医生尚未提交评估报告</p>
                </div>
              ) : (() => {
                const ar = selected.assessmentResult;
                const adlTotal = ar?.adlTotal ?? 0;
                // Determine disability level from ADL total
                const disabilityLevel = ar?.disabilityLevel ?? (
                  adlTotal >= 60 ? '无需长护（不符合申请条件）' :
                  adlTotal >= 40 ? '轻度失能' :
                  adlTotal >= 20 ? '中度失能' : '重度失能'
                );
                const careLevel = ar?.careLevel ?? (
                  adlTotal >= 60 ? '—' :
                  adlTotal >= 40 ? '一级护理' :
                  adlTotal >= 20 ? '二级护理' : '三级护理'
                );
                const levelColor = adlTotal >= 60 ? 'text-emerald-600' : adlTotal >= 40 ? 'text-amber-600' : adlTotal >= 20 ? 'text-orange-600' : 'text-red-600';
                const cogTotal = ar?.cogTotal ?? 0;
                const cogLabel = cogTotal >= 5 ? '认知正常' : cogTotal >= 3 ? '轻度认知障碍' : '中重度认知障碍';
                const cogColor = cogTotal >= 5 ? 'bg-green-100 text-green-700' : cogTotal >= 3 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700';
                return (
                  <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                    <h3 className="text-sm font-black text-gray-700 mb-4 pb-2 border-b border-gray-100">
                      评估报告
                      {ar?.submittedAt && (
                        <span className="ml-2 text-xs font-normal text-gray-400">
                          {new Date(ar.submittedAt).toLocaleString('zh-CN', { hour12: false }).slice(0, 16)} 提交
                        </span>
                      )}
                    </h3>
                    <div className="space-y-4">
                      {/* ADL score + disability level */}
                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-gray-50 rounded-xl p-4">
                          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">ADL Barthel 总分</p>
                          <div className="flex items-center gap-2">
                            <span className={`text-2xl font-black ${levelColor}`}>{ar ? adlTotal : '—'}/100</span>
                          </div>
                          <p className={`text-sm font-bold mt-1 ${levelColor}`}>{disabilityLevel}</p>
                          {careLevel !== '—' && (
                            <p className="text-xs text-gray-500 mt-0.5">建议护理等级：{careLevel}</p>
                          )}
                        </div>
                        <div className="bg-gray-50 rounded-xl p-4">
                          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">认知状态评分</p>
                          <div className="flex items-center gap-2">
                            <span className="text-2xl font-black text-gray-700">{ar ? cogTotal : '—'}/6</span>
                          </div>
                          <span className={`inline-block px-2.5 py-0.5 rounded-lg text-xs font-bold mt-1 ${cogColor}`}>{cogLabel}</span>
                        </div>
                      </div>

                      {/* ADL Breakdown */}
                      {ar?.adlBreakdown && ar.adlBreakdown.length > 0 && (
                        <div>
                          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">ADL 各项明细（Barthel 量表）</p>
                          <div className="grid grid-cols-2 gap-1.5">
                            {ar.adlBreakdown.map(item => (
                              <div key={item.id} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2">
                                <span className="text-xs text-gray-600">{item.label}</span>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs text-gray-400">{item.desc}</span>
                                  <span className={`text-xs font-black ${item.score === item.maxScore ? 'text-green-600' : item.score === 0 ? 'text-red-500' : 'text-amber-600'}`}>
                                    {item.score}分
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Cognitive Breakdown */}
                      {ar?.cogBreakdown && ar.cogBreakdown.length > 0 && (
                        <div>
                          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">认知评估各项明细</p>
                          <div className="grid grid-cols-3 gap-1.5">
                            {ar.cogBreakdown.map(item => (
                              <div key={item.id} className="bg-gray-50 rounded-lg px-3 py-2 text-center">
                                <p className="text-[10px] text-gray-500 mb-1">{item.label}</p>
                                <span className={`text-lg font-black ${item.score === 2 ? 'text-green-600' : item.score === 1 ? 'text-amber-600' : 'text-red-500'}`}>
                                  {item.score}
                                </span>
                                <span className="text-[10px] text-gray-400">/2</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* For tasks with no real data (pre-existing mock tasks), show static risk domains */}
                      {!ar && (
                        <div>
                          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">主要风险域</p>
                          <div className="grid grid-cols-2 gap-2">
                            {[
                              { domain: '跌倒风险', level: '红色', score: '5/6' },
                              { domain: '误吸风险', level: '黄色', score: '3/6' },
                              { domain: '压疮风险', level: '红色', score: '5/6' },
                              { domain: '行为风险', level: '黄色', score: '3/6' },
                            ].map(({ domain, level, score }) => {
                              const rc = RISK_LEVEL[level];
                              return (
                                <div key={domain} className={`rounded-lg px-3 py-2.5 flex items-center justify-between ${rc.cls} bg-opacity-40`}>
                                  <div className="flex items-center gap-2">
                                    <div className={`w-2 h-2 rounded-full ${rc.dot}`} />
                                    <span className="text-xs font-bold">{domain}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[10px] font-bold opacity-70">{score}</span>
                                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-white bg-opacity-60">{level}</span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Recommendation */}
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">建议服务模式</p>
                          <span className="px-3 py-1.5 bg-blue-100 text-blue-700 rounded-lg text-sm font-bold">居家照护</span>
                        </div>
                        <div>
                          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">家属确认方式</p>
                          <span className="flex items-center gap-1.5 text-green-600 text-sm font-bold">
                            <CheckCircle className="w-4 h-4" /> 电子签名 ✓
                          </span>
                        </div>
                      </div>

                      {/* Summary */}
                      <div>
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">评估摘要</p>
                        <div className="bg-gray-50 rounded-xl p-4">
                          <p className="text-sm text-gray-700 leading-relaxed">
                            {selected.summary || '患者长期卧床，意识清醒，配合度良好。生活自理能力严重受损，需全程辅助。认知状态评估显示轻度障碍，建议居家照护模式，重点关注压疮预防和跌倒风险管控。'}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
              </div>)}

              {/* ══ TAB 3 — 质控审核 ══ */}
              {detailTab === 'qc' && (<div className="space-y-4">

              {/* 未提交报告 */}
              {!selected.hasReport && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 py-16 flex flex-col items-center justify-center text-gray-300">
                  <Clock className="w-10 h-10 mb-3" />
                  <p className="text-sm font-bold">等待医生提交评估报告后方可质控</p>
                </div>
              )}

              {/* 已驳回结果展示 */}
              {selected.hasReport && selected.qcStatus === 'rejected' && (
                <div className="bg-white rounded-xl shadow-sm border border-red-100 p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-500" />
                    <h3 className="text-sm font-black text-red-700">质控已驳回</h3>
                    <span className="ml-auto text-xs text-gray-400">{selected.qcTime} · {selected.qcOperator}</span>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">驳回原因</p>
                    <div className="flex flex-wrap gap-2">
                      {(selected.qcRejectReasons ?? []).map(r => (
                        <span key={r} className="px-2.5 py-1 bg-red-50 text-red-700 rounded-full text-xs font-bold">{r}</span>
                      ))}
                    </div>
                  </div>
                  {selected.qcNote && (
                    <div className="bg-red-50 rounded-xl p-3">
                      <p className="text-xs text-red-700 leading-relaxed">{selected.qcNote}</p>
                    </div>
                  )}
                  <div className="pt-1 border-t border-red-100 text-xs text-gray-400">
                    评估任务已退回医生，待重新上门评估后重新提交。
                  </div>
                </div>
              )}

              {/* 已审核通过结果展示 */}
              {selected.hasReport && (selected.qcStatus === 'passed' || approvedIds.has(selected.id)) && !isGenerating && (
                <div className="bg-white rounded-xl shadow-sm border border-green-100 p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    <h3 className="text-sm font-black text-green-700">质控已通过</h3>
                    {selected.qcTime && <span className="ml-auto text-xs text-gray-400">{selected.qcTime} · {selected.qcOperator}</span>}
                  </div>
                  {selected.qcNote && (
                    <div className="bg-green-50 rounded-xl p-3">
                      <p className="text-xs text-gray-600 leading-relaxed">{selected.qcNote}</p>
                    </div>
                  )}
                  <div className="flex items-center gap-3 flex-wrap text-xs font-bold">
                    <span className="flex items-center gap-1 text-green-700"><CheckCircle className="w-3.5 h-3.5" /> 待遇已激活</span>
                    <span className="text-gray-300">·</span>
                    <span className="flex items-center gap-1 text-green-700"><CheckCircle className="w-3.5 h-3.5" /> 护理计划已创建</span>
                    <span className="text-gray-300">·</span>
                    <span className="flex items-center gap-1 text-amber-600"><Clock className="w-3.5 h-3.5" /> 等待家属确认</span>
                  </div>
                  <div className="flex gap-3 pt-1">
                    <button
                      onClick={() => onNavigate?.('ltc-care-plans')}
                      className="px-4 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-colors"
                    >
                      查看护理计划 →
                    </button>
                    <button className="px-4 py-2.5 bg-amber-500 text-white rounded-xl text-sm font-bold hover:bg-amber-600 transition-colors">
                      发送家属确认通知
                    </button>
                  </div>
                </div>
              )}

              {/* 生成方案动画 */}
              {isGenerating && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 relative overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-r from-blue-50 to-indigo-50 animate-pulse opacity-50 pointer-events-none" />
                  <div className="relative">
                    <div className="flex items-center gap-2 mb-4">
                      <Settings className="w-4 h-4 text-blue-600 animate-spin" />
                      <span className="text-sm font-black text-blue-800">正在运行方案生成引擎...</span>
                    </div>
                    <div className="space-y-2.5">
                      {getGenSteps(selected).map((step, idx) => {
                        const done = idx < currentGenStep;
                        const active = idx === currentGenStep;
                        return (
                          <div key={idx} className="flex items-center gap-2.5">
                            <span className={`text-sm w-4 shrink-0 ${done ? 'text-green-500' : active ? 'text-blue-500' : 'text-gray-300'}`}>
                              {done ? '✓' : active ? '⚙' : '○'}
                            </span>
                            <span className={`text-xs ${done ? 'text-gray-600' : active ? 'text-blue-700 font-bold' : 'text-gray-300'}`}>
                              {step}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* 质控清单 + 审核操作（仅 待审 状态显示） */}
              {selected.hasReport && selected.qcStatus === 'pending' && !approvedIds.has(selected.id) && !isGenerating && (
                <div className="space-y-4">

                  {/* 质控核查清单 */}
                  <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                    <h3 className="text-sm font-black text-gray-700 mb-4 pb-2 border-b border-gray-100 flex items-center gap-2">
                      <ClipboardCheck className="w-4 h-4 text-blue-500" />
                      质控核查清单
                    </h3>
                    <div className="space-y-3">
                      {[
                        {
                          key: 'gps' as const,
                          label: 'GPS位置核验',
                          pass: selected.gpsDistanceOk === true,
                          fail: selected.gpsDistanceOk === false,
                          passText: `坐标核验通过（精度 ${selected.gpsAccuracy || '—'}）`,
                          failText: `位置偏移超标（${selected.gpsAddress || '坐标异常'}）`,
                          pendingText: '未打卡 / 数据待上传',
                        },
                        {
                          key: 'photo' as const,
                          label: '现场照片存档',
                          pass: selected.photoCount >= 2,
                          fail: selected.photoCount === 1,
                          passText: `已上传 ${selected.photoCount} 张（满足≥2张要求）`,
                          failText: `仅上传 ${selected.photoCount} 张（不满足≥2张要求）`,
                          pendingText: '未上传照片',
                        },
                        {
                          key: 'adl' as const,
                          label: 'ADL评估完整性',
                          pass: (selected.assessmentResult?.adlBreakdown?.length ?? 0) >= 10,
                          fail: false,
                          passText: `Barthel量表10项全部填写（总分 ${selected.assessmentResult?.adlTotal ?? '—'}/100）`,
                          failText: 'ADL量表填写不完整',
                          pendingText: '报告中无ADL数据',
                        },
                        {
                          key: 'cog' as const,
                          label: '认知评估完整性',
                          pass: (selected.assessmentResult?.cogBreakdown?.length ?? 0) >= 3,
                          fail: false,
                          passText: `认知评估3项完整（总分 ${selected.assessmentResult?.cogTotal ?? '—'}/6）`,
                          failText: '认知评估项目不完整',
                          pendingText: '报告中无认知评估数据',
                        },
                      ].map(item => {
                        const status = item.pass ? 'pass' : item.fail ? 'fail' : 'pending';
                        const checked = qcChecks[item.key];
                        return (
                          <div key={item.key} className={`flex items-start gap-3 p-3 rounded-xl border ${
                            status === 'pass' ? 'bg-green-50 border-green-200' :
                            status === 'fail' ? 'bg-red-50 border-red-200' :
                            'bg-gray-50 border-gray-200'
                          }`}>
                            <button
                              onClick={() => setQcChecks(prev => ({ ...prev, [item.key]: !prev[item.key] }))}
                              className={`mt-0.5 w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                                checked
                                  ? 'bg-blue-600 border-blue-600'
                                  : 'bg-white border-gray-300'
                              }`}
                            >
                              {checked && <span className="text-white text-[10px] font-black leading-none">✓</span>}
                            </button>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold text-gray-700">{item.label}</p>
                              <p className={`text-xs mt-0.5 ${
                                status === 'pass' ? 'text-green-700' :
                                status === 'fail' ? 'text-red-600 font-bold' :
                                'text-gray-400'
                              }`}>
                                {status === 'pass' ? `✓ ${item.passText}` :
                                 status === 'fail' ? `✗ ${item.failText}` :
                                 `— ${item.pendingText}`}
                              </p>
                            </div>
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                              status === 'pass' ? 'bg-green-200 text-green-800' :
                              status === 'fail' ? 'bg-red-200 text-red-800' :
                              'bg-gray-200 text-gray-500'
                            }`}>
                              {status === 'pass' ? '通过' : status === 'fail' ? '不通过' : '待核查'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <p className="text-[10px] text-gray-400 mt-3">请逐项勾选确认已核查，勾选完成后方可提交审核结论。</p>
                  </div>

                  {/* 审核意见 */}
                  <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                    <h3 className="text-sm font-black text-gray-700 mb-3">审核意见</h3>
                    <textarea
                      value={qcNote}
                      onChange={e => setQcNote(e.target.value)}
                      rows={3}
                      placeholder="填写审核意见（可选）..."
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-300"
                    />
                  </div>

                  {/* 审核操作按钮 */}
                  {(() => {
                    const allChecked = qcChecks.gps && qcChecks.photo && qcChecks.adl && qcChecks.cog;
                    const hasFailItem = selected.gpsDistanceOk === false || selected.photoCount < 2;
                    return (
                      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                        <h3 className="text-sm font-black text-gray-700 mb-3">审核操作</h3>
                        {!allChecked && (
                          <p className="text-xs text-amber-600 mb-3 flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            请先在上方逐项勾选确认核查完成
                          </p>
                        )}
                        <div className="flex gap-3">
                          <button
                            disabled={!allChecked || hasFailItem}
                            onClick={() => doApprove(selected.id)}
                            className={`flex-1 py-3 rounded-xl text-sm font-black transition-colors ${
                              allChecked && !hasFailItem
                                ? 'bg-green-600 text-white hover:bg-green-700'
                                : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                            }`}
                          >
                            通过 → 激活待遇 + 生成计划
                          </button>
                          <button
                            disabled={!allChecked}
                            onClick={() => setRejectModal(selected.id)}
                            className={`flex-1 py-3 rounded-xl text-sm font-black transition-colors ${
                              allChecked
                                ? 'border-2 border-red-300 text-red-600 hover:bg-red-50'
                                : 'border-2 border-gray-200 text-gray-400 cursor-not-allowed'
                            }`}
                          >
                            驳回 → 退回医生补充
                          </button>
                        </div>
                        {hasFailItem && allChecked && (
                          <p className="text-xs text-red-500 mt-2">存在不通过项（GPS/照片），建议直接驳回。</p>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* 审核历史 */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                <h3 className="text-sm font-black text-gray-700 mb-4 pb-2 border-b border-gray-100">审核历史</h3>
                <AuditTimeline taskId={selected.id} status={selected.status} approved={approvedIds.has(selected.id)} qcStatus={selected.qcStatus} qcOperator={selected.qcOperator} qcTime={selected.qcTime} />
              </div>

              </div>)}
            </div>
          ) : (
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 py-20 flex flex-col items-center justify-center text-gray-300">
              <AlertCircle className="w-12 h-12 mb-3" />
              <p className="text-sm font-bold">请在左侧选择评估任务</p>
            </div>
          )}
        </div>
      </div>

      {/* Reject modal */}
      {rejectModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-gray-900">驳回 — 退回医生补充</h3>
              <button onClick={() => setRejectModal(null)} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">驳回原因</p>
              <textarea
                value={rejectNote}
                onChange={e => setRejectNote(e.target.value)}
                placeholder="请填写驳回原因，将通知到评估医生..."
                rows={3}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-red-400"
              />
            </div>
            <div className="flex gap-3">
              <button onClick={() => setRejectModal(null)} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50">取消</button>
              <button
                onClick={() => doReject(rejectModal)}
                className="flex-1 py-2.5 bg-red-600 text-white rounded-xl text-sm font-bold hover:bg-red-700"
              >
                确认驳回
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Audit Timeline ───────────────────────────────────────────────────────────

const AuditTimeline: React.FC<{
  taskId: string;
  status: TaskStatus;
  approved: boolean;
  qcStatus?: QcStatus;
  qcOperator?: string;
  qcTime?: string;
}> = ({ taskId, status, approved, qcStatus, qcOperator, qcTime }) => {
  // Build dynamic timeline based on task status
  type Ev = { time: string; actor: string; action: string; note: string; type?: 'pass' | 'reject' | 'normal' };
  const events: Ev[] = [
    { time: '派单时间', actor: '系统', action: '自动派单', note: `任务编号 ${taskId}，基于网格匹配算法` },
  ];
  if (status !== '待接受') {
    events.push({ time: '接单时间', actor: '评估医生', action: '接受任务', note: '确认上门时间窗口' });
  }
  if (status === '已预约' || status === '已完成待审' || status === '已审核') {
    events.push({ time: '预约时间', actor: '评估医生', action: '确认预约', note: '上门服务窗口已确认' });
  }
  if (status === '已完成待审' || status === '已审核') {
    events.push({ time: '上门时间', actor: '评估医生', action: 'GPS打卡上门', note: '开始评估' });
    events.push({ time: '提交时间', actor: '评估医生', action: '提交评估报告', note: '家属电子签名完成' });
  }
  if (approved || (status === '已审核' && qcStatus === 'passed')) {
    events.push({
      time: qcTime || '审核时间',
      actor: qcOperator || '审核员',
      action: '质控通过',
      note: '待遇已激活，护理计划已生成',
      type: 'pass',
    });
  }
  if (status === '已审核' && qcStatus === 'rejected') {
    events.push({
      time: qcTime || '审核时间',
      actor: qcOperator || '审核员',
      action: '质控驳回',
      note: '已退回医生，待重新上门评估',
      type: 'reject',
    });
  }

  return (
    <div className="space-y-3">
      {events.map((ev, i) => (
        <div key={i} className="flex items-start gap-3">
          <div className="flex flex-col items-center shrink-0">
            <div className={`w-2.5 h-2.5 rounded-full mt-0.5 ${
              ev.type === 'pass' ? 'bg-green-500' :
              ev.type === 'reject' ? 'bg-red-500' :
              i === events.length - 1 ? 'bg-blue-500' : 'bg-gray-200'
            }`} />
            {i < events.length - 1 && <div className="w-0.5 h-7 bg-gray-100 mt-1" />}
          </div>
          <div>
            <p className="text-xs text-gray-400">
              {ev.time}
              <span className="ml-2 font-bold text-gray-700">{ev.actor}</span>
              <span className={`ml-1.5 font-bold ${
                ev.type === 'pass' ? 'text-green-600' :
                ev.type === 'reject' ? 'text-red-500' :
                'text-blue-600'
              }`}>{ev.action}</span>
            </p>
            {ev.note && <p className="text-[10px] text-gray-400 mt-0.5">{ev.note}</p>}
          </div>
        </div>
      ))}
    </div>
  );
};

export default LtcAssessmentPage;
