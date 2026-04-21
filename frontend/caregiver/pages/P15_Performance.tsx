import React, { useState } from 'react';
import { PageId } from '../types';
import {
  ChevronLeft,
  Filter,
  TrendingUp,
  CheckCircle2,
  Clock,
  Camera,
  Star,
  AlertCircle,
  ChevronRight,
  RotateCcw,
  X,
  MessageSquare,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getCaregiverMe, type CaregiverMeResponse } from '../api';

interface P15Props {
  onNavigate: (page: PageId, params?: any) => void;
}

type ActiveTab = '收益' | '绩效';

const INCOME_ITEMS = [
  {
    id: 'i1',
    client: '王奶奶',
    service: '翻身拍背×3 / 进食照护×2',
    date: '2024-02-26',
    amount: '¥120',
    status: '已结算',
    statusCls: 'bg-emerald-50 text-emerald-600',
    reason: null,
  },
  {
    id: 'i2',
    client: '张大爷',
    service: '血糖监测×2 / 床上擦浴',
    date: '2024-02-25',
    amount: '¥95',
    status: '已结算',
    statusCls: 'bg-emerald-50 text-emerald-600',
    reason: null,
  },
  {
    id: 'i3',
    client: '李阿姨',
    service: '下肢康复训练 / 生活照料',
    date: '2024-02-24',
    amount: '¥110',
    status: '待结算',
    statusCls: 'bg-amber-50 text-amber-600',
    reason: null,
  },
  {
    id: 'i4',
    client: '王奶奶',
    service: '皮肤护理 / 口腔清洁×2',
    date: '2024-02-22',
    amount: '¥85',
    status: '审核中',
    statusCls: 'bg-blue-50 text-blue-600',
    reason: null,
  },
  {
    id: 'i5',
    client: '张大爷',
    service: '压疮换药 / 血压监测',
    date: '2024-02-20',
    amount: '¥75',
    status: '质控退回',
    statusCls: 'bg-red-50 text-red-600',
    reason: '照片证据不清晰，请重新上传',
  },
  {
    id: 'i6',
    client: '李阿姨',
    service: '康复训练评估',
    date: '2024-02-18',
    amount: '¥130',
    status: '已结算',
    statusCls: 'bg-emerald-50 text-emerald-600',
    reason: null,
  },
];

const colorMap: Record<string, { bg: string; text: string; bar: string; light: string; badge: string }> = {
  emerald: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-600',
    bar: 'bg-emerald-500',
    light: 'bg-emerald-100',
    badge: 'bg-emerald-50 text-emerald-600',
  },
  blue: {
    bg: 'bg-blue-50',
    text: 'text-blue-600',
    bar: 'bg-blue-500',
    light: 'bg-blue-100',
    badge: 'bg-blue-50 text-blue-600',
  },
  purple: {
    bg: 'bg-purple-50',
    text: 'text-purple-600',
    bar: 'bg-purple-500',
    light: 'bg-purple-100',
    badge: 'bg-purple-50 text-purple-600',
  },
  amber: {
    bg: 'bg-amber-50',
    text: 'text-amber-600',
    bar: 'bg-amber-400',
    light: 'bg-amber-100',
    badge: 'bg-amber-50 text-amber-600',
  },
};

const DEDUCTIONS = [
  {
    id: 'd1',
    date: '2024-03-03',
    reason: '迟到12分钟',
    orderId: 'ORD-20240301-003',
    points: -5,
    amount: -4.50,
  },
  {
    id: 'd2',
    date: '2024-02-28',
    reason: 'GPS偏差超标（精度63m）',
    orderId: 'ORD-20240228-088',
    points: -10,
    amount: -9.00,
  },
];

const APPEAL_REASON_OPTIONS = [
  'GPS信号在室内建筑中确实偏差，实际有服务',
  '手机定位异常，可提供家属联系证明',
  '系统错误导致证据未上传',
  '其他原因',
];

interface AppealTarget {
  id: string;
  date: string;
  reason: string;
  orderId: string;
  points: number;
  amount: number;
}

interface AppealRecord {
  id: string;
  orderId: string;
  summary: string;
  status: '处理中' | '已通过' | '已驳回';
  submittedAgo: string;
}

const INITIAL_APPEAL_RECORDS: AppealRecord[] = [
  {
    id: 'APL-001',
    orderId: 'ORD-20240228-088',
    summary: 'GPS偏差申诉',
    status: '处理中',
    submittedAgo: '3天前',
  },
];

const REVIEWS = [
  {
    rating: 5,
    text: '陈护士非常耐心，王奶奶很喜欢她',
    author: '王小明',
    relation: '儿子',
    date: '2月26日',
  },
  {
    rating: 5,
    text: '服务很专业，下次还要预约',
    author: '张丽',
    relation: '女儿',
    date: '2月25日',
  },
];

const P15_Performance: React.FC<P15Props> = ({ onNavigate }) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('收益');
  const [appealTarget, setAppealTarget] = useState<AppealTarget | null>(null);
  const [appealText, setAppealText] = useState('');
  const [appealReasonIdx, setAppealReasonIdx] = useState<number | null>(null);
  const [appealContact, setAppealContact] = useState('');
  const [appealedIds, setAppealedIds] = useState<Set<string>>(new Set(['d2'])); // d2 already appealed (maps to APL-001)
  const [appealRecords, setAppealRecords] = useState<AppealRecord[]>(INITIAL_APPEAL_RECORDS);
  const [showToast, setShowToast] = useState(false);
  const [meData, setMeData] = React.useState<CaregiverMeResponse | null>(null);

  React.useEffect(() => {
    getCaregiverMe()
      .then(setMeData)
      .catch(() => {
        console.warn('[HYBRID fallback] P15 Performance using hardcoded values');
      });
  }, []);

  const overallScore = meData?.performanceKpi.overallScore ?? 94;
  const overallGrade = meData?.performanceKpi.grade ?? 'A级·优秀';
  const overallPercentile = meData?.performanceKpi.percentile ?? 87;
  const kpiDimensions = [
    {
      label: '服务完成率',
      value: meData?.performanceKpi.serviceCompletionRate ?? 96,
      unit: '%',
      target: 90,
      score: meData?.performanceKpi.serviceCompletionRate ?? 96,
      color: 'emerald',
      icon: <CheckCircle2 className="w-4 h-4" />,
      desc: `已完成 ${meData?.summaryKpi.completedOrders ?? 18} 单服务`,
    },
    {
      label: '准时到场率',
      value: meData?.performanceKpi.onTimeArrivalRate ?? 94,
      unit: '%',
      target: 85,
      score: meData?.performanceKpi.onTimeArrivalRate ?? 94,
      color: 'blue',
      icon: <Clock className="w-4 h-4" />,
      desc: '基于签到 / 签退时间自动计算',
    },
    {
      label: '证据完整率',
      value: meData?.performanceKpi.evidenceCompletionRate ?? 91,
      unit: '%',
      target: 80,
      score: meData?.performanceKpi.evidenceCompletionRate ?? 91,
      color: 'purple',
      icon: <Camera className="w-4 h-4" />,
      desc: '照片、定位、音频证据完整度',
    },
    {
      label: '客户评价分',
      value: meData?.performanceKpi.customerRating ?? 4.8,
      unit: '/5',
      target: 4.5,
      score: ((meData?.performanceKpi.customerRating ?? 4.8) / 5) * 100,
      color: 'amber',
      icon: <Star className="w-4 h-4" />,
      desc: '来自服务评价均分',
    },
  ];

  const handleAppealSubmit = () => {
    if (!appealTarget) return;
    const newRecord: AppealRecord = {
      id: `APL-00${appealRecords.length + 1}`,
      orderId: appealTarget.orderId,
      summary: appealReasonIdx !== null ? APPEAL_REASON_OPTIONS[appealReasonIdx] : '其他原因',
      status: '处理中',
      submittedAgo: '刚刚',
    };
    setAppealRecords(prev => [newRecord, ...prev]);
    setAppealedIds(prev => new Set([...prev, appealTarget.id]));
    setAppealTarget(null);
    setAppealText('');
    setAppealReasonIdx(null);
    setAppealContact('');
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3500);
  };

  const statusColor: Record<AppealRecord['status'], string> = {
    '处理中': 'bg-amber-50 text-amber-600',
    '已通过': 'bg-emerald-50 text-emerald-600',
    '已驳回': 'bg-red-50 text-red-500',
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-8">
      {/* Header */}
      <div className="shrink-0 bg-white border-b border-slate-100 px-4 pt-12 pb-4">
        <div className="flex items-center gap-3 mb-4">
          <button
            onClick={() => onNavigate(PageId.ME_HOME)}
            className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-100 active:scale-95 transition-transform"
          >
            <ChevronLeft className="w-5 h-5 text-slate-600" />
          </button>
          <div className="flex-1">
            <h1 className="font-black text-slate-900 text-lg">收入与绩效</h1>
            <p className="text-[11px] text-slate-400">{`${meData?.profile.name ?? '陈慧敏'}·2024年2月`}</p>
          </div>
          <button className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-100 active:scale-95 transition-transform">
            <Filter className="w-4 h-4 text-slate-500" />
          </button>
        </div>

        {/* Month Selector */}
        <div className="flex items-center gap-2 mb-4">
          <button className="flex items-center gap-1.5 bg-slate-100 px-3 py-1.5 rounded-full">
            <span className="text-xs font-bold text-slate-700">2024年2月</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          </button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          <div className="bg-emerald-600 rounded-2xl p-4 shadow-lg shadow-emerald-100">
            <p className="text-emerald-100 text-[11px] font-medium">已结算</p>
            <p className="text-white font-black text-2xl mt-1">{`¥${(meData?.performanceKpi.settledAmount ?? 1680).toLocaleString()}`}</p>
            <p className="text-emerald-200 text-[10px] mt-1">{`${meData?.performanceKpi.settledCount ?? 10}笔服务`}</p>
          </div>
          <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm">
            <p className="text-slate-400 text-[11px] font-medium">待结算 / 审核</p>
            <p className="text-amber-500 font-black text-2xl mt-1">{`¥${(meData?.performanceKpi.pendingAmount ?? 770).toLocaleString()}`}</p>
            <p className="text-slate-400 text-[10px] mt-1">{`${meData?.performanceKpi.pendingCount ?? 8}笔待确认`}</p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="bg-slate-100 rounded-xl p-1 flex gap-1">
          {(['收益', '绩效'] as ActiveTab[]).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
                activeTab === tab
                  ? 'bg-white text-slate-800 shadow-sm'
                  : 'text-slate-400'
              }`}
            >
              {tab === '收益' ? '收益明细' : '绩效指标'}
            </button>
          ))}
        </div>
      </div>

      {/* Toast */}
      <AnimatePresence>
        {showToast && (
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-2xl shadow-xl whitespace-nowrap"
          >
            申诉已提交，预计3个工作日内处理
          </motion.div>
        )}
      </AnimatePresence>

      {/* Appeal Modal */}
      <AnimatePresence>
        {appealTarget && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 z-40"
              onClick={() => setAppealTarget(null)}
            />
            <motion.div
              initial={{ opacity: 0, y: 60, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 60, scale: 0.96 }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="fixed bottom-0 left-0 right-0 z-50 bg-white rounded-t-3xl p-5 pb-10 shadow-2xl max-h-[85vh] overflow-y-auto"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-amber-500" />
                  <h2 className="font-black text-slate-800 text-base">服务申诉</h2>
                </div>
                <button
                  onClick={() => setAppealTarget(null)}
                  className="w-7 h-7 flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 active:scale-95 transition-all"
                >
                  <X className="w-4 h-4 text-slate-500" />
                </button>
              </div>

              {/* Order Info */}
              <div className="bg-slate-50 rounded-2xl p-3.5 mb-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">申诉订单</span>
                  <span className="text-[11px] font-bold text-slate-600">{appealTarget.orderId}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">扣分原因</span>
                  <span className="text-[11px] font-bold text-slate-700">{appealTarget.reason}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">扣分金额</span>
                  <span className="text-[11px] font-black text-red-500">-¥{Math.abs(appealTarget.amount).toFixed(2)}</span>
                </div>
              </div>

              {/* Appeal Text */}
              <div className="mb-4">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">
                  申诉说明
                </label>
                <textarea
                  value={appealText}
                  onChange={e => setAppealText(e.target.value)}
                  rows={4}
                  placeholder="请描述实际情况（建议100字以上）..."
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-700 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-400 resize-none"
                />
              </div>

              {/* Reason Options */}
              <div className="mb-4">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">
                  申诉类型
                </label>
                <div className="space-y-2">
                  {APPEAL_REASON_OPTIONS.map((opt, idx) => (
                    <button
                      key={idx}
                      onClick={() => setAppealReasonIdx(idx)}
                      className={`w-full flex items-center gap-2.5 text-left px-3 py-2.5 rounded-xl border transition-all ${
                        appealReasonIdx === idx
                          ? 'border-emerald-400 bg-emerald-50'
                          : 'border-slate-100 bg-white hover:border-slate-200'
                      }`}
                    >
                      <div className={`w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center transition-all ${
                        appealReasonIdx === idx ? 'border-emerald-500' : 'border-slate-300'
                      }`}>
                        {appealReasonIdx === idx && (
                          <div className="w-2 h-2 rounded-full bg-emerald-500" />
                        )}
                      </div>
                      <span className={`text-[11px] font-medium leading-snug ${
                        appealReasonIdx === idx ? 'text-emerald-700' : 'text-slate-600'
                      }`}>{opt}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Contact */}
              <div className="mb-5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">
                  附加联系方式
                </label>
                <input
                  type="text"
                  value={appealContact}
                  onChange={e => setAppealContact(e.target.value)}
                  placeholder="手机号或微信（可选）"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-700 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3">
                <button
                  onClick={() => setAppealTarget(null)}
                  className="flex-1 py-3 rounded-xl border border-slate-200 text-slate-500 font-bold text-sm hover:bg-slate-50 active:scale-95 transition-all"
                >
                  取消
                </button>
                <button
                  onClick={handleAppealSubmit}
                  disabled={!appealText.trim() || appealReasonIdx === null}
                  className="flex-1 py-3 rounded-xl bg-emerald-600 text-white font-bold text-sm disabled:opacity-40 disabled:cursor-not-allowed hover:bg-emerald-700 active:scale-95 transition-all flex items-center justify-center gap-1.5"
                >
                  提交申诉
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Tab Content */}
      <div className="flex-1 px-4 pt-4 space-y-4">
        <AnimatePresence mode="wait">
          {activeTab === '收益' && (
            <motion.div
              key="income"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              className="space-y-4"
            >
              {/* Income Breakdown */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">
                  收益构成
                </p>
                <div className="space-y-3">
                  {[
                    { label: '长护险基本服务费', detail: '每次×10次', amount: '¥1,200', color: 'text-emerald-600' },
                    { label: '随访工分收益', detail: '18单×各项工分', amount: '¥480', color: 'text-blue-600' },
                    { label: '待审核收益', detail: '8笔服务待确认', amount: '¥770', color: 'text-amber-500' },
                  ].map(item => (
                    <div key={item.label} className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-slate-700">{item.label}</p>
                        <p className="text-[10px] text-slate-400">{item.detail}</p>
                      </div>
                      <span className={`font-black text-base ${item.color}`}>{item.amount}</span>
                    </div>
                  ))}
                  <div className="h-px bg-slate-100 my-1" />
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black text-slate-900">合计（含待审）</span>
                    <span className="text-emerald-600 font-black text-lg">¥2,450</span>
                  </div>
                </div>
              </div>

              {/* Detail List */}
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                  明细列表
                </p>
                <div className="space-y-2">
                  {INCOME_ITEMS.map(item => (
                    <div
                      key={item.id}
                      className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${item.statusCls}`}
                        >
                          {item.status === '质控退回' ? (
                            <AlertCircle className="w-4 h-4" />
                          ) : item.status === '已结算' ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : (
                            <Clock className="w-4 h-4" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="text-sm font-bold text-slate-800">{item.client}</span>
                              <p className="text-[11px] text-slate-400 mt-0.5 truncate">{item.service}</p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-black text-slate-800 text-sm">{item.amount}</p>
                              <span
                                className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mt-0.5 ${item.statusCls}`}
                              >
                                {item.status}
                              </span>
                            </div>
                          </div>
                          <p className="text-[10px] text-slate-300 mt-1">{item.date}</p>
                          {item.reason && (
                            <div className="mt-2 bg-red-50 rounded-lg px-2.5 py-1.5 flex items-start justify-between gap-2">
                              <p className="text-[11px] text-red-500 flex-1">{item.reason}</p>
                              <button
                                onClick={() => setAppealTarget({
                                  id: item.id,
                                  date: item.date,
                                  reason: item.reason!,
                                  orderId: item.service,
                                  points: 0,
                                  amount: parseFloat(item.amount.replace('¥', '')),
                                })}
                                className="text-[11px] font-black text-red-600 shrink-0 active:scale-95 transition-transform"
                              >
                                申诉
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === '绩效' && (
            <motion.div
              key="kpi"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              className="space-y-4"
            >
              {/* KPI Overview */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">
                  综合绩效评分
                </p>
                <div className="flex items-center gap-5">
                  {/* Big Score */}
                  <div className="text-center shrink-0">
                    <p className="font-black text-slate-900 text-4xl leading-none">{overallScore}</p>
                    <p className="text-slate-400 text-xs mt-1">/ 100</p>
                    <span className="inline-block mt-2 bg-emerald-50 text-emerald-600 text-xs font-black px-3 py-1 rounded-full">
                      {overallGrade}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="flex-1">
                    <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${overallScore}%` }}
                        transition={{ duration: 0.8, ease: 'easeOut' }}
                        className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full"
                      />
                    </div>
                    <div className="flex justify-between mt-1.5">
                      <span className="text-[10px] text-slate-300">0</span>
                      <span className="text-[10px] text-slate-400 font-medium">目标≥85</span>
                      <span className="text-[10px] text-slate-300">100</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-2">
                      超越同期{' '}
                      <span className="font-black text-emerald-600">{overallPercentile}%</span>{' '}
                      的照护师
                    </p>
                  </div>
                </div>
              </div>

              {/* KPI Dimensions */}
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                  四维评估
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {kpiDimensions.map(dim => {
                    const cls = colorMap[dim.color];
                    const isAboveTarget =
                      dim.value >= dim.target;
                    return (
                      <div
                        key={dim.label}
                        className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4"
                      >
                        <div className={`w-8 h-8 ${cls.bg} rounded-xl flex items-center justify-center mb-2`}>
                          <span className={cls.text}>{dim.icon}</span>
                        </div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-tight mb-1">
                          {dim.label}
                        </p>
                        <p className={`text-xl font-black ${cls.text}`}>
                          {dim.value}
                          <span className="text-xs font-bold">{dim.unit}</span>
                        </p>
                        <div className="mt-2 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{
                              width: `${dim.unit === '/5' ? (dim.value / 5) * 100 : Math.min(dim.value, 100)}%`,
                            }}
                            transition={{ duration: 0.6, ease: 'easeOut' }}
                            className={`h-full ${cls.bar} rounded-full`}
                          />
                        </div>
                        <div className="flex items-center justify-between mt-1.5">
                          <span className="text-[10px] text-slate-300">目标≥{dim.target}{dim.unit}</span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                              isAboveTarget ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'
                            }`}
                          >
                            {isAboveTarget ? '达标' : '未达标'}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1">{dim.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Score Details Row */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">
                  得分明细
                </p>
                <div className="space-y-3">
                  {kpiDimensions.map(dim => {
                    const cls = colorMap[dim.color];
                    return (
                      <div key={dim.label} className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className={`${cls.text}`}>{dim.icon}</span>
                          <span className="text-sm text-slate-700 font-medium">{dim.label}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-400">
                            {dim.value}{dim.unit}
                          </span>
                          <span
                            className={`text-xs font-black px-2 py-0.5 rounded-full ${cls.badge}`}
                          >
                            {dim.score}分
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Deductions Section */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">
                  本月扣分明细
                </p>
                <div className="space-y-2">
                  {DEDUCTIONS.map(item => (
                    <div key={item.id} className="border border-slate-100 rounded-xl px-3 py-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] text-slate-400">{item.date}</span>
                            <span className="text-[11px] font-bold text-slate-700">{item.reason}</span>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-0.5">{item.orderId}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right">
                            <p className="text-[11px] font-black text-red-500">{item.points}分</p>
                            <p className="text-[10px] font-bold text-red-400">-¥{Math.abs(item.amount).toFixed(2)}</p>
                          </div>
                          {appealedIds.has(item.id) ? (
                            <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-lg cursor-not-allowed">
                              申诉中
                            </span>
                          ) : (
                            <button
                              onClick={() => setAppealTarget(item)}
                              className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-lg hover:bg-amber-100 active:scale-95 transition-all"
                            >
                              申诉
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="h-px bg-slate-100 my-2.5" />
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black text-slate-500">合计扣分</span>
                  <div className="flex items-center gap-3">
                    <span className="text-[11px] font-black text-red-500">
                      {DEDUCTIONS.reduce((s, d) => s + d.points, 0)}分
                    </span>
                    <span className="text-[11px] font-black text-red-400">
                      -¥{Math.abs(DEDUCTIONS.reduce((s, d) => s + d.amount, 0)).toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Appeal Records */}
              {appealRecords.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <MessageSquare className="w-3.5 h-3.5 text-amber-500" />
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      我的申诉记录
                    </p>
                  </div>
                  <div className="space-y-2">
                    {appealRecords.map(rec => (
                      <div key={rec.id} className="flex items-start justify-between gap-2 border border-slate-100 rounded-xl px-3 py-2.5">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-black text-slate-500">{rec.id}</span>
                            <span className="text-[10px] text-slate-400">{rec.orderId}</span>
                          </div>
                          <p className="text-[11px] font-bold text-slate-700 mt-0.5">{rec.summary}</p>
                          <p className="text-[10px] text-slate-400 mt-0.5">提交于{rec.submittedAgo}</p>
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${statusColor[rec.status]}`}>
                          {rec.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Client Reviews */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">
                  近期客户评价
                </p>
                <div className="space-y-3">
                  {REVIEWS.map((review, i) => (
                    <div
                      key={i}
                      className="border border-slate-100 rounded-xl p-3"
                    >
                      {/* Stars */}
                      <div className="flex gap-0.5 mb-1.5">
                        {Array.from({ length: 5 }).map((_, si) => (
                          <Star
                            key={si}
                            className={`w-3.5 h-3.5 ${si < review.rating ? 'text-amber-400 fill-amber-400' : 'text-slate-200'}`}
                          />
                        ))}
                      </div>
                      <p className="text-sm text-slate-700 font-medium leading-relaxed">
                        "{review.text}"
                      </p>
                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center gap-1.5">
                          <div className="w-5 h-5 bg-slate-100 rounded-full flex items-center justify-center">
                            <span className="text-[9px] font-black text-slate-500">
                              {review.author[0]}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 font-medium">
                            {review.author}
                          </span>
                          <span className="text-[10px] text-slate-300">({review.relation})</span>
                        </div>
                        <span className="text-[10px] text-slate-300">{review.date}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Historical Comparison Hint */}
              <div className="bg-slate-50 rounded-2xl border border-slate-100 p-4 flex items-center gap-3">
                <div className="w-9 h-9 bg-white rounded-xl flex items-center justify-center shadow-sm">
                  <TrendingUp className="w-5 h-5 text-emerald-500" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-bold text-slate-700">连续3个月 A 级</p>
                  <p className="text-[11px] text-slate-400">保持当前水平可申请晋升四级认证</p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default P15_Performance;
