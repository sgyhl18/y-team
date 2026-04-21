// ═══════════════════════════════════════════════════════════════════════════
// Part 1 — Imports + Types + Constants
// ═══════════════════════════════════════════════════════════════════════════

import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, ReferenceLine,
  AreaChart, Area, FunnelChart, Funnel, LabelList, Legend,
} from 'recharts';
import {
  LayoutDashboard, Users, HeartPulse, Wallet, AlertTriangle,
  ChevronDown, TrendingUp, TrendingDown, Activity, AlertCircle,
  Shield, Target, Stethoscope, Building2, Info, Clock,
  ChevronRight, X, ArrowUpDown, FileDown, Send, MapPin,
  CheckCircle, FileText, RefreshCw, Download, Plus, Edit2,
  Bell, Eye, Filter, ChevronLeft, Search,
  CheckCircle2, ArrowRight, Upload, MessageSquare, ClipboardList,
  Hospital, Phone, User,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getServiceStats, ServiceDashboardStats } from '../api';
import { cityConfig } from '../city-configs';

// ─── SubPage 导航类型 ────────────────────────────────────────────────────────

export type SubPage =
  | { type: 'main' }
  | { type: 'area'; id: string }
  | { type: 'org'; id: string }
  | { type: 'disease'; code: string }
  | { type: 'population' }
  | { type: 'events' }
  | { type: 'directive'; id: string }
  | { type: 'weekly' };

// ─── cn 工具函数 ─────────────────────────────────────────────────────────────

export const cn = (...c: (string | boolean | undefined | null)[]) => c.filter(Boolean).join(' ');

// ─── TypeScript 类型定义 ─────────────────────────────────────────────────────

export interface MetricData {
  key: string;
  label: string;
  value: string | number;
  unit: string;
  trend: number;
  isUp: boolean;
  tooltip: string;
  good: boolean;
}

export interface RegionData {
  name: string;
  hgi: number;
  hgiMedian: number;
  r3Pct: number;
  r3PctTrend: number;
  r3PctTrendUp: boolean;
  population: number;
  popTrend: number;
  popTrendUp: boolean;
  riskLevel: 'high' | 'medium' | 'low';
  followupRate: number;
  primaryRate: number;
  signingRate: number;
  avgCostYear: number;
  selfPayPct: number;
  highCostCount: number;
  alertCount: number;
  pendingCount: number;
  disposalRate: number;
  coverageRate: number;
  mau: number;
  taskRate: number;
}

export interface OrgCostData {
  name: string;
  type: string;
  totalCost: number;
  fundPay: number;
  selfPay: number;
  ltcFund: number;
  nursingCost: number;
  costTrend: number;
  trendUp: boolean;
}

export interface OrgMonthlyCost {
  month: string;
  totalCost: number;
  fundPay: number;
  selfPay: number;
  ltcFund: number;
  nursingCost: number;
}

export interface AbnormalOrg {
  id: string;
  name: string;
  type: string;
  anomalies: { category: string; detail: string; severity: 'high' | 'medium'; threshold: string }[];
  summary: string;
  suggestedAction: string;
  responseDept: string;
  triggerTime: string;
}

export interface TaskItem {
  id: string;
  type: string;
  object: string;
  value: string;
  action: string;
  owner: string;
  status: 'pending' | 'processing';
  priority: 'urgent' | 'high' | 'normal';
  triggerTime: string;
  threshold: string;
  deadline: string;
}

// ─── PIE_COLORS / DIMS ──────────────────────────────────────────────────────

export const PIE_COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b'];

export const DIMS = [
  { key: '人群', icon: <Users className="w-3.5 h-3.5" />, desc: '人群规模·风险分层·慢病分布', sort: '默认按 R3占比 降序（找高风险区域）' },
  { key: '服务', icon: <HeartPulse className="w-3.5 h-3.5" />, desc: '就诊结构·随访质量·团队绩效', sort: '默认按 随访完成率 升序（找短板）' },
  { key: '费用', icon: <Wallet className="w-3.5 h-3.5" />, desc: '费用趋势·保障缺口·多层次衔接', sort: '默认按 人均费用 降序' },
  { key: '事件', icon: <AlertTriangle className="w-3.5 h-3.5" />, desc: '预警趋势·质量安全·异常提示', sort: '默认按 待处理数 降序' },
  { key: '运营', icon: <Activity className="w-3.5 h-3.5" />, desc: '建档转化·用户活跃·任务完成', sort: '默认按 任务完成率 升序' },
];

// ─── KPI 指标 ────────────────────────────────────────────────────────────────

export const OVERVIEW_METRICS: MetricData[] = [
  { key: "totalExpense", label: "医疗费用总额", value: "16.2", unit: "亿元", trend: 5.2, isUp: true, good: false, tooltip: "统计口径：医保结算口径（含门诊+住院+特殊病种+家庭病床），计算公式=基金支付+个人自付+个人账户+其他支付。数据来源：医保结算系统（T+1）" },
  { key: "fundPayment", label: "基金支付总额", value: "10.6", unit: "亿元", trend: 4.8, isUp: true, good: false, tooltip: "统计口径：医保统筹基金实际拨付金额（含城镇职工基本医保+城乡居民医保统筹基金），不含大病保险和医疗救助。数据来源：基金财务决算系统" },
  { key: "personalExpense", label: "个人自付总额", value: "2.84", unit: "亿元", trend: 1.2, isUp: false, good: true, tooltip: "统计口径：参保人在医保报销后仍需个人现金支付的部分，含起付线以下、封顶线以上、自费药品/项目、按比例自付部分。不含个人账户划扣金额" },
  { key: "careExpense", label: "照护护理费用总额", value: "1.42", unit: "亿元", trend: 6.8, isUp: true, good: false, tooltip: "统计口径：长期护理保险+居家护理+社区护理+机构护理的全部护理相关费用总和。含评估费、护理服务费、护理耗材费。数据来源：长护险结算系统+护理机构结算数据" },
  { key: "ltcFundPayment", label: "长护基金支付总额", value: "0.98", unit: "亿元", trend: 7.2, isUp: true, good: false, tooltip: `统计口径：长期护理保险基金实际支付金额。按照《${cityConfig.cityName}市长期护理保险试点办法》，居家护理报销90%、机构护理报销85%。数据来源：长护险基金结算系统` },
  { key: "highCostCount", label: "高额费用人数", value: "1,842", unit: "人", trend: 8.4, isUp: true, good: false, tooltip: `定义：近12个月个人自付累计超过灾难性医疗支出阈值（π=${Math.round(cityConfig.oopCatastrophicThreshold * 0.4).toLocaleString()}元，即${cityConfig.cityName}市居民年人均可支配收入的16%）的建档人群数。数据来源：医保结算系统按人归集` },
  { key: "keyPopulation", label: "重点人群规模", value: "18,260", unit: "人", trend: 1.6, isUp: true, good: true, tooltip: "定义：健康保障档案系统中HGI评分完成且风险分层为R2（中风险）或R3（高风险）的人群总数。R2标准：合并2种以上慢病或近6月住院≥2次；R3标准：合并3种以上慢病或ICU住院或费用超灾难性阈值" },
  { key: "followupCompletionRate", label: "随访按期完成率", value: "93.8", unit: "%", trend: 0.8, isUp: true, good: true, tooltip: "计算公式：本月已按期完成随访人次÷本月应随访总人次×100%。'按期'指在规定随访周期内完成（慢病月随访、高危周随访等）。目标值≥95%，红线值90%。数据来源：家医工作站随访记录" },
  { key: "primaryCareRate", label: "基层就诊占比", value: "66.4", unit: "%", trend: 3.2, isUp: true, good: true, tooltip: "计算公式：社区卫生服务中心（含站点）就诊人次÷建档人群全部就诊人次×100%。体现分级诊疗效果。目标值≥65%。数据来源：医保结算系统就诊明细" },
  { key: "abnormalInstitutionCount", label: "异常机构数", value: "5", unit: "家", trend: 25, isUp: true, good: false, tooltip: "定义：当月触发至少一项预警规则的医药机构数量。预警规则包括：费用环比>15%、随访逾期率>15%、30天再入院率>10%、满意度<4.5分、长护工单超时效等。详见下方异常机构清单" },
  { key: "avgHgiScore", label: "平均HGI评分", value: "74.6", unit: "分", trend: 2.1, isUp: true, good: true, tooltip: "定义：全部建档人群HGI综合评分算术平均值。HGI评分=H×P×F×r(R)，反映健康保障综合水平。数据来源：HGI计算引擎（T+1）" },
  { key: "homeVisitCount", label: "居家上门服务次数", value: "43", unit: "次", trend: 5.6, isUp: true, good: true, tooltip: "统计口径：当月已完成的居家护理/上门服务工单数量（含长护险服务+家庭病床巡诊+健康管理上门）。数据来源：照护师工作站签到记录" },
  { key: "activePatients", label: "活跃管理人数", value: "312", unit: "人", trend: 3.8, isUp: true, good: true, tooltip: "定义：近30天内有至少一次健康数据上报（血压/血糖/体重等）或完成至少一次随访/就诊的建档人群数。数据来源：健康数据采集系统+医保结算系统" },
  { key: "insuranceCoverage", label: "保障覆盖率", value: "66.4", unit: "%", trend: 1.2, isUp: true, good: true, tooltip: "计算公式：已获得至少一项补充保障（大病保险/商业健康险/医疗救助）的建档人群数÷总建档人群数×100%。目标值≥70%。数据来源：保障档案系统" },
];

// ─── 待办任务 ────────────────────────────────────────────────────────────────

export const TASKS: TaskItem[] = [
  { id: '1', type: '机构费用异常', object: '杨浦区中心医院', value: '环比+22.3%', action: '生成核查工单', owner: '医保科', status: 'pending', priority: 'urgent', triggerTime: '02-28 08:30', threshold: '环比>15%', deadline: '03-01' },
  { id: '2', type: '机构费用异常', object: '控江医院', value: '环比+16.8%', action: '约谈+结构复核', owner: '医保科', status: 'processing', priority: 'high', triggerTime: '02-27 14:00', threshold: '环比>15%', deadline: '03-03' },
  { id: '3', type: '随访逾期集中', object: '控江社区卫生中心', value: '逾期率18%', action: '督促整改', owner: '社管中心', status: 'pending', priority: 'high', triggerTime: '02-27 16:00', threshold: '逾期率>15%', deadline: '03-03' },
  { id: '4', type: '再入院偏高', object: '控江医院·心衰人群', value: '再入院率12.4%', action: '加强出院管理', owner: '医务科', status: 'pending', priority: 'high', triggerTime: '02-28 08:00', threshold: '再入院>10%', deadline: '03-03' },
  { id: '5', type: '长护工单积压', object: '长白社区中心', value: '均耗时28.6h', action: '增派评估人员', owner: '长护办', status: 'processing', priority: 'urgent', triggerTime: '02-28 07:00', threshold: '均耗时>24h', deadline: '03-01' },
  { id: '6', type: '建档覆盖下降', object: '殷行社区中心', value: '环比-1.8%', action: '组织集中建档', owner: '社管中心', status: 'pending', priority: 'normal', triggerTime: '02-27 18:00', threshold: '环比降>1.5%', deadline: '03-07' },
];

// ─── 区域数据 ────────────────────────────────────────────────────────────────

export const REGION_DATA: RegionData[] = [
  { name: '五角场街道', hgi: 76.8, hgiMedian: 74.2, r3Pct: 17.2, r3PctTrend: 1.6, r3PctTrendUp: true, population: 4280, popTrend: 3.2, popTrendUp: true, riskLevel: 'high',
    followupRate: 89.4, primaryRate: 62.1, signingRate: 71.8, avgCostYear: 1.24, selfPayPct: 18.6, highCostCount: 486,
    alertCount: 8, pendingCount: 5, disposalRate: 82.4, coverageRate: 74.2, mau: 3860, taskRate: 76.8 },
  { name: '控江路街道', hgi: 80.4, hgiMedian: 78.6, r3Pct: 13.6, r3PctTrend: 0.9, r3PctTrendUp: true, population: 3620, popTrend: 1.4, popTrendUp: true, riskLevel: 'medium',
    followupRate: 92.6, primaryRate: 66.8, signingRate: 76.4, avgCostYear: 1.08, selfPayPct: 15.2, highCostCount: 362,
    alertCount: 6, pendingCount: 3, disposalRate: 88.6, coverageRate: 78.6, mau: 3240, taskRate: 80.2 },
  { name: '殷行街道', hgi: 82.6, hgiMedian: 80.8, r3Pct: 11.4, r3PctTrend: 0.6, r3PctTrendUp: false, population: 3180, popTrend: 0.8, popTrendUp: false, riskLevel: 'medium',
    followupRate: 94.2, primaryRate: 68.4, signingRate: 78.2, avgCostYear: 0.96, selfPayPct: 13.8, highCostCount: 284,
    alertCount: 4, pendingCount: 2, disposalRate: 91.2, coverageRate: 82.4, mau: 2860, taskRate: 83.6 },
  { name: '大桥街道', hgi: 84.2, hgiMedian: 82.4, r3Pct: 9.2, r3PctTrend: 0.4, r3PctTrendUp: false, population: 2640, popTrend: 0.6, popTrendUp: false, riskLevel: 'low',
    followupRate: 95.8, primaryRate: 71.2, signingRate: 80.6, avgCostYear: 0.88, selfPayPct: 11.4, highCostCount: 196,
    alertCount: 3, pendingCount: 1, disposalRate: 94.6, coverageRate: 86.2, mau: 2420, taskRate: 86.4 },
  { name: '长白新村街道', hgi: 86.4, hgiMedian: 84.8, r3Pct: 7.6, r3PctTrend: 0.2, r3PctTrendUp: true, population: 2080, popTrend: 0.4, popTrendUp: true, riskLevel: 'low',
    followupRate: 96.4, primaryRate: 73.8, signingRate: 82.4, avgCostYear: 0.82, selfPayPct: 9.8, highCostCount: 148,
    alertCount: 2, pendingCount: 1, disposalRate: 96.2, coverageRate: 88.6, mau: 1940, taskRate: 88.2 },
];

// ─── 筛选选项 ────────────────────────────────────────────────────────────────

export const FILTER_OPTIONS = {
  scope: [`${cityConfig.districts[0] ?? '全区'}（全区）`, ...cityConfig.districts.slice(1)],
  period: ['当月（2026-02）', '近3个月', '近6个月', '近12个月', '本年度累计'],
  compare: ['环比（较上月）', '同比（较去年同月）'],
  population: ['全部人群', 'R3 高风险', 'R2 中风险', 'R1 低风险', 'R0 健康', '慢病人群', '长护险人群', '高额自付人群'],
  institution: ['全部机构', '三级医院', '二级医院', '社区卫生服务中心', '护理院', '药店'],
};

// ─── 人群数据 ────────────────────────────────────────────────────────────────

export const HGI_DISTRIBUTION = [
  { grade: '优秀(85-100)', count: 3580, pct: 19.6, color: '#22c55e' },
  { grade: '良好(70-84)', count: 6648, pct: 36.4, color: '#3b82f6' },
  { grade: '需提升(60-69)', count: 5113, pct: 28.0, color: '#f59e0b' },
  { grade: '需改善(<60)', count: 2919, pct: 16.0, color: '#ef4444' },
];

export const RISK_TIER_DATA = [
  { tier: 'R0 健康', count: 7122, pct: 39.0, color: '#22c55e' },
  { tier: 'R1 低风险', count: 5387, pct: 29.5, color: '#eab308' },
  { tier: 'R2 中风险', count: 3798, pct: 20.8, color: '#f97316' },
  { tier: 'R3 高风险', count: 1953, pct: 10.7, color: '#ef4444' },
];

export const CHRONIC_DISEASE_TOP = [
  { name: '高血压', count: 5080, pct: 27.8, r3Pct: 14.2, avgCost: 1.86 },
  { name: '糖尿病', count: 3160, pct: 17.3, r3Pct: 18.6, avgCost: 2.24 },
  { name: '冠心病', count: 2156, pct: 11.8, r3Pct: 22.4, avgCost: 3.42 },
  { name: '慢阻肺', count: 1242, pct: 6.8, r3Pct: 16.8, avgCost: 2.68 },
  { name: '脑卒中', count: 913, pct: 5.0, r3Pct: 28.6, avgCost: 4.16 },
];

export const QUADRANT_DATA = [
  { quadrant: '高风险-低依从\n(重点干预)', count: 1860, pct: 10.2, topDisease: '糖尿病/冠心病', color: '#ef4444' },
  { quadrant: '高风险-高依从\n(资源优先)', count: 1420, pct: 7.8, topDisease: '高血压/慢阻肺', color: '#f97316' },
  { quadrant: '低风险-低依从\n(低频触达)', count: 3280, pct: 18.0, topDisease: '高血压/糖尿病', color: '#eab308' },
  { quadrant: '低风险-高依从\n(保持巩固)', count: 11700, pct: 64.0, topDisease: '高血压', color: '#22c55e' },
];

// ─── 服务数据 ────────────────────────────────────────────────────────────────

export const SERVICE_STRUCTURE_DATA = [
  { name: '社区', outpatient: 42, inpatient: 3, outPct: 55.3, inPct: 13.6 },
  { name: '二级', outpatient: 26, inpatient: 10, outPct: 34.2, inPct: 45.5 },
  { name: '三级', outpatient: 8, inpatient: 9, outPct: 10.5, inPct: 40.9 },
];

export const FOLLOW_UP_TREND = [
  { month: '9月', rate: 91.2, target: 95, redline: 90 },
  { month: '10月', rate: 92.0, target: 95, redline: 90 },
  { month: '11月', rate: 92.8, target: 95, redline: 90 },
  { month: '12月', rate: 93.2, target: 95, redline: 90 },
  { month: '1月', rate: 94.0, target: 95, redline: 90 },
  { month: '2月', rate: 93.8, target: 95, redline: 90 },
];

export const WORKORDER_BY_TYPE = [
  { type: '门慢特申请', count: 142, avgHours: 16.8, slaHours: 24 },
  { type: '长护险申请', count: 78, avgHours: 26.4, slaHours: 24 },
  { type: '处方续药', count: 268, avgHours: 3.8, slaHours: 8 },
  { type: '报告上传', count: 184, avgHours: 2.4, slaHours: 8 },
  { type: '保险咨询', count: 126, avgHours: 10.2, slaHours: 24 },
];

export const TEAM_PERFORMANCE = [
  { name: '五角场社区中心', score: 92, level: 'A', closure: 94.8, residents: 1080, satisfaction: 4.7, ltcClosure: 93.2, riskResponse: 95.6, costDeviation: -3.8, completedTasks: 486, overdueTasks: 12, avgResponseH: 4.2 },
  { name: '控江社区中心', score: 89, level: 'B+', closure: 92.4, residents: 960, satisfaction: 4.6, ltcClosure: 91.8, riskResponse: 94.2, costDeviation: -2.4, completedTasks: 428, overdueTasks: 18, avgResponseH: 5.6 },
  { name: '殷行社区中心', score: 86, level: 'B', closure: 90.6, residents: 840, satisfaction: 4.5, ltcClosure: 89.4, riskResponse: 92.8, costDeviation: -1.2, completedTasks: 382, overdueTasks: 24, avgResponseH: 6.8 },
  { name: '大桥社区中心', score: 83, level: 'B', closure: 88.2, residents: 720, satisfaction: 4.4, ltcClosure: 86.8, riskResponse: 91.4, costDeviation: 1.6, completedTasks: 346, overdueTasks: 32, avgResponseH: 8.2 },
  { name: '长白社区中心', score: 80, level: 'C+', closure: 85.6, residents: 640, satisfaction: 4.3, ltcClosure: 84.2, riskResponse: 89.6, costDeviation: 3.2, completedTasks: 312, overdueTasks: 38, avgResponseH: 9.6 },
];

// ─── 费用数据 ────────────────────────────────────────────────────────────────

export const EXPENSE_TREND = [
  { month: '9月', total: 2.42, fund: 1.58, personal: 0.42 },
  { month: '10月', total: 2.56, fund: 1.66, personal: 0.44 },
  { month: '11月', total: 2.68, fund: 1.72, personal: 0.48 },
  { month: '12月', total: 2.74, fund: 1.78, personal: 0.46 },
  { month: '1月', total: 2.86, fund: 1.84, personal: 0.50 },
  { month: '2月', total: 2.92, fund: 1.88, personal: 0.52 },
];

export const EXPENSE_CATEGORY = [
  { name: '门诊', value: 46 },
  { name: '住院', value: 34 },
  { name: '药品', value: 14 },
  { name: '长护(独立基金)', value: 6 },
];

export const PROTECTION_GAP = [
  { type: '深度缺口', desc: '个人自付占比>15%', count: 2430, pct: 13.3, covered: 1620, uncovered: 810 },
  { type: '广度缺口', desc: '自费药品费用影响治疗连续性', count: 1954, pct: 10.7, covered: 1180, uncovered: 774 },
  { type: '封顶缺口', desc: '年度自付超灾难性阈值(π=12,800元)', count: 639, pct: 3.5, covered: 320, uncovered: 319 },
];

export const INSURANCE_UPTAKE = [
  { product: '百万医疗险', enrolled: 3580, pct: 19.6, premium: 1240 },
  { product: '沪惠保', enrolled: 6412, pct: 35.1, premium: 129 },
  { product: '沪职保/新团险', enrolled: 2429, pct: 13.3, premium: 960 },
  { product: '传统企补', enrolled: 1625, pct: 8.9, premium: 420 },
];

// ─── 事件数据 ────────────────────────────────────────────────────────────────

export const EVENT_TREND = [
  { month: '9月', institutional: 3, cost: 6, followup: 10, quality: 2 },
  { month: '10月', institutional: 2, cost: 8, followup: 12, quality: 3 },
  { month: '11月', institutional: 4, cost: 6, followup: 9, quality: 2 },
  { month: '12月', institutional: 2, cost: 7, followup: 14, quality: 3 },
  { month: '1月', institutional: 5, cost: 10, followup: 16, quality: 4 },
  { month: '2月', institutional: 3, cost: 9, followup: 11, quality: 3 },
];

export const QUALITY_METRICS = [
  { name: '高风险事件响应率', value: 94.2, target: 95, unit: '%', good: false, gap: 0.8 },
  { name: '可预防住院率', value: 9.2, target: 8, unit: '%', good: false, gap: 1.2 },
  { name: '30天再入院率', value: 8.6, target: 10, unit: '%', good: true, gap: 0 },
  { name: '跌倒/压疮发生率', value: 1.4, target: 2, unit: '%', good: true, gap: 0 },
  { name: '不合理用药预警率', value: 2.1, target: 3, unit: '%', good: true, gap: 0 },
  { name: '居民满意度', value: 4.6, target: 4.5, unit: '分', good: true, gap: 0 },
];

export const ALERTS = [
  { text: '杨浦区中心医院费用环比增长22.3%，超出预警阈值(15%)', type: 'danger' as const, dept: '医保科', time: '2026-02-28 08:30', threshold: '环比>15%' },
  { text: '五角场街道高额自付人群新增68人，触发人群增长预警', type: 'danger' as const, dept: '社保中心', time: '2026-02-28 09:00', threshold: '月增>50人' },
  { text: '控江社区卫生中心随访逾期率18%，超过红线(15%)', type: 'warning' as const, dept: '社管中心', time: '2026-02-27 16:00', threshold: '逾期率>15%' },
  { text: '长护险工单平均处理时长26.4h，超标准时效(24h)', type: 'warning' as const, dept: '长护办', time: '2026-02-28 07:00', threshold: '均耗时>24h' },
  { text: '大桥街道建档覆盖率环比下降2.1%', type: 'info' as const, dept: '社管中心', time: '2026-02-27 18:00', threshold: '环比降>1.5%' },
  { text: '糖尿病R2人群管理依从率低于60%（482人）', type: 'info' as const, dept: '慢病办', time: '2026-02-28 09:30', threshold: '依从率<60%' },
];

// ─── 运营数据 ────────────────────────────────────────────────────────────────

export const REGISTRATION_FUNNEL = [
  { value: 36200, name: '建档', fill: '#3b82f6' },
  { value: 27400, name: '完成HGI评分', fill: '#60a5fa' },
  { value: 18260, name: '完成健康任务', fill: '#93c5fd' },
  { value: 12080, name: '服务闭环', fill: '#bfdbfe' },
];

export const FUNNEL_LOSS = [
  { step: '建档→评分', loss: 8800, reason: '评分引导不足、退出率高', action: '优化评分流程引导' },
  { step: '评分→任务', loss: 9140, reason: '任务未领取/不知如何操作', action: '推送任务提醒+简化操作' },
  { step: '任务→闭环', loss: 6180, reason: '线下服务未确认', action: '增加短信确认提醒' },
];

export const CHANNEL_DATA = [
  { name: 'INBODY扫码', value: 4680, pct: 19.2 },
  { name: '华氏药店', value: 6240, pct: 25.6 },
  { name: '社区签约', value: 3620, pct: 14.9 },
  { name: '家医转介', value: 2480, pct: 10.2 },
  { name: '公众号推文', value: 3860, pct: 15.9 },
  { name: '线下活动', value: 2140, pct: 8.8 },
];

export const ACTIVE_TREND = [
  { month: '9月', mau: 13600, dau: 3640, activeRate: 20.0 },
  { month: '10月', mau: 14800, dau: 3920, activeRate: 21.4 },
  { month: '11月', mau: 15900, dau: 4240, activeRate: 23.2 },
  { month: '12月', mau: 16800, dau: 4480, activeRate: 24.5 },
  { month: '1月', mau: 17600, dau: 4620, activeRate: 25.3 },
  { month: '2月', mau: 18260, dau: 4860, activeRate: 26.6 },
];

export const TASK_COMPLETION = [
  { name: '血压连续监测', total: 6420, completed: 5096, rate: 79.4, driver: '居民自助+设备自动' },
  { name: '体检报告上传', total: 4860, completed: 3193, rate: 65.7, driver: '居民自助' },
  { name: '长护服务确认', total: 1640, completed: 1474, rate: 89.9, driver: '照护师上门+系统推送' },
  { name: '慢病复诊随访', total: 9280, completed: 8129, rate: 87.6, driver: '家医随访' },
  { name: '健康评估问卷', total: 3620, completed: 2742, rate: 75.7, driver: '系统推送+家医引导' },
];

// ─── 机构费用结构 ────────────────────────────────────────────────────────────

export const ORG_COST_DATA: OrgCostData[] = [
  { name: '杨浦区中心医院', type: '二级综合', totalCost: 3420, fundPay: 2394, selfPay: 684, ltcFund: 0, nursingCost: 0, costTrend: 22.3, trendUp: true },
  { name: '控江医院', type: '二级综合', totalCost: 2860, fundPay: 2002, selfPay: 572, ltcFund: 0, nursingCost: 0, costTrend: 16.8, trendUp: true },
  { name: '五角场社区中心', type: '社区', totalCost: 1240, fundPay: 868, selfPay: 186, ltcFund: 124, nursingCost: 186, costTrend: 4.2, trendUp: true },
  { name: '控江社区中心', type: '社区', totalCost: 1080, fundPay: 756, selfPay: 162, ltcFund: 108, nursingCost: 162, costTrend: 3.8, trendUp: true },
  { name: '殷行社区中心', type: '社区', totalCost: 960, fundPay: 672, selfPay: 144, ltcFund: 96, nursingCost: 134, costTrend: 2.4, trendUp: true },
  { name: '大桥社区中心', type: '社区', totalCost: 880, fundPay: 616, selfPay: 132, ltcFund: 88, nursingCost: 123, costTrend: 1.6, trendUp: true },
  { name: '长白社区中心', type: '社区', totalCost: 820, fundPay: 574, selfPay: 123, ltcFund: 82, nursingCost: 115, costTrend: 3.2, trendUp: true },
];

// ─── 机构月度费用明细 ─────────────────────────────────────────────────────────

export const ORG_MONTHLY_COST: Record<string, OrgMonthlyCost[]> = {
  '杨浦区中心医院': [
    { month: '9月', totalCost: 2620, fundPay: 1834, selfPay: 524, ltcFund: 0, nursingCost: 0 },
    { month: '10月', totalCost: 2740, fundPay: 1918, selfPay: 548, ltcFund: 0, nursingCost: 0 },
    { month: '11月', totalCost: 2680, fundPay: 1876, selfPay: 536, ltcFund: 0, nursingCost: 0 },
    { month: '12月', totalCost: 2820, fundPay: 1974, selfPay: 564, ltcFund: 0, nursingCost: 0 },
    { month: '1月', totalCost: 2960, fundPay: 2072, selfPay: 592, ltcFund: 0, nursingCost: 0 },
    { month: '2月', totalCost: 3420, fundPay: 2394, selfPay: 684, ltcFund: 0, nursingCost: 0 },
  ],
  '控江医院': [
    { month: '9月', totalCost: 2280, fundPay: 1596, selfPay: 456, ltcFund: 0, nursingCost: 0 },
    { month: '10月', totalCost: 2360, fundPay: 1652, selfPay: 472, ltcFund: 0, nursingCost: 0 },
    { month: '11月', totalCost: 2420, fundPay: 1694, selfPay: 484, ltcFund: 0, nursingCost: 0 },
    { month: '12月', totalCost: 2480, fundPay: 1736, selfPay: 496, ltcFund: 0, nursingCost: 0 },
    { month: '1月', totalCost: 2560, fundPay: 1792, selfPay: 512, ltcFund: 0, nursingCost: 0 },
    { month: '2月', totalCost: 2860, fundPay: 2002, selfPay: 572, ltcFund: 0, nursingCost: 0 },
  ],
  '五角场社区中心': [
    { month: '9月', totalCost: 1080, fundPay: 756, selfPay: 162, ltcFund: 108, nursingCost: 162 },
    { month: '10月', totalCost: 1100, fundPay: 770, selfPay: 165, ltcFund: 110, nursingCost: 165 },
    { month: '11月', totalCost: 1120, fundPay: 784, selfPay: 168, ltcFund: 112, nursingCost: 168 },
    { month: '12月', totalCost: 1160, fundPay: 812, selfPay: 174, ltcFund: 116, nursingCost: 174 },
    { month: '1月', totalCost: 1200, fundPay: 840, selfPay: 180, ltcFund: 120, nursingCost: 180 },
    { month: '2月', totalCost: 1240, fundPay: 868, selfPay: 186, ltcFund: 124, nursingCost: 186 },
  ],
  '控江社区中心': [
    { month: '9月', totalCost: 940, fundPay: 658, selfPay: 141, ltcFund: 94, nursingCost: 141 },
    { month: '10月', totalCost: 960, fundPay: 672, selfPay: 144, ltcFund: 96, nursingCost: 144 },
    { month: '11月', totalCost: 980, fundPay: 686, selfPay: 147, ltcFund: 98, nursingCost: 147 },
    { month: '12月', totalCost: 1020, fundPay: 714, selfPay: 153, ltcFund: 102, nursingCost: 153 },
    { month: '1月', totalCost: 1040, fundPay: 728, selfPay: 156, ltcFund: 104, nursingCost: 156 },
    { month: '2月', totalCost: 1080, fundPay: 756, selfPay: 162, ltcFund: 108, nursingCost: 162 },
  ],
  '殷行社区中心': [
    { month: '9月', totalCost: 860, fundPay: 602, selfPay: 129, ltcFund: 86, nursingCost: 120 },
    { month: '10月', totalCost: 880, fundPay: 616, selfPay: 132, ltcFund: 88, nursingCost: 123 },
    { month: '11月', totalCost: 900, fundPay: 630, selfPay: 135, ltcFund: 90, nursingCost: 126 },
    { month: '12月', totalCost: 920, fundPay: 644, selfPay: 138, ltcFund: 92, nursingCost: 129 },
    { month: '1月', totalCost: 940, fundPay: 658, selfPay: 141, ltcFund: 94, nursingCost: 132 },
    { month: '2月', totalCost: 960, fundPay: 672, selfPay: 144, ltcFund: 96, nursingCost: 134 },
  ],
  '大桥社区中心': [
    { month: '9月', totalCost: 800, fundPay: 560, selfPay: 120, ltcFund: 80, nursingCost: 112 },
    { month: '10月', totalCost: 820, fundPay: 574, selfPay: 123, ltcFund: 82, nursingCost: 115 },
    { month: '11月', totalCost: 840, fundPay: 588, selfPay: 126, ltcFund: 84, nursingCost: 118 },
    { month: '12月', totalCost: 850, fundPay: 595, selfPay: 128, ltcFund: 85, nursingCost: 119 },
    { month: '1月', totalCost: 860, fundPay: 602, selfPay: 129, ltcFund: 86, nursingCost: 120 },
    { month: '2月', totalCost: 880, fundPay: 616, selfPay: 132, ltcFund: 88, nursingCost: 123 },
  ],
  '长白社区中心': [
    { month: '9月', totalCost: 720, fundPay: 504, selfPay: 108, ltcFund: 72, nursingCost: 101 },
    { month: '10月', totalCost: 740, fundPay: 518, selfPay: 111, ltcFund: 74, nursingCost: 104 },
    { month: '11月', totalCost: 760, fundPay: 532, selfPay: 114, ltcFund: 76, nursingCost: 106 },
    { month: '12月', totalCost: 780, fundPay: 546, selfPay: 117, ltcFund: 78, nursingCost: 109 },
    { month: '1月', totalCost: 800, fundPay: 560, selfPay: 120, ltcFund: 80, nursingCost: 112 },
    { month: '2月', totalCost: 820, fundPay: 574, selfPay: 123, ltcFund: 82, nursingCost: 115 },
  ],
};

// ─── 异常机构清单 ────────────────────────────────────────────────────────────

export const ABNORMAL_ORGS: AbnormalOrg[] = [
  {
    id: 'AO1', name: '杨浦区中心医院', type: '二级综合医院',
    anomalies: [
      { category: '费用异常', detail: '医疗费用环比增长22.3%，远超全区均值(5.2%)', severity: 'high', threshold: '环比>15%' },
      { category: '高额自付', detail: '高额自付患者月增68人，集中在骨科和心内科', severity: 'high', threshold: '月增>50人' },
    ],
    summary: '该院本月费用增速显著高于全区水平，高额自付人数激增。骨科耗材费用环比+34%、心内科检查费环比+28%，存在过度医疗风险。',
    suggestedAction: '建议启动专项费用核查，重点核查骨科高值耗材使用合规性及心内科大型检查必要性',
    responseDept: '医保科', triggerTime: '2026-02-28 08:30',
  },
  {
    id: 'AO2', name: '控江医院', type: '二级综合医院',
    anomalies: [
      { category: '费用异常', detail: '医疗费用环比增长16.8%，超出预警阈值', severity: 'medium', threshold: '环比>15%' },
      { category: '再入院偏高', detail: '心衰患者30天再入院率12.4%，超标准(10%)', severity: 'high', threshold: '再入院>10%' },
    ],
    summary: '费用增长主要来自住院天数延长（均住院日+1.2天）。心衰R3人群出院后管理衔接不足，导致再入院率偏高。',
    suggestedAction: '建议约谈医院管理层，复核住院天数合理性；协调社区中心加强心衰出院患者的7天内首次随访',
    responseDept: '医保科 / 医务科', triggerTime: '2026-02-27 14:00',
  },
  {
    id: 'AO3', name: '控江社区卫生服务中心', type: '社区卫生服务中心',
    anomalies: [
      { category: '随访逾期', detail: '随访逾期率18%，连续2月超红线(15%)', severity: 'high', threshold: '逾期率>15%' },
      { category: '满意度下降', detail: '居民满意度从4.6降至4.3，降幅最大', severity: 'medium', threshold: '满意度<4.5' },
    ],
    summary: '家医团队人手不足（2名家医休产假），导致随访任务积压。居民反映预约等待时间过长、随访内容流于形式。',
    suggestedAction: '建议社管中心督促整改，协调临时增派家医支援；同时检查随访质量记录',
    responseDept: '社管中心', triggerTime: '2026-02-27 16:00',
  },
  {
    id: 'AO4', name: '长白社区卫生服务中心', type: '社区卫生服务中心',
    anomalies: [
      { category: '费用偏差', detail: '同类人群次均费用偏高+3.2%，为全区最高', severity: 'medium', threshold: '偏差>2%' },
      { category: '长护工单积压', detail: '长护险工单平均处理时长28.6h，超标准时效(24h)', severity: 'medium', threshold: '均耗时>24h' },
    ],
    summary: '费用偏差主要因慢病用药结构偏贵（进口药占比42% vs 全区均值28%）。长护工单积压因评估人员配置不足。',
    suggestedAction: '建议引导合理用药结构，推荐同疗效国产替代方案；增派长护评估人员或优化审核流程',
    responseDept: '长护办 / 药事委', triggerTime: '2026-02-28 07:00',
  },
  {
    id: 'AO5', name: '殷行社区卫生服务中心', type: '社区卫生服务中心',
    anomalies: [
      { category: '建档覆盖下降', detail: '建档覆盖率环比下降1.8%，由84.2%降至82.4%', severity: 'medium', threshold: '环比降>1.5%' },
    ],
    summary: '辖区内新迁入居民较多，但签约建档引导不足。INBODY扫码渠道设备故障停用2周未修复。',
    suggestedAction: '建议尽快修复INBODY设备，同时在辖区内组织集中建档活动',
    responseDept: '社管中心', triggerTime: '2026-02-27 18:00',
  },
];
// ═══════════════════════════════════════════════════════════════════════════
// Part 2 — SubPages 子页面组件层（不依赖 React Router）
// ═══════════════════════════════════════════════════════════════════════════

// ─── 通用小组件 ──────────────────────────────────────────────────────────

function PageHeader({ title, breadcrumbs, navigate }: { title: string; breadcrumbs?: { label: string; nav?: SubPage }[]; navigate: (sp: SubPage) => void }) {
  return (
    <div className="mb-4">
      {breadcrumbs && (
        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mb-2">
          {breadcrumbs.map((b, i) => (
            <React.Fragment key={i}>
              {i > 0 && <span>/</span>}
              {b.nav ? (
                <button onClick={() => navigate(b.nav!)} className="hover:text-blue-600 transition-colors">{b.label}</button>
              ) : (
                <span className="text-slate-700 font-bold">{b.label}</span>
              )}
            </React.Fragment>
          ))}
        </div>
      )}
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-black text-slate-900">{title}</h1>
        <button onClick={() => navigate({ type: 'main' })}
          className="flex items-center gap-1 text-xs text-slate-500 hover:text-blue-600 transition-colors px-3 py-1.5 rounded-lg border border-slate-200 bg-white">
          <ChevronLeft className="w-3.5 h-3.5" /> 返回
        </button>
      </div>
    </div>
  );
}

function StatCard({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="dashboard-card p-4">
      <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">{label}</div>
      <div className="flex items-baseline gap-0.5">
        <span className="text-xl font-black text-slate-900">{value}</span>
        {unit && <span className="text-xs text-slate-500">{unit}</span>}
      </div>
    </div>
  );
}

function Badge({ children, type = 'neutral' }: { children: React.ReactNode; type?: 'success' | 'warning' | 'error' | 'info' | 'neutral' }) {
  const styles = {
    success: "bg-emerald-50 text-emerald-700",
    warning: "bg-amber-50 text-amber-700",
    error: "bg-red-50 text-red-700",
    info: "bg-blue-50 text-blue-700",
    neutral: "bg-slate-50 text-slate-600",
  };
  return <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold", styles[type])}>{children}</span>;
}

function Btn({ children, variant = 'primary', className = '', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'text' }) {
  const styles = {
    primary: "bg-blue-600 text-white hover:bg-blue-700",
    secondary: "border border-blue-600 text-blue-600 bg-white hover:bg-blue-50",
    text: "text-blue-600 hover:underline bg-transparent p-0 h-auto",
  };
  return (
    <button className={cn("inline-flex items-center justify-center rounded-lg font-bold text-xs px-3 py-2 transition-colors", styles[variant], className)} {...props}>
      {children}
    </button>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 区域画像
// ═══════════════════════════════════════════════════════════════════════════

function AreaProfile({ areaId, navigate }: { areaId: string; navigate: (sp: SubPage) => void }) {
  const area = REGION_DATA.find(r => r.name === decodeURIComponent(areaId || '')) || REGION_DATA[0];
  const [activeDim, setActiveDim] = useState('人群');

  // 每个维度展示的核心指标（不重复）
  const dimKpis: Record<string, { label: string; value: string; unit?: string }[]> = {
    '人群': [
      { label: 'HGI均分', value: `${area.hgi}` }, { label: 'HGI中位数', value: `${area.hgiMedian}` },
      { label: 'R3占比', value: `${area.r3Pct}%` }, { label: '重点人群', value: area.population.toLocaleString(), unit: '人' },
    ],
    '服务': [
      { label: '随访完成率', value: `${area.followupRate}%` }, { label: '家医签约率', value: `${area.signingRate}%` },
      { label: '基层就诊占比', value: `${area.primaryRate}%` }, { label: '处置率', value: `${area.disposalRate}%` },
    ],
    '费用': [
      { label: '人均费用', value: `${area.avgCostYear}`, unit: '万/年' }, { label: '自付占比', value: `${area.selfPayPct}%` },
      { label: '高额费用人数', value: `${area.highCostCount}`, unit: '人' }, { label: '风险等级', value: area.riskLevel === 'high' ? '高' : area.riskLevel === 'medium' ? '中' : '低' },
    ],
    '事件': [
      { label: '预警事件', value: `${area.alertCount}`, unit: '条' }, { label: '待处理', value: `${area.pendingCount}`, unit: '条' },
      { label: '处置率', value: `${area.disposalRate}%` }, { label: '风险等级', value: area.riskLevel === 'high' ? '高' : area.riskLevel === 'medium' ? '中' : '低' },
    ],
    '运营': [
      { label: '建档覆盖率', value: `${area.coverageRate}%` }, { label: '月活跃用户', value: area.mau.toLocaleString() },
      { label: '任务完成率', value: `${area.taskRate}%` }, { label: '家医签约率', value: `${area.signingRate}%` },
    ],
  };

  // 维度对应的详情面板内容
  const dimPanelContent: Record<string, React.ReactNode> = {
    '人群': (
      <div className="grid grid-cols-2 gap-6">
        <div className="dashboard-card p-5">
          <h3 className="text-xs font-bold text-slate-700 mb-3">风险分层分布</h3>
          <div className="space-y-2">
            {[
              { tier: 'R0 健康', count: Math.round(area.population * 0.39), pct: 39.0, color: '#22c55e' },
              { tier: 'R1 低风险', count: Math.round(area.population * 0.295), pct: 29.5, color: '#eab308' },
              { tier: 'R2 中风险', count: Math.round(area.population * 0.208), pct: 20.8, color: '#f97316' },
              { tier: 'R3 高风险', count: Math.round(area.population * 0.107), pct: 10.7, color: '#ef4444' },
            ].map((t, i) => (
              <div key={i} className="flex items-center gap-3 p-2 bg-slate-50 rounded-lg">
                <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: t.color }} />
                <span className="text-[11px] font-bold text-slate-700 flex-1">{t.tier}</span>
                <span className="text-[11px] font-black">{t.count.toLocaleString()}人</span>
                <span className="text-[10px] text-slate-400 w-12 text-right">{t.pct}%</span>
              </div>
            ))}
          </div>
        </div>
        <div className="dashboard-card p-5">
          <h3 className="text-xs font-bold text-slate-700 mb-3">慢病人群分布</h3>
          <div className="space-y-2">
            {[
              { name: '高血压', count: Math.round(area.population * 0.28), r3Pct: 14.2 },
              { name: '糖尿病', count: Math.round(area.population * 0.17), r3Pct: 18.6 },
              { name: '冠心病', count: Math.round(area.population * 0.12), r3Pct: 22.4 },
              { name: '慢阻肺', count: Math.round(area.population * 0.07), r3Pct: 16.8 },
            ].map((d, i) => (
              <div key={i} className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg text-[11px] cursor-pointer hover:bg-blue-50"
                onClick={() => navigate({ type: 'disease', code: encodeURIComponent(d.name) })}>
                <span className="font-bold flex-1">{d.name}</span>
                <span>{d.count.toLocaleString()}人</span>
                <span className={cn("font-bold", d.r3Pct > 20 ? "text-red-600" : "text-slate-700")}>R3:{d.r3Pct}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    '服务': (
      <div className="grid grid-cols-2 gap-6">
        <div className="dashboard-card p-5">
          <h3 className="text-xs font-bold text-slate-700 mb-3">服务指标达标情况</h3>
          <div className="space-y-3">
            {[
              { label: '随访完成率', value: area.followupRate, target: 95 },
              { label: '家医签约率', value: area.signingRate, target: 75 },
              { label: '基层就诊占比', value: area.primaryRate, target: 65 },
              { label: '事件处置率', value: area.disposalRate, target: 90 },
            ].map((m, i) => (
              <div key={i} className="p-3 bg-slate-50 rounded-lg">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-bold text-slate-700">{m.label}</span>
                  <span className={cn("text-sm font-black", m.value >= m.target ? "text-emerald-600" : "text-red-600")}>{m.value}%</span>
                </div>
                <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div className={cn("h-full rounded-full", m.value >= m.target ? "bg-emerald-400" : "bg-red-400")} style={{ width: `${Math.min(m.value, 100)}%` }} />
                </div>
                <div className="text-[9px] text-slate-400 mt-1 text-right">目标 {m.target}%　{m.value >= m.target ? '达标' : `差${(m.target - m.value).toFixed(1)}%`}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="dashboard-card p-5">
          <h3 className="text-xs font-bold text-slate-700 mb-3">区域内机构绩效排名</h3>
          <div className="space-y-2">
            {[`${area.name}社区中心`, `${area.name}分中心`, `${area.name}服务站`].map((org, i) => (
              <div key={org} className="p-3 bg-slate-50 rounded-lg flex items-center justify-between cursor-pointer hover:bg-blue-50"
                onClick={() => navigate({ type: 'org', id: encodeURIComponent(org) })}>
                <div className="flex items-center gap-2">
                  <span className={cn("w-5 h-5 inline-flex items-center justify-center rounded text-[10px] font-bold",
                    i === 0 ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-500")}>{i + 1}</span>
                  <span className="text-xs font-bold text-slate-800">{org}</span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    '费用': (
      <div className="grid grid-cols-2 gap-6">
        <div className="dashboard-card p-5">
          <h3 className="text-xs font-bold text-slate-700 mb-3">费用构成</h3>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={[{name:'基金支付',value:65},{name:'个人自付',value:18},{name:'个人账户',value:10},{name:'其他',value:7}]}
                  innerRadius={50} outerRadius={75} paddingAngle={4} dataKey="value" label={({name, value}: any) => `${name} ${value}%`}>
                  {['#3b82f6','#ef4444','#f59e0b','#8b5cf6'].map((c,i)=><Cell key={i} fill={c}/>)}
                </Pie>
                <Tooltip formatter={(v: number) => [`${v}%`, '']} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="dashboard-card p-5">
          <h3 className="text-xs font-bold text-slate-700 mb-3">高额自付人群</h3>
          <div className="space-y-3">
            <div className="p-3 bg-red-50 rounded-lg border border-red-100">
              <div className="text-[10px] text-red-500 font-bold">高额自付人数</div>
              <div className="text-2xl font-black text-red-600">{area.highCostCount}<span className="text-xs ml-1">人</span></div>
              <div className="text-[10px] text-red-400 mt-1">年度自付超灾难性阈值(12,800元)</div>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg">
              <div className="text-[10px] text-slate-500 font-bold">自付占比</div>
              <div className={cn("text-2xl font-black", area.selfPayPct > 15 ? "text-red-600" : "text-emerald-600")}>{area.selfPayPct}%</div>
              <div className="text-[10px] text-slate-400 mt-1">预警线 15%</div>
            </div>
          </div>
        </div>
      </div>
    ),
    '事件': (
      <div className="dashboard-card p-5">
        <h3 className="text-xs font-bold text-slate-700 mb-3">区域预警事件</h3>
        <div className="space-y-2">
          {[
            { title: '费用环比增长预警', level: 'high', detail: `${area.name}辖区机构费用环比超15%`, time: '2026-02-28 08:30' },
            { title: '随访逾期率预警', level: area.followupRate < 93 ? 'high' : 'medium', detail: `随访完成率${area.followupRate}%`, time: '2026-02-27 16:00' },
            { title: '待处理事件堆积', level: area.pendingCount > 3 ? 'high' : 'medium', detail: `当前待处理${area.pendingCount}条`, time: '2026-02-28 09:00' },
          ].map((e, i) => (
            <div key={i} className={cn("p-3 rounded-lg border flex items-start gap-2 cursor-pointer hover:shadow-sm",
              e.level === 'high' ? "bg-red-50 border-red-100" : "bg-amber-50 border-amber-100"
            )} onClick={() => navigate({ type: 'events' })}>
              <AlertTriangle className={cn("w-3.5 h-3.5 mt-0.5 shrink-0", e.level === 'high' ? "text-red-500" : "text-amber-500")} />
              <div className="flex-1">
                <div className="text-xs font-bold text-slate-800">{e.title}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">{e.detail}</div>
                <div className="text-[9px] text-slate-400 mt-1">{e.time}</div>
              </div>
            </div>
          ))}
        </div>
        <Btn variant="secondary" className="w-full mt-4" onClick={() => navigate({ type: 'events' })}>查看全部事件</Btn>
      </div>
    ),
    '运营': (
      <div className="grid grid-cols-2 gap-6">
        <div className="dashboard-card p-5">
          <h3 className="text-xs font-bold text-slate-700 mb-3">运营指标</h3>
          <div className="space-y-3">
            {[
              { label: '建档覆盖率', value: area.coverageRate, target: 80, good: area.coverageRate >= 80 },
              { label: '任务完成率', value: area.taskRate, target: 80, good: area.taskRate >= 80 },
            ].map((m, i) => (
              <div key={i} className="p-3 bg-slate-50 rounded-lg">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-bold text-slate-700">{m.label}</span>
                  <span className={cn("text-lg font-black", m.good ? "text-emerald-600" : "text-red-600")}>{m.value}%</span>
                </div>
                <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div className={cn("h-full rounded-full", m.good ? "bg-emerald-400" : "bg-red-400")} style={{ width: `${Math.min(m.value, 100)}%` }} />
                </div>
                <div className="text-[9px] text-slate-400 mt-1">目标 {m.target}%</div>
              </div>
            ))}
          </div>
        </div>
        <div className="dashboard-card p-5">
          <h3 className="text-xs font-bold text-slate-700 mb-3">用户活跃概况</h3>
          <div className="space-y-3">
            <div className="p-3 bg-blue-50 rounded-lg">
              <div className="text-[10px] text-blue-500 font-bold">月活跃用户</div>
              <div className="text-2xl font-black text-blue-700">{area.mau.toLocaleString()}</div>
            </div>
            <Btn variant="secondary" className="w-full" onClick={() => navigate({ type: 'population' })}>查看人群清单</Btn>
          </div>
        </div>
      </div>
    ),
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-[1600px] mx-auto p-6 space-y-6">
        <PageHeader
          title={`区域画像 · ${area.name}`}
          breadcrumbs={[{ label: '综合治理驾驶舱', nav: { type: 'main' } }, { label: '区域画像' }, { label: area.name }]}
          navigate={navigate}
        />

        {/* 维度切换 */}
        <div className="flex gap-2">
          {['人群', '服务', '费用', '事件', '运营'].map(d => (
            <button key={d} onClick={() => setActiveDim(d)}
              className={cn("px-4 py-2 rounded-lg text-xs font-bold border transition-all",
                activeDim === d ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              )}>{d}</button>
          ))}
        </div>

        {/* 维度核心KPI */}
        <div className="grid grid-cols-4 gap-3">
          {dimKpis[activeDim]?.map((k, i) => <StatCard key={i} label={k.label} value={k.value} unit={k.unit} />)}
        </div>

        <div className="grid grid-cols-4 gap-6">
          <div className="col-span-3">
            {/* 维度差异化详情 */}
            {dimPanelContent[activeDim]}
          </div>

          <div className="space-y-6">
            <div className="dashboard-card p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-3">区域概况</h3>
              <div className="space-y-2">
                <div className="p-3 bg-blue-50 rounded-lg">
                  <div className="text-[10px] text-blue-500 font-bold">HGI 均分</div>
                  <div className="text-xl font-black text-blue-700">{area.hgi}</div>
                  <div className="text-[10px] text-blue-400">中位数 {area.hgiMedian}</div>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg">
                  <div className="text-[10px] text-slate-500 font-bold">风险等级</div>
                  <div className={cn("text-xl font-black", area.riskLevel === 'high' ? "text-red-600" : area.riskLevel === 'medium' ? "text-orange-600" : "text-emerald-600")}>
                    {area.riskLevel === 'high' ? '高风险' : area.riskLevel === 'medium' ? '中风险' : '低风险'}
                  </div>
                </div>
              </div>
            </div>

            <div className="dashboard-card p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-3">快捷操作</h3>
              <div className="space-y-2">
                <Btn variant="secondary" className="w-full" onClick={() => navigate({ type: 'events' })}>查看区域事件</Btn>
                <Btn variant="secondary" className="w-full" onClick={() => navigate({ type: 'population' })}>查看人群清单</Btn>
              </div>
            </div>

            <div className="dashboard-card p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-3">区域内机构</h3>
              <div className="space-y-2">
                {[`${area.name}社区中心`, `${area.name}分中心`, `${area.name}服务站`].map(org => (
                  <div key={org} className="p-3 bg-slate-50 rounded-lg cursor-pointer hover:bg-blue-50" onClick={() => navigate({ type: 'org', id: encodeURIComponent(org) })}>
                    <span className="text-xs font-bold text-slate-800">{org}</span>
                    <div className="text-[10px] text-blue-600 font-bold mt-0.5 flex items-center gap-0.5">机构画像 <ArrowRight className="w-3 h-3" /></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 机构画像
// ═══════════════════════════════════════════════════════════════════════════

function OrgProfile({ orgId, navigate }: { orgId: string; navigate: (sp: SubPage) => void }) {
  const [activeTab, setActiveTab] = useState('overview');
  const name = decodeURIComponent(orgId || '');

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-[1600px] mx-auto p-6 space-y-6">
        {/* Hero */}
        <div className="dashboard-card bg-gradient-to-r from-blue-600 to-blue-700 p-6 text-white border-none">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-white/20 rounded-xl flex items-center justify-center">
                <Hospital className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-black">{name}</h1>
                <div className="flex items-center gap-4 text-xs opacity-80 mt-1">
                  <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{cityConfig.districts[0] ?? '杨浦区'}</span>
                  <span className="flex items-center gap-1"><Phone className="w-3 h-3" />021-6543XXXX</span>
                  <span className="bg-white/20 px-2 py-0.5 rounded-full text-[10px]">社区卫生服务中心</span>
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => navigate({ type: 'main' })} className="px-3 py-2 rounded-lg text-xs font-bold bg-white/10 border border-white/20 hover:bg-white/20">返回</button>
              <button onClick={() => navigate({ type: 'directive', id: 'new' })} className="px-3 py-2 rounded-lg text-xs font-bold bg-white text-blue-600 hover:bg-white/90">下发整改指令</button>
            </div>
          </div>
        </div>

        {/* KPI */}
        <div className="grid grid-cols-8 gap-3">
          {[
            { l: '质量评分', v: '94.2', u: '分' }, { l: '等级', v: '优秀' },
            { l: '随访完成率', v: '96.4%' }, { l: '长护闭环率', v: '92.1%' },
            { l: '高风险响应', v: '98.5%' }, { l: '费用偏差', v: '+2.4%' },
            { l: '逾期任务', v: '3', u: '个' }, { l: '均响应时长', v: '1.2', u: 'h' },
          ].map((s, i) => <StatCard key={i} label={s.l} value={s.v} unit={s.u} />)}
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-slate-200 pb-0">
          {[
            { id: 'overview', label: '运行概览', icon: Activity },
            { id: 'people', label: '人群结构', icon: Users },
            { id: 'events', label: '异常与事件', icon: AlertCircle },
            { id: 'directives', label: '指令与工单', icon: ClipboardList },
          ].map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={cn("flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold border-b-2 transition-all -mb-[1px]",
                activeTab === tab.id ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-700"
              )}>
              <tab.icon className="w-3.5 h-3.5" />{tab.label}
            </button>
          ))}
        </div>

        <div className="min-h-[400px]">
          {activeTab === 'overview' && (
            <div className="grid grid-cols-2 gap-6">
              <div className="dashboard-card p-5">
                <h3 className="text-xs font-bold text-slate-700 mb-3">业务趋势</h3>
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={[{m:'9月',v:91},{m:'10月',v:92},{m:'11月',v:93},{m:'12月',v:94},{m:'1月',v:95},{m:'2月',v:96}]}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="m" axisLine={false} tickLine={false} tick={{fontSize:10}} />
                      <YAxis domain={[88,100]} axisLine={false} tickLine={false} tick={{fontSize:10}} />
                      <Tooltip />
                      <Line type="monotone" dataKey="v" stroke="#3b82f6" strokeWidth={2} dot={{r:3}} name="随访完成率%" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="dashboard-card p-5">
                <h3 className="text-xs font-bold text-slate-700 mb-3">服务结构</h3>
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={[{name:'门诊',value:65},{name:'住院',value:15},{name:'长护',value:12},{name:'其他',value:8}]}
                        innerRadius={50} outerRadius={75} paddingAngle={4} dataKey="value">
                        {['#3b82f6','#8b5cf6','#10b981','#f59e0b'].map((c,i)=><Cell key={i} fill={c}/>)}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
          {activeTab === 'events' && (
            <div className="dashboard-card p-5 space-y-3">
              <h3 className="text-xs font-bold text-slate-700 mb-3">预警事件列表</h3>
              {[1,2,3].map(i => (
                <div key={i} className="p-3 border border-slate-100 rounded-lg flex items-center justify-between hover:bg-blue-50/30 cursor-pointer"
                  onClick={() => navigate({ type: 'events' })}>
                  <div className="flex items-center gap-2">
                    <Badge type="error">异常</Badge>
                    <span className="text-xs font-bold text-slate-800">医疗费用环比异常上涨</span>
                  </div>
                  <span className="text-[10px] text-slate-400">2026-02-28 10:00</span>
                </div>
              ))}
            </div>
          )}
          {activeTab === 'people' && (
            <div className="dashboard-card p-5">
              <h3 className="text-xs font-bold text-slate-700 mb-3">管辖人群概况</h3>
              <div className="grid grid-cols-4 gap-3 mb-4">
                {[{l:'R0',v:'420',c:'bg-emerald-50 text-emerald-700'},{l:'R1',v:'360',c:'bg-blue-50 text-blue-700'},
                  {l:'R2',v:'180',c:'bg-amber-50 text-amber-700'},{l:'R3',v:'80',c:'bg-red-50 text-red-700'}].map(r=>
                  <div key={r.l} className={cn("p-3 rounded-lg text-center",r.c)}>
                    <div className="text-[10px] font-bold">{r.l}</div>
                    <div className="text-lg font-black">{r.v}人</div>
                  </div>
                )}
              </div>
              <Btn variant="secondary" className="w-full" onClick={() => navigate({ type: 'population' })}>查看完整人群清单</Btn>
            </div>
          )}
          {activeTab === 'directives' && (
            <div className="dashboard-card p-5 space-y-3">
              <h3 className="text-xs font-bold text-slate-700 mb-3">指令记录</h3>
              {[{id:'DIR10234',t:'费用核查',s:'处理中'},{id:'DIR10189',t:'随访整改',s:'已关闭'}].map(d=>
                <div key={d.id} className="p-3 border border-slate-100 rounded-lg flex items-center justify-between hover:bg-blue-50/30 cursor-pointer"
                  onClick={()=>navigate({ type: 'directive', id: d.id })}>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-800">{d.id} - {d.t}</span>
                    <Badge type={d.s==='处理中'?'info':'success'}>{d.s}</Badge>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 病种专题
// ═══════════════════════════════════════════════════════════════════════════

function DiseaseSpecial({ diseaseCode, navigate }: { diseaseCode: string; navigate: (sp: SubPage) => void }) {
  const name = decodeURIComponent(diseaseCode || '');

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-[1600px] mx-auto p-6 space-y-6">
        <PageHeader
          title={`${name} 专题分析`}
          breadcrumbs={[{ label: '综合治理驾驶舱', nav: { type: 'main' } }, { label: '病种专题' }, { label: name }]}
          navigate={navigate}
        />

        <div className="grid grid-cols-4 gap-3">
          <StatCard label="患者人数" value="8,420" unit="人" />
          <StatCard label="R3占比" value="17.2%" />
          <StatCard label="人均费用" value="0.86" unit="万" />
          <StatCard label="自付占比" value="14.8%" />
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="dashboard-card p-5">
            <h3 className="text-xs font-bold text-slate-700 mb-3">随访与依从</h3>
            <div className="h-[180px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={[{m:'9月',v:88},{m:'10月',v:90},{m:'11月',v:89},{m:'12月',v:91},{m:'1月',v:92},{m:'2月',v:93}]}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="m" axisLine={false} tickLine={false} tick={{fontSize:10}} />
                  <YAxis domain={[85,95]} axisLine={false} tickLine={false} tick={{fontSize:10}} />
                  <Tooltip />
                  <Line type="monotone" dataKey="v" stroke="#3b82f6" strokeWidth={2} dot={{r:3}} name="随访完成率%" />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 p-3 bg-slate-50 rounded-lg">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-600 font-bold">用药覆盖天数比例 (PDC)</span>
                <span className="font-black text-blue-600">78.4%</span>
              </div>
              <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden mt-1.5">
                <div className="h-full bg-blue-500 rounded-full" style={{ width: '78.4%' }} />
              </div>
            </div>
          </div>

          <div className="dashboard-card p-5">
            <h3 className="text-xs font-bold text-slate-700 mb-3">费用结构</h3>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={[{name:'门诊',value:45},{name:'住院',value:30},{name:'药品',value:15},{name:'长护',value:10}]}
                    innerRadius={45} outerRadius={70} paddingAngle={4} dataKey="value"
                    label={({name, value}: any) => `${name} ${value}%`}>
                    {['#3b82f6','#8b5cf6','#f59e0b','#10b981'].map((c,i)=><Cell key={i} fill={c}/>)}
                  </Pie>
                  <Tooltip formatter={(v: number) => [`${v}%`, '']} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex gap-4 justify-center mt-2">
              {[{name:'门诊',color:'#3b82f6'},{name:'住院',color:'#8b5cf6'},{name:'药品',color:'#f59e0b'},{name:'长护',color:'#10b981'}].map(d =>
                <div key={d.name} className="flex items-center gap-1.5 text-[10px]">
                  <div className="w-2.5 h-2.5 rounded-full" style={{backgroundColor:d.color}} />
                  <span className="text-slate-600">{d.name}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Action card */}
        <div className="dashboard-card p-5 bg-blue-50 border-blue-200">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">患者清单入口</h3>
              <p className="text-[11px] text-slate-500 mt-1">当前筛选条件下共有 8,420 名患者，其中 1,448 名为高风险 R3 人群。</p>
            </div>
            <Btn variant="primary" onClick={() => navigate({ type: 'population' })}>查看患者清单</Btn>
          </div>
        </div>

        {/* Tasks */}
        <div className="dashboard-card p-5">
          <h3 className="text-xs font-bold text-slate-700 mb-3">健康任务方案</h3>
          <div className="space-y-3">
            {[
              { name: '血压每日监测', freq: '1次/天', trigger: 'R2及以上人群', score: '+5' },
              { name: '季度并发症筛查', freq: '1次/季', trigger: '全量人群', score: '+15' },
              { name: '用药依从性随访', freq: '1次/月', trigger: 'PDC<80%人群', score: '+10' },
            ].map(task => (
              <div key={task.name} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div>
                  <div className="text-xs font-bold text-slate-800">{task.name}</div>
                  <div className="flex gap-4 text-[10px] text-slate-500 mt-0.5">
                    <span>频次: {task.freq}</span>
                    <span>触发: {task.trigger}</span>
                  </div>
                </div>
                <span className="text-xs font-black text-emerald-600">提升评分 {task.score}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 人群清单
// ═══════════════════════════════════════════════════════════════════════════

function PopulationList({ navigate }: { navigate: (sp: SubPage) => void }) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const mockData = [
    { id: 'P001', name: '张*华', age: 68, risk: 'R3', score: 58.4, costRisk: '高', selfPay: '2.8万', org: '控江医院', follow: '逾期' },
    { id: 'P002', name: '李*明', age: 72, risk: 'R3', score: 62.1, costRisk: '中', selfPay: '1.2万', org: '五角场中心', follow: '正常' },
    { id: 'P003', name: '王*芬', age: 65, risk: 'R2', score: 74.5, costRisk: '低', selfPay: '0.6万', org: '控江中心', follow: '正常' },
    { id: 'P004', name: '赵*强', age: 59, risk: 'R1', score: 82.8, costRisk: '低', selfPay: '0.3万', org: '四平中心', follow: '正常' },
    { id: 'P005', name: '孙*玲', age: 78, risk: 'R3', score: 54.2, costRisk: '高', selfPay: '3.4万', org: '控江医院', follow: '逾期' },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-[1600px] mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between">
          <PageHeader title="人群清单" breadcrumbs={[{ label: '综合治理驾驶舱', nav: { type: 'main' } }, { label: '人群清单' }]} navigate={navigate} />
          <Btn variant="primary" onClick={() => alert('已导出清单')}>
            <Download className="w-3.5 h-3.5 mr-1" /> 导出清单
          </Btn>
        </div>

        <div className="dashboard-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input type="text" placeholder="搜索姓名/ID..." className="pl-8 pr-3 py-1.5 w-[200px] border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-500" />
              </div>
              <Btn variant="secondary">高级筛选 <ChevronDown className="w-3 h-3 ml-1" /></Btn>
            </div>
            {selectedIds.length > 0 && (
              <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg">
                <span className="text-[10px] text-slate-500">已选 {selectedIds.length} 人</span>
                <Btn variant="primary">批量下发任务</Btn>
                <Btn variant="secondary">批量通知</Btn>
              </div>
            )}
          </div>

          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="py-2 px-2 text-left"><input type="checkbox" onChange={(e) => setSelectedIds(e.target.checked ? mockData.map(d => d.id) : [])} /></th>
                <th className="py-2 px-2 text-left text-[10px] font-bold text-slate-400">姓名</th>
                <th className="py-2 px-2 text-left text-[10px] font-bold text-slate-400">年龄</th>
                <th className="py-2 px-2 text-left text-[10px] font-bold text-slate-400">风险</th>
                <th className="py-2 px-2 text-left text-[10px] font-bold text-slate-400">HGI</th>
                <th className="py-2 px-2 text-left text-[10px] font-bold text-slate-400">费用风险</th>
                <th className="py-2 px-2 text-left text-[10px] font-bold text-slate-400">近12月自付</th>
                <th className="py-2 px-2 text-left text-[10px] font-bold text-slate-400">机构</th>
                <th className="py-2 px-2 text-left text-[10px] font-bold text-slate-400">随访</th>
                <th className="py-2 px-2 text-right text-[10px] font-bold text-slate-400">操作</th>
              </tr>
            </thead>
            <tbody>
              {mockData.map(p => (
                <tr key={p.id} className="border-b border-slate-50 hover:bg-blue-50/30">
                  <td className="py-2.5 px-2"><input type="checkbox" checked={selectedIds.includes(p.id)} onChange={(e) => setSelectedIds(prev => e.target.checked ? [...prev, p.id] : prev.filter(id => id !== p.id))} /></td>
                  <td className="py-2.5 px-2"><div><span className="font-bold">{p.name}</span><div className="text-[9px] text-slate-400">{p.id}</div></div></td>
                  <td className="py-2.5 px-2">{p.age}</td>
                  <td className="py-2.5 px-2"><Badge type={p.risk === 'R3' ? 'error' : p.risk === 'R2' ? 'warning' : 'success'}>{p.risk}</Badge></td>
                  <td className="py-2.5 px-2 font-bold">{p.score}</td>
                  <td className="py-2.5 px-2"><Badge type={p.costRisk === '高' ? 'error' : p.costRisk === '中' ? 'warning' : 'success'}>{p.costRisk}</Badge></td>
                  <td className="py-2.5 px-2 text-red-600 font-bold">{p.selfPay}</td>
                  <td className="py-2.5 px-2">{p.org}</td>
                  <td className="py-2.5 px-2"><Badge type={p.follow === '逾期' ? 'error' : 'success'}>{p.follow}</Badge></td>
                  <td className="py-2.5 px-2 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button className="p-1 text-slate-400 hover:text-blue-600 rounded" title="查看档案"><User className="w-3.5 h-3.5" /></button>
                      <button className="p-1 text-slate-400 hover:text-blue-600 rounded" title="通知"><MessageSquare className="w-3.5 h-3.5" /></button>
                      <button className="p-1 text-slate-400 hover:text-blue-600 rounded" title="任务"><ClipboardList className="w-3.5 h-3.5" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 事件清单
// ═══════════════════════════════════════════════════════════════════════════

function EventList({ navigate }: { navigate: (sp: SubPage) => void }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);

  const mockEvents = [
    { id: 'E001', title: '医疗费用环比异常上涨', level: 'error', object: '控江医院', threshold: '>15%', time: '2026-02-28 09:00', dept: '医保科', status: 'pending' },
    { id: 'E002', title: '随访逾期率连续上涨', level: 'warning', object: '五角场中心', threshold: '>10%', time: '2026-02-28 08:30', dept: '社管中心', status: 'processing' },
    { id: 'E003', title: '高额自付人数激增', level: 'error', object: '四平路街道', threshold: '+50人', time: '2026-02-27 16:00', dept: '社保中心', status: 'pending' },
    { id: 'E004', title: '30天再入院率超标', level: 'error', object: '心衰人群', threshold: '>12%', time: '2026-02-27 14:00', dept: '医务科', status: 'closed' },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-[1600px] mx-auto p-6 space-y-6">
        <PageHeader title="事件清单" breadcrumbs={[{ label: '综合治理驾驶舱', nav: { type: 'main' } }, { label: '事件清单' }]} navigate={navigate} />

        <div className="dashboard-card p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input type="text" placeholder="搜索事件..." className="pl-8 pr-3 py-1.5 w-[200px] border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-500" />
            </div>
            <select className="py-1.5 px-2 border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-500">
              <option>全部状态</option><option>待处理</option><option>处理中</option><option>已关闭</option>
            </select>
            <select className="py-1.5 px-2 border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-500">
              <option>全部类型</option><option>机构异常</option><option>费用异常</option><option>随访逾期</option><option>质量事件</option>
            </select>
          </div>

          <div className="space-y-2">
            {mockEvents.map(event => (
              <div key={event.id} className="p-4 border border-slate-100 rounded-xl flex items-center justify-between hover:border-blue-300 transition-all">
                <div className="flex items-center gap-3">
                  <div className={cn("w-9 h-9 rounded-full flex items-center justify-center",
                    event.level === 'error' ? "bg-red-50 text-red-500" : "bg-amber-50 text-amber-500")}>
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">{event.title}</span>
                      <Badge type={event.level === 'error' ? 'error' : 'warning'}>{event.level === 'error' ? '高' : '中'}</Badge>
                      <Badge type={event.status === 'pending' ? 'error' : event.status === 'processing' ? 'info' : 'success'}>
                        {event.status === 'pending' ? '待处理' : event.status === 'processing' ? '处理中' : '已关闭'}
                      </Badge>
                    </div>
                    <div className="flex gap-3 text-[10px] text-slate-400 mt-1">
                      <span>对象: {event.object}</span>
                      <span>阈值: {event.threshold}</span>
                      <span>{event.time}</span>
                      <span>{event.dept}</span>
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Btn variant="secondary" onClick={() => { setSelectedEvent(event); setDrawerOpen(true); }}>
                    <Eye className="w-3 h-3 mr-1" />详情
                  </Btn>
                  {event.status !== 'closed' && (
                    <Btn variant="primary" onClick={() => navigate({ type: 'directive', id: 'new' })}>
                      <ClipboardList className="w-3 h-3 mr-1" />下发指令
                    </Btn>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Drawer */}
        {drawerOpen && (
          <div className="fixed inset-0 z-[110]">
            <div className="absolute inset-0 bg-black/30" onClick={() => setDrawerOpen(false)} />
            <div className="absolute top-0 right-0 h-full w-[480px] bg-white shadow-2xl p-6 overflow-y-auto">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-sm font-black text-slate-900">事件详情</h2>
                <button onClick={() => setDrawerOpen(false)}><X className="w-5 h-5 text-slate-400" /></button>
              </div>
              {selectedEvent && (
                <div className="space-y-6">
                  <div className="p-4 bg-slate-50 rounded-xl space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{selectedEvent.title}</span>
                      <Badge type={selectedEvent.level as any}>{selectedEvent.level}</Badge>
                    </div>
                    <div className="h-[120px] bg-white rounded border border-slate-200 flex items-center justify-center text-[11px] text-slate-400">事件趋势小图占位</div>
                  </div>
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold text-slate-700">关联资源</h3>
                    <div className="grid grid-cols-2 gap-3">
                      <button onClick={() => { setDrawerOpen(false); navigate({ type: 'population' }); }}
                        className="p-3 border border-slate-200 rounded-xl text-left hover:border-blue-300">
                        <div className="text-[10px] text-slate-400">关联人群</div>
                        <div className="text-sm font-black mt-0.5">1,240 人</div>
                      </button>
                      <button className="p-3 border border-slate-200 rounded-xl text-left hover:border-blue-300">
                        <div className="text-[10px] text-slate-400">关联工单</div>
                        <div className="text-sm font-black mt-0.5">3 单</div>
                      </button>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold text-slate-700">处置记录</h3>
                    <div className="space-y-4 relative before:absolute before:left-[6px] before:top-2 before:bottom-2 before:w-[1px] before:bg-slate-200">
                      {[{ time: '2026-02-28 10:00', text: '系统自动触发预警' },{ time: '2026-02-28 10:05', text: '管理员已查看事件' }].map((log, idx) => (
                        <div key={idx} className="pl-5 relative">
                          <div className="absolute left-0 top-1 w-[13px] h-[13px] rounded-full bg-white border-2 border-blue-500" />
                          <div className="text-[10px] text-slate-400">{log.time}</div>
                          <div className="text-xs text-slate-700">{log.text}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 指令详情
// ═══════════════════════════════════════════════════════════════════════════

function DirectiveDetail({ directiveId, navigate }: { directiveId: string; navigate: (sp: SubPage) => void }) {
  const [status, setStatus] = useState('processing');
  const isNew = directiveId === 'new';
  const [requirement, setRequirement] = useState('');
  const [directiveType, setDirectiveType] = useState('audit');

  if (isNew) {
    // New directive form
    return (
      <div className="min-h-screen bg-slate-50">
        <div className="max-w-[800px] mx-auto p-6 space-y-6">
          <PageHeader title="下发指令" breadcrumbs={[{ label: '综合治理驾驶舱', nav: { type: 'main' } }, { label: '下发指令' }]} navigate={navigate} />

          <div className="dashboard-card p-6 space-y-6">
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700">指令类型</label>
                <div className="flex gap-2">
                  {[{ id: 'audit', label: '监管核查' }, { id: 'rectify', label: '服务整改' }, { id: 'operation', label: '运营触达' }].map(opt => (
                    <button key={opt.id} onClick={() => setDirectiveType(opt.id)}
                      className={cn("flex-1 py-2 rounded-lg text-xs font-bold border transition-all",
                        directiveType === opt.id ? "bg-blue-50 border-blue-500 text-blue-600" : "bg-white border-slate-200 text-slate-500")}>
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700">对象</label>
                <div className="py-2 px-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800">未指定</div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700">牵头部门</label>
                <select className="w-full py-2 px-3 border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-500">
                  <option>医保科</option><option>社保中心</option><option>社管中心</option><option>慢病办</option><option>医务科</option><option>长护办</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700">截止时间</label>
                <input type="date" className="w-full py-2 px-3 border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-500" defaultValue="2026-03-07" />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700">具体要求</label>
              <textarea className="w-full h-[120px] p-3 border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-500 resize-none"
                placeholder="请详细描述指令要求，至少30字..."
                value={requirement} onChange={e => setRequirement(e.target.value)} />
              <div className="text-[10px] text-slate-400 text-right">{requirement.length}/500</div>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700">附件</label>
              <div className="border-2 border-dashed border-slate-200 rounded-lg p-6 flex flex-col items-center text-slate-400 hover:border-blue-400 hover:bg-blue-50/30 cursor-pointer transition-all">
                <Upload className="w-6 h-6 mb-1.5" />
                <span className="text-xs">点击或拖拽文件上传</span>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <Btn variant="secondary" onClick={() => navigate({ type: 'main' })}>取消</Btn>
              <Btn variant="primary" onClick={() => {
                if (requirement.length < 30) { alert('具体要求至少输入30字'); return; }
                const id = 'DIR' + Math.floor(Math.random() * 100000);
                navigate({ type: 'directive', id });
              }}>确认下发</Btn>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Existing directive detail
  const logs = [
    { time: '2026-02-28 10:00', action: '下发指令', user: '系统管理员', desc: '指令已下发至医保科' },
    { time: '2026-02-28 10:30', action: '指令受理', user: '医保科-张科长', desc: '已受理，正在进行数据核查' },
    { time: '2026-02-28 14:00', action: '提交进展', user: '医保科-张科长', desc: '已完成初步核查，发现3处异常，正在约谈机构' },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-[1600px] mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-black text-slate-900">指令单：{directiveId}</h1>
            <Badge type={status === 'processing' ? 'info' : 'success'}>{status === 'processing' ? '处理中' : '已关闭'}</Badge>
          </div>
          <button onClick={() => navigate({ type: 'main' })} className="flex items-center gap-1 text-xs text-slate-500 hover:text-blue-600 px-3 py-1.5 rounded-lg border border-slate-200 bg-white">
            <ChevronLeft className="w-3.5 h-3.5" /> 返回
          </button>
        </div>

        <div className="grid grid-cols-3 gap-6">
          <div className="col-span-2 space-y-6">
            <div className="dashboard-card p-5">
              <h3 className="text-xs font-bold text-slate-700 mb-4">指令内容</h3>
              <div className="grid grid-cols-3 gap-4 mb-4">
                {[{ l: '对象', v: '控江医院' }, { l: '牵头部门', v: '医保科' }, { l: '截止时间', v: '2026-03-07' }].map(item => (
                  <div key={item.l}>
                    <div className="text-[10px] text-slate-400">{item.l}</div>
                    <div className="text-xs font-bold text-slate-800 mt-0.5">{item.v}</div>
                  </div>
                ))}
              </div>
              <div className="p-4 bg-slate-50 rounded-lg">
                <div className="text-[10px] font-bold text-slate-400 mb-1">具体要求</div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  针对控江医院近期医疗费用环比上涨 16.8% 的异常情况，请医保科牵头进行专项核查。核查重点包括：门诊大病处方合规性、高额耗材使用情况以及是否存在分解住院等行为。请于 7 个工作日内提交核查报告及整改建议。
                </p>
              </div>
            </div>

            <div className="dashboard-card p-5">
              <h3 className="text-xs font-bold text-slate-700 mb-4">处置进度</h3>
              <div className="space-y-5 relative before:absolute before:left-[10px] before:top-2 before:bottom-2 before:w-[2px] before:bg-slate-200">
                {logs.map((log, idx) => (
                  <div key={idx} className="pl-8 relative">
                    <div className="absolute left-0 top-1 w-[22px] h-[22px] rounded-full bg-white border-2 border-blue-500 flex items-center justify-center">
                      <div className="w-2 h-2 rounded-full bg-blue-500" />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800">{log.action}</span>
                      <span className="text-[10px] text-slate-400">{log.time}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">操作人：{log.user}</div>
                    <div className="text-xs text-slate-700 mt-1.5 p-3 bg-slate-50 rounded-lg">{log.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="dashboard-card p-5">
              <h3 className="text-xs font-bold text-slate-700 mb-3">结果指标变化</h3>
              <div className="space-y-3">
                {[
                  { l: '费用偏差', from: '+16.8%', to: '+12.4%', trend: 'down' },
                  { l: '随访完成率', from: '89.4%', to: '91.2%', trend: 'up' },
                  { l: '逾期工单', from: '14', to: '8', trend: 'down' },
                ].map(m => (
                  <div key={m.l} className="p-3 bg-slate-50 rounded-lg">
                    <div className="text-[10px] text-slate-400">{m.l}</div>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-xs text-slate-500">{m.from}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-300" />
                      <span className={cn("text-sm font-black", m.trend === 'up' ? "text-emerald-600" : "text-red-600")}>{m.to}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="dashboard-card p-5">
              <h3 className="text-xs font-bold text-slate-700 mb-3">关联系统同步</h3>
              <div className="space-y-2">
                {[{ l: '已同步到居民端', v: true }, { l: '已同步到家医端', v: true }].map(s => (
                  <div key={s.l} className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">{s.l}</span>
                    <Badge type="success">是</Badge>
                  </div>
                ))}
                <div className="text-[9px] text-slate-400 italic mt-2">
                  * 指令下发后，相关任务已自动推送至对应的家医团队工作台及居民健康档案。
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Btn variant="primary" className="w-full" onClick={() => setStatus('closed')}>关闭指令</Btn>
              <Btn variant="secondary" className="w-full">申请复核</Btn>
              <Btn variant="secondary" className="w-full">提交进展</Btn>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 治理周报
// ═══════════════════════════════════════════════════════════════════════════

function WeeklyReport({ navigate }: { navigate: (sp: SubPage) => void }) {
  return (
    <div className="min-h-screen bg-slate-50 py-6">
      <div className="max-w-[1000px] mx-auto bg-white rounded-xl shadow-lg p-8 space-y-8">
        <div className="flex items-center justify-between border-b border-slate-200 pb-6">
          <div>
            <h1 className="text-2xl font-black text-slate-900">治理周报</h1>
            <p className="text-xs text-slate-500 mt-1">统计周期：2026-02-22 至 2026-02-28</p>
          </div>
          <div className="flex gap-2">
            <Btn variant="secondary" onClick={() => { alert('PDF已生成'); }}>
              <FileDown className="w-3.5 h-3.5 mr-1" /> 导出PDF
            </Btn>
            <Btn variant="primary">
              <Send className="w-3.5 h-3.5 mr-1" /> 发送领导阅示
            </Btn>
          </div>
        </div>

        {/* KPI */}
        <section className="space-y-4">
          <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-blue-600" /> 核心指标摘要
          </h2>
          <div className="grid grid-cols-5 gap-3">
            {OVERVIEW_METRICS.slice(0, 5).map((m, i) => (
              <div key={i} className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                <div className="text-[10px] text-slate-500 font-bold">{m.label}</div>
                <div className="text-lg font-black text-slate-900 mt-1">{m.value}{m.unit}</div>
                <div className={cn("text-[10px] font-bold mt-0.5", m.isUp ? "text-red-500" : "text-emerald-500")}>
                  {m.isUp ? '↑' : '↓'} {m.trend}%
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Conclusions */}
        <section className="space-y-4">
          <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" /> 五维度治理结论
          </h2>
          <div className="grid grid-cols-2 gap-6">
            {[
              { title: '人群维度', points: ['R3高风险人群规模趋于稳定', '健康保障指数平均分提升0.8分', '糖尿病人群管理依从性显著提高'] },
              { title: '费用维度', points: ['全区医疗总费用环比下降1.2%', '个人自付占比控制在15%以内', '高额费用预警响应速度提升20%'] },
              { title: '服务维度', points: ['基层就诊占比达66.4%，超目标值', '随访按期完成率保持在93%以上', '家医签约服务满意度持续向好'] },
              { title: '事件维度', points: ['本周共处置预警事件26条', '重大质量安全事件零发生', '指令闭环率达到94.2%'] },
            ].map(dim => (
              <div key={dim.title}>
                <h3 className="text-xs font-bold text-slate-800 mb-2">{dim.title}</h3>
                <ul className="space-y-1">
                  {dim.points.map((p, i) => (
                    <li key={i} className="text-[11px] text-slate-600 flex items-start gap-2">
                      <span className="mt-1.5 w-1 h-1 rounded-full bg-blue-500 shrink-0" />{p}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Directives */}
        <section className="space-y-4">
          <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-500" /> 本周重点指令与完成情况
          </h2>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left border-b border-slate-200 text-slate-400">
                <th className="pb-2 text-[10px] font-bold">指令内容</th>
                <th className="pb-2 text-[10px] font-bold">对象</th>
                <th className="pb-2 text-[10px] font-bold">状态</th>
                <th className="pb-2 text-[10px] font-bold">效果</th>
              </tr>
            </thead>
            <tbody>
              {[
                { t: '费用异常核查', obj: '控江医院', s: '已关闭', e: '费用偏差-4.2%' },
                { t: '随访整改指令', obj: '五角场中心', s: '处理中', e: '完成率+2.1%' },
                { t: '高额自付专项', obj: '全区', s: '已关闭', e: '覆盖124人' },
              ].map((item, idx) => (
                <tr key={idx} className="border-b border-slate-50">
                  <td className="py-2.5 font-bold text-slate-800">{item.t}</td>
                  <td className="py-2.5 text-slate-600">{item.obj}</td>
                  <td className="py-2.5"><Badge type={item.s === '已关闭' ? 'success' : 'info'}>{item.s}</Badge></td>
                  <td className="py-2.5 text-emerald-600 font-bold">{item.e}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Suggestions */}
        <section className="p-6 bg-blue-50 rounded-xl border border-blue-100">
          <h2 className="text-sm font-black text-blue-700 mb-3">下周行动建议</h2>
          <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-700">
            <li>持续关注控江医院费用波动，建议启动第二轮结构复核。</li>
            <li>针对大桥街道建档覆盖下降问题，建议下派专项督导组。</li>
            <li>利用"运营触达"功能，针对 R2 人群开展春季慢病管理专项推送。</li>
          </ul>
        </section>

        <div className="flex justify-center pt-4">
          <Btn variant="secondary" onClick={() => navigate({ type: 'main' })}>返回驾驶舱</Btn>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 导出弹窗
// ═══════════════════════════════════════════════════════════════════════════

function ExportModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[100]">
      <div className="bg-white rounded-xl w-full max-w-[480px] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-black text-slate-900">导出报表</h2>
          <button onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button>
        </div>
        <div className="p-6 space-y-5">
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700">导出范围</label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 text-xs cursor-pointer"><input type="radio" name="range" defaultChecked />当前筛选</label>
              <label className="flex items-center gap-2 text-xs cursor-pointer"><input type="radio" name="range" />全区</label>
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700">导出内容</label>
            <div className="grid grid-cols-2 gap-2">
              {['核心指标', '当前维度图表', '待办列表', '指令处置记录'].map(item => (
                <label key={item} className="flex items-center gap-2 text-xs cursor-pointer"><input type="checkbox" defaultChecked />{item}</label>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700">导出格式</label>
            <div className="flex gap-3">
              <button className="flex-1 border border-slate-200 rounded-lg p-3 flex items-center justify-center gap-2 hover:border-blue-400 hover:bg-blue-50 transition-all">
                <FileText className="w-4 h-4 text-red-500" /><span className="text-xs font-bold">PDF</span>
              </button>
              <button className="flex-1 border border-slate-200 rounded-lg p-3 flex items-center justify-center gap-2 hover:border-blue-400 hover:bg-blue-50 transition-all">
                <FileText className="w-4 h-4 text-emerald-500" /><span className="text-xs font-bold">Excel</span>
              </button>
            </div>
          </div>
        </div>
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-3">
          <Btn variant="secondary" onClick={onClose}>取消</Btn>
          <Btn variant="primary" onClick={() => { alert('报表已生成'); onClose(); }}>确认导出</Btn>
        </div>
      </div>
    </div>
  );
}
// ═══════════════════════════════════════════════════════════════════════════
// Part3: Main Dashboard + all helper components
// No imports here — they live in Part1
// ═══════════════════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════════════════
// Filter Dropdown
// ═══════════════════════════════════════════════════════════════════════════

function FilterDropdown({ label, value, options }: { label: string; value: string; options: string[] }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(value);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(!open)}
        className={cn("flex items-center gap-1.5 px-2.5 py-1.5 border rounded-lg transition-colors",
          open ? "bg-blue-50 border-blue-300" : "bg-slate-50 border-slate-200 hover:bg-slate-100")}>
        <span className="text-[10px] text-slate-500 font-medium">{label}:</span>
        <span className="text-[11px] text-slate-900 font-bold max-w-[100px] truncate">{selected}</span>
        <ChevronDown className={cn("w-3 h-3 text-slate-400 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-1 w-52 bg-white rounded-lg shadow-lg border border-slate-200 py-1 z-50 max-h-64 overflow-y-auto">
          {options.map(opt => (
            <button key={opt} onClick={() => { setSelected(opt); setOpen(false); }}
              className={cn("w-full text-left px-3 py-2 text-xs hover:bg-blue-50 transition-colors",
                selected === opt ? "text-blue-600 font-bold bg-blue-50" : "text-slate-700")}>
              {opt}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Metric Card (with tooltip)
// ═══════════════════════════════════════════════════════════════════════════

function MetricCard({ label, value, unit, trend, isUp, tooltip, good }: any) {
  const [showTip, setShowTip] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showTip) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setShowTip(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [showTip]);

  return (
    <div ref={ref} className={cn(
      "relative group rounded-xl p-4 border-l-[3px] bg-white shadow-sm",
      good ? "border-l-emerald-500" : "border-l-red-500"
    )}>
      <div className="flex items-center gap-1 mb-1">
        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{label}</span>
        <button onClick={(e) => { e.stopPropagation(); setShowTip(!showTip); }}
          className={cn("transition-colors cursor-pointer", showTip ? "text-blue-500" : "text-slate-300 hover:text-blue-500")}>
          <Info className="w-3 h-3" />
        </button>
      </div>
      <div className="flex items-baseline gap-1">
        <span className={cn("text-xl font-black tracking-tight", good ? "text-slate-900" : "text-red-600")}>{value}</span>
        <span className="text-xs text-slate-500 font-medium">{unit}</span>
      </div>
      <div className={cn("flex items-center gap-1 text-[10px] font-bold", good ? "text-emerald-500" : "text-red-500")}>
        {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
        环比{isUp ? '+' : '-'}{trend}%
      </div>
      {showTip && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-slate-800 text-white text-[10px] px-3 py-2 rounded-lg z-20 leading-relaxed shadow-xl">
          {tooltip}
          <div className="absolute -top-1 left-6 w-2 h-2 bg-slate-800 rotate-45" />
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Table helpers
// ═══════════════════════════════════════════════════════════════════════════

function Th({ children }: { children: React.ReactNode }) {
  return <th className="text-left py-2 px-2.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">{children}</th>;
}
function Td({ children }: { children: React.ReactNode }) {
  return <td className="py-2.5 px-2.5 text-slate-700">{children}</td>;
}
function RankBadge({ rank }: { rank: number }) {
  return <span className={cn("w-5 h-5 inline-flex items-center justify-center rounded text-[10px] font-bold",
    rank <= 3 ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-500")}>{rank}</span>;
}
function RiskBadge({ level }: { level: string }) {
  return <span className={cn("text-[9px] px-1.5 py-0.5 rounded font-bold text-white",
    level === 'high' ? "bg-red-500" : level === 'medium' ? "bg-orange-500" : "bg-emerald-500"
  )}>{level === 'high' ? '高' : level === 'medium' ? '中' : '低'}</span>;
}
function Rate({ value, good }: { value: number; good: boolean }) {
  return <span className={cn("font-bold", good ? "text-emerald-600" : "text-red-600")}>{value}%</span>;
}
function TrendLabel({ value, isUp }: { value: number; isUp: boolean }) {
  return (
    <span className={cn("flex items-center text-[10px] font-bold", isUp ? "text-red-500" : "text-emerald-500")}>
      {isUp ? <TrendingUp className="w-3 h-3 mr-0.5" /> : <TrendingDown className="w-3 h-3 mr-0.5" />}{value}%
    </span>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Panel wrapper
// ═══════════════════════════════════════════════════════════════════════════

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="dashboard-card p-5 flex flex-col h-[340px]">
      <h3 className="text-xs font-bold text-slate-700 mb-3">{title}</h3>
      <div className="flex-1 overflow-hidden">{children}</div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Region Table
// ═══════════════════════════════════════════════════════════════════════════

function RegionTable({ dimension, navigate }: { dimension: string; navigate: (sp: SubPage) => void }) {
  const sorted = [...REGION_DATA].sort((a, b) => {
    switch (dimension) {
      case '人群': return b.r3Pct - a.r3Pct;
      case '服务': return a.followupRate - b.followupRate;
      case '费用': return b.avgCostYear - a.avgCostYear;
      case '事件': return b.pendingCount - a.pendingCount;
      case '运营': return a.taskRate - b.taskRate;
      default: return 0;
    }
  });

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-slate-200">
            <Th>#</Th><Th>街道</Th><Th>风险</Th>
            {dimension === '人群' && <><Th>HGI均分</Th><Th>HGI中位数</Th><Th>R3占比</Th><Th>R3占比环比</Th><Th>重点人群</Th><Th>重点人群环比</Th></>}
            {dimension === '服务' && <><Th>随访完成率</Th><Th>基层就诊占比</Th><Th>家医签约率</Th></>}
            {dimension === '费用' && <><Th>人均费用(万/年)</Th><Th>自付占比</Th><Th>高额费用人数</Th></>}
            {dimension === '事件' && <><Th>预警事件</Th><Th>待处理</Th><Th>处置率</Th></>}
            {dimension === '运营' && <><Th>建档覆盖率</Th><Th>月活跃用户</Th><Th>任务完成率</Th></>}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => (
            <tr key={r.name} onClick={() => navigate({ type: 'area', id: r.name })} className="border-b border-slate-50 hover:bg-blue-50/30 cursor-pointer transition-colors">
              <Td><RankBadge rank={i + 1} /></Td>
              <Td><span className="font-bold text-blue-600 hover:underline">{r.name}</span></Td>
              <Td><RiskBadge level={r.riskLevel} /></Td>
              {dimension === '人群' && <>
                <Td><b>{r.hgi}</b></Td>
                <Td>{r.hgiMedian}</Td>
                <Td><span className="font-bold text-red-600">{r.r3Pct}%</span></Td>
                <Td><TrendLabel value={r.r3PctTrend} isUp={r.r3PctTrendUp} /></Td>
                <Td>{r.population.toLocaleString()}人</Td>
                <Td><TrendLabel value={r.popTrend} isUp={r.popTrendUp} /></Td>
              </>}
              {dimension === '服务' && <>
                <Td><Rate value={r.followupRate} good={r.followupRate >= 93} /></Td>
                <Td><Rate value={r.primaryRate} good={r.primaryRate >= 65} /></Td>
                <Td><Rate value={r.signingRate} good={r.signingRate >= 75} /></Td>
              </>}
              {dimension === '费用' && <>
                <Td><b>{r.avgCostYear}</b></Td>
                <Td><Rate value={r.selfPayPct} good={r.selfPayPct <= 15} /></Td>
                <Td><b>{r.highCostCount}</b></Td>
              </>}
              {dimension === '事件' && <>
                <Td><b>{r.alertCount}条</b></Td>
                <Td><span className={cn("font-bold", r.pendingCount > 3 ? "text-red-600" : "")}>{r.pendingCount}条</span></Td>
                <Td><Rate value={r.disposalRate} good={r.disposalRate >= 90} /></Td>
              </>}
              {dimension === '运营' && <>
                <Td><Rate value={r.coverageRate} good={r.coverageRate >= 80} /></Td>
                <Td><b>{r.mau.toLocaleString()}</b></Td>
                <Td><Rate value={r.taskRate} good={r.taskRate >= 80} /></Td>
              </>}
            </tr>
          ))}
        </tbody>
      </table>
      {dimension === '事件' && <div className="text-[9px] text-slate-400 mt-2">处置率=本月已关闭事件÷本月触发事件总数</div>}
      {dimension === '人群' && <div className="text-[9px] text-slate-400 mt-2">风险等级：R3占比≥15%=高（红）、10-15%=中（橙）、&lt;10%=低（绿）</div>}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Dimension Panels Router
// ═══════════════════════════════════════════════════════════════════════════

function DimensionPanels({ dimension, perfExpand, setPerfExpand, navigate }: { dimension: string; perfExpand: string[]; setPerfExpand: (v: string[]) => void; navigate: (sp: SubPage) => void }) {
  switch (dimension) {
    case '人群': return <PopulationPanels navigate={navigate} />;
    case '服务': return <ServicePanels perfExpand={perfExpand} setPerfExpand={setPerfExpand} navigate={navigate} />;
    case '费用': return <CostPanels navigate={navigate} />;
    case '事件': return <EventPanels navigate={navigate} />;
    case '运营': return <OperationPanels />;
    default: return null;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// 人群
// ═══════════════════════════════════════════════════════════════════════════

function PopulationPanels({ navigate }: { navigate: (sp: SubPage) => void }) {
  return (<>
    {/* HGI: horizontal bar chart + mean/median */}
    <Panel title="HGI 评分分布">
      <div className="flex flex-col h-full gap-3">
        <div className="flex items-center gap-4">
          <div className="p-2.5 bg-blue-50 rounded-lg text-center flex-1">
            <div className="text-[9px] text-blue-500 font-bold">HGI 均值</div>
            <div className="text-xl font-black text-blue-700">74.8</div>
          </div>
          <div className="p-2.5 bg-slate-50 rounded-lg text-center flex-1">
            <div className="text-[9px] text-slate-500 font-bold">HGI 中位数</div>
            <div className="text-xl font-black text-slate-700">76.2</div>
          </div>
          <div className="p-2.5 bg-slate-50 rounded-lg text-center flex-1">
            <div className="text-[9px] text-slate-500 font-bold">建档总人数</div>
            <div className="text-xl font-black text-slate-700">18,260</div>
          </div>
        </div>
        <div className="flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={HGI_DISTRIBUTION} layout="vertical" margin={{ top: 5, right: 40, left: 0, bottom: 5 }}>
              <XAxis type="number" hide />
              <YAxis dataKey="grade" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} width={90} />
              <Tooltip formatter={(v: number) => [`${v.toLocaleString()}人`, '']} />
              <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={22}>
                {HGI_DISTRIBUTION.map((d, i) => <Cell key={i} fill={d.color} />)}
                <LabelList dataKey="pct" position="right" formatter={(v: number) => `${v}%`} style={{ fontSize: 10, fill: '#64748b', fontWeight: 700 }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </Panel>

    {/* Risk tier */}
    <Panel title="风险分层 R0-R3">
      <div className="grid grid-cols-2 gap-4 h-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={RISK_TIER_DATA} margin={{ top: 15, right: 5, left: -25, bottom: 5 }}>
            <XAxis dataKey="tier" axisLine={false} tickLine={false} tick={{ fontSize: 9 }} />
            <YAxis hide />
            <Tooltip formatter={(v: number) => [`${v.toLocaleString()}人`, '']} />
            <Bar dataKey="count" radius={[3, 3, 0, 0]} barSize={28}>
              {RISK_TIER_DATA.map((d, i) => <Cell key={i} fill={d.color} />)}
              <LabelList dataKey="pct" position="top" formatter={(v: number) => `${v}%`} style={{ fontSize: 9, fill: '#64748b' }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <div className="space-y-1.5 flex flex-col justify-center">
          <h4 className="text-[10px] font-bold text-slate-400 uppercase">慢病 Top5（含风险与费用）</h4>
          <div className="text-[9px] text-slate-400 flex gap-8 px-1.5">
            <span className="flex-1">病种</span><span className="w-10">人数</span><span className="w-10">R3占比</span><span className="w-12">人均(万)</span>
          </div>
          {CHRONIC_DISEASE_TOP.map((d, i) => (
            <div key={i} onClick={() => navigate({ type: 'disease', code: d.name })} className="flex items-center text-[10px] p-1.5 rounded bg-slate-50 gap-2 cursor-pointer hover:bg-blue-50 transition-colors">
              <span className="font-bold flex-1 text-blue-600 hover:underline">{d.name}</span>
              <span className="w-10 text-right">{d.count.toLocaleString()}</span>
              <span className={cn("w-10 text-right font-bold", d.r3Pct > 20 ? "text-red-600" : "text-slate-700")}>{d.r3Pct}%</span>
              <span className="w-12 text-right text-slate-600">{d.avgCost}</span>
            </div>
          ))}
        </div>
      </div>
    </Panel>

    {/* Quadrant matrix */}
    <div className="col-span-2 dashboard-card p-5">
      <h3 className="text-xs font-bold text-slate-700 mb-3">人群风险矩阵（风险x管理依从）</h3>
      <div className="grid grid-cols-4 gap-3">
        {QUADRANT_DATA.map((q, i) => (
          <div key={i} className="rounded-lg p-4 border" style={{ backgroundColor: q.color + '10', borderColor: q.color + '30' }}>
            <div className="text-[11px] font-bold text-slate-800 whitespace-pre-line leading-tight mb-2">{q.quadrant}</div>
            <div className="text-2xl font-black" style={{ color: q.color }}>{q.count.toLocaleString()}<span className="text-xs ml-1">人</span></div>
            <div className="text-[10px] text-slate-500 mt-1">占比 {q.pct}%</div>
            <div className="text-[10px] text-slate-500">主要病种：{q.topDisease}</div>
            <button onClick={() => navigate({ type: 'population' })} className="mt-2 text-[10px] text-blue-600 font-bold flex items-center gap-0.5 hover:underline">
              查看清单 <ChevronRight className="w-3 h-3" />
            </button>
          </div>
        ))}
      </div>
      <div className="mt-3 text-[9px] text-slate-400 flex gap-4">
        <span>横轴：健康状态（H分，含合并症/住院/稳定性）</span>
        <span>纵轴：管理依从（随访完成+用药覆盖+任务完成综合）</span>
        <span>颜色：<span className="text-red-500">■</span>异常/必须处理 <span className="text-orange-500">■</span>关注/临界 <span className="text-emerald-500">■</span>正常/达标</span>
      </div>
    </div>
  </>);
}

// ═══════════════════════════════════════════════════════════════════════════
// 服务
// ═══════════════════════════════════════════════════════════════════════════

function ServicePanels({ perfExpand, setPerfExpand, navigate }: { perfExpand: string[]; setPerfExpand: (v: string[]) => void; navigate: (sp: SubPage) => void }) {
  const toggleGroup = (g: string) => setPerfExpand(perfExpand.includes(g) ? perfExpand.filter(x => x !== g) : [...perfExpand, g]);

  return (<>
    {/* 就诊结构 */}
    <Panel title="就诊结构（绝对量+占比）">
      <div className="grid grid-cols-2 gap-4 h-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={SERVICE_STRUCTURE_DATA} layout="vertical" margin={{ left: -10 }}>
            <XAxis type="number" hide />
            <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend verticalAlign="top" height={24} iconSize={10} wrapperStyle={{ fontSize: 10 }} />
            <Bar dataKey="outpatient" name="门诊(万人次)" stackId="a" fill="#3b82f6" barSize={16} />
            <Bar dataKey="inpatient" name="住院(万人次)" stackId="a" fill="#93c5fd" radius={[0, 4, 4, 0]} barSize={16} />
          </BarChart>
        </ResponsiveContainer>
        <div className="space-y-2">
          <div className="p-3 bg-blue-50 rounded-lg">
            <div className="text-[10px] text-blue-500 font-bold">基层就诊占比</div>
            <div className="text-2xl font-black text-blue-700">66.4%</div>
            <div className="text-[10px] text-blue-400">目标≥65%  <b className="text-emerald-600">达标</b>｜社区门诊42万 + 住院0.3万</div>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg">
            <div className="text-[10px] text-slate-500 font-bold">家医签约率</div>
            <div className="text-2xl font-black text-slate-800">76.2%</div>
            <div className="text-[10px] text-slate-400">签约 13,926人 / 建档 18,260人</div>
          </div>
        </div>
      </div>
    </Panel>

    {/* 随访 + 工单 */}
    <Panel title="随访完成率 & 工单效率">
      <div className="grid grid-cols-2 gap-4 h-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={FOLLOW_UP_TREND}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
            <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
            <YAxis domain={[88, 98]} axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
            <Tooltip />
            <ReferenceLine y={95} stroke="#3b82f6" strokeDasharray="4 4" label={{ value: '目标95%', position: 'right', fill: '#3b82f6', fontSize: 9 }} />
            <ReferenceLine y={90} stroke="#ef4444" strokeDasharray="4 4" label={{ value: '红线90%', position: 'right', fill: '#ef4444', fontSize: 9 }} />
            <Line type="monotone" dataKey="rate" name="完成率%" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
        <div className="space-y-1 flex flex-col justify-center">
          <div className="text-[9px] text-slate-400 flex px-1.5 font-bold">
            <span className="flex-1">工单类型</span><span className="w-10 text-right">数量</span><span className="w-12 text-right">均耗时</span><span className="w-12 text-right">标准时效</span>
          </div>
          {WORKORDER_BY_TYPE.map((d, i) => (
            <div key={i} className="flex items-center text-[10px] p-1.5 rounded bg-slate-50">
              <span className="font-bold flex-1">{d.type}</span>
              <span className="w-10 text-right">{d.count}</span>
              <span className={cn("w-12 text-right font-bold", d.avgHours > d.slaHours ? "text-red-500" : "text-emerald-600")}>{d.avgHours}h</span>
              <span className="w-12 text-right text-slate-400">{d.slaHours}h</span>
            </div>
          ))}
        </div>
      </div>
    </Panel>

    {/* 绩效大表 */}
    <div className="col-span-2 dashboard-card p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <div className="p-1.5 bg-blue-50 text-blue-600 rounded-md"><Stethoscope className="w-4 h-4" /></div>
          家医 / 社区卫生中心 · 绩效评价
        </h3>
        <button className="text-[10px] text-blue-600 font-bold hover:underline flex items-center gap-1"
          onClick={() => alert('质量评分(满分100)\n\n长护闭环率(40分)：评估参与率≥85%、护理计划创建率≥90%、月随访完成率≥85%、再评估响应率≥90%\n\n风险管理(25分)：跌倒/压疮发生率<2%、高风险响应率≥95%、可预防住院率<8%\n\n费用合理性(20分)：预算偏差<5%、不合理用药率<3%\n\n居民满意度(15分)：评分≥4.5/5、投诉关闭率100%')}>
          <Info className="w-3 h-3" /> 评分规则
        </button>
      </div>

      {/* Group toggles */}
      <div className="flex gap-2 mb-3">
        {['质量', '履约', '效率', '成本'].map(g => (
          <button key={g} onClick={() => toggleGroup(g)}
            className={cn("px-3 py-1 rounded-full text-[10px] font-bold border transition-all",
              perfExpand.includes(g) ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
            )}>
            {g}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-200">
              <Th>#</Th><Th>机构</Th>
              {perfExpand.includes('质量') && <><Th>质量分</Th><Th>等级</Th><Th>满意度</Th></>}
              {perfExpand.includes('履约') && <><Th>闭环率</Th><Th>长护闭环</Th><Th>高风险响应</Th></>}
              {perfExpand.includes('效率') && <><Th>完成任务</Th><Th>逾期任务</Th><Th>均响应</Th></>}
              {perfExpand.includes('成本') && <><Th>费用偏差</Th></>}
            </tr>
          </thead>
          <tbody>
            {TEAM_PERFORMANCE.map((t, i) => (
              <tr key={i} onClick={() => navigate({ type: 'org', id: t.name })} className="border-b border-slate-50 hover:bg-blue-50/30 transition-colors cursor-pointer">
                <Td><RankBadge rank={i + 1} /></Td>
                <Td><span className="font-bold whitespace-nowrap text-blue-600 hover:underline">{t.name}</span></Td>
                {perfExpand.includes('质量') && <>
                  <Td><span className={cn("font-black text-sm", t.score >= 90 ? "text-emerald-600" : t.score >= 80 ? "text-blue-600" : "text-orange-600")}>{t.score}</span></Td>
                  <Td><span className={cn("px-1.5 py-0.5 rounded text-[10px] font-bold text-white",
                    t.level.startsWith('A') ? "bg-emerald-500" : t.level.startsWith('B') ? "bg-blue-500" : "bg-orange-500")}>{t.level}</span></Td>
                  <Td>{t.satisfaction}/5</Td>
                </>}
                {perfExpand.includes('履约') && <>
                  <Td><b>{t.closure}%</b></Td>
                  <Td><b>{t.ltcClosure}%</b></Td>
                  <Td><Rate value={t.riskResponse} good={t.riskResponse >= 95} /></Td>
                </>}
                {perfExpand.includes('效率') && <>
                  <Td>{t.completedTasks}</Td>
                  <Td><span className={cn("font-bold", t.overdueTasks > 20 ? "text-red-600" : "")}>{t.overdueTasks}</span></Td>
                  <Td>{t.avgResponseH}h</Td>
                </>}
                {perfExpand.includes('成本') && <>
                  <Td><span className={cn("font-bold", t.costDeviation <= 0 ? "text-emerald-600" : "text-red-600")}>
                    {t.costDeviation > 0 ? '+' : ''}{t.costDeviation}%</span></Td>
                </>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 text-[9px] text-slate-400 flex gap-4">
        <span>等级: A≥90 · B≥80 · C≥70 · D&lt;70</span>
        <span>费用偏差=本机构同类人群次均费用相对全区同层级均值的偏离</span>
      </div>
    </div>
  </>);
}

// ═══════════════════════════════════════════════════════════════════════════
// 机构费用结构表（可展开月度明细）
// ═══════════════════════════════════════════════════════════════════════════

function OrgCostTable() {
  const [expandedOrg, setExpandedOrg] = useState<string | null>(null);
  return (
    <div className="col-span-2 dashboard-card p-5">
      <h3 className="text-sm font-bold text-slate-900 mb-4">各医药机构费用结构</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-200">
              <Th>#</Th><Th>机构名称</Th><Th>机构类型</Th><Th>总费用(万)</Th><Th>基金拨付(万)</Th><Th>个人自付(万)</Th><Th>长护基金(万)</Th><Th>照护费用(万)</Th><Th>费用环比</Th>
            </tr>
          </thead>
          <tbody>
            {ORG_COST_DATA.map((o, i) => (
              <React.Fragment key={i}>
                <tr
                  onClick={() => setExpandedOrg(expandedOrg === o.name ? null : o.name)}
                  className={cn(
                    "border-b border-slate-50 hover:bg-blue-50/30 cursor-pointer transition-colors",
                    expandedOrg === o.name && "bg-blue-50/40"
                  )}
                >
                  <Td><RankBadge rank={i + 1} /></Td>
                  <Td>
                    <span className="font-bold text-blue-600 hover:underline flex items-center gap-1">
                      <ChevronRight className={cn("w-3 h-3 transition-transform", expandedOrg === o.name && "rotate-90")} />
                      {o.name}
                    </span>
                  </Td>
                  <Td><span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-bold">{o.type}</span></Td>
                  <Td><b>{o.totalCost.toLocaleString()}</b></Td>
                  <Td>{o.fundPay.toLocaleString()}</Td>
                  <Td>{o.selfPay.toLocaleString()}</Td>
                  <Td>{o.ltcFund > 0 ? o.ltcFund.toLocaleString() : <span className="text-slate-300">—</span>}</Td>
                  <Td>{o.nursingCost > 0 ? o.nursingCost.toLocaleString() : <span className="text-slate-300">—</span>}</Td>
                  <Td><span className={cn("font-bold", o.costTrend > 15 ? "text-red-600" : o.costTrend > 5 ? "text-amber-600" : "text-emerald-600")}>
                    {o.trendUp ? '+' : '-'}{o.costTrend}%
                  </span></Td>
                </tr>
                {expandedOrg === o.name && ORG_MONTHLY_COST[o.name] && (
                  <tr>
                    <td colSpan={9} className="p-0">
                      <div className="bg-slate-50/80 border-y border-slate-100 px-6 py-3">
                        <div className="text-[11px] font-bold text-slate-700 mb-2">{o.name} — 近6月费用明细（万元）</div>
                        <table className="w-full text-[11px]">
                          <thead>
                            <tr className="text-slate-500">
                              <th className="text-left py-1 font-semibold w-16">月份</th>
                              <th className="text-right py-1 font-semibold">总费用</th>
                              <th className="text-right py-1 font-semibold">基金拨付</th>
                              <th className="text-right py-1 font-semibold">个人自付</th>
                              {o.ltcFund > 0 && <th className="text-right py-1 font-semibold">长护基金</th>}
                              {o.nursingCost > 0 && <th className="text-right py-1 font-semibold">照护费用</th>}
                              <th className="text-right py-1 font-semibold">环比变化</th>
                            </tr>
                          </thead>
                          <tbody>
                            {ORG_MONTHLY_COST[o.name].map((m, mi) => {
                              const prev = mi > 0 ? ORG_MONTHLY_COST[o.name][mi - 1].totalCost : null;
                              const change = prev ? ((m.totalCost - prev) / prev * 100) : null;
                              return (
                                <tr key={mi} className="border-t border-slate-100/80">
                                  <td className="py-1.5 font-bold text-slate-700">{m.month}</td>
                                  <td className="text-right font-black text-slate-900">{m.totalCost.toLocaleString()}</td>
                                  <td className="text-right text-slate-600">{m.fundPay.toLocaleString()}</td>
                                  <td className="text-right text-slate-600">{m.selfPay.toLocaleString()}</td>
                                  {o.ltcFund > 0 && <td className="text-right text-slate-600">{m.ltcFund > 0 ? m.ltcFund.toLocaleString() : '—'}</td>}
                                  {o.nursingCost > 0 && <td className="text-right text-slate-600">{m.nursingCost > 0 ? m.nursingCost.toLocaleString() : '—'}</td>}
                                  <td className="text-right">
                                    {change !== null ? (
                                      <span className={cn("font-bold", change > 10 ? "text-red-600" : change > 0 ? "text-amber-600" : "text-emerald-600")}>
                                        {change > 0 ? '+' : ''}{change.toFixed(1)}%
                                      </span>
                                    ) : <span className="text-slate-300">—</span>}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 text-[9px] text-slate-400 flex gap-4">
        <span>费用单位: 万元（当月）</span>
        <span>点击机构行可展开查看近6月费用明细</span>
        <span className="text-red-500">环比&gt;15% 标红预警</span>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 费用
// ═══════════════════════════════════════════════════════════════════════════

function CostPanels({ navigate }: { navigate: (sp: SubPage) => void }) {
  return (<>
    {/* 费用趋势 + 费用结构 合并为一行两列 */}
    <div className="col-span-2 dashboard-card p-5">
      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2">
          <h3 className="text-xs font-bold text-slate-700 mb-3">医疗费用趋势（近6月）</h3>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={EXPENSE_TREND} margin={{ top: 5, right: 20, left: -20, bottom: 5 }}>
                <defs>
                  <linearGradient id="gT" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} /><stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend verticalAlign="top" height={24} iconSize={10} wrapperStyle={{ fontSize: 10 }} />
                <Area type="monotone" dataKey="total" name="总费用(亿)" stroke="#3b82f6" fillOpacity={1} fill="url(#gT)" />
                <Line type="monotone" dataKey="fund" name="基金(亿)" stroke="#8b5cf6" strokeWidth={1.5} dot={false} />
                <Line type="monotone" dataKey="personal" name="个人自付(亿)" stroke="#ef4444" strokeWidth={1.5} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div>
          <h3 className="text-xs font-bold text-slate-700 mb-3">费用结构</h3>
          <div className="h-[160px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={EXPENSE_CATEGORY} cx="50%" cy="50%" innerRadius={35} outerRadius={60} paddingAngle={4} dataKey="value">
                  {EXPENSE_CATEGORY.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                </Pie>
                <Tooltip formatter={(v: number) => [`${v}%`, '']} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5 mt-2">
            {EXPENSE_CATEGORY.map((d, i) => (
              <div key={i} className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: PIE_COLORS[i] }} />
                <span className="text-[10px] text-slate-600 flex-1">{d.name}</span>
                <span className="text-[10px] font-black">{d.value}%</span>
              </div>
            ))}
            <div className="pt-1.5 border-t border-slate-100 text-[9px] text-slate-400">
              注：长护险为独立基金，未纳入医疗费用总额
            </div>
          </div>
        </div>
      </div>
    </div>

    <Panel title="可负担性风险与保障缺口">
      <div className="space-y-2.5">
        <div className="text-[10px] text-slate-500">
          P-Score&lt;70 人群 <b className="text-red-600">5,022人（27.5%）</b>，建议引导多层次保障衔接（含救助、补充保障、健康管理）
        </div>
        {PROTECTION_GAP.map((d, i) => (
          <div key={i} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
            <div className="flex items-center justify-between mb-1">
              <div>
                <span className="text-[11px] font-bold text-slate-700">{d.type}</span>
                <span className="text-[9px] text-slate-400 ml-1.5">阈值：{d.desc}</span>
              </div>
              <span className="text-[11px] font-black text-red-600">{d.count.toLocaleString()}人</span>
            </div>
            <div className="h-2 bg-slate-200 rounded-full overflow-hidden mb-1">
              <div className="h-full bg-red-400 rounded-full" style={{ width: `${d.pct * 4}%` }} />
            </div>
            <div className="flex justify-between text-[9px] text-slate-400">
              <span>已有补充保障覆盖 <b className="text-emerald-600">{d.covered}</b>人</span>
              <span>待衔接 <b className="text-red-600">{d.uncovered}</b>人</span>
            </div>
          </div>
        ))}
      </div>
    </Panel>

    <Panel title="多层次保障衔接">
      <div className="space-y-2">
        <div className="text-[10px] text-slate-400">建档人群商业保险持有情况 + 缺口人群覆盖状况</div>
        {INSURANCE_UPTAKE.map((d, i) => (
          <div key={i} className="p-2 rounded-lg bg-slate-50 border border-slate-100">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-slate-700">{d.product}</span>
              <span className="text-[11px] font-black text-blue-600">{d.enrolled.toLocaleString()}人 ({d.pct}%)</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500 rounded-full" style={{ width: `${d.pct * 2}%` }} />
              </div>
              <span className="text-[10px] text-slate-400">均价¥{d.premium}</span>
            </div>
          </div>
        ))}
        <div className="p-2.5 bg-orange-50 border border-orange-100 rounded-lg text-[10px] text-orange-700 flex items-start gap-2">
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          缺口人群中仍有 <b>1,903人</b> 未持有任何补充保障，建议优先关注深度缺口+封顶缺口重叠人群
        </div>
      </div>
    </Panel>

    {/* 机构费用结构表 */}
    <OrgCostTable />
  </>);
}

// ═══════════════════════════════════════════════════════════════════════════
// 事件
// ═══════════════════════════════════════════════════════════════════════════

function EventPanels({ navigate }: { navigate: (sp: SubPage) => void }) {
  return (<>
    <Panel title="预警事件趋势">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={EVENT_TREND} margin={{ top: 5, right: 10, left: -25, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
          <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
          <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
          <Tooltip />
          <Legend verticalAlign="top" height={24} iconSize={10} wrapperStyle={{ fontSize: 10 }} />
          <Bar dataKey="institutional" name="机构异常" fill="#ef4444" barSize={10} radius={[2, 2, 0, 0]} />
          <Bar dataKey="cost" name="费用异常" fill="#f97316" barSize={10} radius={[2, 2, 0, 0]} />
          <Bar dataKey="followup" name="随访逾期" fill="#eab308" barSize={10} radius={[2, 2, 0, 0]} />
          <Bar dataKey="quality" name="质量事件" fill="#8b5cf6" barSize={10} radius={[2, 2, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </Panel>

    <Panel title="质量安全指标（未达标优先）">
      <div className="space-y-2">
        {QUALITY_METRICS.map((m, i) => (
          <div key={i} className={cn("flex items-center justify-between p-2 rounded-lg",
            m.good ? "bg-slate-50" : "bg-red-50 border border-red-100")}>
            <span className="text-[11px] font-bold text-slate-700 flex-1">{m.name}</span>
            <span className={cn("text-[11px] font-black w-14 text-right", m.good ? "text-emerald-600" : "text-red-600")}>
              {m.value}{m.unit}
            </span>
            <span className="text-[10px] text-slate-400 w-16 text-right">目标{m.target}{m.unit}</span>
            {!m.good && <span className="text-[10px] font-bold text-red-600 w-14 text-right">差{m.gap}{m.unit}</span>}
            {m.good && <span className="text-[10px] font-bold text-emerald-600 w-14 text-right">达标</span>}
          </div>
        ))}
        <div className="text-[9px] text-slate-400">质量事件含：跌倒、压疮、误吸、不良用药反应等</div>
      </div>
    </Panel>

    {/* 异常提示（解释型） */}
    <div className="col-span-2 dashboard-card p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-bold text-slate-700">重点异常提示（解释型，可执行事项见"异常机构清单"）</h3>
        <button onClick={() => navigate({ type: 'events' })} className="text-[10px] text-blue-600 font-bold hover:underline flex items-center gap-0.5">
          查看全部事件 <ChevronRight className="w-3 h-3" />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {ALERTS.map((row, i) => (
          <div key={i} onClick={() => navigate({ type: 'events' })} className={cn(
            "p-3 rounded-lg border text-[11px] flex items-start gap-2 cursor-pointer hover:shadow-sm transition-shadow",
            row.type === 'danger' ? "bg-red-50 border-red-100" :
            row.type === 'warning' ? "bg-orange-50 border-orange-100" : "bg-blue-50 border-blue-100"
          )}>
            <AlertCircle className={cn("w-3.5 h-3.5 mt-0.5 shrink-0",
              row.type === 'danger' ? "text-red-500" : row.type === 'warning' ? "text-orange-500" : "text-blue-500"
            )} />
            <div className="flex-1">
              <span className={cn(
                row.type === 'danger' ? "text-red-700" : row.type === 'warning' ? "text-orange-700" : "text-blue-700"
              )}>{row.text}</span>
              <div className="flex gap-3 mt-1 text-[9px] text-slate-400">
                <span><Clock className="w-2.5 h-2.5 inline mr-0.5" />{row.time}</span>
                <span>阈值：{row.threshold}</span>
                <span>→{row.dept}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  </>);
}

// ═══════════════════════════════════════════════════════════════════════════
// 运营
// ═══════════════════════════════════════════════════════════════════════════

function OperationPanels() {
  return (<>
    <Panel title="建档→评分→任务→闭环（近30天新增）">
      <div className="grid grid-cols-2 gap-4 h-full">
        <ResponsiveContainer width="100%" height="100%">
          <FunnelChart>
            <Tooltip formatter={(v: number) => [`${v.toLocaleString()}人`, '']} />
            <Funnel dataKey="value" data={REGISTRATION_FUNNEL} isAnimationActive>
              <LabelList position="right" fill="#64748b" stroke="none" dataKey="name" fontSize={10} />
            </Funnel>
          </FunnelChart>
        </ResponsiveContainer>
        <div className="space-y-1.5">
          <h4 className="text-[10px] font-bold text-slate-400 uppercase">主要流失原因 & 改进动作</h4>
          {FUNNEL_LOSS.map((d, i) => (
            <div key={i} className="p-2 rounded bg-slate-50 text-[10px]">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700">{d.step}</span>
                <span className="text-red-600 font-bold">流失 {d.loss.toLocaleString()}</span>
              </div>
              <div className="text-slate-500 mt-0.5">原因：{d.reason}</div>
              <div className="text-blue-600 font-bold mt-0.5">→ {d.action}</div>
            </div>
          ))}
        </div>
      </div>
    </Panel>

    <Panel title="注册渠道（含占比）">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={CHANNEL_DATA} margin={{ top: 15, right: 20, left: -20, bottom: 5 }}>
          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9 }} />
          <YAxis hide />
          <Tooltip formatter={(v: number, name: string, props: any) => [`${v.toLocaleString()}人 (${props.payload.pct}%)`, '']} />
          <Bar dataKey="value" fill="#3b82f6" radius={[3, 3, 0, 0]} barSize={24}>
            <LabelList dataKey="pct" position="top" formatter={(v: number) => `${v}%`} style={{ fontSize: 9, fill: '#64748b' }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Panel>

    <Panel title="用户活跃度（含活跃率）">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={ACTIVE_TREND} margin={{ top: 5, right: 20, left: -20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
          <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
          <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
          <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} unit="%" />
          <Tooltip />
          <Legend verticalAlign="top" height={24} iconSize={10} wrapperStyle={{ fontSize: 10 }} />
          <Line yAxisId="left" type="monotone" dataKey="mau" name="月活跃用户" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
          <Line yAxisId="left" type="monotone" dataKey="dau" name="日活跃用户" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} />
          <Line yAxisId="right" type="monotone" dataKey="activeRate" name="活跃率%" stroke="#f59e0b" strokeWidth={1.5} strokeDasharray="4 4" dot={{ r: 2 }} />
        </LineChart>
      </ResponsiveContainer>
    </Panel>

    <Panel title="健康任务完成率（含责任主体）">
      <div className="space-y-2">
        {TASK_COMPLETION.map((d, i) => (
          <div key={i} className="p-2 rounded-lg bg-slate-50">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-slate-700">{d.name}</span>
              <span className={cn("text-[11px] font-black",
                d.rate >= 85 ? "text-emerald-600" : d.rate >= 70 ? "text-amber-600" : "text-red-600"
              )}>{d.rate}%</span>
            </div>
            <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
              <div className={cn("h-full rounded-full",
                d.rate >= 85 ? "bg-emerald-400" : d.rate >= 70 ? "bg-amber-400" : "bg-red-400"
              )} style={{ width: `${d.rate}%` }} />
            </div>
            <div className="flex justify-between text-[9px] text-slate-400 mt-1">
              <span>完成{d.completed.toLocaleString()} / 总{d.total.toLocaleString()}</span>
              <span className="text-slate-500">推动方：{d.driver}</span>
            </div>
          </div>
        ))}
        <div className="p-2.5 bg-orange-50 border border-orange-100 rounded-lg text-[10px] text-orange-700 flex items-start gap-2">
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          体检报告上传完成率65.7%低于70%预警线，建议加强居民端推送引导
        </div>
      </div>
    </Panel>
  </>);
}

// ═══════════════════════════════════════════════════════════════════════════
// Abnormal Org Card
// ═══════════════════════════════════════════════════════════════════════════

function AbnormalOrgCard({ org, navigate }: { org: AbnormalOrg; navigate: (sp: SubPage) => void }) {
  const [expanded, setExpanded] = useState(false);
  const highCount = org.anomalies.filter(a => a.severity === 'high').length;

  return (
    <div className="dashboard-card p-4 hover:shadow-md transition-shadow">
      {/* 头部：一行展示机构信息 + 异常标签 + 操作按钮 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
            highCount > 0 ? "bg-red-50 text-red-500" : "bg-amber-50 text-amber-500")}>
            <Building2 className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <span className="text-xs font-black text-slate-900">{org.name}</span>
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-bold">{org.type}</span>
            {org.anomalies.map((a, i) => (
              <span key={i} className={cn("text-[9px] px-1.5 py-0.5 rounded font-bold",
                a.severity === 'high' ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"
              )}>{a.category}</span>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 ml-3">
          <span className="text-[10px] text-slate-400">{org.responseDept}</span>
          <button onClick={() => setExpanded(!expanded)}
            className="text-[10px] text-blue-600 font-bold hover:underline flex items-center gap-0.5">
            {expanded ? '收起' : '详情'} <ChevronDown className={cn("w-3 h-3 transition-transform", expanded && "rotate-180")} />
          </button>
          <button onClick={() => navigate({ type: 'org', id: org.name })}
            className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors">
            机构画像
          </button>
          <button onClick={() => navigate({ type: 'directive', id: 'new' })}
            className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold border border-blue-600 text-blue-600 hover:bg-blue-600 hover:text-white transition-colors">
            下发核查指令
          </button>
        </div>
      </div>

      {/* 展开详情 */}
      {expanded && (
        <div className="mt-3 pt-3 border-t border-slate-100">
          {/* 异常项 */}
          <div className="grid grid-cols-2 gap-2 mb-3">
            {org.anomalies.map((a, i) => (
              <div key={i} className={cn("p-2.5 rounded-lg border text-[11px]",
                a.severity === 'high' ? "bg-red-50 border-red-100" : "bg-amber-50 border-amber-100")}>
                <div className="flex items-center gap-1.5 mb-0.5">
                  <AlertCircle className={cn("w-3 h-3 shrink-0", a.severity === 'high' ? "text-red-500" : "text-amber-500")} />
                  <span className={cn("font-bold", a.severity === 'high' ? "text-red-700" : "text-amber-700")}>{a.category}</span>
                  <span className="text-[9px] text-slate-400 ml-auto">阈值: {a.threshold}</span>
                </div>
                <div className="text-slate-600">{a.detail}</div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 bg-slate-50 rounded-lg">
              <div className="text-[9px] font-bold text-slate-400 uppercase mb-1">异常总结</div>
              <div className="text-[11px] text-slate-700 leading-relaxed">{org.summary}</div>
            </div>
            <div className="p-2.5 bg-blue-50 border border-blue-100 rounded-lg">
              <div className="text-[9px] font-bold text-blue-500 uppercase mb-1">建议处置</div>
              <div className="text-[11px] text-blue-700 leading-relaxed">{org.suggestedAction}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Main Dashboard Page (replaces App + Dashboard + Routes)
// ═══════════════════════════════════════════════════════════════════════════

const DashboardPage: React.FC<{ onNavigate?: (page: string) => void }> = ({ onNavigate }) => {
  const [subPage, setSubPage] = useState<SubPage>({ type: 'main' });
  const nav = (sp: SubPage) => setSubPage(sp);

  // Sub-page routing
  if (subPage.type === 'area')       return <AreaProfile areaId={subPage.id} navigate={nav} />;
  if (subPage.type === 'org')        return <OrgProfile orgId={subPage.id} navigate={nav} />;
  if (subPage.type === 'disease')    return <DiseaseSpecial diseaseCode={subPage.code} navigate={nav} />;
  if (subPage.type === 'population') return <PopulationList navigate={nav} />;
  if (subPage.type === 'events')     return <EventList navigate={nav} />;
  if (subPage.type === 'directive')  return <DirectiveDetail directiveId={subPage.id} navigate={nav} />;
  if (subPage.type === 'weekly')     return <WeeklyReport navigate={nav} />;

  // type === 'main' -> render main dashboard
  return <MainDashboard navigate={nav} onNavigate={onNavigate} />;
};

// Separated to keep DashboardPage clean
function MainDashboard({ navigate, onNavigate }: { navigate: (sp: SubPage) => void; onNavigate?: (page: string) => void }) {
  const [dim, setDim] = useState('人群');
  const [perfExpand, setPerfExpand] = useState<string[]>(['质量']);
  const [exportOpen, setExportOpen] = useState(false);
  const [showAllOrgs, setShowAllOrgs] = useState(false);
  const [liveStats, setLiveStats] = useState<ServiceDashboardStats | null>(null);

  useEffect(() => {
    getServiceStats().then(setLiveStats).catch(() => {});
  }, []);

  const formatYi = (value: number) => {
    const yi = value / 100000000;
    if (yi >= 1) return yi.toFixed(1);
    if (yi >= 0.01) return yi.toFixed(2);
    return yi.toFixed(4).replace(/\.?0+$/, '');
  };

  // Build live metrics by overlaying real data onto hardcoded OVERVIEW_METRICS
  const liveMetrics = useMemo(() => {
    if (!liveStats) return OVERVIEW_METRICS;
    const copy = OVERVIEW_METRICS.map(m => ({ ...m }));
    const overrides: Record<string, string | number | undefined> = {
      totalExpense: typeof liveStats.totalExpense === 'number' ? formatYi(liveStats.totalExpense) : undefined,
      fundPayment: typeof liveStats.fundPayment === 'number' ? formatYi(liveStats.fundPayment) : undefined,
      personalExpense: typeof liveStats.personalExpense === 'number' ? formatYi(liveStats.personalExpense) : undefined,
      careExpense: typeof liveStats.careExpense === 'number' ? formatYi(liveStats.careExpense) : undefined,
      ltcFundPayment: typeof liveStats.ltcFundPayment === 'number' ? formatYi(liveStats.ltcFundPayment) : undefined,
      highCostCount: typeof liveStats.highCostCount === 'number' ? liveStats.highCostCount.toLocaleString() : undefined,
      keyPopulation: typeof liveStats.keyPopulation === 'number' ? liveStats.keyPopulation.toLocaleString() : undefined,
      followupCompletionRate: typeof liveStats.followupCompletionRate === 'number' ? liveStats.followupCompletionRate.toFixed(1) : undefined,
      avgHgiScore: typeof liveStats.avgHgiScore === 'number' ? liveStats.avgHgiScore.toFixed(1) : undefined,
      homeVisitCount: typeof liveStats.homeVisitCount === 'number' ? liveStats.homeVisitCount.toLocaleString() : undefined,
      activePatients: typeof liveStats.activePatients === 'number' ? liveStats.activePatients.toLocaleString() : undefined,
      insuranceCoverage: typeof liveStats.insuranceCoverage === 'number' ? liveStats.insuranceCoverage.toFixed(1) : undefined,
    };
    copy.forEach((metric, index) => {
      const value = overrides[metric.key];
      if (value !== undefined) {
        copy[index] = { ...metric, value };
      }
    });
    return copy;
  }, [liveStats]);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header — converted from sticky full-width to normal top bar */}
      <header className="bg-white border-b border-slate-200 px-6 py-3">
        <div className="flex items-center justify-between max-w-[1600px] mx-auto">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 p-2 rounded-lg"><LayoutDashboard className="text-white w-5 h-5" /></div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">健康保障档案系统｜综合治理驾驶舱</h1>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {cityConfig.cityName}市{cityConfig.districts[0] ?? ''}｜更新时间：2026-02-28 10:00
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <FilterDropdown label="统计口径" value="当月（2026-02）" options={FILTER_OPTIONS.period} />
            <FilterDropdown label="对比口径" value="环比（较上月）" options={FILTER_OPTIONS.compare} />
            <div className="w-px h-6 bg-slate-200 mx-1" />
            <button onClick={() => setExportOpen(true)} className="flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[11px] font-bold text-slate-600 hover:bg-slate-50">
              <FileDown className="w-3.5 h-3.5" /> 导出
            </button>
            <button onClick={() => navigate({ type: 'weekly' })} className="flex items-center gap-1 px-2.5 py-1.5 bg-blue-600 rounded-lg text-[11px] font-bold text-white hover:bg-blue-700">
              <Send className="w-3.5 h-3.5" /> 治理周报
            </button>
          </div>
        </div>
      </header>

      <main className="p-6 space-y-6 max-w-[1600px] mx-auto">

        {/* 口径提示 */}
        <div className="bg-blue-50 border border-blue-100 rounded-lg px-4 py-2 text-[11px] text-blue-700 flex items-center gap-2">
          <Info className="w-3.5 h-3.5 shrink-0" />
          当前统计口径：<b>2026年2月（当月）</b>｜对比口径：<b>环比（较上月）</b>｜数据范围：{cityConfig.districts[0] ?? '全区'}全区｜对比表按各街道展示
        </div>

        {/* 1. 核心指标 */}
        <section>
          <h2 className="text-sm font-black text-slate-900 mb-3">核心指标总览</h2>
          <div className="grid grid-cols-5 gap-3 mb-3">
            {liveMetrics.slice(0, 5).map((m, i) => <MetricCard key={i} {...m} />)}
          </div>
          <div className="grid grid-cols-5 gap-3 mb-3">
            {liveMetrics.slice(5, 10).map((m, i) => <MetricCard key={i + 5} {...m} />)}
          </div>
          <div className="grid grid-cols-5 gap-3">
            {liveMetrics.slice(10).map((m, i) => <MetricCard key={i + 10} {...m} />)}
          </div>
        </section>

        {/* 2. 五维穿透 */}
        <section>
          {/* Dimension tabs */}
          <div className="flex gap-2 mb-3">
            {DIMS.map(d => (
              <button key={d.key} onClick={() => setDim(d.key)}
                className={cn("flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium transition-all border",
                  dim === d.key ? "bg-blue-600 text-white border-blue-600 shadow-sm" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                )}>
                {d.icon}
                <div className="text-left">
                  <div className="font-bold">{d.key}</div>
                  <div className={cn("text-[10px] mt-0.5", dim === d.key ? "text-blue-100" : "text-slate-400")}>{d.desc}</div>
                </div>
              </button>
            ))}
          </div>

          {/* sort hint + service dashboard link */}
          <div className="flex items-center justify-between mb-3">
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <ArrowUpDown className="w-3 h-3" />
              {DIMS.find(d => d.key === dim)?.sort}
            </div>
            {dim === '服务' && (
              <button onClick={() => onNavigate?.('service-dashboard')} className="text-xs text-blue-500 hover:underline flex items-center gap-1">
                服务驾驶舱 <span>→</span>
              </button>
            )}
          </div>

          {/* Region table */}
          <div className="dashboard-card p-5 mb-6">
            <h3 className="text-sm font-bold text-slate-900 mb-4">各街道 · {dim}维度对比</h3>
            <RegionTable dimension={dim} navigate={navigate} />
          </div>

          {/* 4 panels */}
          <div className="grid grid-cols-2 gap-6">
            <DimensionPanels dimension={dim} perfExpand={perfExpand} setPerfExpand={setPerfExpand} navigate={navigate} />
          </div>
        </section>

        {/* 3. 异常机构清单 */}
        <section id="todo-section">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-black text-slate-900">异常机构清单</h2>
            <div className="flex items-center gap-4 text-[10px] text-slate-500">
              <span>截至 2026-02-28 10:00｜共 <b className="text-red-600">{ABNORMAL_ORGS.length}</b> 家机构触发预警</span>
              <button onClick={() => navigate({ type: 'events' })} className="text-blue-600 font-bold hover:underline flex items-center gap-0.5">
                查看全部事件 <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>
          <div className="space-y-3">
            {(showAllOrgs ? ABNORMAL_ORGS : ABNORMAL_ORGS.slice(0, 2)).map(org => <AbnormalOrgCard key={org.id} org={org} navigate={navigate} />)}
          </div>
          {ABNORMAL_ORGS.length > 2 && (
            <button onClick={() => setShowAllOrgs(!showAllOrgs)}
              className="w-full mt-3 py-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors flex items-center justify-center gap-1">
              {showAllOrgs ? '收起' : `展开全部 ${ABNORMAL_ORGS.length} 家异常机构`}
              <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", showAllOrgs && "rotate-180")} />
            </button>
          )}
        </section>
      </main>

      {/* 悬浮异常机构入口 */}
      <button onClick={() => document.getElementById('todo-section')?.scrollIntoView({ behavior: 'smooth' })}
        className="fixed bottom-6 right-6 z-50 bg-red-600 text-white rounded-full shadow-lg px-4 py-3 flex items-center gap-2 hover:bg-red-700 transition-colors">
        <AlertTriangle className="w-4 h-4" />
        <span className="text-xs font-bold">异常机构</span>
        <span className="bg-white text-red-600 text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center">{ABNORMAL_ORGS.length}</span>
      </button>

      {/* 导出弹窗 */}
      {exportOpen && <ExportModal onClose={() => setExportOpen(false)} />}
    </div>
  );
}

export default DashboardPage;
