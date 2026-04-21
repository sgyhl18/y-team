import React, { useState } from 'react';
import { CheckCircle, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { WcInjuryType, WC_INJURY_LABELS, WC_INJURY_COLORS } from '../../wc-api';

// ─── Types ────────────────────────────────────────────────────────────────────

type WcBenefitStatus = '有效' | '待复核' | '待续期授权' | '暂停' | '已结案';
type WcFunder = '工伤险基金' | '单位自保' | '商业险';
type WcSeverityLabel = '重度' | '中度' | '轻度' | '待鉴定';

interface WcBenefitRecord {
  id: string;
  workerKey: string;
  name: string;
  injuryType: WcInjuryType;
  severity: WcSeverityLabel;
  startDate: string;
  endDate: string;
  monthlyLimit: number;
  monthlyUsed: number;
  funder: WcFunder;
  status: WcBenefitStatus;
}

// ─── Mock Data ────────────────────────────────────────────────────────────────

const MOCK_BENEFITS: WcBenefitRecord[] = [
  { id: 'wb1', workerKey: 'wc_zhang', name: '张伟',  injuryType: 'SCI',      severity: '重度',   startDate: '2025-09-01', endDate: '2026-09-01', monthlyLimit: 8000,  monthlyUsed: 6240, funder: '工伤险基金', status: '有效' },
  { id: 'wb2', workerKey: 'wc_liu',   name: '刘洋',  injuryType: 'HAND',     severity: '轻度',   startDate: '2025-11-01', endDate: '2026-03-31', monthlyLimit: 3000,  monthlyUsed: 2800, funder: '工伤险基金', status: '待续期授权' },
  { id: 'wb3', workerKey: 'wc_chen',  name: '陈军',  injuryType: 'TBI',      severity: '待鉴定', startDate: '2026-01-15', endDate: '2026-07-15', monthlyLimit: 6000,  monthlyUsed: 1200, funder: '工伤险基金', status: '有效' },
  { id: 'wb4', workerKey: 'wc_wang',  name: '王芳',  injuryType: 'FRACTURE', severity: '轻度',   startDate: '2025-08-01', endDate: '2026-02-28', monthlyLimit: 2500,  monthlyUsed: 0,    funder: '单位自保',   status: '暂停' },
  { id: 'wb5', workerKey: 'wc_zhao',  name: '赵磊',  injuryType: 'PVS',      severity: '重度',   startDate: '2024-06-01', endDate: '2025-12-31', monthlyLimit: 12000, monthlyUsed: 0,    funder: '工伤险基金', status: '已结案' },
];

const SUSPEND_REASONS = [
  '康复周期暂缓',
  '工伤鉴定待裁定',
  '职工本人申请暂停',
  '用人单位申请暂停',
  '其他原因',
];

const EXTEND_REASONS = [
  '康复进展良好需延续',
  '医疗评定期未结束',
  '工伤等级未最终认定',
  '其他',
];

// ─── Status Config ──────────────────────────────────────────────────────────

const STATUS_CFG: Record<WcBenefitStatus, string> = {
  '有效':       'bg-green-100 text-green-700',
  '待复核':     'bg-blue-100 text-blue-700',
  '待续期授权': 'bg-amber-100 text-amber-700',
  '暂停':       'bg-red-100 text-red-700',
  '已结案':     'bg-gray-100 text-gray-500',
};

// ─── Pie Chart (SVG, no external deps) ────────────────────────────────────────

interface PieSlice { label: string; value: number; color: string }

const PieChart: React.FC<{ slices: PieSlice[]; size?: number }> = ({ slices, size = 160 }) => {
  const total = slices.reduce((s, sl) => s + sl.value, 0);
  if (total === 0) return null;
  let cumAngle = -Math.PI / 2;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.4;

  const paths = slices.filter(sl => sl.value > 0).map(sl => {
    const angle = (sl.value / total) * 2 * Math.PI;
    const x1 = cx + r * Math.cos(cumAngle);
    const y1 = cy + r * Math.sin(cumAngle);
    cumAngle += angle;
    const x2 = cx + r * Math.cos(cumAngle);
    const y2 = cy + r * Math.sin(cumAngle);
    const largeArc = angle > Math.PI ? 1 : 0;
    return { d: `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`, color: sl.color, label: sl.label, value: sl.value };
  });

  return (
    <div className="flex flex-col items-center gap-3">
      <svg width={size} height={size} className="shrink-0">
        {paths.map((p, i) => <path key={i} d={p.d} fill={p.color} opacity={0.85} />)}
      </svg>
      <div className="flex flex-wrap gap-x-4 gap-y-1 justify-center">
        {slices.filter(sl => sl.value > 0).map(sl => (
          <div key={sl.label} className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: sl.color }} />
            <span className="text-xs text-gray-500">{sl.label} <span className="font-bold text-gray-700">{sl.value}</span></span>
          </div>
        ))}
      </div>
    </div>
  );
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const fmtMoney = (v: number) => '¥' + v.toLocaleString();

const usagePercent = (used: number, limit: number) => limit === 0 ? 0 : Math.round((used / limit) * 100);

const usageBarColor = (pct: number) => {
  if (pct >= 85) return 'bg-red-500';
  if (pct >= 60) return 'bg-amber-500';
  return 'bg-green-500';
};

const addMonths = (dateStr: string, months: number): string => {
  const d = new Date(dateStr);
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
};

// ─── Injury color mapping for pie chart ───────────────────────────────────────

const INJURY_PIE_COLORS: Partial<Record<WcInjuryType, string>> = {
  SCI: '#ef4444',
  HAND: '#f59e0b',
  TBI: '#3b82f6',
  FRACTURE: '#22c55e',
  PVS: '#a855f7',
};

// ─── Bar Chart (SVG) ──────────────────────────────────────────────────────────

const MONTHLY_TREND = [
  { month: '1月', amount: 18200 },
  { month: '2月', amount: 22400 },
  { month: '3月', amount: 31800 },
  { month: '4月', amount: 28900 },
  { month: '5月', amount: 35100 },
  { month: '6月', amount: 37400 },
];

const BarChart: React.FC = () => {
  const maxAmount = Math.max(...MONTHLY_TREND.map(d => d.amount));
  const barWidth = 28;
  const gap = 12;
  const chartHeight = 120;
  const chartWidth = MONTHLY_TREND.length * (barWidth + gap) - gap;

  return (
    <div className="flex flex-col items-center">
      <svg width={chartWidth + 20} height={chartHeight + 24} className="shrink-0">
        {MONTHLY_TREND.map((d, i) => {
          const x = 10 + i * (barWidth + gap);
          const barH = (d.amount / maxAmount) * (chartHeight - 10);
          const y = chartHeight - barH;
          return (
            <g key={d.month}>
              <rect x={x} y={0} width={barWidth} height={chartHeight} rx={4} fill="#e5e7eb" />
              <rect x={x} y={y} width={barWidth} height={barH} rx={4} fill="#3b82f6" />
              <text x={x + barWidth / 2} y={chartHeight + 14} textAnchor="middle" className="text-[10px]" fill="#9ca3af">{d.month}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

// ─── Component ────────────────────────────────────────────────────────────────

type ModalType = 'extend' | 'resume' | null;

const WcBenefitsPage: React.FC = () => {
  const [records, setRecords] = useState<WcBenefitRecord[]>(MOCK_BENEFITS);
  const [panelOpen, setPanelOpen] = useState(true);
  const [toast, setToast] = useState('');

  // Extend modal state
  const [modalType, setModalType] = useState<ModalType>(null);
  const [modalRecord, setModalRecord] = useState<WcBenefitRecord | null>(null);
  const [extendPeriod, setExtendPeriod] = useState<3 | 6 | 12>(3);
  const [extendReason, setExtendReason] = useState(EXTEND_REASONS[0]);
  const [extendNote, setExtendNote] = useState('');
  const [resumeNote, setResumeNote] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const closeModal = () => { setModalType(null); setModalRecord(null); };

  // ── KPI calculations ──
  const totalWorkers = records.length;
  const activeCount = records.filter(r => r.status === '有效').length;
  const totalUsed = records.reduce((s, r) => s + r.monthlyUsed, 0);
  const pendingCount = records.filter(r => r.status === '待续期授权').length;

  // ── Injury type distribution for pie ──
  const injuryCounts: Partial<Record<WcInjuryType, number>> = {};
  records.forEach(r => { injuryCounts[r.injuryType] = (injuryCounts[r.injuryType] || 0) + 1; });

  // ── Expiry warning (records expiring within 90 days) ──
  const now = new Date();
  const soon = new Date(now);
  soon.setDate(soon.getDate() + 90);
  const expiringRecords = records.filter(r => {
    if (r.status === '已结案') return false;
    const end = new Date(r.endDate);
    return end >= now && end <= soon;
  });

  // ── Modal openers ──
  const openExtendModal = (rec: WcBenefitRecord) => {
    setModalRecord(rec);
    setModalType('extend');
    setExtendPeriod(3);
    setExtendReason(EXTEND_REASONS[0]);
    setExtendNote('');
  };

  const openResumeModal = (rec: WcBenefitRecord) => {
    setModalRecord(rec);
    setModalType('resume');
    setResumeNote('');
  };

  const submitExtend = () => {
    if (!modalRecord) return;
    setRecords(prev => prev.map(r =>
      r.id === modalRecord.id
        ? { ...r, endDate: addMonths(r.endDate, extendPeriod), status: '有效' as WcBenefitStatus }
        : r
    ));
    closeModal();
    showToast('延期授权申请已提交');
  };

  const submitResume = () => {
    if (!modalRecord) return;
    setRecords(prev => prev.map(r =>
      r.id === modalRecord.id ? { ...r, status: '有效' as WcBenefitStatus } : r
    ));
    closeModal();
    showToast('待遇已恢复 · 职工将收到通知');
  };

  return (
    <div className="p-6 space-y-5">
      {/* Toast */}
      {toast && (
        <div className="fixed top-5 right-5 z-50 bg-green-600 text-white px-5 py-3 rounded-xl shadow-lg text-sm font-bold flex items-center gap-2">
          <CheckCircle className="w-4 h-4" /> {toast}
        </div>
      )}

      {/* Header */}
      <div>
        <h2 className="text-xl font-black text-gray-900">待遇管理</h2>
        <p className="text-sm text-gray-400 mt-0.5">工伤康复待遇额度、授权期限与资金方管理</p>
      </div>

      {/* Stats row — 4 KPI cards */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: '在册职工', value: `${totalWorkers}人`, color: 'text-green-600', bg: 'bg-green-50' },
          { label: '待遇有效', value: `${activeCount}人`, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: '本月费用合计', value: fmtMoney(totalUsed), color: 'text-indigo-600', bg: 'bg-indigo-50' },
          { label: '待续期授权', value: `${pendingCount}人`, color: 'text-amber-600', bg: 'bg-amber-50' },
        ].map(({ label, value, color, bg }) => (
          <div key={label} className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex items-center gap-4">
            <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center shrink-0`}>
              <span className={`text-lg font-black ${color}`}>{value.charAt(0) === '¥' ? '¥' : '#'}</span>
            </div>
            <div>
              <p className="text-xs text-gray-400">{label}</p>
              <p className={`text-xl font-black ${color}`}>{value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Main layout: table + side panel */}
      <div className="flex gap-4 items-start">
        {/* Table area */}
        <div className="flex-1 min-w-0 space-y-3">
          <div className="text-xs text-gray-400 text-right">共 {records.length} 条记录</div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  {['姓名', '病种', '严重度', '待遇起始', '待遇截止', '月度上限', '本月已用', '使用进度', '授权单位', '状态', '操作'].map(h => (
                    <th key={h} className="px-3 py-3 text-xs font-bold text-gray-400 uppercase tracking-wider text-left whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {records.map(rec => {
                  const pct = usagePercent(rec.monthlyUsed, rec.monthlyLimit);
                  return (
                    <tr key={rec.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-3 py-3 font-bold text-gray-900">{rec.name}</td>
                      <td className="px-3 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${WC_INJURY_COLORS[rec.injuryType]}`}>
                          {WC_INJURY_LABELS[rec.injuryType]}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                          rec.severity === '重度' ? 'bg-red-100 text-red-700' :
                          rec.severity === '中度' ? 'bg-amber-100 text-amber-700' :
                          rec.severity === '轻度' ? 'bg-green-100 text-green-700' :
                          'bg-gray-100 text-gray-500'
                        }`}>{rec.severity}</span>
                      </td>
                      <td className="px-3 py-3 text-xs text-gray-500 whitespace-nowrap">{rec.startDate}</td>
                      <td className="px-3 py-3 text-xs text-gray-500 whitespace-nowrap">{rec.endDate}</td>
                      <td className="px-3 py-3 text-xs text-gray-700 font-mono">{fmtMoney(rec.monthlyLimit)}</td>
                      <td className="px-3 py-3 text-xs text-gray-700 font-mono">{fmtMoney(rec.monthlyUsed)}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-20 bg-gray-200 rounded-full h-2 overflow-hidden">
                            <div className={`h-full rounded-full ${usageBarColor(pct)}`} style={{ width: `${Math.min(pct, 100)}%` }} />
                          </div>
                          <span className={`text-xs ${pct >= 85 ? 'text-amber-600 font-bold' : 'text-gray-500'}`}>{pct}%</span>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                          rec.funder === '工伤险基金' ? 'bg-blue-100 text-blue-700' :
                          rec.funder === '单位自保' ? 'bg-amber-100 text-amber-700' :
                          'bg-green-100 text-green-700'
                        }`}>{rec.funder}</span>
                      </td>
                      <td className="px-3 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${STATUS_CFG[rec.status]}`}>
                          {rec.status}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <RowActions rec={rec} onExtend={openExtendModal} onResume={openResumeModal} onToast={showToast} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Side panel toggle */}
        <div className="flex items-start">
          <button
            onClick={() => setPanelOpen(!panelOpen)}
            className="mt-10 w-6 h-16 bg-white border border-gray-200 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-50 shadow-sm shrink-0"
          >
            {panelOpen ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>

          {/* Side panel */}
          {panelOpen && (
            <div className="w-72 bg-white rounded-xl shadow-sm border border-gray-100 p-5 space-y-6 ml-2 shrink-0">
              <h3 className="text-sm font-black text-gray-700">统计分析</h3>

              {/* Injury type distribution pie */}
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">按病种分布</p>
                <PieChart slices={
                  (Object.entries(injuryCounts) as [WcInjuryType, number][]).map(([type, count]) => ({
                    label: WC_INJURY_LABELS[type],
                    value: count,
                    color: INJURY_PIE_COLORS[type] || '#94a3b8',
                  }))
                } />
              </div>

              {/* Monthly cost trend */}
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">月度费用趋势（2026）</p>
                <BarChart />
              </div>

              {/* Expiry warning */}
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">即将到期预警（90天内）</p>
                {expiringRecords.length === 0 ? (
                  <p className="text-xs text-gray-400">暂无即将到期记录</p>
                ) : (
                  <div className="space-y-2">
                    {expiringRecords.map(r => {
                      const daysLeft = Math.ceil((new Date(r.endDate).getTime() - now.getTime()) / 86400000);
                      return (
                        <div key={r.id} className="flex items-center justify-between bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
                          <div>
                            <span className="text-xs font-bold text-gray-700">{r.name}</span>
                            <span className="text-xs text-gray-400 ml-1">({WC_INJURY_LABELS[r.injuryType]})</span>
                          </div>
                          <span className={`text-xs font-bold ${daysLeft <= 30 ? 'text-red-600' : 'text-amber-600'}`}>
                            {daysLeft}天
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Total monthly budget */}
              <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">月度限额总计</p>
                <p className="text-2xl font-black text-blue-700">{fmtMoney(records.reduce((s, r) => s + r.monthlyLimit, 0))}</p>
                <p className="text-xs text-gray-400 mt-0.5">基于当前 {records.length} 位职工</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── 申请延期授权 Modal ──────────────────────────────────────────────── */}
      {modalType === 'extend' && modalRecord && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-black text-gray-900">申请延期授权</h3>
                <p className="text-xs text-gray-400 mt-0.5">{modalRecord.name} — {WC_INJURY_LABELS[modalRecord.injuryType]} {modalRecord.severity}</p>
              </div>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>

            {/* Worker info */}
            <div className="bg-gray-50 border border-gray-100 rounded-xl p-4 space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">授权单位</span>
                <span className="font-bold text-gray-700">{modalRecord.funder}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">当前到期日</span>
                <span className="font-bold text-gray-700">{modalRecord.endDate}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">月度上限</span>
                <span className="font-bold text-gray-700">{fmtMoney(modalRecord.monthlyLimit)}</span>
              </div>
            </div>

            {/* Reason dropdown */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">申请原因</p>
              <select
                value={extendReason}
                onChange={e => setExtendReason(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                {EXTEND_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>

            {/* Period selector */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">申请延期月数</p>
              <div className="flex gap-2">
                {([3, 6, 12] as const).map(m => (
                  <button
                    key={m}
                    onClick={() => setExtendPeriod(m)}
                    className={`flex-1 py-2 rounded-lg text-sm font-bold border transition-colors ${
                      extendPeriod === m
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    {m}个月
                  </button>
                ))}
              </div>
            </div>

            {/* New expiry preview */}
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 flex items-center justify-between">
              <span className="text-xs text-blue-600 font-bold">新到期日</span>
              <span className="text-sm font-black text-blue-700">{addMonths(modalRecord.endDate, extendPeriod)}</span>
            </div>

            {/* Material note */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">授权材料说明</p>
              <textarea
                value={extendNote}
                onChange={e => setExtendNote(e.target.value)}
                placeholder="请填写授权材料相关说明..."
                rows={3}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>

            {/* Actions */}
            <div className="flex gap-3">
              <button onClick={closeModal} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50">取消</button>
              <button
                onClick={submitExtend}
                className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700"
              >
                确认提交
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── 恢复待遇 Modal ─────────────────────────────────────────────────── */}
      {modalType === 'resume' && modalRecord && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-black text-gray-900">恢复待遇</h3>
                <p className="text-xs text-gray-400 mt-0.5">{modalRecord.name}</p>
              </div>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>

            <div className="bg-green-50 border border-green-100 rounded-xl p-4 flex items-center gap-3">
              <CheckCircle className="w-5 h-5 text-green-600 shrink-0" />
              <div>
                <p className="text-sm font-bold text-green-800">确认恢复 {modalRecord.name} 的工伤康复待遇？</p>
                <p className="text-xs text-green-600 mt-0.5">恢复后，康复服务计划将自动重启。</p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">恢复备注</p>
              <textarea
                value={resumeNote}
                onChange={e => setResumeNote(e.target.value)}
                placeholder="可选备注..."
                rows={2}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>

            <div className="flex gap-3">
              <button onClick={closeModal} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50">取消</button>
              <button
                onClick={submitResume}
                className="flex-1 py-2.5 bg-green-600 text-white rounded-xl text-sm font-bold hover:bg-green-700"
              >
                确认恢复
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Row Actions Sub-component ──────────────────────────────────────────────

const RowActions: React.FC<{
  rec: WcBenefitRecord;
  onExtend: (r: WcBenefitRecord) => void;
  onResume: (r: WcBenefitRecord) => void;
  onToast: (msg: string) => void;
}> = ({ rec, onExtend, onResume, onToast }) => {
  switch (rec.status) {
    case '有效':
      return (
        <div className="flex gap-1">
          <button className="px-2.5 py-1 bg-white border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50">
            查看详情
          </button>
          <button
            onClick={() => onToast('阶段复评任务已发起')}
            className="px-2.5 py-1 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700"
          >
            发起阶段复评
          </button>
        </div>
      );
    case '待续期授权':
      return (
        <button
          onClick={() => onExtend(rec)}
          className="px-2.5 py-1 bg-amber-500 text-white rounded-lg text-xs font-bold hover:bg-amber-600"
        >
          申请延期授权
        </button>
      );
    case '暂停':
      return (
        <div className="flex gap-1">
          <button
            onClick={() => onResume(rec)}
            className="px-2.5 py-1 bg-green-600 text-white rounded-lg text-xs font-bold hover:bg-green-700"
          >
            恢复待遇
          </button>
          <button className="px-2.5 py-1 bg-white border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50">
            查看原因
          </button>
        </div>
      );
    case '已结案':
      return (
        <button className="px-2.5 py-1 bg-white border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50">
          查看
        </button>
      );
    case '待复核':
      return (
        <button className="px-2.5 py-1 bg-white border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50">
          查看详情
        </button>
      );
    default:
      return null;
  }
};

export default WcBenefitsPage;
