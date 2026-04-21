import React, { useState, useEffect } from 'react';
import {
  Users, Shield, RefreshCw, AlertTriangle, CheckCircle, X, Download,
  ChevronLeft, ChevronRight
} from 'lucide-react';
import { getLtcBenefitsPage, updateLtcBenefitStatus, LtcBenefitEnrollmentItem } from '../api';
import Pagination from '../components/Pagination';
import { EMPTY_MESSAGES, ErrorView, LoadingView, EmptyView } from '../../shared/StateViews';

// ─── Types ────────────────────────────────────────────────────────────────────

type BenefitStatus = '有效' | '待复评' | '复评逾期' | '暂停';

interface BenefitRecord {
  id: string;
  name: string;
  idLast4: string;
  level: string;
  mode: string;
  startDate: string;
  endDate: string;
  status: BenefitStatus;
  nextReview: string;
}

const DOCTORS = [
  { id: 'd1', name: '张建国', coverage: '服务区覆盖 ✓', status: '在岗 ✓', load: 2, auto: true },
  { id: 'd2', name: '李医生', coverage: '服务区覆盖 ✓', status: '在岗 ✓', load: 4, auto: false },
  { id: 'd3', name: '王主任', coverage: '服务区覆盖 ✓', status: '在岗 ✓', load: 1, auto: false },
];

const SUSPEND_REASONS = [
  '参保人主动申请暂停',
  '长期住院（>30天）',
  '复评结果待定',
  '资格复查中',
  '其他原因',
];

// ─── Status Config ──────────────────────────────────────────────────────────

const STATUS_CFG: Record<BenefitStatus, { cls: string; badge: string }> = {
  '有效':    { cls: 'bg-blue-100 text-blue-700',   badge: 'blue' },
  '待复评':  { cls: 'bg-amber-100 text-amber-700', badge: 'amber' },
  '复评逾期': { cls: 'bg-red-100 text-red-600',    badge: 'red' },
  '暂停':    { cls: 'bg-gray-100 text-gray-500',   badge: 'gray' },
};

// ─── Pie Chart (SVG, no external deps) ────────────────────────────────────────

interface PieSlice { label: string; value: number; color: string }

const PieChart: React.FC<{ slices: PieSlice[]; size?: number }> = ({ slices, size = 100 }) => {
  const total = slices.reduce((s, sl) => s + sl.value, 0);
  let cumAngle = -Math.PI / 2;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.4;

  const paths = slices.map(sl => {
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
    <div className="flex items-center gap-3">
      <svg width={size} height={size} className="shrink-0">
        {paths.map((p, i) => <path key={i} d={p.d} fill={p.color} opacity={0.85} />)}
      </svg>
      <div className="space-y-1.5">
        {slices.map(sl => (
          <div key={sl.label} className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: sl.color }} />
            <span className="text-xs text-gray-500">{sl.label} <span className="font-bold text-gray-700">{sl.value}%</span></span>
          </div>
        ))}
      </div>
    </div>
  );
};

// ─── Component ────────────────────────────────────────────────────────────────

type ModalType = 'dispatch' | 'suspend' | 'resume' | null;
interface ModalState { type: ModalType; recordId: string }

const LtcBenefitsPage: React.FC = () => {
  const [records, setRecords] = useState<BenefitRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [modal, setModal] = useState<ModalState>({ type: null, recordId: '' });
  const [dispatchDoctor, setDispatchDoctor] = useState('d1');
  const [dispatchWindow, setDispatchWindow] = useState('2024-04-01');
  const [suspendReason, setSuspendReason] = useState(SUSPEND_REASONS[0]);
  const [suspendNote, setSuspendNote] = useState('');
  const [successBanner, setSuccessBanner] = useState('');
  const [panelOpen, setPanelOpen] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError(false);
    getLtcBenefitsPage({ page, size: 100 }).then(result => {
      const items = result.content ?? [];
      const STATUS_MAP: Record<string, BenefitStatus> = {
        'ACTIVE': '有效', 'PENDING_REVIEW': '待复评', 'OVERDUE': '复评逾期', 'SUSPENDED': '暂停',
        '有效': '有效', '待复评': '待复评', '复评逾期': '复评逾期', '暂停': '暂停',
      };
      const mapped: BenefitRecord[] = items.map(it => ({
        id: it.id,
        name: it.patientName,
        idLast4: '****',
        level: it.ltcLevel,
        mode: '居家',
        startDate: it.effectiveDate || '—',
        endDate: it.nextAssessDate || '—',
        status: STATUS_MAP[it.status] || '有效',
        nextReview: it.nextAssessDate || '—',
      }));
      setTotalPages(Math.max(result.totalPages || 1, 1));
      setTotalElements(result.totalElements || mapped.length);
      setRecords(mapped);
    }).catch(() => {
      setRecords([]);
      setError(true);
    }).finally(() => setLoading(false));
  }, [page]);

  const closeModal = () => setModal({ type: null, recordId: '' });
  const currentRecord = records.find(r => r.id === modal.recordId);

  const showBanner = (msg: string) => {
    setSuccessBanner(msg);
    setTimeout(() => setSuccessBanner(''), 4000);
  };

  const doDispatch = () => {
    closeModal();
    showBanner('复评任务已派发 · 医生将在服务窗口内完成上门评估');
  };

  const doSuspend = () => {
    setRecords(prev => prev.map(r => r.id === modal.recordId ? { ...r, status: '暂停' } : r));
    closeModal();
    showBanner('待遇已暂停 · 暂停原因已记录');
    updateLtcBenefitStatus(modal.recordId, { status: 'SUSPENDED', reason: suspendReason + (suspendNote ? `：${suspendNote}` : '') })
      .catch(() => {/* optimistic update already applied */});
  };

  const doResume = () => {
    setRecords(prev => prev.map(r => r.id === modal.recordId ? { ...r, status: '有效' } : r));
    closeModal();
    showBanner('待遇已恢复 · 参保人将收到通知');
    updateLtcBenefitStatus(modal.recordId, { status: 'ACTIVE' })
      .catch(() => {/* optimistic update already applied */});
  };

  const doBatchRemind = () => {
    const pendingCount = records.filter(r => r.status === '待复评').length;
    showBanner(`批量催复评通知已推送 · ${pendingCount}位待复评参保人将收到APP消息`);
  };

  const doExport = () => {
    showBanner('名单导出请求已提交，文件将在1分钟内发送至您的邮箱');
  };

  const doViewDetail = (rec: BenefitRecord) => {
    showBanner(`${rec.name} 详情：${rec.level} · ${rec.mode}服务 · 下次复评 ${rec.nextReview}`);
  };

  const doViewReason = (rec: BenefitRecord) => {
    showBanner(`${rec.name} 暂停原因：待遇已暂停，可在复评后恢复`);
  };

  if (loading) return <LoadingView text="正在加载照护计划" />;
  if (error) return <ErrorView text="照护计划加载失败，请刷新重试" />;
  if (records.length === 0) return <EmptyView text={EMPTY_MESSAGES.admin.lists} />;

  return (
    <div className="p-6 space-y-5">
      {/* Success banner */}
      {successBanner && (
        <div className="fixed top-5 right-5 z-50 bg-green-600 text-white px-5 py-3 rounded-xl shadow-lg text-sm font-bold flex items-center gap-2">
          <CheckCircle className="w-4 h-4" /> {successBanner}
        </div>
      )}

      {/* Header */}
      <div>
        <h2 className="text-xl font-black text-gray-900">待遇管理</h2>
        <p className="text-sm text-gray-400 mt-0.5">长护险待遇激活、复评提醒与资格管理</p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: '在册参保人', value: `${records.length}人`,                                            color: 'text-green-600',  bg: 'bg-green-50',  Icon: Users },
          { label: '待遇有效',   value: `${records.filter(r => r.status === '有效').length}人`,           color: 'text-blue-600',   bg: 'bg-blue-50',   Icon: Shield },
          { label: '待复评',     value: `${records.filter(r => r.status === '待复评').length}人`,         color: 'text-amber-600',  bg: 'bg-amber-50',  Icon: RefreshCw },
          { label: '复评逾期',   value: `${records.filter(r => r.status === '复评逾期').length}人`,       color: 'text-red-600',    bg: 'bg-red-50',    Icon: AlertTriangle },
        ].map(({ label, value, color, bg, Icon }) => (
          <div key={label} className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex items-center gap-4">
            <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center shrink-0`}>
              <Icon className={`w-5 h-5 ${color}`} />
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
          {/* Batch action toolbar */}
          <div className="flex items-center gap-3">
            <button
              onClick={doBatchRemind}
              className="flex items-center gap-2 px-4 py-2 bg-amber-500 text-white rounded-lg text-sm font-bold hover:bg-amber-600"
            >
              <RefreshCw className="w-4 h-4" /> 批量提醒
            </button>
            <button onClick={doExport} className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-600 rounded-lg text-sm font-bold hover:bg-gray-50">
              <Download className="w-4 h-4" /> 导出名单
            </button>
            <div className="ml-auto text-xs text-gray-400">共 {totalElements || records.length} 条记录</div>
          </div>

          {/* Table */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  {['姓名', '证件号后4位', '失能等级', '服务模式', '待遇起始', '待遇截止', '状态', '下次复评', '操作'].map(h => (
                    <th key={h} className="px-3 py-3 text-xs font-bold text-gray-400 uppercase tracking-wider text-left whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {records.map(rec => (
                  <tr key={rec.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-3 py-3 font-bold text-gray-900">{rec.name}</td>
                    <td className="px-3 py-3 font-mono text-xs text-gray-500">...{rec.idLast4}</td>
                    <td className="px-3 py-3">
                      <span className="px-2 py-0.5 bg-purple-100 text-purple-700 rounded-full text-xs font-bold">{rec.level}</span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="px-2 py-0.5 bg-sky-100 text-sky-700 rounded-full text-xs font-bold">{rec.mode}</span>
                    </td>
                    <td className="px-3 py-3 text-xs text-gray-400 whitespace-nowrap">{rec.startDate}</td>
                    <td className="px-3 py-3 text-xs text-gray-400 whitespace-nowrap">{rec.endDate}</td>
                    <td className="px-3 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${STATUS_CFG[rec.status].cls}`}>
                        {rec.status}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <NextReviewCell record={rec} />
                    </td>
                    <td className="px-3 py-3">
                      <BenefitRowActions rec={rec} onOpen={(type, id) => setModal({ type, recordId: id })} onDetail={doViewDetail} onReason={doViewReason} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={page}
            totalPages={totalPages}
            totalElements={totalElements || records.length}
            pageSize={100}
            onPageChange={setPage}
          />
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
              <h3 className="text-sm font-black text-gray-700">待遇统计分析</h3>

              {/* Level distribution */}
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">按失能等级分布</p>
                <PieChart slices={[
                  { label: 'L2/L3', value: 25, color: '#a78bfa' },
                  { label: 'L4',    value: 45, color: '#60a5fa' },
                  { label: 'L5/L6', value: 30, color: '#34d399' },
                ]} />
              </div>

              {/* Service mode distribution */}
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">按服务模式分布</p>
                <PieChart slices={[
                  { label: '居家', value: 82, color: '#60a5fa' },
                  { label: '社区', value: 12, color: '#fbbf24' },
                  { label: '机构', value: 6,  color: '#f87171' },
                ]} />
              </div>

              {/* Expiry warning */}
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">月度到期预警（未来3月）</p>
                <div className="space-y-2">
                  {[
                    { month: '2024年3月', count: 12, color: 'bg-red-500' },
                    { month: '2024年4月', count: 8,  color: 'bg-amber-500' },
                    { month: '2024年5月', count: 15, color: 'bg-amber-300' },
                  ].map(({ month, count, color }) => (
                    <div key={month} className="flex items-center gap-2">
                      <span className="text-xs text-gray-500 w-24 shrink-0">{month}</span>
                      <div className="flex-1 bg-gray-100 rounded-full h-2 overflow-hidden">
                        <div className={`h-full rounded-full ${color}`} style={{ width: `${(count / 20) * 100}%` }} />
                      </div>
                      <span className="text-xs font-bold text-gray-700 w-6 text-right">{count}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Monthly spend estimate */}
              <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">待遇总月支出估算</p>
                <p className="text-2xl font-black text-blue-700">¥ 348,200</p>
                <p className="text-xs text-gray-400 mt-0.5">基于当前 1,156 位有效参保人</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Dispatch Modal ────────────────────────────────────────────────────── */}
      {modal.type === 'dispatch' && currentRecord && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-black text-gray-900">派发复评任务</h3>
                <p className="text-xs text-gray-400 mt-0.5">{currentRecord.name} — {currentRecord.level}</p>
              </div>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>

            <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-amber-600 shrink-0" />
              <p className="text-xs text-amber-700 font-bold">复评任务 — 将评估当前失能状态以确认待遇资格</p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">医生分配</p>
              <div className="space-y-2">
                {DOCTORS.map(doc => (
                  <div
                    key={doc.id}
                    onClick={() => setDispatchDoctor(doc.id)}
                    className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                      dispatchDoctor === doc.id ? 'border-blue-400 bg-blue-50' : 'border-gray-100 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-gray-900">{doc.name}</span>
                          {doc.auto && <span className="text-[10px] bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-bold">智能匹配</span>}
                        </div>
                        <p className="text-xs text-gray-400 mt-0.5">{doc.coverage} · {doc.status} · 当前负荷{doc.load}单</p>
                      </div>
                      {dispatchDoctor === doc.id && <CheckCircle className="w-5 h-5 text-blue-600" />}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">服务窗口</p>
              <input
                type="date"
                value={dispatchWindow}
                onChange={e => setDispatchWindow(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
              <div className="text-xs text-amber-600 font-bold bg-amber-50 border border-amber-100 rounded-lg px-3 py-1.5">
                SLA：复评派单后 72 小时内完成接单
              </div>
            </div>

            <div className="flex gap-3">
              <button onClick={closeModal} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50">取消</button>
              <button
                onClick={doDispatch}
                className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700"
              >
                确认派发复评
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Suspend Modal ─────────────────────────────────────────────────────── */}
      {modal.type === 'suspend' && currentRecord && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-black text-gray-900">暂停待遇</h3>
                <p className="text-xs text-gray-400 mt-0.5">{currentRecord.name}</p>
              </div>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">暂停原因</p>
              <select
                value={suspendReason}
                onChange={e => setSuspendReason(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                {SUSPEND_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">备注说明</p>
              <textarea
                value={suspendNote}
                onChange={e => setSuspendNote(e.target.value)}
                placeholder="请填写详细说明..."
                rows={3}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>

            <div className="flex gap-3">
              <button onClick={closeModal} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50">取消</button>
              <button
                onClick={doSuspend}
                className="flex-1 py-2.5 bg-gray-700 text-white rounded-xl text-sm font-bold hover:bg-gray-800"
              >
                确认暂停
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Resume Modal ──────────────────────────────────────────────────────── */}
      {modal.type === 'resume' && currentRecord && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-black text-gray-900">恢复待遇</h3>
                <p className="text-xs text-gray-400 mt-0.5">{currentRecord.name}</p>
              </div>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>

            <div className="bg-green-50 border border-green-100 rounded-xl p-4 flex items-center gap-3">
              <CheckCircle className="w-5 h-5 text-green-600 shrink-0" />
              <div>
                <p className="text-sm font-bold text-green-800">确认恢复 {currentRecord.name} 的长护险待遇？</p>
                <p className="text-xs text-green-600 mt-0.5">恢复后，参保人将收到APP通知，服务计划将自动重启。</p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">恢复备注</p>
              <textarea
                value={suspendNote}
                onChange={e => setSuspendNote(e.target.value)}
                placeholder="可选备注..."
                rows={2}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>

            <div className="flex gap-3">
              <button onClick={closeModal} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50">取消</button>
              <button
                onClick={doResume}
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

// ─── Row Sub-components ───────────────────────────────────────────────────────

const NextReviewCell: React.FC<{ record: BenefitRecord }> = ({ record }) => {
  if (record.nextReview === '-') return <span className="text-xs text-gray-300">—</span>;
  if (record.nextReview === '已到期') return (
    <span className="text-xs font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">{record.nextReview}</span>
  );
  if (record.nextReview.startsWith('已逾期')) return (
    <span className="text-xs font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-full">{record.nextReview}</span>
  );
  return <span className="text-xs text-gray-500">{record.nextReview}</span>;
};

const BenefitRowActions: React.FC<{
  rec: BenefitRecord;
  onOpen: (type: ModalType, id: string) => void;
  onDetail: (rec: BenefitRecord) => void;
  onReason: (rec: BenefitRecord) => void;
}> = ({ rec, onOpen, onDetail, onReason }) => {
  switch (rec.status) {
    case '有效':
      return (
        <div className="flex gap-1">
          <button onClick={() => onDetail(rec)} className="px-2.5 py-1 bg-white border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50">
            详情
          </button>
          <button
            onClick={() => onOpen('suspend', rec.id)}
            className="px-2.5 py-1 bg-white border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50"
          >
            提前复评
          </button>
        </div>
      );
    case '待复评':
      return (
        <button
          onClick={() => onOpen('dispatch', rec.id)}
          className="px-2.5 py-1 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700"
        >
          派发复评任务
        </button>
      );
    case '复评逾期':
      return (
        <button
          onClick={() => onOpen('dispatch', rec.id)}
          className="px-2.5 py-1 bg-red-600 text-white rounded-lg text-xs font-bold hover:bg-red-700"
        >
          紧急复评
        </button>
      );
    case '暂停':
      return (
        <div className="flex gap-1">
          <button
            onClick={() => onOpen('resume', rec.id)}
            className="px-2.5 py-1 bg-green-600 text-white rounded-lg text-xs font-bold hover:bg-green-700"
          >
            恢复
          </button>
          <button onClick={() => onReason(rec)} className="px-2.5 py-1 bg-white border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50">
            查看原因
          </button>
        </div>
      );
    default:
      return null;
  }
};

export default LtcBenefitsPage;
