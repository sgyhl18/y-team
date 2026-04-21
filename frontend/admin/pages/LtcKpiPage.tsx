import React, { useState, useEffect } from 'react';
import {
  TrendingUp, DollarSign, X, ChevronDown, ChevronUp,
  CheckCircle, XCircle, Clock, Download, AlertTriangle
} from 'lucide-react';
import { getLtcKpiPage } from '../api';
import Pagination from '../components/Pagination';

// ─── Types ────────────────────────────────────────────────────────────────────

type Month = 'Jan' | 'Feb' | 'Mar';
type SettleStatus = 'PASS' | 'REVIEW' | 'REJECT' | '申诉中';
type AppealStatus = '待处理' | '处理中' | '已完成';

interface Caregiver {
  id: string;
  name: string;
  role: 'CARE' | 'NURSE';
  completedOrders: number;
  punctualityRate: string;
  evidencePassRate: string;
  reviewRate: string;
  qualityScore: number;
  complaints: number;
  kpiTotal: number;
  monthlyPayout: number;
}

interface KpiDeduction {
  date: string;
  description: string;
  orderId: string;
  points: number;
}

interface SettlementItem {
  orderId: string;
  caregiver: string;
  client: string;
  serviceDate: string;
  amount: number;
  status: SettleStatus;
  note?: string;
}

interface Appeal {
  id: string;
  caregiver: string;
  orderId: string;
  content: string;
  amount: number;
  status: AppealStatus;
}

// ─── Mock Data ────────────────────────────────────────────────────────────────

const CAREGIVERS: Caregiver[] = [
  { id: 'c1', name: '陈慧敏', role: 'CARE', completedOrders: 42, punctualityRate: '97.6%', evidencePassRate: '95.2%', reviewRate: '4.8%', qualityScore: 96, complaints: 0, kpiTotal: 92, monthlyPayout: 3780 },
  { id: 'c2', name: '王小燕', role: 'CARE', completedOrders: 38, punctualityRate: '94.7%', evidencePassRate: '92.1%', reviewRate: '7.9%', qualityScore: 89, complaints: 1, kpiTotal: 85, monthlyPayout: 3230 },
  { id: 'c3', name: '张晓梅', role: 'CARE', completedOrders: 35, punctualityRate: '93.1%', evidencePassRate: '94.3%', reviewRate: '2.9%', qualityScore: 91, complaints: 0, kpiTotal: 88, monthlyPayout: 3150 },
  { id: 'c4', name: '刘芳', role: 'CARE', completedOrders: 28, punctualityRate: '89.3%', evidencePassRate: '86.4%', reviewRate: '10.7%', qualityScore: 82, complaints: 1, kpiTotal: 78, monthlyPayout: 2380 },
  { id: 'c5', name: '刘晓燕', role: 'NURSE', completedOrders: 31, punctualityRate: '96.8%', evidencePassRate: '98.1%', reviewRate: '1.9%', qualityScore: 95, complaints: 0, kpiTotal: 93, monthlyPayout: 3410 },
];

const KPI_DEDUCTIONS: Record<string, KpiDeduction[]> = {
  c1: [
    { date: '2024-03-01', description: '迟到12分钟', orderId: 'ORD-20240301-003', points: -5 },
    { date: '2024-02-28', description: '证据REVIEW触发', orderId: 'ORD-20240228-088', points: -10 },
    { date: '2024-03-02', description: '红色风险完成无异常奖励', orderId: 'ORD-20240302-015', points: +5 },
  ],
  c2: [
    { date: '2024-03-04', description: '证据REVIEW触发', orderId: 'ORD-20240301-010', points: -10 },
    { date: '2024-03-01', description: '客户投诉一次', orderId: 'ORD-20240301-007', points: -15 },
    { date: '2024-03-02', description: '准时完成奖励', orderId: 'ORD-20240302-008', points: +3 },
  ],
  c3: [
    { date: '2024-02-28', description: '证据REVIEW触发', orderId: 'ORD-20240228-091', points: -10 },
    { date: '2024-03-03', description: '准时完成奖励', orderId: 'ORD-20240303-009', points: +3 },
  ],
  c4: [
    { date: '2024-02-28', description: '拒绝接单', orderId: 'ORD-20240228-090', points: -20 },
    { date: '2024-02-28', description: '证据REVIEW触发', orderId: 'ORD-20240228-092', points: -10 },
    { date: '2024-02-28', description: '证据REJECT — GPS异常', orderId: 'ORD-20240228-093', points: -15 },
    { date: '2024-03-01', description: '客户投诉一次', orderId: 'ORD-20240301-012', points: -15 },
  ],
  c5: [
    { date: '2024-03-03', description: '连续7天无REVIEW奖励', orderId: 'ORD-20240303-013', points: +8 },
    { date: '2024-03-02', description: '护士资质附加奖励', orderId: 'ORD-20240302-014', points: +5 },
  ],
};

const SETTLEMENT_ITEMS: SettlementItem[] = [
  { orderId: 'ORD-20240301-001', caregiver: '陈慧敏', client: '王建国', serviceDate: '03/04', amount: 89, status: 'PASS' },
  { orderId: 'ORD-20240301-002', caregiver: '王小燕', client: '李秀英', serviceDate: '03/04', amount: 89, status: 'PASS' },
  { orderId: 'ORD-20240301-003', caregiver: '张晓梅', client: '张德明', serviceDate: '03/04', amount: 45, status: 'PASS' },
  { orderId: 'ORD-20240228-088', caregiver: '陈慧敏', client: '王建国', serviceDate: '03/03', amount: 89, status: 'REVIEW', note: 'GPS精度超标+音频时长不足' },
  { orderId: 'ORD-20240301-010', caregiver: '王小燕', client: '李秀英', serviceDate: '03/04', amount: 89, status: 'REVIEW', note: '图片重复性检测触发' },
  { orderId: 'ORD-20240228-091', caregiver: '张晓梅', client: '周丽华', serviceDate: '03/03', amount: 67, status: 'REVIEW', note: '实际服务时长低于最低要求' },
  { orderId: 'ORD-20240228-093', caregiver: '刘芳', client: '刘明珠', serviceDate: '03/02', amount: 89, status: 'REJECT', note: '到达位置偏差超过100m' },
  { orderId: 'ORD-20240228-095', caregiver: '王小燕', client: '李秀英', serviceDate: '03/01', amount: 89, status: 'REJECT', note: '音频静音检测异常' },
  { orderId: 'ORD-20240228-088', caregiver: '陈慧敏', client: '王建国', serviceDate: '03/03', amount: 89, status: '申诉中', note: '照护师申诉GPS室内偏差' },
  { orderId: 'ORD-20240228-093', caregiver: '刘芳', client: '刘明珠', serviceDate: '03/02', amount: 89, status: '申诉中', note: '手机定位问题申诉中' },
];

const APPEALS: Appeal[] = [
  { id: 'APL-001', caregiver: '陈慧敏', orderId: 'ORD-20240228-088', content: 'GPS信号在室内建筑中确实偏差，实际有服务', amount: 89, status: '待处理' },
  { id: 'APL-002', caregiver: '刘芳', orderId: 'ORD-20240228-093', content: '手机定位问题，可提供家属联系人证明', amount: 89, status: '处理中' },
];

// ─── Config ───────────────────────────────────────────────────────────────────

const SETTLE_CFG: Record<SettleStatus, { cls: string; label: string }> = {
  PASS:   { cls: 'bg-green-100 text-green-700', label: 'PASS' },
  REVIEW: { cls: 'bg-orange-100 text-orange-700', label: 'REVIEW' },
  REJECT: { cls: 'bg-red-100 text-red-700', label: 'REJECT' },
  '申诉中': { cls: 'bg-purple-100 text-purple-700', label: '申诉中' },
};

const APPEAL_STATUS_CFG: Record<AppealStatus, { cls: string }> = {
  '待处理': { cls: 'bg-amber-100 text-amber-700' },
  '处理中': { cls: 'bg-blue-100 text-blue-700' },
  '已完成': { cls: 'bg-green-100 text-green-700' },
};

// ─── Appeal Modal ─────────────────────────────────────────────────────────────

const AppealModal: React.FC<{
  appeal: Appeal;
  onClose: () => void;
  onResolve: (id: string, support: boolean) => void;
}> = ({ appeal, onClose, onResolve }) => {
  const [done, setDone] = useState(false);
  const [supported, setSupported] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const handleSupport = () => { setSupported(true); setDone(true); onResolve(appeal.id, true); };
  const handleReject = () => {
    if (!rejectReason) return;
    setDone(true);
    onResolve(appeal.id, false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
          <h3 className="font-black text-gray-900">申诉处理 — {appeal.id}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {done ? (
          <div className="p-8 text-center space-y-4">
            {supported ? (
              <>
                <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle className="w-7 h-7 text-green-600" />
                </div>
                <p className="text-lg font-black text-gray-900">申诉支持 — 结算已释放</p>
                <p className="text-2xl font-black text-green-600">¥{appeal.amount}.00</p>
              </>
            ) : (
              <>
                <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center mx-auto">
                  <XCircle className="w-7 h-7 text-red-600" />
                </div>
                <p className="text-lg font-black text-gray-900">申诉驳回</p>
                <p className="text-sm text-gray-500">{rejectReason}</p>
              </>
            )}
            <button onClick={onClose} className="px-6 py-2.5 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700">关闭</button>
          </div>
        ) : (
          <div className="p-6 space-y-5">
            {/* Order info */}
            <div className="bg-gray-50 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500">照护师</span>
                <span className="font-bold text-gray-800">{appeal.caregiver}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500">相关订单</span>
                <span className="font-mono text-blue-600 font-bold">{appeal.orderId}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500">申诉金额</span>
                <span className="font-bold text-gray-800">¥{appeal.amount}.00</span>
              </div>
            </div>

            {/* Appeal content */}
            <div>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">申诉内容</p>
              <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
                <p className="text-sm text-blue-900">"{appeal.content}"</p>
              </div>
            </div>

            {/* Evidence placeholder */}
            <div>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">原始证据</p>
              <div className="grid grid-cols-3 gap-2">
                {['GPS截图', '服务照片', '家属证明'].map(e => (
                  <div key={e} className="h-16 bg-gray-100 rounded-lg flex items-center justify-center">
                    <span className="text-[10px] text-gray-400">{e}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Reject reason input */}
            <div>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">驳回原因（驳回时必填）</p>
              <textarea
                value={rejectReason}
                onChange={e => setRejectReason(e.target.value)}
                rows={2}
                placeholder="如需驳回请填写原因..."
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>

            {/* Action buttons */}
            <div className="flex gap-3">
              <button
                onClick={handleReject}
                disabled={!rejectReason}
                className="flex-1 py-2.5 border-2 border-red-200 text-red-600 rounded-xl text-sm font-bold hover:bg-red-50 disabled:opacity-40 transition-colors"
              >
                驳回申诉
              </button>
              <button
                onClick={handleSupport}
                className="flex-1 py-2.5 bg-green-600 text-white rounded-xl text-sm font-bold hover:bg-green-700 transition-colors"
              >
                支持申诉（释放结算）
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────

const LtcKpiPage: React.FC = () => {
  const [selectedMonth, setSelectedMonth] = useState<Month>('Mar');
  const [expandedCg, setExpandedCg] = useState<string | null>(null);
  const [settleTab, setSettleTab] = useState<SettleStatus | 'ALL'>('ALL');
  const [appealTarget, setAppealTarget] = useState<Appeal | null>(null);
  const [appeals, setAppeals] = useState<Appeal[]>(APPEALS);
  const [caregivers, setCaregivers] = useState<Caregiver[]>(CAREGIVERS);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  useEffect(() => {
    setLoading(true);
    getLtcKpiPage({ period: selectedMonth, page, size: 100 }).then(result => {
      const items = result.content ?? [];
      const mapped: Caregiver[] = items.map(it => ({
        id: it.id,
        name: it.caregiverName,
        role: 'CARE' as const,
        completedOrders: it.serviceCount,
        punctualityRate: '—',
        evidencePassRate: '—',
        reviewRate: '—',
        qualityScore: it.score,
        complaints: 0,
        kpiTotal: it.score,
        monthlyPayout: it.payoutAmount,
      }));
      setCaregivers(mapped);
      setTotalPages(result.totalPages ?? 0);
      setTotalElements(result.totalElements ?? 0);
    }).catch(() => { /* keep CAREGIVERS */ }).finally(() => setLoading(false));
  }, [page, selectedMonth]);

  const handleResolveAppeal = (id: string, support: boolean) => {
    setAppeals(prev => prev.map(a =>
      a.id !== id ? a : { ...a, status: '已完成' as AppealStatus }
    ));
    setAppealTarget(null);
  };

  const filteredSettlement = settleTab === 'ALL'
    ? SETTLEMENT_ITEMS
    : SETTLEMENT_ITEMS.filter(s => s.status === settleTab);

  const passCnt   = SETTLEMENT_ITEMS.filter(s => s.status === 'PASS').length;
  const reviewCnt = SETTLEMENT_ITEMS.filter(s => s.status === 'REVIEW').length;
  const rejectCnt = SETTLEMENT_ITEMS.filter(s => s.status === 'REJECT').length;
  const appealCnt = SETTLEMENT_ITEMS.filter(s => s.status === '申诉中').length;

  const kpiColorClass = (score: number) =>
    score >= 90 ? 'text-green-600' : score >= 80 ? 'text-amber-600' : 'text-red-600';

  if (loading) return <div className="p-8 text-center text-gray-400">加载中...</div>;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-gray-900">绩效与结算</h2>
          <p className="text-sm text-gray-400 mt-0.5">KPI得分追踪、结算批次管理与申诉处理</p>
        </div>
        {/* Month selector */}
        <div className="flex gap-1 bg-white border border-gray-200 rounded-lg p-1">
          {(['Jan', 'Feb', 'Mar'] as Month[]).map(m => (
            <button
              key={m}
              onClick={() => setSelectedMonth(m)}
              className={`px-4 py-1.5 rounded-md text-sm font-bold transition-all ${selectedMonth === m ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-100'}`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Section 1: Personnel KPI Dashboard */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h3 className="text-sm font-black text-gray-900">人员绩效仪表板</h3>
          <p className="text-xs text-gray-400 mt-0.5">点击行查看扣分明细 · 总计 {totalElements} 人</p>
        </div>
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50">
              {['照护师', '完成单数', '准时率', '证据通过率', 'REVIEW占比', '质控得分', '客诉次数', 'KPI总分', '本月预结算'].map(h => (
                <th key={h} className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">{h}</th>
              ))}
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {caregivers.map(cg => {
              const isExpanded = expandedCg === cg.id;
              const deductions = KPI_DEDUCTIONS[cg.id] || [];
              return (
                <React.Fragment key={cg.id}>
                  <tr
                    className="hover:bg-gray-50 cursor-pointer transition-colors"
                    onClick={() => setExpandedCg(isExpanded ? null : cg.id)}
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-gray-900">{cg.name}</span>
                        {cg.role === 'NURSE' && (
                          <span className="text-[10px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded font-bold">护士</span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-sm text-gray-700">{cg.completedOrders}单</td>
                    <td className="px-5 py-3.5 text-sm text-gray-700">{cg.punctualityRate}</td>
                    <td className="px-5 py-3.5 text-sm text-gray-700">{cg.evidencePassRate}</td>
                    <td className="px-5 py-3.5">
                      <span className={`text-sm font-bold ${parseFloat(cg.reviewRate) >= 8 ? 'text-red-600' : parseFloat(cg.reviewRate) >= 5 ? 'text-amber-600' : 'text-green-600'}`}>
                        {cg.reviewRate}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`text-sm font-black ${kpiColorClass(cg.qualityScore)}`}>{cg.qualityScore}分</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`text-sm font-bold ${cg.complaints > 0 ? 'text-red-600' : 'text-gray-500'}`}>{cg.complaints}次</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 max-w-[60px] h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${kpiColorClass(cg.kpiTotal).replace('text-', 'bg-')}`}
                            style={{ width: `${cg.kpiTotal}%` }}
                          />
                        </div>
                        <span className={`text-sm font-black ${kpiColorClass(cg.kpiTotal)}`}>{cg.kpiTotal}分</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="text-sm font-black text-gray-900">¥{cg.monthlyPayout.toLocaleString()}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      {isExpanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                    </td>
                  </tr>

                  {/* Deduction breakdown */}
                  {isExpanded && (
                    <tr>
                      <td colSpan={10} className="px-5 pb-3 bg-gray-50">
                        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden mt-1">
                          <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-100">
                            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">KPI 扣加分明细 — {cg.name}</p>
                          </div>
                          <table className="w-full">
                            <thead>
                              <tr>
                                {['日期', '说明', '关联订单', '积分'].map(h => (
                                  <th key={h} className="text-xs font-bold text-gray-400 px-4 py-2 text-left">{h}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                              {deductions.map((d, i) => (
                                <tr key={i}>
                                  <td className="px-4 py-2 text-xs text-gray-500">{d.date}</td>
                                  <td className="px-4 py-2 text-xs text-gray-700">{d.description}</td>
                                  <td className="px-4 py-2">
                                    <span className="font-mono text-xs text-blue-600 font-bold cursor-pointer hover:underline">{d.orderId}</span>
                                  </td>
                                  <td className="px-4 py-2">
                                    <span className={`text-sm font-black ${d.points > 0 ? 'text-green-600' : 'text-red-600'}`}>
                                      {d.points > 0 ? '+' : ''}{d.points}分
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
        <Pagination
          page={page}
          totalPages={totalPages}
          totalElements={totalElements}
          onPageChange={setPage}
        />
      </div>

      {/* Section 2: Settlement Batch */}
      <div className="space-y-4">
        {/* Batch status card */}
        <div className="bg-white rounded-xl shadow-sm border-2 border-green-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-sm font-black text-gray-900">结算批次: 2024-03</span>
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-700">进行中 OPEN</span>
              </div>
              <p className="text-xs text-gray-400">当前结算周期数据</p>
            </div>
            <div className="flex gap-2">
              <button className="flex items-center gap-1.5 px-3 py-2 border border-gray-200 rounded-lg text-xs font-bold text-gray-600 hover:bg-gray-50">
                <Download className="w-3.5 h-3.5" /> 导出明细
              </button>
              <button className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700">
                关闭批次 → 生成结算单
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="bg-green-50 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="w-4 h-4 text-green-600" />
                <span className="text-xs font-bold text-green-700">已结算</span>
              </div>
              <p className="text-2xl font-black text-green-700">312单</p>
              <p className="text-sm font-bold text-green-600 mt-1">¥28,440</p>
            </div>
            <div className="bg-orange-50 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="w-4 h-4 text-orange-600" />
                <span className="text-xs font-bold text-orange-700">冻结中</span>
              </div>
              <p className="text-2xl font-black text-orange-700">12单</p>
              <p className="text-sm font-bold text-orange-600 mt-1">¥1,068</p>
            </div>
            <div className="bg-red-50 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <XCircle className="w-4 h-4 text-red-600" />
                <span className="text-xs font-bold text-red-700">已驳回</span>
              </div>
              <p className="text-2xl font-black text-red-700">8单</p>
              <p className="text-sm font-bold text-red-600 mt-1">¥712</p>
            </div>
          </div>
        </div>

        {/* Settlement items */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          {/* Filter tabs */}
          <div className="flex border-b border-gray-100">
            {([
              { key: 'ALL', label: '全部' },
              { key: 'PASS', label: `PASS(${passCnt})` },
              { key: 'REVIEW', label: `REVIEW(${reviewCnt})` },
              { key: 'REJECT', label: `REJECT(${rejectCnt})` },
              { key: '申诉中', label: `申诉中(${appealCnt})` },
            ] as { key: SettleStatus | 'ALL'; label: string }[]).map(t => (
              <button
                key={t.key}
                onClick={() => setSettleTab(t.key)}
                className={`flex-1 py-3 text-sm font-bold transition-colors border-b-2 ${settleTab === t.key ? 'text-blue-600 border-blue-600' : 'text-gray-500 border-transparent hover:text-gray-700'}`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <table className="w-full">
            <thead>
              <tr className="bg-gray-50">
                {['订单号', '照护师', '客户', '服务日期', '金额', '状态', '冻结原因/申诉'].map(h => (
                  <th key={h} className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">{h}</th>
                ))}
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredSettlement.slice(0, 8).map((item, i) => {
                const scfg = SETTLE_CFG[item.status];
                return (
                  <tr key={i} className="hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-3"><span className="font-mono text-xs text-blue-600 font-bold">{item.orderId}</span></td>
                    <td className="px-5 py-3 text-sm text-gray-700">{item.caregiver}</td>
                    <td className="px-5 py-3 text-sm text-gray-700">{item.client}</td>
                    <td className="px-5 py-3 text-xs text-gray-500">{item.serviceDate}</td>
                    <td className="px-5 py-3 text-sm font-black text-gray-900">¥{item.amount}.00</td>
                    <td className="px-5 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${scfg.cls}`}>{scfg.label}</span>
                    </td>
                    <td className="px-5 py-3 text-xs text-gray-500 max-w-[200px] truncate">{item.note || '—'}</td>
                    <td className="px-5 py-3">
                      {item.status === 'REVIEW' && (
                        <button className="px-2.5 py-1 text-[11px] font-bold text-orange-600 border border-orange-200 rounded-lg hover:bg-orange-50">释放</button>
                      )}
                      {item.status === 'REJECT' && (
                        <button className="px-2.5 py-1 text-[11px] font-bold text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50">申诉</button>
                      )}
                      {item.status === '申诉中' && (
                        <button className="px-2.5 py-1 text-[11px] font-bold text-purple-600 border border-purple-200 rounded-lg hover:bg-purple-50">处理申诉</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 3: Appeals queue */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-sm font-black text-gray-900">申诉队列</h3>
          <span className="text-xs text-gray-400">{appeals.filter(a => a.status !== '已完成').length} 件待处理</span>
        </div>
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50">
              {['申诉编号', '照护师', '相关订单', '申诉内容', '金额', '状态', '操作'].map(h => (
                <th key={h} className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {appeals.map(appeal => {
              const acfg = APPEAL_STATUS_CFG[appeal.status];
              return (
                <tr key={appeal.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-5 py-4"><span className="font-mono text-xs text-blue-600 font-bold">{appeal.id}</span></td>
                  <td className="px-5 py-4 text-sm font-bold text-gray-800">{appeal.caregiver}</td>
                  <td className="px-5 py-4"><span className="font-mono text-xs text-blue-600 font-bold">{appeal.orderId}</span></td>
                  <td className="px-5 py-4">
                    <p className="text-xs text-gray-700 max-w-xs">"{appeal.content}"</p>
                  </td>
                  <td className="px-5 py-4 text-sm font-black text-gray-900">¥{appeal.amount}.00</td>
                  <td className="px-5 py-4">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${acfg.cls}`}>{appeal.status}</span>
                  </td>
                  <td className="px-5 py-4">
                    {appeal.status !== '已完成' ? (
                      <button
                        onClick={() => setAppealTarget(appeal)}
                        className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white text-xs font-bold rounded-lg hover:bg-blue-700"
                      >
                        <AlertTriangle className="w-3 h-3" />
                        {appeal.status === '待处理' ? '处理' : '查看'}
                      </button>
                    ) : (
                      <span className="text-xs text-gray-400">已完结</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Appeal modal */}
      {appealTarget && (
        <AppealModal
          appeal={appealTarget}
          onClose={() => setAppealTarget(null)}
          onResolve={handleResolveAppeal}
        />
      )}
    </div>
  );
};

export default LtcKpiPage;
