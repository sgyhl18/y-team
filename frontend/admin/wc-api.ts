// ─── 枚举：病种（来自 docs/工伤康复规则文档/18-wc-injury-types.md）─────────
export type WcInjuryType =
  | 'TBI' | 'PVS' | 'SCI' | 'PNI' | 'FRACTURE'
  | 'AMPUTATION' | 'HAND' | 'JOINT_SOFT_TISSUE' | 'BURN';

export const WC_INJURY_LABELS: Record<WcInjuryType, string> = {
  TBI: '颅脑损伤', PVS: '植物状态', SCI: '脊髓损伤',
  PNI: '周围神经损伤', FRACTURE: '骨折', AMPUTATION: '截肢',
  HAND: '手外伤', JOINT_SOFT_TISSUE: '关节软组织', BURN: '烧伤',
};

export const WC_INJURY_COLORS: Record<WcInjuryType, string> = {
  TBI:               'bg-red-100 text-red-700',
  PVS:               'bg-purple-100 text-purple-700',
  SCI:               'bg-violet-100 text-violet-700',
  PNI:               'bg-blue-100 text-blue-700',
  FRACTURE:          'bg-orange-100 text-orange-700',
  AMPUTATION:        'bg-rose-100 text-rose-700',
  HAND:              'bg-sky-100 text-sky-700',
  JOINT_SOFT_TISSUE: 'bg-teal-100 text-teal-700',
  BURN:              'bg-amber-100 text-amber-700',
};

// ─── 枚举：伤残分层（来自 19-wc-disability-grades）──────────────────────────
export type WcSeverity = 'HEAVY' | 'MIDDLE' | 'LIGHT' | 'PENDING';

export const WC_SEVERITY_LABELS: Record<WcSeverity, string> = {
  HEAVY: '重度', MIDDLE: '中度', LIGHT: '轻度', PENDING: '待鉴定',
};

export const WC_SEVERITY_COLORS: Record<WcSeverity, string> = {
  HEAVY:   'bg-red-100 text-red-700',
  MIDDLE:  'bg-amber-100 text-amber-700',
  LIGHT:   'bg-green-100 text-green-700',
  PENDING: 'bg-gray-100 text-gray-500',
};

// ─── 枚举：当前阶段 ──────────────────────────────────────────────────────────
export type WcStage =
  | '申请受理中' | '评估中'
  | '制定服务包' | '组建团队'
  | '上门履约' | '阶段复评'
  | '末期评定' | '结案' | '长护候选';

// ─── 枚举：复工状态（来自 22-wc-kpi-rules §5）───────────────────────────────
export type WcRtwStatus =
  | 'NOT_EVALUATED' | 'NOT_APPLICABLE' | 'PREPARING' | 'TRIAL'
  | 'RETURNED_ORIGINAL' | 'RETURNED_ADJUSTED' | 'FAILED_RETURN'
  | 'MEDICALLY_NOT_RECOMMENDED';

// ─── 类型：风险标签 ──────────────────────────────────────────────────────────
export type WcRiskLevel = 'red' | 'yellow' | 'green' | 'blue';

export interface WcRiskTag {
  label: string;
  level: WcRiskLevel;
}

// ─── 类型：职工档案 ──────────────────────────────────────────────────────────
export interface WcWorker {
  key: string;
  name: string;
  injuryType: WcInjuryType;
  disabilityGrade: string;
  severity: WcSeverity;
  stage: WcStage;
  risks: WcRiskTag[];
  injuryDate: string;
  accidentType: string;
  employer: string;
  certNo: string;
  dischargeDate: string;
  dischargeHospital: string;
  dischargeDiagnosis: string;
  severitySource: string;
  severityDate: string;
  nextReviewDate: string;
  rtwStatus: WcRtwStatus;
}

export const WC_WORKERS: WcWorker[] = [
  {
    key: 'wc_zhang', name: '张建军',
    injuryType: 'SCI', disabilityGrade: '3级', severity: 'HEAVY',
    stage: '上门履约',
    risks: [
      { label: '压疮', level: 'red' },
      { label: '感染', level: 'yellow' },
      { label: '导尿', level: 'yellow' },
    ],
    injuryDate: '2024-01-15', accidentType: '高空坠落',
    employer: 'XX建设集团', certNo: 'GS-SH-2024-0234',
    dischargeDate: '2024-02-20', dischargeHospital: '上海市第一人民医院',
    dischargeDiagnosis: '颈5完全性脊髓损伤（ASIA-A）',
    severitySource: '「劳动能力鉴定」2024-03-15',
    severityDate: '2024-03-15', nextReviewDate: '2024-06-10',
    rtwStatus: 'MEDICALLY_NOT_RECOMMENDED',
  },
  {
    key: 'wc_liu', name: '刘芳',
    injuryType: 'HAND', disabilityGrade: '8级', severity: 'LIGHT',
    stage: '上门履约',
    risks: [{ label: '肿胀', level: 'green' }],
    injuryDate: '2024-05-03', accidentType: '机械伤',
    employer: '华东制造有限公司', certNo: 'GS-SH-2024-0567',
    dischargeDate: '2024-05-28', dischargeHospital: '瑞金医院',
    dischargeDiagnosis: '右手多指肌腱断裂修复术后',
    severitySource: '「劳动能力鉴定」2024-07-01',
    severityDate: '2024-07-01', nextReviewDate: '2024-10-01',
    rtwStatus: 'PREPARING',
  },
  {
    key: 'wc_chen', name: '陈大国',
    injuryType: 'TBI', disabilityGrade: '待鉴定', severity: 'PENDING',
    stage: '申请受理中',
    risks: [{ label: '跌倒', level: 'yellow' }],
    injuryDate: '2024-08-11', accidentType: '交通事故',
    employer: '上海运输集团', certNo: 'GS-SH-2024-0891',
    dischargeDate: '2024-09-05', dischargeHospital: '华山医院',
    dischargeDiagnosis: '重度颅脑损伤恢复期',
    severitySource: '「待鉴定」—',
    severityDate: '—', nextReviewDate: '待鉴定后确定',
    rtwStatus: 'NOT_EVALUATED',
  },
  {
    key: 'wc_wang', name: '王秀梅',
    injuryType: 'FRACTURE', disabilityGrade: '7级', severity: 'LIGHT',
    stage: '末期评定',
    risks: [],
    injuryDate: '2023-11-20', accidentType: '高空坠落',
    employer: '绿地建设集团', certNo: 'GS-SH-2023-1102',
    dischargeDate: '2023-12-30', dischargeHospital: '长征医院',
    dischargeDiagnosis: '股骨干骨折术后康复',
    severitySource: '「3月阶段评定」2024-02-28',
    severityDate: '2024-02-28', nextReviewDate: '2024-11-20',
    rtwStatus: 'TRIAL',
  },
  {
    key: 'wc_zhao', name: '赵明',
    injuryType: 'PVS', disabilityGrade: '1级', severity: 'HEAVY',
    stage: '长护候选',
    risks: [
      { label: '压疮', level: 'red' },
      { label: '误吸', level: 'red' },
      { label: '感染', level: 'yellow' },
    ],
    injuryDate: '2023-06-15', accidentType: '高处坠落',
    employer: 'XX建工集团', certNo: 'GS-SH-2023-0623',
    dischargeDate: '2023-09-01', dischargeHospital: '上海交大附属医院',
    dischargeDiagnosis: '弥漫性轴索损伤，植物状态',
    severitySource: '「劳动能力鉴定」2023-10-01',
    severityDate: '2023-10-01', nextReviewDate: '已完成12月末评',
    rtwStatus: 'NOT_APPLICABLE',
  },
  // ── 新增：填充新阶段 ──
  {
    key: 'wc_sun', name: '孙志强',
    injuryType: 'BURN', disabilityGrade: '6级', severity: 'MIDDLE',
    stage: '制定服务包',
    risks: [{ label: '瘢痕挛缩', level: 'yellow' }],
    injuryDate: '2024-07-20', accidentType: '化学品泄漏',
    employer: '东方化工有限公司', certNo: 'GS-SH-2024-1023',
    dischargeDate: '2024-08-25', dischargeHospital: '瑞金医院烧伤科',
    dischargeDiagnosis: '右上肢深II度烧伤，功能受限',
    severitySource: '「劳动能力鉴定」2024-09-10',
    severityDate: '2024-09-10', nextReviewDate: '2024-12-10',
    rtwStatus: 'NOT_EVALUATED',
  },
  {
    key: 'wc_li', name: '李国庆',
    injuryType: 'FRACTURE', disabilityGrade: '9级', severity: 'LIGHT',
    stage: '组建团队',
    risks: [],
    injuryDate: '2024-09-05', accidentType: '机械伤',
    employer: '申通地铁运营有限公司', certNo: 'GS-SH-2024-1156',
    dischargeDate: '2024-09-30', dischargeHospital: '长征医院',
    dischargeDiagnosis: '左踝三踝骨折术后',
    severitySource: '「劳动能力鉴定」2024-10-20',
    severityDate: '2024-10-20', nextReviewDate: '2025-01-20',
    rtwStatus: 'PREPARING',
  },
  {
    key: 'wc_hu', name: '胡美兰',
    injuryType: 'PNI', disabilityGrade: '5级', severity: 'MIDDLE',
    stage: '阶段复评',
    risks: [{ label: '疼痛加重', level: 'yellow' }],
    injuryDate: '2024-03-10', accidentType: '高空坠落',
    employer: '远大建设集团', certNo: 'GS-SH-2024-0345',
    dischargeDate: '2024-04-15', dischargeHospital: '华山医院',
    dischargeDiagnosis: '臂丛神经损伤（上干型）',
    severitySource: '「劳动能力鉴定」2024-05-20',
    severityDate: '2024-05-20', nextReviewDate: '2024-08-20',
    rtwStatus: 'PREPARING',
  },
];

export function getWcWorker(key: string): WcWorker | undefined {
  return WC_WORKERS.find(w => w.key === key);
}

// ─── 类型：申请单 ─────────────────────────────────────────────────────────────
export type WcAppStatus = '待受理' | '待补材料' | '评估中' | '已入组' | '已驳回' | '已关闭';

export interface WcApplication {
  id: string;
  workerKey: string;
  name: string;
  certNo: string;
  applyDate: string;
  status: WcAppStatus;
  deadlineHours: number | null;
  rejectReason?: string;
}

export const WC_APPLICATIONS: WcApplication[] = [
  { id: 'WCA-2024-0891', workerKey: 'wc_chen',  name: '陈大国', certNo: 'GS-SH-2024-0891', applyDate: '2024-09-10', status: '待受理',  deadlineHours: 31 },
  { id: 'WCA-2024-0234', workerKey: 'wc_zhang', name: '张建军', certNo: 'GS-SH-2024-0234', applyDate: '2024-02-22', status: '评估中',  deadlineHours: null },
  { id: 'WCA-2024-0567', workerKey: 'wc_liu',   name: '刘芳',   certNo: 'GS-SH-2024-0567', applyDate: '2024-05-30', status: '已入组',  deadlineHours: null },
  { id: 'WCA-2023-1102', workerKey: 'wc_wang',  name: '王秀梅', certNo: 'GS-SH-2023-1102', applyDate: '2023-12-01', status: '已入组',  deadlineHours: null },
  { id: 'WCA-2023-0623', workerKey: 'wc_zhao',  name: '赵明',   certNo: 'GS-SH-2023-0623', applyDate: '2023-09-05', status: '已入组',  deadlineHours: null },
];

// ─── 类型：随访工单 ───────────────────────────────────────────────────────────
export type WcFollowupType   = '黄金90天' | '常态随访' | '阶段复评';
export type WcFollowupStatus = '待执行' | '进行中' | '已完成' | '逾期';

export interface WcFollowupOrder {
  id: string;
  workerKey: string;
  workerName: string;
  type: WcFollowupType;
  subLabel: string;
  plannedDate: string;
  status: WcFollowupStatus;
  canMergeWith?: string;
  mergeLabel?: string;
  assigneeName?: string;       // 负责执行人
  followupMethod?: '电话' | '上门' | '视频'; // 随访方式
  completedAt?: string;        // 实际完成时间 yyyy-mm-dd
  completionNote?: string;     // 完成摘要
}

export const WC_FOLLOWUP_ORDERS: WcFollowupOrder[] = [
  { id: 'WCF-001', workerKey: 'wc_zhang', workerName: '张建军', type: '黄金90天', subLabel: '90天节点', plannedDate: '2024-05-20', status: '待执行', canMergeWith: 'WCF-002', mergeLabel: '黄金90天-90天 + 常态-3月', assigneeName: '李康复师' },
  { id: 'WCF-002', workerKey: 'wc_zhang', workerName: '张建军', type: '常态随访', subLabel: '3月随访',  plannedDate: '2024-05-22', status: '待执行', canMergeWith: 'WCF-001', mergeLabel: '黄金90天-90天 + 常态-3月', assigneeName: '李康复师' },
  { id: 'WCF-003', workerKey: 'wc_liu',   workerName: '刘芳',   type: '常态随访', subLabel: '2月随访',  plannedDate: '2024-07-28', status: '待执行', assigneeName: '张护士' },
  { id: 'WCF-004', workerKey: 'wc_wang',  workerName: '王秀梅', type: '阶段复评', subLabel: '12月末评', plannedDate: '2024-11-15', status: '进行中', assigneeName: '赵护士' },
  { id: 'WCF-005', workerKey: 'wc_zhang', workerName: '张建军', type: '黄金90天', subLabel: '14天节点', plannedDate: '2024-03-05', status: '已完成', assigneeName: '李康复师', followupMethod: '电话', completedAt: '2024-03-06', completionNote: '14天节点随访，职工出院适应情况良好，无不适主诉' },
  { id: 'WCF-006', workerKey: 'wc_zhang', workerName: '张建军', type: '黄金90天', subLabel: '45天节点', plannedDate: '2024-04-05', status: '已完成', assigneeName: '李康复师', followupMethod: '电话', completedAt: '2024-04-06', completionNote: '45天节点随访，痉挛控制改善，调整体位方案已执行' },
];

// ─── 类型：上门派单 ───────────────────────────────────────────────────────────
export type WcDispatchAuthStatus = '待授权' | '已授权待派单' | '已派单';
export type WcDispatchTrigger    = '风险触发' | '关键期' | '计划内';

export interface WcDispatchOrder {
  id: string;
  workerKey: string;
  workerName: string;
  // 需授权：WC020–WC024、WC038–WC043（重度路径）；⚠️ WC025 例外：远程协同不需授权，直接进入已授权待派单列
  serviceCode: string;
  serviceName: string;
  trigger: WcDispatchTrigger;
  authStatus: WcDispatchAuthStatus;
  authSourceType?: '工伤险授权' | '医保授权' | '自费自授';  // 授权来源类型
  authNo?: string;           // 授权单号（外部颁发的真实编号）
  authCode?: string;         // 内部系统流水号
  authExpireDate?: string;
  authBasis?: string;
  assigneeName?: string;
  assigneeRole?: string;
  scheduledDate?: string;
}

export const WC_DISPATCH_ORDERS: WcDispatchOrder[] = [
  { id: 'WCD-001', workerKey: 'wc_zhang', workerName: '张建军', serviceCode: 'WC021', serviceName: '导尿护理',       trigger: '风险触发', authStatus: '待授权' },
  { id: 'WCD-002', workerKey: 'wc_zhao',  workerName: '赵明',   serviceCode: 'WC038', serviceName: '重度照护协助',   trigger: '计划内',   authStatus: '待授权' },
  { id: 'WCD-003', workerKey: 'wc_zhang', workerName: '张建军', serviceCode: 'WC020', serviceName: '上门康复评定',   trigger: '关键期',   authStatus: '已授权待派单', authCode: 'AUTH-2401', authExpireDate: '2024-05-25', authBasis: '90天节点关键期评定' },
  // WC026 为专项康复类，不在授权要求范围（WC020-WC024 / WC038-WC043），无需 authCode
  { id: 'WCD-004', workerKey: 'wc_liu',   workerName: '刘芳',   serviceCode: 'WC026', serviceName: '手功能专项训练', trigger: '计划内',   authStatus: '已派单', assigneeName: '李康复师', assigneeRole: '康复治疗师', scheduledDate: '2024-07-30 10:00' },
  // WC025 远程康复协同：免授权，直接进入已授权待派单
  { id: 'WCD-005', workerKey: 'wc_liu',   workerName: '刘芳',   serviceCode: 'WC025', serviceName: '远程康复协同',   trigger: '计划内',   authStatus: '已授权待派单', authCode: 'WC025-AUTO', authExpireDate: '2024-12-31', authBasis: 'WC025远程协同免授权（系统自动）' },
];

// ─── 类型：康复团队成员 ───────────────────────────────────────────────────────
export type WcTeamRole = '康复治疗师' | '护士' | '照护师';

export interface WcTeamMember {
  id: string;
  name: string;
  role: WcTeamRole;
  area: string;
  activeOrders: number;
  status: '在职' | '休假';
}

export const WC_TEAM_MEMBERS: WcTeamMember[] = [
  { id: 'wt1', name: '李康复师', role: '康复治疗师', area: '杨浦区',   activeOrders: 3, status: '在职' },
  { id: 'wt2', name: '张护士',   role: '护士',       area: '杨浦区',   activeOrders: 2, status: '在职' },
  { id: 'wt3', name: '王照护师', role: '照护师',     area: '杨浦区',   activeOrders: 4, status: '在职' },
  { id: 'wt4', name: '陈康复师', role: '康复治疗师', area: '浦东新区', activeOrders: 1, status: '休假' },
  { id: 'wt5', name: '赵护士',   role: '护士',       area: '浦东新区', activeOrders: 0, status: '在职' },
];

// ─── 类型：KPI ────────────────────────────────────────────────────────────────
export interface WcKpiItem {
  code: string;
  name: string;
  group: string;
  current: number;
  target: number;
  trend: '↑' | '↓' | '→';
  nodeRate?: number;
  orderCount?: number;
}

export const WC_KPI_DATA: WcKpiItem[] = [
  { code: 'WCKPI01', name: '48h建档及时率',  group: '入组效率', current: 88,  target: 90,  trend: '↑' },
  { code: 'WCKPI02', name: '7日评估完成率',  group: '入组效率', current: 92,  target: 90,  trend: '↑' },
  { code: 'WCKPI03', name: '2工作日报告率',  group: '入组效率', current: 85,  target: 90,  trend: '↓' },
  { code: 'WCKPI04', name: '黄金90天完成率', group: '随访执行', current: 91,  target: 90,  trend: '↑', nodeRate: 91,  orderCount: 23 },
  { code: 'WCKPI05', name: '常态随访完成率', group: '随访执行', current: 87,  target: 85,  trend: '→', nodeRate: 87,  orderCount: 41 },
  { code: 'WCKPI06', name: '阶段评定完成率', group: '随访执行', current: 78,  target: 85,  trend: '↓', nodeRate: 78,  orderCount: 7  },
  { code: 'WCKPI07', name: '上门授权合规率', group: '上门履约', current: 100, target: 100, trend: '→' },
  { code: 'WCKPI08', name: '上门服务完成率', group: '上门履约', current: 94,  target: 90,  trend: '↑' },
  { code: 'WCKPI09', name: '24h回传及时率',  group: '上门履约', current: 82,  target: 90,  trend: '↓' },
  { code: 'WCKPI10', name: '风险事件闭环率', group: '风险闭环', current: 95,  target: 95,  trend: '→' },
];

// ─── 类型：病种路径配置 ───────────────────────────────────────────────────────
export interface WcInjuryPath {
  injuryType: WcInjuryType;
  summary: string;
  riskPoints: string[];
  defaultServices: string[];
  specialtyServices: string[];
  // 核心必配：WCAT01/04/08/17 全病种不可删；PVS 额外必配 WCAT07/WCAT18
  defaultTools: string[];
  specialtyTools: string[];
}

export const WC_INJURY_PATHS: WcInjuryPath[] = [
  { injuryType: 'TBI',               summary: '颅脑损伤12月康复路径，重点认知与运动功能恢复',         riskPoints: ['跌倒', '认知障碍', '癫痫'],          defaultServices: ['WC001','WC002','WC004','WC005'], specialtyServices: ['WC026','WC027','WC028'], defaultTools: ['WCAT01','WCAT04','WCAT08','WCAT17'], specialtyTools: ['WCAT02','WCAT03','WCAT05','WCAT06'] },
  { injuryType: 'SCI',               summary: '脊髓损伤12月康复路径，重点功能代偿与并发症管理',       riskPoints: ['压疮', '感染', '导尿', '深静脉血栓'], defaultServices: ['WC001','WC002','WC004','WC005'], specialtyServices: ['WC029','WC030','WC031'], defaultTools: ['WCAT01','WCAT04','WCAT08','WCAT17'], specialtyTools: ['WCAT02','WCAT09','WCAT12','WCAT07'] },
  // PVS：§5.4 core列含WCAT01/07/18；§7规则5要求WCAT01/04/08/17全病种必配。PVS的 WCAT07/18为额外必配。
  { injuryType: 'PVS',               summary: '植物状态长期照护路径，重点维持生命体征与家属支持',     riskPoints: ['压疮', '误吸', '感染', '挛缩'],       defaultServices: ['WC001','WC002','WC004','WC005'], specialtyServices: ['WC038','WC039','WC040'], defaultTools: ['WCAT01','WCAT04','WCAT07','WCAT08','WCAT17','WCAT18'], specialtyTools: ['WCAT03','WCAT21'] },
  { injuryType: 'FRACTURE',          summary: '骨折术后12月康复路径，重点关节活动度与力量恢复',       riskPoints: ['血栓', '关节僵硬'],                   defaultServices: ['WC001','WC002','WC004','WC005'], specialtyServices: ['WC026','WC032'],         defaultTools: ['WCAT01','WCAT04','WCAT08','WCAT17'], specialtyTools: ['WCAT10','WCAT11'] },
  { injuryType: 'AMPUTATION',        summary: '截肢12月康复路径，重点假肢适配与生活重建',             riskPoints: ['残端感染', '幻肢痛'],                 defaultServices: ['WC001','WC002','WC004','WC005'], specialtyServices: ['WC035','WC036'],         defaultTools: ['WCAT01','WCAT04','WCAT08','WCAT17'], specialtyTools: ['WCAT10','WCAT14'] },
  { injuryType: 'HAND',              summary: '手外伤12月康复路径，重点精细运动与职业功能恢复',       riskPoints: ['肿胀', '肌腱粘连'],                   defaultServices: ['WC001','WC002','WC004','WC005'], specialtyServices: ['WC033','WC034'],         defaultTools: ['WCAT01','WCAT04','WCAT08','WCAT17'], specialtyTools: ['WCAT13','WCAT15','WCAT16'] },
  { injuryType: 'PNI',               summary: '周围神经损伤12月康复路径，重点神经再生与肌力恢复',     riskPoints: ['肌肉萎缩', '感觉异常'],               defaultServices: ['WC001','WC002','WC004','WC005'], specialtyServices: ['WC026','WC027'],         defaultTools: ['WCAT01','WCAT04','WCAT08','WCAT17'], specialtyTools: ['WCAT13','WCAT20'] },
  { injuryType: 'JOINT_SOFT_TISSUE', summary: '关节软组织损伤12月康复路径，重点稳定性与运动功能恢复', riskPoints: ['关节不稳', '肿胀'],                   defaultServices: ['WC001','WC002','WC004','WC005'], specialtyServices: ['WC026','WC032'],         defaultTools: ['WCAT01','WCAT04','WCAT08','WCAT17'], specialtyTools: ['WCAT10','WCAT11','WCAT13'] },
  { injuryType: 'BURN',              summary: '烧伤12月康复路径，重点瘢痕管理与关节活动度恢复',       riskPoints: ['瘢痕挛缩', '感染', '心理创伤'],       defaultServices: ['WC001','WC002','WC004','WC005'], specialtyServices: ['WC037'],                 defaultTools: ['WCAT01','WCAT04','WCAT08','WCAT17'], specialtyTools: ['WCAT16','WCAT21'] },
];

// ─── 类型：KPI 规则配置 ───────────────────────────────────────────────────────
export interface WcKpiRule {
  code: string;
  name: string;
  numerator: string;
  denominator: string;
  target: number;
  warnYellow: number;
  warnRed: number;
  period: '当月' | '滚动30天' | '滚动90天';
}

export const WC_KPI_RULES: WcKpiRule[] = [
  { code: 'WCKPI01', name: '48h建档及时率',  numerator: '48h内完成WC002的人数',         denominator: '当期新入组已受理人数',       target: 90, warnYellow: 80, warnRed: 70, period: '当月' },
  { code: 'WCKPI02', name: '7日评估完成率',  numerator: '入组7日内完成WC004的人数',     denominator: '当期入组人数',               target: 90, warnYellow: 80, warnRed: 70, period: '当月' },
  { code: 'WCKPI03', name: '2工作日报告率',  numerator: '评估后2工作日内出具WC005的人数', denominator: '当期完成WC004的人数',       target: 90, warnYellow: 80, warnRed: 70, period: '当月' },
  { code: 'WCKPI04', name: '黄金90天完成率', numerator: '已关闭黄金90天计划节点数',     denominator: '应完成黄金90天节点数',       target: 90, warnYellow: 80, warnRed: 70, period: '滚动90天' },
  { code: 'WCKPI05', name: '常态随访完成率', numerator: '已完成常态随访节点数',         denominator: '应完成常态随访节点数',       target: 85, warnYellow: 75, warnRed: 65, period: '当月' },
  { code: 'WCKPI06', name: '阶段评定完成率', numerator: '按期完成WC009阶段评定节点数',  denominator: '应完成阶段评定节点数',       target: 85, warnYellow: 75, warnRed: 65, period: '当月' },
  { code: 'WCKPI07', name: '上门授权合规率', numerator: '带有效授权的上门工单数',       denominator: '已完成上门工单数',           target: 100, warnYellow: 95, warnRed: 90, period: '当月' },
  { code: 'WCKPI08', name: '上门服务完成率', numerator: '已完成的上门工单数',           denominator: '已排班且到期的上门工单数',   target: 90, warnYellow: 80, warnRed: 70, period: '当月' },
  { code: 'WCKPI09', name: '24h回传及时率',  numerator: '24h内回传的服务记录数',        denominator: '全部已完成服务记录数',       target: 90, warnYellow: 80, warnRed: 70, period: '当月' },
  { code: 'WCKPI10', name: '风险事件闭环率', numerator: '已闭环风险事件数',             denominator: '当期新增风险事件数',         target: 95, warnYellow: 85, warnRed: 75, period: '当月' },
];

// ═══════════════════════════════════════════════════════════════════════
// 个案经理工作台数据层（设计方案 §十二）
// ═══════════════════════════════════════════════════════════════════════

// ─── 个案经理 ──────────────────────────────────────────────────────────
export interface WcCaseManager {
  id: string;
  name: string;
  phone: string;
  managedWorkerKeys: string[];
  maxCapacity: number;
}

export const WC_CASE_MANAGER: WcCaseManager = {
  id: 'cm1',
  name: '张经理',
  phone: '138-0000-1001',
  managedWorkerKeys: ['wc_zhang', 'wc_liu', 'wc_chen', 'wc_wang', 'wc_zhao'],
  maxCapacity: 500,
};

// ─── 服务包 ────────────────────────────────────────────────────────────
export type WcPackageStatus = '待激活' | '执行中' | '已调整' | '已结案';
export type WcServiceItemStatus = '正常' | '落后' | '超前' | '暂停';

export interface WcServicePackageItem {
  category: '生活照护' | '医疗护理' | '通用底座';
  name: string;
  plannedFrequency: string;
  plannedTotal: number;
  completedCount: number;
  status: WcServiceItemStatus;
}

export interface WcServicePackage {
  id: string;
  workerKey: string;
  severity: WcSeverity;
  injuryType: WcInjuryType;
  packageName: string;
  status: WcPackageStatus;
  activatedAt?: string;
  activatedBy?: string;
  items: WcServicePackageItem[];
}

export const WC_SERVICE_PACKAGES: WcServicePackage[] = [
  {
    id: 'SP-001', workerKey: 'wc_zhang', severity: 'HEAVY', injuryType: 'SCI',
    packageName: '重度SCI照护包', status: '执行中', activatedAt: '2024-03-02', activatedBy: 'cm1',
    items: [
      { category: '通用底座', name: '入组评估',          plannedFrequency: '1次',     plannedTotal: 1,  completedCount: 1,  status: '正常' },
      { category: '通用底座', name: '评估报告+作业包',   plannedFrequency: '1次',     plannedTotal: 1,  completedCount: 1,  status: '正常' },
      { category: '通用底座', name: '黄金90天随访',      plannedFrequency: '3次',     plannedTotal: 3,  completedCount: 2,  status: '正常' },
      { category: '通用底座', name: '常态随访',          plannedFrequency: '每月1次', plannedTotal: 12, completedCount: 3,  status: '正常' },
      { category: '通用底座', name: '阶段评定',          plannedFrequency: '3/6/12月',plannedTotal: 3,  completedCount: 0,  status: '正常' },
      { category: '生活照护', name: '移乘协助',          plannedFrequency: '每周5次', plannedTotal: 60, completedCount: 48, status: '正常' },
      { category: '生活照护', name: '洗浴如厕协助',      plannedFrequency: '每周3次', plannedTotal: 36, completedCount: 30, status: '正常' },
      { category: '生活照护', name: '肠道程序协助',      plannedFrequency: '每周2次', plannedTotal: 24, completedCount: 20, status: '正常' },
      { category: '医疗护理', name: '导尿/感染预防',     plannedFrequency: '每周2次', plannedTotal: 24, completedCount: 18, status: '落后' },
      { category: '医疗护理', name: '皮肤检查/压疮预防', plannedFrequency: '每周2次', plannedTotal: 24, completedCount: 22, status: '正常' },
      { category: '医疗护理', name: '痉挛/自主神经预警', plannedFrequency: '每周1次', plannedTotal: 12, completedCount: 11, status: '正常' },
    ],
  },
  {
    id: 'SP-002', workerKey: 'wc_liu', severity: 'LIGHT', injuryType: 'HAND',
    packageName: '轻度手外伤包', status: '执行中', activatedAt: '2024-06-05', activatedBy: 'cm1',
    items: [
      { category: '通用底座', name: '入组评估',          plannedFrequency: '1次',      plannedTotal: 1, completedCount: 1, status: '正常' },
      { category: '通用底座', name: '评估报告+作业包',   plannedFrequency: '1次',      plannedTotal: 1, completedCount: 1, status: '正常' },
      { category: '通用底座', name: '黄金90天随访',      plannedFrequency: '3次',      plannedTotal: 3, completedCount: 3, status: '正常' },
      { category: '通用底座', name: '常态随访',          plannedFrequency: '年3次',    plannedTotal: 3, completedCount: 1, status: '正常' },
      { category: '医疗护理', name: '瘢痕管理与皮肤保护',plannedFrequency: '每周1次',  plannedTotal: 8, completedCount: 6, status: '正常' },
      { category: '医疗护理', name: '支具佩戴与压伤检查',plannedFrequency: '每周1次',  plannedTotal: 8, completedCount: 7, status: '正常' },
      { category: '医疗护理', name: '精细手功能训练纠偏',plannedFrequency: '每周1次',  plannedTotal: 8, completedCount: 5, status: '落后' },
    ],
  },
  {
    id: 'SP-003', workerKey: 'wc_chen', severity: 'PENDING', injuryType: 'TBI',
    packageName: '待鉴定-TBI通用包', status: '待激活',
    items: [
      { category: '通用底座', name: '入组评估',        plannedFrequency: '1次', plannedTotal: 1, completedCount: 0, status: '正常' },
      { category: '通用底座', name: '评估报告+作业包', plannedFrequency: '1次', plannedTotal: 1, completedCount: 0, status: '正常' },
      { category: '通用底座', name: '黄金90天随访',    plannedFrequency: '3次', plannedTotal: 3, completedCount: 0, status: '正常' },
    ],
  },
  {
    id: 'SP-004', workerKey: 'wc_wang', severity: 'LIGHT', injuryType: 'FRACTURE',
    packageName: '轻度骨折包', status: '执行中', activatedAt: '2024-01-05', activatedBy: 'cm1',
    items: [
      { category: '通用底座', name: '入组评估',          plannedFrequency: '1次',     plannedTotal: 1, completedCount: 1, status: '正常' },
      { category: '通用底座', name: '黄金90天随访',      plannedFrequency: '3次',     plannedTotal: 3, completedCount: 3, status: '正常' },
      { category: '通用底座', name: '常态随访',          plannedFrequency: '年3次',   plannedTotal: 3, completedCount: 3, status: '正常' },
      { category: '通用底座', name: '阶段评定',          plannedFrequency: '3/6/12月',plannedTotal: 3, completedCount: 2, status: '正常' },
      { category: '医疗护理', name: '疼痛监测与训练管理',plannedFrequency: '每周1次', plannedTotal: 12,completedCount: 11,status: '正常' },
    ],
  },
  {
    id: 'SP-005', workerKey: 'wc_zhao', severity: 'HEAVY', injuryType: 'PVS',
    packageName: '重度PVS照护包', status: '执行中', activatedAt: '2023-10-10', activatedBy: 'cm1',
    items: [
      { category: '通用底座', name: '入组评估',          plannedFrequency: '1次',       plannedTotal: 1,  completedCount: 1,  status: '正常' },
      { category: '通用底座', name: '常态随访',          plannedFrequency: '每月1次',   plannedTotal: 12, completedCount: 12, status: '正常' },
      { category: '通用底座', name: '阶段评定',          plannedFrequency: '3/6/12月',  plannedTotal: 3,  completedCount: 3,  status: '正常' },
      { category: '生活照护', name: '清洁翻身体位协助',  plannedFrequency: '每周7次',   plannedTotal: 84, completedCount: 80, status: '正常' },
      { category: '生活照护', name: '喂养营养支持',      plannedFrequency: '每周5次',   plannedTotal: 60, completedCount: 56, status: '正常' },
      { category: '生活照护', name: '排泄失禁管理',      plannedFrequency: '每周5次',   plannedTotal: 60, completedCount: 58, status: '正常' },
      { category: '医疗护理', name: '压疮评估与皮肤护理',plannedFrequency: '每周2次',   plannedTotal: 24, completedCount: 22, status: '正常' },
      { category: '医疗护理', name: '管路护理指导',      plannedFrequency: '每周1次',   plannedTotal: 12, completedCount: 11, status: '正常' },
      { category: '医疗护理', name: '呼吸道与感染监测',  plannedFrequency: '每周1次',   plannedTotal: 12, completedCount: 10, status: '落后' },
    ],
  },
];

export function getServicePackage(workerKey: string): WcServicePackage | undefined {
  return WC_SERVICE_PACKAGES.find(p => p.workerKey === workerKey);
}

// ─── 风险事件 ──────────────────────────────────────────────────────────
export type WcRiskType = '压疮' | '误吸' | '感染' | '跌倒' | '疼痛加重' | '伤口异常' | '发热' | '其他';
export type WcRiskEventStatus = '待处置' | '处置中' | '观察中' | '已闭环';
export type WcRiskSource = '照护师上报' | '系统检测' | '职工自报' | 'AI咨询升级';
export type WcRiskActionType = '触发复评' | '安排上门' | '加密随访' | '转介专科' | '通知家属' | '降级观察';

export interface WcRiskAction {
  type: WcRiskActionType;
  note: string;
  createdAt: string;
  createdBy: string;
}

export interface WcRiskEvent {
  id: string;
  workerKey: string;
  workerName: string;
  riskType: WcRiskType;
  severity: 'red' | 'yellow' | 'green';
  description: string;
  source: WcRiskSource;
  reporterName?: string;
  reportedAt: string;
  actions: WcRiskAction[];
  status: WcRiskEventStatus;
  nextFollowDate?: string;
  closedAt?: string;
  closedNote?: string;
}

export const WC_RISK_EVENTS: WcRiskEvent[] = [
  {
    id: 'RE-001', workerKey: 'wc_zhang', workerName: '张建军',
    riskType: '压疮', severity: 'red',
    description: '骶尾部皮肤发红，疑似压疮II期，照护师上门发现',
    source: '照护师上报', reporterName: '王照护师', reportedAt: '2024-04-18',
    actions: [
      { type: '触发复评', note: '安排康复医师提前复评压疮分级', createdAt: '2024-04-18', createdBy: '张经理' },
      { type: '安排上门', note: '安排护士上门护理+敷料指导', createdAt: '2024-04-18', createdBy: '张经理' },
    ],
    status: '观察中', nextFollowDate: '2024-05-02',
  },
  {
    id: 'RE-002', workerKey: 'wc_zhao', workerName: '赵明',
    riskType: '误吸', severity: 'red',
    description: '照护师喂养时发现呛咳加重，面色改变',
    source: '照护师上报', reporterName: '王照护师', reportedAt: '2024-03-20',
    actions: [],
    status: '待处置',
  },
  {
    id: 'RE-003', workerKey: 'wc_chen', workerName: '陈大国',
    riskType: '跌倒', severity: 'yellow',
    description: '家属报告居家行走时摔倒一次，未骨折但有擦伤',
    source: '职工自报', reportedAt: '2024-03-15',
    actions: [
      { type: '加密随访', note: '增加随访频次，关注跌倒风险', createdAt: '2024-03-15', createdBy: '张经理' },
    ],
    status: '观察中', nextFollowDate: '2024-03-29',
  },
  {
    id: 'RE-004', workerKey: 'wc_liu', workerName: '刘芳',
    riskType: '疼痛加重', severity: 'yellow',
    description: '手指弯曲训练时刺痛明显加剧，AI咨询无法判断',
    source: 'AI咨询升级', reportedAt: '2024-03-25',
    actions: [],
    status: '待处置',
  },
  {
    id: 'RE-005', workerKey: 'wc_zhao', workerName: '赵明',
    riskType: '感染', severity: 'yellow',
    description: '导尿管周围轻微红肿，体温37.2℃',
    source: '照护师上报', reporterName: '张护士', reportedAt: '2024-03-22',
    actions: [
      { type: '加密随访', note: '密切观察体温变化', createdAt: '2024-03-22', createdBy: '张经理' },
      { type: '通知家属', note: '告知家属注意观察', createdAt: '2024-03-22', createdBy: '张经理' },
    ],
    status: '观察中', nextFollowDate: '2024-03-25',
  },
  {
    id: 'RE-006', workerKey: 'wc_wang', workerName: '王秀梅',
    riskType: '伤口异常', severity: 'green',
    description: '手术切口处轻微发痒，无红肿渗出，照护师常规检查发现',
    source: '照护师上报', reporterName: '赵护士', reportedAt: '2024-03-10',
    actions: [
      { type: '降级观察', note: '属正常愈合反应，嘱咐勿抓挠', createdAt: '2024-03-10', createdBy: '张经理' },
    ],
    status: '已闭环', closedAt: '2024-03-15', closedNote: '复查确认正常愈合，无需干预',
  },
];

// ─── 结案分流 ──────────────────────────────────────────────────────────
export type WcClosureDecision = '结案退出' | '延续服务' | '转入照护';
export type WcArchiveStatus = '待归档' | '已归档';

export interface WcCaseClosure {
  id: string;
  workerKey: string;
  decision: WcClosureDecision;
  endAssessmentDate: string;
  endAssessmentResult: string;
  managerRecommendation: string;
  approvedBy?: string;
  closedAt?: string;
  archiveStatus: WcArchiveStatus;
}

export const WC_CASE_CLOSURES: WcCaseClosure[] = [
  {
    id: 'CC-001', workerKey: 'wc_wang',
    decision: '结案退出',
    endAssessmentDate: '2024-11-15',
    endAssessmentResult: 'FIM 98分，已试岗复工，功能恢复良好',
    managerRecommendation: '建议结案退出，年度电话回访一次',
    approvedBy: '李康复师', closedAt: '2024-11-20',
    archiveStatus: '待归档',
  },
  {
    id: 'CC-002', workerKey: 'wc_zhao',
    decision: '转入照护',
    endAssessmentDate: '2023-12-01',
    endAssessmentResult: '植物状态无改善，仍需全护理照护',
    managerRecommendation: '建议转入长期照护候选池，年度评估',
    approvedBy: '李康复师', closedAt: '2023-12-05',
    archiveStatus: '已归档',
  },
];

// ─── AI 咨询记录 ───────────────────────────────────────────────────────
export interface WcChatMessage {
  role: 'user' | 'ai' | 'manager';
  content: string;
  timestamp: string;
}

export interface WcAiConsultation {
  id: string;
  workerKey: string;
  workerName: string;
  askerName: string;
  askerRole: '职工' | '家属';
  messages: WcChatMessage[];
  aiResolved: boolean;
  escalatedToHuman: boolean;
  humanReplyBy?: string;
  knowledgeGap?: string;
  createdAt: string;
}

export const WC_AI_CONSULTATIONS: WcAiConsultation[] = [
  {
    id: 'AIC-001', workerKey: 'wc_liu', workerName: '刘芳',
    askerName: '刘芳母亲', askerRole: '家属',
    messages: [
      { role: 'user', content: '手指关节做弯曲训练时感觉比之前疼，是不是不该练了？', timestamp: '2024-03-25 14:23' },
      { role: 'ai', content: '训练后轻微酸痛属正常反应，通常在30分钟内缓解。但如果疼痛明显加剧、出现刺痛或肿胀加重，建议暂停训练并联系个案经理。', timestamp: '2024-03-25 14:23' },
      { role: 'user', content: '就是比之前疼很多，是那种刺痛', timestamp: '2024-03-25 14:25' },
    ],
    aiResolved: false, escalatedToHuman: true,
    knowledgeGap: '训练后刺痛加剧的紧急判断标准',
    createdAt: '2024-03-25',
  },
  {
    id: 'AIC-002', workerKey: 'wc_zhang', workerName: '张建军',
    askerName: '张建军妻子', askerRole: '家属',
    messages: [
      { role: 'user', content: '工伤待遇审批到哪一步了？什么时候能拿到补差？', timestamp: '2024-03-25 10:15' },
    ],
    aiResolved: false, escalatedToHuman: true,
    knowledgeGap: '工伤待遇审批进度查询',
    createdAt: '2024-03-25',
  },
  {
    id: 'AIC-003', workerKey: 'wc_liu', workerName: '刘芳',
    askerName: '刘芳', askerRole: '职工',
    messages: [
      { role: 'user', content: '支具每天要戴多长时间？', timestamp: '2024-03-24 09:10' },
      { role: 'ai', content: '根据您的康复计划，手外伤支具建议每日佩戴6-8小时，训练和洗浴时可取下。如有压痕或不适，请拍照上传，个案经理会安排检查。', timestamp: '2024-03-24 09:10' },
    ],
    aiResolved: true, escalatedToHuman: false,
    createdAt: '2024-03-24',
  },
  {
    id: 'AIC-004', workerKey: 'wc_zhang', workerName: '张建军',
    askerName: '张建军妻子', askerRole: '家属',
    messages: [
      { role: 'user', content: '翻身应该多久翻一次？', timestamp: '2024-03-23 20:30' },
      { role: 'ai', content: '脊髓损伤卧床患者建议每2小时翻身一次，夜间不超过3小时。翻身时注意检查受压部位皮肤颜色，发现发红不退应立即上报。', timestamp: '2024-03-23 20:30' },
    ],
    aiResolved: true, escalatedToHuman: false,
    createdAt: '2024-03-23',
  },
];

// ─── AI 知识库 ─────────────────────────────────────────────────────────
export interface WcKnowledgeItem {
  id: string;
  category: string;
  question: string;
  answer: string;
  hitCount: number;
  updatedAt: string;
}

export const WC_KNOWLEDGE_BASE: WcKnowledgeItem[] = [
  { id: 'KB-01', category: '康复训练-通用',   question: '训练后疼痛是否正常',       answer: '训练后轻微酸痛属正常反应，通常30分钟内缓解。如果出现锐痛、刺痛或次日仍不缓解，建议暂停训练并联系个案经理。', hitCount: 128, updatedAt: '2024-03-20' },
  { id: 'KB-02', category: '康复训练-手外伤', question: '手指弯曲训练频率',         answer: '根据康复计划，一般每日2-3组，每组10-15次。训练后如有肿胀加重，可冷敷15分钟。', hitCount: 45,  updatedAt: '2024-03-18' },
  { id: 'KB-03', category: '工伤政策',       question: '费用补差申请流程',          answer: '费用补差需提交：医疗费发票、出院小结、工伤认定书。个案经理协助整理材料后提交人社局审批，一般15-20个工作日。', hitCount: 89,  updatedAt: '2024-03-15' },
  { id: 'KB-04', category: '风险预警',       question: '什么情况需要立即就医',       answer: '出现以下情况请立即就医：高热>38.5℃、伤口大量渗血/脓液、突发剧烈疼痛、意识改变、呼吸困难、跌倒后无法活动。', hitCount: 67,  updatedAt: '2024-03-10' },
  { id: 'KB-05', category: '辅具使用',       question: '假肢穿戴注意事项',          answer: '每次穿戴前检查残端皮肤，穿戴时间逐日递增（首周每日2-4小时）。如出现压痕不退、破溃或疼痛，请立即停止佩戴并联系个案经理。', hitCount: 34,  updatedAt: '2024-03-05' },
  { id: 'KB-06', category: '心理支持',       question: '情绪低落怎么办',            answer: '工伤后出现情绪波动是正常反应。建议保持规律作息、与家人朋友交流。如持续低落超过2周或影响日常生活，个案经理可安排心理支持转介。', hitCount: 23,  updatedAt: '2024-03-01' },
  { id: 'KB-07', category: '辅具使用',       question: '支具每天佩戴时长',          answer: '手外伤支具建议每日佩戴6-8小时，训练和洗浴时取下。如有压痕或不适请拍照上传。', hitCount: 41,  updatedAt: '2024-03-22' },
  { id: 'KB-08', category: '康复训练-SCI',   question: '翻身间隔时间',             answer: '脊髓损伤卧床患者建议每2小时翻身一次，夜间不超过3小时。翻身时检查受压部位皮肤。', hitCount: 56,  updatedAt: '2024-03-20' },
];

// ─── 报告送达记录 ──────────────────────────────────────────────────────
export type WcReportType = '入组评估报告' | '阶段评定报告' | '结案报告';
export type WcDeliveryStatus = '待送达' | '已送达待解读' | '已解读' | '已确认';

export interface WcReportDelivery {
  id: string;
  workerKey: string;
  workerName: string;
  reportType: WcReportType;
  reportDate: string;
  deliveryDate?: string;
  interpreterName?: string;
  interpreterMethod?: '视频' | '电话' | '面对面';
  duration?: number;
  deliveryNote?: string;
  status: WcDeliveryStatus;
}

export const WC_REPORT_DELIVERIES: WcReportDelivery[] = [
  { id: 'RD-001', workerKey: 'wc_zhang', workerName: '张建军', reportType: '入组评估报告', reportDate: '2024-03-01', deliveryDate: '2024-03-02', interpreterName: '李康复师', interpreterMethod: '视频', duration: 45, deliveryNote: '解读训练动作、饮食建议、压疮预防要点', status: '已确认' },
  { id: 'RD-002', workerKey: 'wc_liu',   workerName: '刘芳',   reportType: '入组评估报告', reportDate: '2024-06-03', deliveryDate: '2024-06-04', interpreterName: '李康复师', interpreterMethod: '电话', duration: 30, deliveryNote: '解读手功能训练作业包、支具佩戴规范', status: '已确认' },
  { id: 'RD-003', workerKey: 'wc_chen',  workerName: '陈大国', reportType: '入组评估报告', reportDate: '2024-09-15', status: '待送达' },
  { id: 'RD-004', workerKey: 'wc_wang',  workerName: '王秀梅', reportType: '阶段评定报告', reportDate: '2024-11-15', deliveryDate: '2024-11-16', interpreterName: '赵护士', interpreterMethod: '电话', duration: 20, deliveryNote: '末期评定结果良好，告知结案流程', status: '已解读' },
];

// ─── 48h 首次联系记录 ──────────────────────────────────────────────────
export interface WcFirstContact {
  id: string;
  workerKey: string;
  workerName: string;
  contactMethod: '电话' | '视频';
  contactAt: string;
  duration: number;
  familySupport: string;
  riskPoints: string[];
  followupPlan: string;
  equipmentStatus: string;
  assessmentScheduled: string;
}

export const WC_FIRST_CONTACTS: WcFirstContact[] = [
  { id: 'FC-001', workerKey: 'wc_zhang', workerName: '张建军', contactMethod: '视频', contactAt: '2024-02-23 10:00', duration: 25, familySupport: '妻子全职照护，父母可协助', riskPoints: ['压疮高风险-长期卧床', '导尿管-感染预防'], followupPlan: '3月5日到院复诊', equipmentStatus: '轮椅已配、防褥疮床垫已购', assessmentScheduled: '2024-02-28' },
  { id: 'FC-002', workerKey: 'wc_liu', workerName: '刘芳', contactMethod: '电话', contactAt: '2024-05-31 14:00', duration: 20, familySupport: '母亲陪同照护', riskPoints: ['肿胀-训练后加重', '瘢痕粘连风险'], followupPlan: '6月10日复诊拆线', equipmentStatus: '支具已配', assessmentScheduled: '2024-06-03' },
];

// ─── 待办聚合 ──────────────────────────────────────────────────────────
export type WcTodoUrgency = 'urgent' | 'today' | 'week' | 'routine';
export type WcTodoType =
  | '48h建档' | '风险事件' | 'AI咨询升级'
  | '随访到期' | '报告送达' | '服务包激活' | '上门授权'
  | '阶段复评' | '结案评估'
  | '归档确认';

export interface WcTodoItem {
  id: string;
  urgency: WcTodoUrgency;
  type: WcTodoType;
  workerKey: string;
  workerName: string;
  title: string;
  description: string;
  sourceId: string;
  createdAt: string;
}

/** 从各数据源自动聚合生成待办列表 */
export function generateTodos(): WcTodoItem[] {
  const todos: WcTodoItem[] = [];
  // 48h建档超时
  WC_APPLICATIONS.filter(a => a.status === '待受理' && a.deadlineHours !== null).forEach(a => {
    todos.push({
      id: `TODO-APP-${a.id}`, urgency: (a.deadlineHours! <= 24) ? 'urgent' : 'today',
      type: '48h建档', workerKey: a.workerKey, workerName: a.name,
      title: `48h建档倒计时 ${a.deadlineHours}h`,
      description: `申请单 ${a.id}，需在48h内完成首次联系建档`,
      sourceId: a.id, createdAt: a.applyDate,
    });
  });
  // 风险事件待处置
  WC_RISK_EVENTS.filter(e => e.status === '待处置').forEach(e => {
    todos.push({
      id: `TODO-RISK-${e.id}`, urgency: e.severity === 'red' ? 'urgent' : 'today',
      type: '风险事件', workerKey: e.workerKey, workerName: e.workerName,
      title: `${e.riskType}风险 — ${e.severity === 'red' ? '红色紧急' : '黄色观察'}`,
      description: e.description,
      sourceId: e.id, createdAt: e.reportedAt,
    });
  });
  // AI咨询升级
  WC_AI_CONSULTATIONS.filter(c => c.escalatedToHuman && !c.humanReplyBy).forEach(c => {
    todos.push({
      id: `TODO-AI-${c.id}`, urgency: 'urgent',
      type: 'AI咨询升级', workerKey: c.workerKey, workerName: c.workerName,
      title: `AI咨询待人工回复`,
      description: `${c.askerName}(${c.askerRole})提问，AI无法解决`,
      sourceId: c.id, createdAt: c.createdAt,
    });
  });
  // 报告待送达
  WC_REPORT_DELIVERIES.filter(r => r.status === '待送达').forEach(r => {
    todos.push({
      id: `TODO-RPT-${r.id}`, urgency: 'today',
      type: '报告送达', workerKey: r.workerKey, workerName: r.workerName,
      title: `${r.reportType}待送达解读`,
      description: `报告出具于 ${r.reportDate}，需安排解读`,
      sourceId: r.id, createdAt: r.reportDate,
    });
  });
  // 服务包待激活
  WC_SERVICE_PACKAGES.filter(p => p.status === '待激活').forEach(p => {
    todos.push({
      id: `TODO-PKG-${p.id}`, urgency: 'today',
      type: '服务包激活', workerKey: p.workerKey, workerName: getWcWorker(p.workerKey)?.name || '',
      title: `服务包待激活：${p.packageName}`,
      description: `评估完成，系统推荐 ${p.packageName}，待确认激活`,
      sourceId: p.id, createdAt: '',
    });
  });
  // 随访到期（待执行的）
  WC_FOLLOWUP_ORDERS.filter(f => f.status === '待执行').forEach(f => {
    todos.push({
      id: `TODO-FU-${f.id}`, urgency: 'week',
      type: '随访到期', workerKey: f.workerKey, workerName: f.workerName,
      title: `${f.type} · ${f.subLabel}`,
      description: `计划日期 ${f.plannedDate}，执行人 ${f.assigneeName || '待分配'}`,
      sourceId: f.id, createdAt: f.plannedDate,
    });
  });
  // 结案评估
  WC_CASE_CLOSURES.filter(c => c.archiveStatus === '待归档').forEach(c => {
    todos.push({
      id: `TODO-CC-${c.id}`, urgency: 'week',
      type: '结案评估', workerKey: c.workerKey, workerName: getWcWorker(c.workerKey)?.name || '',
      title: `结案材料待归档`,
      description: `${c.decision}，末评日期 ${c.endAssessmentDate}`,
      sourceId: c.id, createdAt: c.endAssessmentDate,
    });
  });
  // 按紧急度排序
  const order: Record<WcTodoUrgency, number> = { urgent: 0, today: 1, week: 2, routine: 3 };
  return todos.sort((a, b) => order[a.urgency] - order[b.urgency]);
}
