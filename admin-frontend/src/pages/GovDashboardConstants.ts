import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// ─── KPI ────────────────────────────────────────────────────────────────────

export interface MetricData {
  label: string;
  value: string | number;
  unit: string;
  trend: number;
  isUp: boolean;
  tooltip: string;
  good: boolean; // true=正常(绿) false=异常(红)
}

export const OVERVIEW_METRICS: MetricData[] = [
  // 第一排：费用类
  { label: "医疗费用总额", value: "16.2", unit: "亿元", trend: 5.2, isUp: true, good: false, tooltip: "统计口径：医保结算口径（含门诊+住院+特殊病种+家庭病床），计算公式=基金支付+个人自付+个人账户+其他支付。数据来源：医保结算系统（T+1）" },
  { label: "基金支付总额", value: "10.6", unit: "亿元", trend: 4.8, isUp: true, good: false, tooltip: "统计口径：医保统筹基金实际拨付金额（含城镇职工基本医保+城乡居民医保统筹基金），不含大病保险和医疗救助。数据来源：基金财务决算系统" },
  { label: "个人自付总额", value: "2.84", unit: "亿元", trend: 1.2, isUp: false, good: true, tooltip: "统计口径：参保人在医保报销后仍需个人现金支付的部分，含起付线以下、封顶线以上、自费药品/项目、按比例自付部分。不含个人账户划扣金额" },
  { label: "照护护理费用总额", value: "1.42", unit: "亿元", trend: 6.8, isUp: true, good: false, tooltip: "统计口径：长期护理保险+居家护理+社区护理+机构护理的全部护理相关费用总和。含评估费、护理服务费、护理耗材费。数据来源：长护险结算系统+护理机构结算数据" },
  { label: "长护基金支付总额", value: "0.98", unit: "亿元", trend: 7.2, isUp: true, good: false, tooltip: "统计口径：长期护理保险基金实际支付金额。按照《上海市长期护理保险试点办法》，居家护理报销90%、机构护理报销85%。数据来源：长护险基金结算系统" },
  // 第二排：管理类
  { label: "高额费用人数", value: "1,842", unit: "人", trend: 8.4, isUp: true, good: false, tooltip: "定义：近12个月个人自付累计超过灾难性医疗支出阈值（π=12,800元，即上海市居民年人均可支配收入的16%）的建档人群数。数据来源：医保结算系统按人归集" },
  { label: "重点人群规模", value: "18,260", unit: "人", trend: 1.6, isUp: true, good: true, tooltip: "定义：健康保障档案系统中HGI评分完成且风险分层为R2（中风险）或R3（高风险）的人群总数。R2标准：合并2种以上慢病或近6月住院≥2次；R3标准：合并3种以上慢病或ICU住院或费用超灾难性阈值" },
  { label: "随访按期完成率", value: "93.8", unit: "%", trend: 0.8, isUp: true, good: true, tooltip: "计算公式：本月已按期完成随访人次÷本月应随访总人次×100%。'按期'指在规定随访周期内完成（慢病月随访、高危周随访等）。目标值≥95%，红线值90%。数据来源：家医工作站随访记录" },
  { label: "基层就诊占比", value: "66.4", unit: "%", trend: 3.2, isUp: true, good: true, tooltip: "计算公式：社区卫生服务中心（含站点）就诊人次÷建档人群全部就诊人次×100%。体现分级诊疗效果。目标值≥65%。数据来源：医保结算系统就诊明细" },
  { label: "异常机构数", value: "5", unit: "家", trend: 25, isUp: true, good: false, tooltip: "定义：当月触发至少一项预警规则的医药机构数量。预警规则包括：费用环比>15%、随访逾期率>15%、30天再入院率>10%、满意度<4.5分、长护工单超时效等。详见下方异常机构清单" },
];

// ─── Region ─────────────────────────────────────────────────────────────────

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
  // 服务
  followupRate: number;
  primaryRate: number;
  signingRate: number;
  // 费用
  avgCostYear: number;
  selfPayPct: number;
  highCostCount: number;
  // 事件
  alertCount: number;
  pendingCount: number;
  disposalRate: number;
  // 运营
  coverageRate: number;
  mau: number;
  taskRate: number;
}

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

// ─── Filters ────────────────────────────────────────────────────────────────

export const FILTER_OPTIONS = {
  scope: ['杨浦区（全区）', '五角场街道', '控江路街道', '殷行街道', '大桥街道', '长白新村街道', '四平路街道', '延吉新村街道', '江浦路街道', '定海路街道', '平凉路街道', '新江湾城街道'],
  period: ['当月（2026-02）', '近3个月', '近6个月', '近12个月', '本年度累计'],
  compare: ['环比（较上月）', '同比（较去年同月）'],
  population: ['全部人群', 'R3 高风险', 'R2 中风险', 'R1 低风险', 'R0 健康', '慢病人群', '长护险人群', '高额自付人群'],
  institution: ['全部机构', '三级医院', '二级医院', '社区卫生服务中心', '护理院', '药店'],
};

// ─── 人群 ───────────────────────────────────────────────────────────────────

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

// ─── 服务 ───────────────────────────────────────────────────────────────────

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

// ─── 费用 ───────────────────────────────────────────────────────────────────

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

// ─── 事件 ───────────────────────────────────────────────────────────────────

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

// ─── 运营 ───────────────────────────────────────────────────────────────────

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

export interface OrgCostData {
  name: string;
  type: string;
  totalCost: number;     // 万元
  fundPay: number;       // 基金拨付 万元
  selfPay: number;       // 个人自付 万元
  ltcFund: number;       // 长护基金 万元
  nursingCost: number;   // 照护费用 万元
  costTrend: number;     // 环比%
  trendUp: boolean;
}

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

export interface OrgMonthlyCost {
  month: string;
  totalCost: number;
  fundPay: number;
  selfPay: number;
  ltcFund: number;
  nursingCost: number;
}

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

// ─── 今日待办（子页面复用） ────────────────────────────────────────────────────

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

export const TASKS: TaskItem[] = [
  { id: '1', type: '机构费用异常', object: '杨浦区中心医院', value: '环比+22.3%', action: '生成核查工单', owner: '医保科', status: 'pending', priority: 'urgent', triggerTime: '02-28 08:30', threshold: '环比>15%', deadline: '03-01' },
  { id: '2', type: '机构费用异常', object: '控江医院', value: '环比+16.8%', action: '约谈+结构复核', owner: '医保科', status: 'processing', priority: 'high', triggerTime: '02-27 14:00', threshold: '环比>15%', deadline: '03-03' },
  { id: '3', type: '随访逾期集中', object: '控江社区卫生中心', value: '逾期率18%', action: '督促整改', owner: '社管中心', status: 'pending', priority: 'high', triggerTime: '02-27 16:00', threshold: '逾期率>15%', deadline: '03-03' },
  { id: '4', type: '再入院偏高', object: '控江医院·心衰人群', value: '再入院率12.4%', action: '加强出院管理', owner: '医务科', status: 'pending', priority: 'high', triggerTime: '02-28 08:00', threshold: '再入院>10%', deadline: '03-03' },
  { id: '5', type: '长护工单积压', object: '长白社区中心', value: '均耗时28.6h', action: '增派评估人员', owner: '长护办', status: 'processing', priority: 'urgent', triggerTime: '02-28 07:00', threshold: '均耗时>24h', deadline: '03-01' },
  { id: '6', type: '建档覆盖下降', object: '殷行社区中心', value: '环比-1.8%', action: '组织集中建档', owner: '社管中心', status: 'pending', priority: 'normal', triggerTime: '02-27 18:00', threshold: '环比降>1.5%', deadline: '03-07' },
];
