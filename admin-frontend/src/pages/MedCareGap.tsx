import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell,
} from 'recharts';
import {
  Activity, Download, Filter, Search, X, CheckCircle, XCircle, AlertTriangle,
  Clock, ChevronDown, Eye, Upload, Ban, RotateCcw, FileText, CheckSquare,
  Plus, AlertCircle, Sparkles,
} from 'lucide-react';

// ── AI CareGap Insight Types & Mock Data ──────────────────────────────────────

interface AiCareGapInsight {
  id: string;
  severity: 'critical' | 'high' | 'medium';
  title: string;
  detail: string;
  affectedCount: number;
  suggestedAction: string;
}

const AI_CAREGAP_INSIGHTS: AiCareGapInsight[] = [
  {
    id: 'ins-1',
    severity: 'critical',
    title: '高血压患者随访逾期',
    detail: '12名高血压患者本月随访逾期超过2周，其中3名为高风险患者，需优先跟进',
    affectedCount: 12,
    suggestedAction: 'AI已自动生成红色工单，分配至对应家医',
  },
  {
    id: 'ins-2',
    severity: 'high',
    title: '用药依从性预警',
    detail: '8名慢病患者检测到近期漏服情况，其中高血压患者5名、糖尿病患者3名',
    affectedCount: 8,
    suggestedAction: '建议本周内通过AI助手推送用药提醒消息',
  },
  {
    id: 'ins-3',
    severity: 'medium',
    title: 'Care Gap 指标下滑',
    detail: '本月血压控制达标率较上月下降4.2%，主要来自65岁以上独居患者群体',
    affectedCount: 23,
    suggestedAction: '建议召开家医团队质量会议，分析原因',
  },
];

const INSIGHT_SEVERITY_CFG = {
  critical: {
    border: 'border-l-4 border-red-500',
    bg: 'bg-red-50',
    countBadge: 'bg-red-100 text-red-700',
  },
  high: {
    border: 'border-l-4 border-amber-400',
    bg: 'bg-amber-50',
    countBadge: 'bg-amber-100 text-amber-700',
  },
  medium: {
    border: 'border-l-4 border-blue-400',
    bg: 'bg-blue-50',
    countBadge: 'bg-blue-100 text-blue-700',
  },
};

// ── AI Insights Section Component ─────────────────────────────────────────────

function AiInsightsSection() {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
      {/* Section title */}
      <div className="flex items-center gap-2 mb-3">
        <Sparkles className="w-4 h-4 text-indigo-500" />
        <span className="text-sm font-black text-gray-800">AI 异常洞察</span>
        <span className="text-xs text-gray-400 font-normal">由 Agentic 引擎实时分析</span>
      </div>

      {/* Insight cards */}
      <div className="flex flex-col gap-2.5">
        {AI_CAREGAP_INSIGHTS.map(insight => {
          const cfg = INSIGHT_SEVERITY_CFG[insight.severity];
          return (
            <div
              key={insight.id}
              className={`${cfg.bg} ${cfg.border} rounded-r-xl px-4 py-3`}
            >
              {/* Title + affected count */}
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-bold text-gray-800">{insight.title}</span>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${cfg.countBadge}`}>
                  影响 {insight.affectedCount} 人
                </span>
              </div>

              {/* Detail */}
              <p className="text-xs text-gray-600 leading-relaxed mb-1.5">{insight.detail}</p>

              {/* Suggested action */}
              <p className="text-xs text-indigo-600 font-bold">{insight.suggestedAction}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Local Types ───────────────────────────────────────────────────────────────

type GapStatus = 'DUE' | 'OVERDUE' | 'CLOSED' | 'EXEMPT';
type GapCode = 'DM_HBA1C' | 'DM_FUNDUS' | 'HTN_BP' | 'DM_LIPID' | 'DM_UMALB';
type DiseaseType = 'HTN' | 'DM';

interface CareGapInstance {
  instanceId: string;
  residentName: string;
  residentId: string;
  disease: DiseaseType;
  gapCode: GapCode;
  gapName: string;
  dueDate: string;
  status: GapStatus;
  teamName: string;
  overdueDays: number | null;
  relatedWoId: string | null;
  closedAt: string | null;
}

interface ChartBarItem {
  name: string;
  fullName: string;
  code: GapCode;
  overdue: number;
  closeRate: number;
  total: number;
  closed: number;
  topTeam: string;
  barColor: string;
}

interface ToastItem {
  id: number;
  msg: string;
  type: 'success' | 'error' | 'info';
}

// ── Constants ─────────────────────────────────────────────────────────────────

const STATUS_CFG: Record<GapStatus, { label: string; badge: string }> = {
  DUE:     { label: '待完成', badge: 'bg-blue-100 text-blue-700' },
  OVERDUE: { label: '已逾期', badge: 'bg-red-100 text-red-700' },
  CLOSED:  { label: '已关闭', badge: 'bg-emerald-100 text-emerald-700' },
  EXEMPT:  { label: '已豁免', badge: 'bg-purple-100 text-purple-700' },
};

const GAP_CODE_LABEL: Record<GapCode, string> = {
  DM_HBA1C: 'HbA1c检测',
  DM_FUNDUS: '眼底检查',
  HTN_BP:   '血压随访',
  DM_LIPID: '血脂检测',
  DM_UMALB: '尿微量白蛋白',
};

const TEAM_OPTIONS = ['全部', '和平里家医团队', '控江路家医团队', '大桥街道家医团队'];

const EXEMPT_REASONS = ['居民拒绝', '医疗禁忌', '已在院外完成', '其他'];

const CHART_DATA: ChartBarItem[] = [
  { name: 'HbA1c',  fullName: 'HbA1c检测',   code: 'DM_HBA1C', overdue: 287, closeRate: 52, total: 598, closed: 311, topTeam: '和平里家医团队', barColor: '#f97316' },
  { name: '眼底',   fullName: '眼底检查',     code: 'DM_FUNDUS', overdue: 156, closeRate: 38, total: 251, closed: 95,  topTeam: '大桥街道家医团队', barColor: '#ef4444' },
  { name: '血压',   fullName: '血压随访',     code: 'HTN_BP',   overdue: 89,  closeRate: 79, total: 424, closed: 335, topTeam: '控江路家医团队',   barColor: '#10b981' },
  { name: '血脂',   fullName: '血脂检测',     code: 'DM_LIPID', overdue: 67,  closeRate: 61, total: 172, closed: 105, topTeam: '和平里家医团队', barColor: '#f97316' },
  { name: '尿白蛋', fullName: '尿微量白蛋白', code: 'DM_UMALB', overdue: 45,  closeRate: 71, total: 155, closed: 110, topTeam: '大桥街道家医团队', barColor: '#10b981' },
];

const STAT_CARDS = [
  { label: 'Gap总数',   value: '644',  sub: '条实例',       textColor: 'text-gray-800' },
  { label: '本月已关闭', value: '183',  sub: '较上月 +12%',  textColor: 'text-emerald-600' },
  { label: '已逾期',    value: '344',  sub: '需立即处理',    textColor: 'text-red-600' },
  { label: '关闭率',    value: '58%',  sub: '上月 54%',     textColor: 'text-blue-600' },
];

// ── 25 条 Mock 实例 ───────────────────────────────────────────────────────────

const INITIAL_INSTANCES: CareGapInstance[] = [
  { instanceId: 'CG-2026-001', residentName: '李建国', residentId: 'R001', disease: 'DM', gapCode: 'DM_HBA1C', gapName: 'HbA1c检测', dueDate: '2026-01-15', status: 'OVERDUE', teamName: '和平里家医团队', overdueDays: 44, relatedWoId: 'WO2026001', closedAt: null },
  { instanceId: 'CG-2026-002', residentName: '李建国', residentId: 'R001', disease: 'DM', gapCode: 'DM_FUNDUS', gapName: '眼底检查', dueDate: '2026-02-01', status: 'OVERDUE', teamName: '和平里家医团队', overdueDays: 28, relatedWoId: null, closedAt: null },
  { instanceId: 'CG-2026-003', residentName: '张国强', residentId: 'R004', disease: 'DM', gapCode: 'DM_HBA1C', gapName: 'HbA1c检测', dueDate: '2026-01-10', status: 'OVERDUE', teamName: '控江路家医团队', overdueDays: 49, relatedWoId: null, closedAt: null },
  { instanceId: 'CG-2026-004', residentName: '张国强', residentId: 'R004', disease: 'HTN', gapCode: 'HTN_BP', gapName: '血压随访', dueDate: '2026-01-20', status: 'OVERDUE', teamName: '控江路家医团队', overdueDays: 39, relatedWoId: 'WO2026002', closedAt: null },
  { instanceId: 'CG-2026-005', residentName: '王秀英', residentId: 'R002', disease: 'HTN', gapCode: 'HTN_BP', gapName: '血压随访', dueDate: '2026-02-20', status: 'CLOSED', teamName: '和平里家医团队', overdueDays: null, relatedWoId: null, closedAt: '2026-02-20' },
  { instanceId: 'CG-2026-006', residentName: '陈大明', residentId: 'R003', disease: 'DM', gapCode: 'DM_LIPID', gapName: '血脂检测', dueDate: '2026-02-25', status: 'OVERDUE', teamName: '控江路家医团队', overdueDays: 4, relatedWoId: null, closedAt: null },
  { instanceId: 'CG-2026-007', residentName: '刘明华', residentId: 'R005', disease: 'HTN', gapCode: 'HTN_BP', gapName: '血压随访', dueDate: '2026-02-10', status: 'OVERDUE', teamName: '大桥街道家医团队', overdueDays: 19, relatedWoId: null, closedAt: null },
  { instanceId: 'CG-2026-008', residentName: '孙雅云', residentId: 'R006', disease: 'DM', gapCode: 'DM_UMALB', gapName: '尿微量白蛋白', dueDate: '2026-03-10', status: 'DUE', teamName: '大桥街道家医团队', overdueDays: null, relatedWoId: null, closedAt: null },
  { instanceId: 'CG-2026-009', residentName: '赵美丽', residentId: 'R007', disease: 'DM', gapCode: 'DM_HBA1C', gapName: 'HbA1c检测', dueDate: '2026-03-15', status: 'DUE', teamName: '和平里家医团队', overdueDays: null, relatedWoId: null, closedAt: null },
  { instanceId: 'CG-2026-010', residentName: '周大柱', residentId: 'R008', disease: 'DM', gapCode: 'DM_FUNDUS', gapName: '眼底检查', dueDate: '2025-12-01', status: 'OVERDUE', teamName: '控江路家医团队', overdueDays: 90, relatedWoId: null, closedAt: null },
  { instanceId: 'CG-2026-011', residentName: '周大柱', residentId: 'R008', disease: 'DM', gapCode: 'DM_LIPID', gapName: '血脂检测', dueDate: '2026-02-15', status: 'EXEMPT', teamName: '控江路家医团队', overdueDays: null, relatedWoId: null, closedAt: null },
  { instanceId: 'CG-2026-012', residentName: '吴佳丽', residentId: 'R009', disease: 'HTN', gapCode: 'HTN_BP', gapName: '血压随访', dueDate: '2026-02-28', status: 'CLOSED', teamName: '和平里家医团队', overdueDays: null, relatedWoId: 'WO2026003', closedAt: '2026-02-28' },
  { instanceId: 'CG-2026-013', residentName: '郑老伯', residentId: 'R010', disease: 'DM', gapCode: 'DM_HBA1C', gapName: 'HbA1c检测', dueDate: '2026-01-05', status: 'OVERDUE', teamName: '大桥街道家医团队', overdueDays: 54, relatedWoId: null, closedAt: null },
  { instanceId: 'CG-2026-014', residentName: '郑老伯', residentId: 'R010', disease: 'DM', gapCode: 'DM_UMALB', gapName: '尿微量白蛋白', dueDate: '2026-03-20', status: 'DUE', teamName: '大桥街道家医团队', overdueDays: null, relatedWoId: null, closedAt: null },
  { instanceId: 'CG-2026-015', residentName: '钱惠芬', residentId: 'R011', disease: 'HTN', gapCode: 'HTN_BP', gapName: '血压随访', dueDate: '2025-11-01', status: 'OVERDUE', teamName: '控江路家医团队', overdueDays: 120, relatedWoId: null, closedAt: null },
  { instanceId: 'CG-2026-016', residentName: '孙国梁', residentId: 'R012', disease: 'DM', gapCode: 'DM_LIPID', gapName: '血脂检测', dueDate: '2026-02-22', status: 'CLOSED', teamName: '和平里家医团队', overdueDays: null, relatedWoId: null, closedAt: '2026-02-22' },
  { instanceId: 'CG-2026-017', residentName: '孙国梁', residentId: 'R012', disease: 'DM', gapCode: 'DM_FUNDUS', gapName: '眼底检查', dueDate: '2026-01-28', status: 'OVERDUE', teamName: '和平里家医团队', overdueDays: 31, relatedWoId: null, closedAt: null },
  { instanceId: 'CG-2026-018', residentName: '马翠兰', residentId: 'R013', disease: 'DM', gapCode: 'DM_HBA1C', gapName: 'HbA1c检测', dueDate: '2026-02-05', status: 'OVERDUE', teamName: '大桥街道家医团队', overdueDays: 24, relatedWoId: 'WO2026004', closedAt: null },
  { instanceId: 'CG-2026-019', residentName: '冯建军', residentId: 'R014', disease: 'HTN', gapCode: 'HTN_BP', gapName: '血压随访', dueDate: '2026-03-05', status: 'DUE', teamName: '控江路家医团队', overdueDays: null, relatedWoId: null, closedAt: null },
  { instanceId: 'CG-2026-020', residentName: '蒋阿英', residentId: 'R015', disease: 'DM', gapCode: 'DM_UMALB', gapName: '尿微量白蛋白', dueDate: '2026-02-10', status: 'EXEMPT', teamName: '和平里家医团队', overdueDays: null, relatedWoId: null, closedAt: null },
  { instanceId: 'CG-2026-021', residentName: '蒋阿英', residentId: 'R015', disease: 'DM', gapCode: 'DM_FUNDUS', gapName: '眼底检查', dueDate: '2025-10-15', status: 'OVERDUE', teamName: '和平里家医团队', overdueDays: 137, relatedWoId: null, closedAt: null },
  { instanceId: 'CG-2026-022', residentName: '石志远', residentId: 'R016', disease: 'DM', gapCode: 'DM_HBA1C', gapName: 'HbA1c检测', dueDate: '2026-02-28', status: 'CLOSED', teamName: '控江路家医团队', overdueDays: null, relatedWoId: 'WO2026005', closedAt: '2026-02-28' },
  { instanceId: 'CG-2026-023', residentName: '洪淑华', residentId: 'R017', disease: 'HTN', gapCode: 'HTN_BP', gapName: '血压随访', dueDate: '2026-03-12', status: 'DUE', teamName: '大桥街道家医团队', overdueDays: null, relatedWoId: null, closedAt: null },
  { instanceId: 'CG-2026-024', residentName: '洪淑华', residentId: 'R017', disease: 'DM', gapCode: 'DM_LIPID', gapName: '血脂检测', dueDate: '2025-12-20', status: 'OVERDUE', teamName: '大桥街道家医团队', overdueDays: 71, relatedWoId: null, closedAt: null },
  { instanceId: 'CG-2026-025', residentName: '谭伟国', residentId: 'R018', disease: 'DM', gapCode: 'DM_HBA1C', gapName: 'HbA1c检测', dueDate: '2026-03-01', status: 'DUE', teamName: '控江路家医团队', overdueDays: null, relatedWoId: null, closedAt: null },
];

// ── Custom Tooltip ────────────────────────────────────────────────────────────

interface RechartsTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ChartBarItem }>;
}

const CustomBarTooltip: React.FC<RechartsTooltipProps> = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-3 shadow-lg text-xs space-y-1 min-w-[168px]">
      <p className="font-black text-gray-800">{d.fullName}</p>
      <p className="text-gray-500">分母（应做）：<span className="font-bold text-gray-700">{d.total}</span></p>
      <p className="text-gray-500">分子（已关闭）：<span className="font-bold text-gray-700">{d.closed}</span></p>
      <p className="text-gray-500">逾期数：<span className="font-bold text-red-600">{d.overdue}</span></p>
      <p className="text-gray-500">关闭率：
        <span className={`font-bold ${d.closeRate >= 70 ? 'text-emerald-600' : d.closeRate >= 50 ? 'text-amber-600' : 'text-red-600'}`}>
          {d.closeRate}%
        </span>
      </p>
      <p className="text-gray-500">Top团队：<span className="font-bold text-blue-600">{d.topTeam}</span></p>
    </div>
  );
};

// ── Recharts bar click payload ────────────────────────────────────────────────

interface BarClickData {
  activePayload?: Array<{ payload: ChartBarItem }>;
}

// ── Shared input class ────────────────────────────────────────────────────────

const INPUT = 'w-full text-xs border border-gray-200 rounded-xl px-3 py-2 bg-gray-50 outline-none focus:border-blue-300 transition';

// ── Small shared components ───────────────────────────────────────────────────

const Row: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="flex items-center justify-between">
    <span className="text-xs text-gray-500">{label}</span>
    <span className="text-xs font-bold text-gray-700">{value}</span>
  </div>
);

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="space-y-1.5">
    <label className="text-xs font-bold text-gray-600">{label}</label>
    {children}
  </div>
);

const ModalHeader: React.FC<{ title: string; subtitle: string; onClose: () => void }> = ({ title, subtitle, onClose }) => (
  <div className="flex items-start justify-between p-5 border-b border-gray-100">
    <div>
      <p className="text-sm font-black text-gray-900">{title}</p>
      <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>
    </div>
    <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-lg ml-4">
      <X className="w-4 h-4 text-gray-500" />
    </button>
  </div>
);

const ModalFooter: React.FC<{
  onCancel: () => void;
  onConfirm: () => void;
  confirmLabel: string;
  confirmCls: string;
  disabled?: boolean;
}> = ({ onCancel, onConfirm, confirmLabel, confirmCls, disabled = false }) => (
  <div className="flex items-center justify-end gap-2 p-5 border-t border-gray-100">
    <button
      onClick={onCancel}
      className="px-4 py-2 text-xs font-bold text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-50"
    >
      取消
    </button>
    <button
      onClick={disabled ? undefined : onConfirm}
      disabled={disabled}
      className={`px-4 py-2 text-xs font-bold rounded-xl transition ${confirmCls}`}
    >
      {confirmLabel}
    </button>
  </div>
);

// ── Main Component ────────────────────────────────────────────────────────────

const MedCareGap: React.FC = () => {

  // ── State: data ──
  const [instances, setInstances] = useState<CareGapInstance[]>(INITIAL_INSTANCES);

  // ── State: toast ──
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastRef = useRef(0);
  const showToast = useCallback((msg: string, type: ToastItem['type'] = 'success') => {
    const id = ++toastRef.current;
    setToasts(prev => [...prev, { id, msg, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  }, []);

  // ── State: filters ──
  const [searchText,       setSearchText]       = useState('');
  const [statusFilter,     setStatusFilter]     = useState<GapStatus | ''>('');
  const [diseaseFilter,    setDiseaseFilter]    = useState<DiseaseType | ''>('');
  const [selectedCodes,    setSelectedCodes]    = useState<GapCode[]>([]);
  const [teamFilter,       setTeamFilter]       = useState('全部');
  const [dueDateFrom,      setDueDateFrom]      = useState('');
  const [dueDateTo,        setDueDateTo]        = useState('');
  const [overdueDaysQ,     setOverdueDaysQ]     = useState<'' | '14' | '30' | '90'>('');
  const [chartFilter,      setChartFilter]      = useState<GapCode | null>(null);
  const [gapDropOpen,      setGapDropOpen]      = useState(false);

  // ── State: selection ──
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // ── State: drawer ──
  const [drawerInst, setDrawerInst] = useState<CareGapInstance | null>(null);

  // ── State: modal ──
  type ModalKind = 'createWo' | 'uploadEvidence' | 'exempt' | 'manualClose' | null;
  const [modalKind,    setModalKind]    = useState<ModalKind>(null);
  const [modalInst,    setModalInst]    = useState<CareGapInstance | null>(null);

  // Modal form state
  const [woType,        setWoType]        = useState('DM随访/检验回收');
  const [woNote,        setWoNote]        = useState('');
  const [evType,        setEvType]        = useState('检验报告');
  const [evDate,        setEvDate]        = useState('');
  const [evNote,        setEvNote]        = useState('');
  const [exemptReason,  setExemptReason]  = useState('居民拒绝');
  const [exemptExpiry,  setExemptExpiry]  = useState('');
  const [exemptDetail,  setExemptDetail]  = useState('');
  const [closeReason,   setCloseReason]   = useState('');
  const [closeEvidence, setCloseEvidence] = useState('');
  const [closeConfirm,  setCloseConfirm]  = useState(false);

  // ── Derived: filtered list ──
  const filtered = useMemo(() => {
    return instances.filter(g => {
      if (chartFilter && g.gapCode !== chartFilter) return false;
      if (searchText) {
        const q = searchText.toLowerCase();
        if (!g.residentName.toLowerCase().includes(q) && !g.instanceId.toLowerCase().includes(q)) return false;
      }
      if (statusFilter && g.status !== statusFilter) return false;
      if (diseaseFilter && g.disease !== diseaseFilter) return false;
      if (selectedCodes.length && !selectedCodes.includes(g.gapCode)) return false;
      if (teamFilter !== '全部' && g.teamName !== teamFilter) return false;
      if (dueDateFrom && g.dueDate < dueDateFrom) return false;
      if (dueDateTo && g.dueDate > dueDateTo) return false;
      if (overdueDaysQ) {
        const threshold = parseInt(overdueDaysQ, 10);
        if (g.overdueDays == null || g.overdueDays < threshold) return false;
      }
      return true;
    });
  }, [instances, chartFilter, searchText, statusFilter, diseaseFilter, selectedCodes, teamFilter, dueDateFrom, dueDateTo, overdueDaysQ]);

  // ── Selection helpers ──
  const allSelected = filtered.length > 0 && filtered.every(g => selected.has(g.instanceId));
  const toggleAll = () => {
    if (allSelected) {
      setSelected(prev => { const n = new Set(prev); filtered.forEach(g => n.delete(g.instanceId)); return n; });
    } else {
      setSelected(prev => { const n = new Set(prev); filtered.forEach(g => n.add(g.instanceId)); return n; });
    }
  };
  const toggleOne = (id: string) => {
    setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  };

  // ── Chart click ──
  const handleBarClick = (data: BarClickData) => {
    const code = data?.activePayload?.[0]?.payload?.code;
    if (!code) return;
    setChartFilter(prev => (prev === code ? null : code));
    setSelectedCodes([]);
  };

  // ── Open modal ──
  const openModal = (kind: ModalKind, inst: CareGapInstance) => {
    setModalKind(kind);
    setModalInst(inst);
    if (kind === 'createWo') {
      setWoType(inst.gapCode.startsWith('DM') ? 'DM随访/检验回收' : 'HTN随访');
      setWoNote('');
    }
  };
  const closeModal = () => { setModalKind(null); setModalInst(null); };

  // ── Patch helper ──
  const patchInstance = (id: string, patch: Partial<CareGapInstance>) => {
    setInstances(prev => prev.map(g => g.instanceId === id ? { ...g, ...patch } : g));
    if (drawerInst?.instanceId === id) setDrawerInst(prev => prev ? { ...prev, ...patch } : prev);
  };

  // ── Actions ──
  const handleGenerateWo = () => {
    if (!modalInst) return;
    const newWoId = `WO-${Date.now()}`;
    patchInstance(modalInst.instanceId, { relatedWoId: newWoId });
    showToast(`已为 ${modalInst.residentName} 生成工单 ${newWoId}`, 'success');
    closeModal();
  };

  const handleUploadEvidence = () => {
    if (!modalInst) return;
    showToast('证据已上传，Gap关闭条件校验中…', 'info');
    closeModal();
    setEvDate(''); setEvNote('');
  };

  const handleExempt = () => {
    if (!modalInst) return;
    patchInstance(modalInst.instanceId, { status: 'EXEMPT', overdueDays: null });
    selected.has(modalInst.instanceId) && toggleOne(modalInst.instanceId);
    showToast(`已豁免 ${modalInst.residentName} · ${modalInst.gapName}`, 'success');
    closeModal();
    setExemptReason('居民拒绝'); setExemptExpiry(''); setExemptDetail('');
  };

  const handleManualClose = () => {
    if (!modalInst || !closeConfirm) return;
    patchInstance(modalInst.instanceId, { status: 'CLOSED', overdueDays: null, closedAt: '2026-03-01' });
    showToast(`已手动关闭 ${modalInst.gapName}`, 'success');
    closeModal();
    setCloseReason(''); setCloseEvidence(''); setCloseConfirm(false);
  };

  const handleRestore = (inst: CareGapInstance) => {
    patchInstance(inst.instanceId, { status: 'DUE' });
    showToast(`已恢复 ${inst.gapName} 为待完成`, 'info');
  };

  const handleBatchGenerateWo = () => {
    const ids = Array.from(selected);
    const now = Date.now();
    setInstances(prev => prev.map((g, i) =>
      ids.includes(g.instanceId) && !g.relatedWoId ? { ...g, relatedWoId: `WO-BATCH-${now}-${i}` } : g
    ));
    showToast(`已为 ${ids.length} 条Gap批量生成工单`, 'success');
    setSelected(new Set());
  };

  const handleBatchExempt = () => {
    const ids = Array.from(selected);
    setInstances(prev => prev.map(g => ids.includes(g.instanceId) ? { ...g, status: 'EXEMPT', overdueDays: null } : g));
    showToast(`已批量豁免 ${ids.length} 条Gap`, 'success');
    setSelected(new Set());
  };

  const resetFilters = () => {
    setSearchText(''); setStatusFilter(''); setDiseaseFilter('');
    setSelectedCodes([]); setTeamFilter('全部');
    setDueDateFrom(''); setDueDateTo(''); setOverdueDaysQ('');
    setChartFilter(null);
  };

  // ── Drawer close conditions ──
  const buildCloseConditions = (inst: CareGapInstance) => {
    const periodStart = (() => {
      const d = new Date(inst.dueDate); d.setDate(d.getDate() - 90); return d.toISOString().slice(0, 10);
    })();
    const isClosed = inst.status === 'CLOSED';
    return [
      { label: '签约状态为生效中', met: true },
      { label: `周期内（${periodStart} ~ ${inst.dueDate}）存在有效${inst.gapName}结果`, met: isClosed },
      { label: '检验采样日期在周期内', met: isClosed },
    ];
  };

  const selCount = selected.size;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-4 relative">

      {/* Toast stack */}
      <div className="fixed top-4 right-4 z-[9999] space-y-2 pointer-events-none">
        {toasts.map(t => (
          <div key={t.id}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl shadow-lg text-sm font-bold pointer-events-auto
              ${t.type === 'success' ? 'bg-emerald-500 text-white' : t.type === 'error' ? 'bg-red-500 text-white' : 'bg-blue-500 text-white'}`}>
            {t.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            {t.msg}
            <button onClick={() => setToasts(prev => prev.filter(x => x.id !== t.id))} className="ml-1 opacity-70 hover:opacity-100">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* ── Page header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-500" /> Care Gap 看板
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">慢病检测项逾期预警 · 状态机：待完成 / 已逾期 / 已关闭 / 已豁免</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => showToast('Gap实例已导出为 CSV', 'info')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-50"
          >
            <Download className="w-3.5 h-3.5" /> 导出Gap实例
          </button>
          <button
            onClick={() => selCount > 0 ? handleBatchExempt() : showToast('请先勾选Gap实例', 'error')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border rounded-xl transition
              ${selCount > 0 ? 'border-amber-400 text-amber-600 bg-amber-50 hover:bg-amber-100' : 'border-gray-200 text-gray-400'}`}
          >
            <Ban className="w-3.5 h-3.5" /> 批量豁免{selCount > 0 ? `（${selCount}）` : ''}
          </button>
          <button
            onClick={() => selCount > 0 ? handleBatchGenerateWo() : showToast('请先勾选Gap实例', 'error')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700"
          >
            <Plus className="w-3.5 h-3.5" /> 批量生成工单
          </button>
        </div>
      </div>

      {/* ── AI Insights ── */}
      <AiInsightsSection />

      {/* ── Stat cards ── */}
      <div className="grid grid-cols-4 gap-3">
        {STAT_CARDS.map(s => (
          <div key={s.label} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
            <p className="text-xs text-gray-400 mb-1">{s.label}</p>
            <p className={`text-2xl font-black ${s.textColor}`}>{s.value}</p>
            <p className="text-[11px] text-gray-400 mt-0.5">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* ── Chart ── */}
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-sm font-black text-gray-800">Care Gap 逾期分布（点击柱子筛选实例列表）</h2>
          {chartFilter && (
            <div className="flex items-center gap-2 px-3 py-1 bg-orange-50 border border-orange-200 rounded-xl text-xs font-bold text-orange-700">
              当前筛选：{GAP_CODE_LABEL[chartFilter]}
              <button onClick={() => setChartFilter(null)} className="hover:text-orange-900">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
        <p className="text-xs text-gray-400 mb-4">橙色=警告（52%关闭率）红色=高危（38%）绿色=达标（≥70%）</p>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart
            data={CHART_DATA}
            margin={{ left: -20, bottom: 0 }}
            onClick={handleBarClick}
            style={{ cursor: 'pointer' }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#9ca3af' }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} tickLine={false} axisLine={false} />
            <Tooltip content={<CustomBarTooltip />} />
            <Bar dataKey="overdue" name="逾期数" radius={[4, 4, 0, 0]}>
              {CHART_DATA.map(d => (
                <Cell
                  key={d.code}
                  fill={chartFilter === d.code ? '#f97316' : chartFilter ? '#d1d5db' : d.barColor}
                  opacity={chartFilter && chartFilter !== d.code ? 0.45 : 1}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ── Filter bar ── */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Search */}
          <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
            <input
              className="bg-transparent text-xs outline-none flex-1 placeholder-gray-300"
              placeholder="搜索居民姓名 / Gap实例ID"
              value={searchText}
              onChange={e => setSearchText(e.target.value)}
            />
            {searchText && (
              <button onClick={() => setSearchText('')}><X className="w-3 h-3 text-gray-400" /></button>
            )}
          </div>

          {/* Status */}
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value as GapStatus | '')}
            className="text-xs border border-gray-200 rounded-xl px-3 py-1.5 bg-gray-50 outline-none">
            <option value="">全部状态</option>
            {(['DUE', 'OVERDUE', 'CLOSED', 'EXEMPT'] as GapStatus[]).map(s => (
              <option key={s} value={s}>{STATUS_CFG[s].label}</option>
            ))}
          </select>

          {/* Disease */}
          <select value={diseaseFilter} onChange={e => setDiseaseFilter(e.target.value as DiseaseType | '')}
            className="text-xs border border-gray-200 rounded-xl px-3 py-1.5 bg-gray-50 outline-none">
            <option value="">全部病种</option>
            <option value="HTN">HTN（高血压）</option>
            <option value="DM">DM（糖尿病）</option>
          </select>

          {/* Gap code multiselect */}
          <div className="relative">
            <button
              onClick={() => setGapDropOpen(p => !p)}
              className="flex items-center gap-1.5 text-xs border border-gray-200 rounded-xl px-3 py-1.5 bg-gray-50 hover:bg-gray-100"
            >
              <Filter className="w-3.5 h-3.5 text-gray-400" />
              Gap类型{selectedCodes.length ? `（${selectedCodes.length}）` : ''}
              <ChevronDown className="w-3 h-3" />
            </button>
            {gapDropOpen && (
              <div className="absolute top-full mt-1 left-0 z-30 bg-white border border-gray-200 rounded-xl shadow-lg p-2 w-44 space-y-1">
                {(Object.entries(GAP_CODE_LABEL) as [GapCode, string][]).map(([code, label]) => (
                  <label key={code} className="flex items-center gap-2 cursor-pointer px-2 py-1 rounded-lg hover:bg-gray-50 text-xs">
                    <input
                      type="checkbox"
                      checked={selectedCodes.includes(code)}
                      onChange={() => setSelectedCodes(prev =>
                        prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code]
                      )}
                      className="accent-blue-500"
                    />
                    {label}
                  </label>
                ))}
                <button
                  onClick={() => { setSelectedCodes([]); setGapDropOpen(false); }}
                  className="w-full text-[11px] text-gray-400 hover:text-gray-600 mt-1 pt-1 border-t border-gray-100"
                >
                  清除
                </button>
              </div>
            )}
          </div>

          {/* Team */}
          <select value={teamFilter} onChange={e => setTeamFilter(e.target.value)}
            className="text-xs border border-gray-200 rounded-xl px-3 py-1.5 bg-gray-50 outline-none">
            {TEAM_OPTIONS.map(t => <option key={t}>{t}</option>)}
          </select>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Date range */}
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <span className="flex-shrink-0">应完成日期：</span>
            <input type="date" value={dueDateFrom} onChange={e => setDueDateFrom(e.target.value)}
              className="border border-gray-200 rounded-xl px-2 py-1 bg-gray-50 outline-none text-xs" />
            <span>—</span>
            <input type="date" value={dueDateTo} onChange={e => setDueDateTo(e.target.value)}
              className="border border-gray-200 rounded-xl px-2 py-1 bg-gray-50 outline-none text-xs" />
          </div>

          {/* Overdue quick filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 flex-shrink-0">逾期天数：</span>
            {(['', '14', '30', '90'] as const).map(v => (
              <button
                key={v}
                onClick={() => setOverdueDaysQ(v)}
                className={`text-xs px-2.5 py-1 rounded-lg font-bold ${overdueDaysQ === v ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
              >
                {v === '' ? '全部' : `>${v}天`}
              </button>
            ))}
          </div>

          {/* Reset */}
          <button
            onClick={resetFilters}
            className="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" /> 重置
          </button>
        </div>
      </div>

      {/* ── Batch toolbar ── */}
      {selCount > 0 && (
        <div className="flex items-center gap-3 bg-blue-50 border border-blue-200 rounded-2xl px-4 py-2.5">
          <CheckSquare className="w-4 h-4 text-blue-600" />
          <span className="text-sm font-bold text-blue-700">已选 {selCount} 个</span>
          <button onClick={handleBatchGenerateWo}
            className="px-3 py-1 bg-blue-600 text-white text-xs font-bold rounded-xl hover:bg-blue-700">
            批量生成工单
          </button>
          <button onClick={handleBatchExempt}
            className="px-3 py-1 bg-amber-500 text-white text-xs font-bold rounded-xl hover:bg-amber-600">
            批量豁免
          </button>
          <button onClick={() => setSelected(new Set())}
            className="px-3 py-1 bg-gray-100 text-gray-600 text-xs font-bold rounded-xl hover:bg-gray-200">
            取消
          </button>
        </div>
      )}

      {/* ── Table ── */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
          <p className="text-sm font-black text-gray-800">Gap 实例列表（{filtered.length} 条）</p>
          <div className="flex items-center gap-1.5 text-xs text-gray-400">
            <Activity className="w-3.5 h-3.5" />
            {chartFilter ? `图表筛选：${GAP_CODE_LABEL[chartFilter]}` : '无额外图表筛选'}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[980px]">
            <thead>
              <tr className="bg-gray-50 text-left">
                <th className="px-3 py-3 w-10">
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} className="accent-blue-500" />
                </th>
                {['Gap实例ID', '居民', '病种', 'Gap类型', '应完成日期', '状态', '逾期天数', '已关联工单', '操作'].map(h => (
                  <th key={h} className="px-3 py-3 text-xs font-black text-gray-500 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center py-12 text-sm text-gray-300">暂无符合条件的Gap实例</td>
                </tr>
              ) : filtered.map((g, i) => (
                <tr key={g.instanceId}
                  className={`border-b border-gray-50 hover:bg-blue-50/30 transition ${i % 2 === 1 ? 'bg-gray-50/30' : ''}`}>
                  <td className="px-3 py-3">
                    <input type="checkbox" checked={selected.has(g.instanceId)} onChange={() => toggleOne(g.instanceId)} className="accent-blue-500" />
                  </td>
                  {/* Instance ID */}
                  <td className="px-3 py-3">
                    <button onClick={() => setDrawerInst(g)}
                      className="text-xs font-mono text-blue-600 hover:underline font-bold">
                      {g.instanceId}
                    </button>
                  </td>
                  {/* Resident */}
                  <td className="px-3 py-3 font-bold text-gray-900 text-xs">{g.residentName}</td>
                  {/* Disease */}
                  <td className="px-3 py-3">
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-lg ${g.disease === 'HTN' ? 'bg-violet-100 text-violet-700' : 'bg-amber-100 text-amber-700'}`}>
                      {g.disease}
                    </span>
                  </td>
                  {/* Gap name */}
                  <td className="px-3 py-3 text-xs text-gray-600">{g.gapName}</td>
                  {/* Due date */}
                  <td className="px-3 py-3 text-xs text-gray-500">{g.dueDate}</td>
                  {/* Status */}
                  <td className="px-3 py-3">
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-lg ${STATUS_CFG[g.status].badge}`}>
                      {STATUS_CFG[g.status].label}
                    </span>
                  </td>
                  {/* Overdue days */}
                  <td className="px-3 py-3">
                    {g.overdueDays != null ? (
                      <span className="text-[11px] font-bold text-red-600 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3 flex-shrink-0" />
                        逾期{g.overdueDays}天
                      </span>
                    ) : (
                      <span className="text-[11px] text-gray-300">—</span>
                    )}
                  </td>
                  {/* Related WO */}
                  <td className="px-3 py-3">
                    {g.relatedWoId ? (
                      <button className="text-[11px] px-2 py-0.5 bg-blue-100 text-blue-700 rounded-lg font-bold hover:bg-blue-200">
                        {g.relatedWoId}
                      </button>
                    ) : (
                      <span className="text-[11px] text-gray-300">无</span>
                    )}
                  </td>
                  {/* Actions */}
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-1 flex-wrap">
                      {(g.status === 'DUE' || g.status === 'OVERDUE') && (
                        <>
                          {g.relatedWoId ? (
                            <button onClick={() => showToast(`跳转工单 ${g.relatedWoId}`, 'info')}
                              className="text-[11px] px-2 py-0.5 bg-blue-50 text-blue-600 rounded-lg font-bold hover:bg-blue-100 flex items-center gap-0.5">
                              <Eye className="w-3 h-3" />查看工单
                            </button>
                          ) : (
                            <button onClick={() => openModal('createWo', g)}
                              className="text-[11px] px-2 py-0.5 bg-blue-50 text-blue-600 rounded-lg font-bold hover:bg-blue-100 flex items-center gap-0.5">
                              <Plus className="w-3 h-3" />生成工单
                            </button>
                          )}
                          <button onClick={() => openModal('uploadEvidence', g)}
                            className="text-[11px] px-2 py-0.5 bg-green-50 text-green-600 rounded-lg font-bold hover:bg-green-100 flex items-center gap-0.5">
                            <Upload className="w-3 h-3" />上传证据
                          </button>
                          <button onClick={() => openModal('exempt', g)}
                            className="text-[11px] px-2 py-0.5 bg-amber-50 text-amber-600 rounded-lg font-bold hover:bg-amber-100 flex items-center gap-0.5">
                            <Ban className="w-3 h-3" />豁免
                          </button>
                        </>
                      )}
                      {g.status === 'CLOSED' && (
                        <button onClick={() => setDrawerInst(g)}
                          className="text-[11px] px-2 py-0.5 bg-gray-50 text-gray-500 rounded-lg font-bold hover:bg-gray-100 flex items-center gap-0.5">
                          <FileText className="w-3 h-3" />详情
                        </button>
                      )}
                      {g.status === 'EXEMPT' && (
                        <>
                          <button onClick={() => setDrawerInst(g)}
                            className="text-[11px] px-2 py-0.5 bg-gray-50 text-gray-500 rounded-lg font-bold hover:bg-gray-100 flex items-center gap-0.5">
                            <FileText className="w-3 h-3" />详情
                          </button>
                          <button onClick={() => handleRestore(g)}
                            className="text-[11px] px-2 py-0.5 bg-purple-50 text-purple-600 rounded-lg font-bold hover:bg-purple-100 flex items-center gap-0.5">
                            <RotateCcw className="w-3 h-3" />恢复
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length > 0 && (
          <div className="px-4 py-2 bg-gray-50 border-t border-gray-100 text-[11px] text-gray-400">
            共 {filtered.length} 条 · 已选 {selCount} 条
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════
          Detail Drawer (right 520px)
      ═══════════════════════════════════════ */}
      {drawerInst && (
        <>
          <div className="fixed inset-0 bg-black/20 z-40" onClick={() => setDrawerInst(null)} />
          <div className="fixed top-0 right-0 h-full w-[520px] bg-white shadow-2xl z-50 flex flex-col overflow-hidden">

            {/* Drawer header */}
            <div className="flex items-start justify-between p-5 border-b border-gray-100">
              <div className="space-y-1.5">
                <p className="text-xs font-mono text-gray-400">{drawerInst.instanceId}</p>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-lg ${STATUS_CFG[drawerInst.status].badge}`}>
                    {STATUS_CFG[drawerInst.status].label}
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-lg bg-blue-100 text-blue-700">
                    {drawerInst.gapName}
                  </span>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-lg ${drawerInst.disease === 'HTN' ? 'bg-violet-100 text-violet-700' : 'bg-amber-100 text-amber-700'}`}>
                    {drawerInst.disease}
                  </span>
                </div>
              </div>
              <button onClick={() => setDrawerInst(null)} className="p-1.5 hover:bg-gray-100 rounded-lg ml-4">
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </div>

            {/* Drawer body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">

              {/* Gap定义 */}
              <div className="bg-gray-50 rounded-2xl p-4 space-y-2">
                <p className="text-xs font-black text-gray-700 mb-3">Gap 定义</p>
                <Row label="Gap名称" value={`${drawerInst.disease === 'DM' ? '糖尿病' : '高血压'}${drawerInst.gapName}季度检测`} />
                <Row label="频次要求" value="每季度1次" />
                <Row label="应做日期算法" value="上次关闭日期 + 90天" />
                <Row label="逾期阈值" value="14天黄色预警 / 30天红色告警" />
                <Row label="本次应完成" value={drawerInst.dueDate} />
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-500">当前状态</span>
                  {drawerInst.overdueDays != null ? (
                    <span className="text-xs font-bold text-red-600 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />逾期{drawerInst.overdueDays}天
                    </span>
                  ) : drawerInst.status === 'CLOSED' ? (
                    <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" />已关闭（{drawerInst.closedAt}）
                    </span>
                  ) : drawerInst.status === 'EXEMPT' ? (
                    <span className="text-xs font-bold text-purple-600 flex items-center gap-1">
                      <Ban className="w-3.5 h-3.5" />已豁免
                    </span>
                  ) : (
                    <span className="text-xs font-bold text-blue-600 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />待完成
                    </span>
                  )}
                </div>
              </div>

              {/* 关闭条件检查器 */}
              <div>
                <p className="text-xs font-black text-gray-700 mb-3 flex items-center gap-1.5">
                  <CheckSquare className="w-3.5 h-3.5 text-blue-500" />
                  关闭条件检查器
                </p>
                <div className="space-y-2">
                  {buildCloseConditions(drawerInst).map((c, idx) => (
                    <div key={idx} className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs
                      ${c.met ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}>
                      {c.met
                        ? <CheckCircle className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0 mt-0.5" />
                        : <XCircle className="w-3.5 h-3.5 text-red-500 flex-shrink-0 mt-0.5" />
                      }
                      <span className={c.met ? 'text-emerald-700' : 'text-red-700'}>
                        <span className="font-bold">条件{idx + 1}：</span>
                        {c.label} →{' '}
                        <span className="font-bold">{c.met ? '满足' : '未找到'}</span>
                      </span>
                    </div>
                  ))}
                  <p className="text-[11px] text-gray-400 px-1">需满足所有条件才可自动关闭，或手动上传证据后由质控关闭</p>
                </div>
              </div>

              {/* 证据区 */}
              <div>
                <p className="text-xs font-black text-gray-700 mb-3">证据区</p>
                <div className="space-y-2">
                  <div className="border-2 border-dashed border-gray-200 rounded-xl p-4 text-center text-xs text-gray-400 cursor-pointer hover:border-blue-300 hover:text-blue-400 transition">
                    <Upload className="w-4 h-4 mx-auto mb-1" />
                    点击上传检验报告
                  </div>
                  <Row label="检验数据源" value="无" />
                  <Row label="关联随访表单" value="无" />
                </div>
              </div>

              {/* 关联工单区 */}
              <div>
                <p className="text-xs font-black text-gray-700 mb-3">关联工单</p>
                {drawerInst.relatedWoId ? (
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-center justify-between">
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-blue-700">{drawerInst.relatedWoId}</p>
                      <p className="text-[11px] text-blue-500">DM随访工单 · 进行中 · 执行人：张医生</p>
                    </div>
                    <button onClick={() => showToast(`跳转工单 ${drawerInst.relatedWoId}`, 'info')}
                      className="text-[11px] px-2 py-1 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700">
                      查看工单
                    </button>
                  </div>
                ) : (
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 flex items-center justify-between">
                    <p className="text-xs text-gray-400">暂无关联工单</p>
                    {(drawerInst.status === 'DUE' || drawerInst.status === 'OVERDUE') && (
                      <button onClick={() => openModal('createWo', drawerInst)}
                        className="text-[11px] px-2 py-1 bg-blue-600 text-white rounded-lg font-bold flex items-center gap-1 hover:bg-blue-700">
                        <Plus className="w-3 h-3" />立即生成工单
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* 操作日志 */}
              <div>
                <p className="text-xs font-black text-gray-700 mb-3">操作日志</p>
                <div className="space-y-3">
                  {[
                    { time: '2026-01-01 00:01', actor: '系统',  action: `自动生成Gap实例 ${drawerInst.instanceId}`, dot: 'bg-gray-300' },
                    { time: '2026-01-15 09:23', actor: '张医生', action: '查看了本Gap实例',                         dot: 'bg-blue-400' },
                  ].map((log, idx, arr) => (
                    <div key={idx} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <div className={`w-2 h-2 rounded-full flex-shrink-0 mt-1 ${log.dot}`} />
                        {idx < arr.length - 1 && <div className="w-px flex-1 bg-gray-100 mt-1" />}
                      </div>
                      <div className="pb-2">
                        <p className="text-[11px] text-gray-400">{log.time}</p>
                        <p className="text-xs text-gray-600">
                          <span className="font-bold text-gray-700">{log.actor}</span> {log.action}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Drawer footer */}
            {(drawerInst.status === 'DUE' || drawerInst.status === 'OVERDUE') && (
              <div className="p-4 border-t border-gray-100 flex items-center gap-2 flex-wrap">
                {drawerInst.relatedWoId ? (
                  <button onClick={() => showToast(`查看工单 ${drawerInst.relatedWoId}`, 'info')}
                    className="flex-1 py-2 bg-blue-600 text-white text-xs font-bold rounded-xl hover:bg-blue-700">
                    查看工单
                  </button>
                ) : (
                  <button onClick={() => openModal('createWo', drawerInst)}
                    className="flex-1 py-2 bg-blue-600 text-white text-xs font-bold rounded-xl hover:bg-blue-700">
                    生成工单
                  </button>
                )}
                <button onClick={() => openModal('uploadEvidence', drawerInst)}
                  className="flex-1 py-2 bg-emerald-500 text-white text-xs font-bold rounded-xl hover:bg-emerald-600">
                  上传证据
                </button>
                <button onClick={() => openModal('manualClose', drawerInst)}
                  className="px-3 py-2 bg-gray-100 text-gray-600 text-xs font-bold rounded-xl hover:bg-gray-200">
                  手动关闭
                </button>
                <button onClick={() => openModal('exempt', drawerInst)}
                  className="px-3 py-2 bg-amber-50 text-amber-600 text-xs font-bold rounded-xl hover:bg-amber-100">
                  豁免
                </button>
              </div>
            )}
            {drawerInst.status === 'EXEMPT' && (
              <div className="p-4 border-t border-gray-100">
                <button
                  onClick={() => { handleRestore(drawerInst); setDrawerInst(null); }}
                  className="w-full py-2 bg-purple-50 text-purple-700 text-xs font-bold rounded-xl hover:bg-purple-100 flex items-center justify-center gap-1.5">
                  <RotateCcw className="w-3.5 h-3.5" />恢复（撤销豁免）
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {/* ═══════════════════════════════════════
          Modals
      ═══════════════════════════════════════ */}
      {modalKind && modalInst && (
        <div className="fixed inset-0 bg-black/40 z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">

            {/* ── Create WO modal ── */}
            {modalKind === 'createWo' && (
              <>
                <ModalHeader title="生成工单" subtitle={`${modalInst.residentName} · ${modalInst.gapName}`} onClose={closeModal} />
                <div className="p-5 space-y-4">
                  <Field label="工单类型（预填）">
                    <select value={woType} onChange={e => setWoType(e.target.value)} className={INPUT}>
                      <option>DM随访/检验回收</option>
                      <option>HTN随访</option>
                      <option>眼底检查安排</option>
                      <option>血脂检测安排</option>
                      <option>尿微量白蛋白检测</option>
                    </select>
                  </Field>
                  <Field label="执行时间窗">
                    <input type="date" defaultValue="2026-03-05" className={INPUT} />
                  </Field>
                  <Field label="执行人（责任医生）">
                    <select className={INPUT}>
                      <option>张医生</option><option>李医生</option><option>陈医生</option>
                    </select>
                  </Field>
                  <Field label="备注">
                    <textarea rows={2} value={woNote} onChange={e => setWoNote(e.target.value)}
                      placeholder="补充说明…" className={INPUT + ' resize-none'} />
                  </Field>
                </div>
                <ModalFooter onCancel={closeModal} onConfirm={handleGenerateWo}
                  confirmLabel="生成工单" confirmCls="bg-blue-600 hover:bg-blue-700 text-white" />
              </>
            )}

            {/* ── Upload Evidence modal ── */}
            {modalKind === 'uploadEvidence' && (
              <>
                <ModalHeader title="上传证据" subtitle={`${modalInst.residentName} · ${modalInst.gapName}`} onClose={closeModal} />
                <div className="p-5 space-y-4">
                  <div className="border-2 border-dashed border-gray-200 rounded-xl p-6 text-center cursor-pointer hover:border-blue-300 transition">
                    <Upload className="w-6 h-6 mx-auto mb-2 text-gray-300" />
                    <p className="text-xs text-gray-400">点击或拖拽上传文件</p>
                    <p className="text-[11px] text-gray-300 mt-1">支持 PDF / JPG / PNG，单文件 ≤ 10MB</p>
                    <input type="file" className="hidden" />
                  </div>
                  <Field label="证据类型">
                    <select value={evType} onChange={e => setEvType(e.target.value)} className={INPUT}>
                      <option>检验报告</option><option>检验结果</option><option>随访表单</option>
                    </select>
                  </Field>
                  <Field label="证据日期（须在周期内）">
                    <input type="date" value={evDate} onChange={e => setEvDate(e.target.value)} className={INPUT} />
                  </Field>
                  <Field label="备注">
                    <textarea rows={2} value={evNote} onChange={e => setEvNote(e.target.value)}
                      placeholder="补充说明…" className={INPUT + ' resize-none'} />
                  </Field>
                </div>
                <ModalFooter onCancel={closeModal} onConfirm={handleUploadEvidence}
                  confirmLabel="上传并尝试关闭Gap" confirmCls="bg-emerald-600 hover:bg-emerald-700 text-white" />
              </>
            )}

            {/* ── Exempt modal ── */}
            {modalKind === 'exempt' && (
              <>
                <ModalHeader title="豁免 Gap" subtitle={`${modalInst.residentName} · ${modalInst.gapName}`} onClose={closeModal} />
                <div className="p-5 space-y-4">
                  <Field label="豁免原因">
                    <select value={exemptReason} onChange={e => setExemptReason(e.target.value)} className={INPUT}>
                      {EXEMPT_REASONS.map(r => <option key={r}>{r}</option>)}
                    </select>
                  </Field>
                  <Field label="豁免有效期（可选）">
                    <input type="date" value={exemptExpiry} onChange={e => setExemptExpiry(e.target.value)} className={INPUT} />
                  </Field>
                  <Field label="详细说明">
                    <textarea rows={3} value={exemptDetail} onChange={e => setExemptDetail(e.target.value)}
                      placeholder="请描述豁免原因…" className={INPUT + ' resize-none'} />
                  </Field>
                </div>
                <ModalFooter onCancel={closeModal} onConfirm={handleExempt}
                  confirmLabel="确认豁免" confirmCls="bg-amber-500 hover:bg-amber-600 text-white" />
              </>
            )}

            {/* ── Manual Close modal ── */}
            {modalKind === 'manualClose' && (
              <>
                <ModalHeader title="手动关闭 Gap（质控权限）" subtitle={`${modalInst.residentName} · ${modalInst.gapName}`} onClose={closeModal} />
                <div className="p-5 space-y-4">
                  <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-700">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    此操作需质控权限，将绕过系统自动校验强制关闭 Gap
                  </div>
                  <Field label="关闭原因">
                    <textarea rows={2} value={closeReason} onChange={e => setCloseReason(e.target.value)}
                      placeholder="请说明手动关闭原因…" className={INPUT + ' resize-none'} />
                  </Field>
                  <Field label="证据说明">
                    <textarea rows={2} value={closeEvidence} onChange={e => setCloseEvidence(e.target.value)}
                      placeholder="描述已有证据…" className={INPUT + ' resize-none'} />
                  </Field>
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input type="checkbox" checked={closeConfirm} onChange={e => setCloseConfirm(e.target.checked)}
                      className="accent-blue-500 mt-0.5" />
                    <span className="text-xs text-gray-600">我确认证据充分，手动关闭此 Gap</span>
                  </label>
                </div>
                <ModalFooter onCancel={closeModal} onConfirm={handleManualClose}
                  confirmLabel="确认关闭"
                  confirmCls={closeConfirm ? 'bg-red-600 hover:bg-red-700 text-white' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}
                  disabled={!closeConfirm} />
              </>
            )}

          </div>
        </div>
      )}

    </div>
  );
};

export default MedCareGap;
