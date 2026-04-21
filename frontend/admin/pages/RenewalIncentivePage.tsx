// frontend/admin/pages/RenewalIncentivePage.tsx
import React, { useEffect, useState } from 'react';
import {
  TrendingUp, CheckCircle2, XCircle, Clock, ShieldCheck,
  AlertTriangle, RefreshCw, Search,
} from 'lucide-react';
import {
  getRenewalWorkorders,
  RenewalWorkorderItem,
} from '../api';
import { SimulatedDataBanner } from '../../shared/DataLevelBadge';

// ─── Label / Style Maps ───────────────────────────────────────────────────────

const POP_LABEL: Record<string, string> = {
  CHRONIC:       '慢病人群',
  HEALTHY_ADULT: '健康成人',
  CHILD:         '少儿',
};
const POP_CLS: Record<string, string> = {
  CHRONIC:       'bg-amber-100 text-amber-700',
  HEALTHY_ADULT: 'bg-sky-100 text-sky-700',
  CHILD:         'bg-violet-100 text-violet-700',
};
const STATUS_LABEL: Record<string, string> = {
  PENDING_REVIEW: '待审核',
  APPROVED:       '已批准',
  REJECTED:       '已驳回',
};
const STATUS_CLS: Record<string, string> = {
  PENDING_REVIEW: 'bg-amber-100 text-amber-700',
  APPROVED:       'bg-emerald-100 text-emerald-700',
  REJECTED:       'bg-red-100 text-red-700',
};
const URGENCY_CLS = (days: number) =>
  days <= 15 ? 'text-red-600 font-bold' : days <= 30 ? 'text-amber-600 font-semibold' : 'text-gray-500';

type FilterTab = '全部' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
const TABS: { key: FilterTab; label: string }[] = [
  { key: '全部',           label: '全部' },
  { key: 'PENDING_REVIEW', label: '待审核' },
  { key: 'APPROVED',       label: '已批准' },
  { key: 'REJECTED',       label: '已驳回' },
];

// ─── Component ────────────────────────────────────────────────────────────────

const RenewalIncentivePage: React.FC = () => {
  const [workorders, setWorkorders] = useState<RenewalWorkorderItem[]>([]);
  const [loading, setLoading]       = useState(true);
  const [tab, setTab]               = useState<FilterTab>('全部');
  const [search, setSearch]         = useState('');
  const [selected, setSelected]     = useState<RenewalWorkorderItem | null>(null);
  const [actioning, setActioning]   = useState(false);

  useEffect(() => {
    setLoading(true);
    getRenewalWorkorders().then(data => {
      setWorkorders(data);
      setLoading(false);
    });
  }, []);

  const filtered = workorders.filter(w => {
    const matchTab    = tab === '全部' || w.status === tab;
    const matchSearch = !search || w.personaName.includes(search) || w.policyNo.includes(search);
    return matchTab && matchSearch;
  });

  const handleAction = (id: string, action: 'APPROVED' | 'REJECTED') => {
    setActioning(true);
    setTimeout(() => {
      setWorkorders(prev => prev.map(w =>
        w.id === id ? { ...w, status: action, reviewedAt: new Date().toISOString() } : w
      ));
      if (selected?.id === id) {
        setSelected(prev => prev ? { ...prev, status: action, reviewedAt: new Date().toISOString() } : prev);
      }
      setActioning(false);
    }, 400);
  };

  const pendingCount  = workorders.filter(w => w.status === 'PENDING_REVIEW').length;
  const approvedCount = workorders.filter(w => w.status === 'APPROVED').length;
  const eligibleCount = workorders.filter(w => w.isEligible).length;

  return (
    <div className="flex flex-col h-full gap-4 p-6 overflow-hidden">
      <SimulatedDataBanner text="续保升级数据为模拟评估结果，当前未接入真实续保引擎" />
      {/* Header */}
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-xl font-black text-gray-900 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-500" />
            续保升级激励
          </h1>
          <p className="text-xs text-gray-400 mt-1">保单到期前60天内参保人年度达标工单，专员审核约30秒/单</p>
        </div>
        <button
          onClick={() => { setLoading(true); getRenewalWorkorders().then(d => { setWorkorders(d); setLoading(false); }); }}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          刷新
        </button>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-3 gap-3 shrink-0">
        {[
          { label: '待审核',  value: pendingCount,  cls: 'text-amber-600',   bg: 'bg-amber-50 border-amber-100' },
          { label: '达标人数', value: eligibleCount, cls: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-100' },
          { label: '已批准',  value: approvedCount,  cls: 'text-indigo-600',  bg: 'bg-indigo-50 border-indigo-100' },
        ].map(s => (
          <div key={s.label} className={`rounded-xl border px-4 py-3 ${s.bg}`}>
            <p className={`text-2xl font-black ${s.cls}`}>{s.value}</p>
            <p className="text-[10px] text-gray-500 font-semibold mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filter bar */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="flex gap-1">
          {TABS.map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                tab === t.key ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-300" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="搜索参保人姓名或保单号"
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-300"
          />
        </div>
      </div>

      {/* Main content */}
      <div className="flex gap-4 flex-1 overflow-hidden min-h-0">

        {/* Left: workorder list */}
        <div className="w-72 shrink-0 overflow-y-auto space-y-2 pr-1">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-gray-400 text-sm">加载中…</div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400">
              <ShieldCheck className="w-8 h-8 mb-2 opacity-20" />
              <p className="text-sm">暂无工单</p>
            </div>
          ) : filtered.map(w => (
            <button
              key={w.id}
              onClick={() => setSelected(w)}
              className={`w-full text-left rounded-xl border p-3 transition-all ${
                selected?.id === w.id
                  ? 'border-indigo-400 bg-indigo-50 ring-1 ring-indigo-200'
                  : 'border-gray-100 bg-white hover:bg-gray-50'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-1.5">
                <span className="text-sm font-bold text-gray-900">{w.personaName}</span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${STATUS_CLS[w.status]}`}>
                  {STATUS_LABEL[w.status]}
                </span>
              </div>
              <p className="text-[10px] text-gray-400 font-mono mb-1.5">{w.policyNo}</p>
              <div className="flex items-center justify-between">
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${POP_CLS[w.populationType]}`}>
                  {POP_LABEL[w.populationType]}
                </span>
                <span className={`text-[10px] ${URGENCY_CLS(w.daysUntilExpiry)}`}>
                  {w.daysUntilExpiry}天后到期
                </span>
              </div>
              <div className="flex items-center gap-1 mt-1.5">
                {w.isEligible
                  ? <><CheckCircle2 className="w-3 h-3 text-emerald-500" /><span className="text-[10px] text-emerald-600 font-bold">达标 — 可升级</span></>
                  : <><AlertTriangle className="w-3 h-3 text-amber-500" /><span className="text-[10px] text-amber-600 font-bold">未达标 — 原险续保</span></>
                }
              </div>
            </button>
          ))}
        </div>

        {/* Right: detail panel */}
        {selected ? (
          <div className="flex-1 bg-white rounded-xl border border-gray-100 overflow-y-auto p-6 space-y-5">
            {/* Header */}
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-black text-gray-900">{selected.personaName}</h2>
                <p className="text-xs text-gray-400 font-mono mt-0.5">{selected.policyNo}</p>
                <p className="text-xs text-gray-500 mt-1">{selected.productName}</p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className={`text-xs font-bold px-2 py-1 rounded-full ${STATUS_CLS[selected.status]}`}>
                  {STATUS_LABEL[selected.status]}
                </span>
                <span className={`text-xs ${URGENCY_CLS(selected.daysUntilExpiry)}`}>
                  到期：{selected.policyEndDate}（{selected.daysUntilExpiry}天）
                </span>
              </div>
            </div>

            {/* Eligibility verdict */}
            <div className={`rounded-xl p-4 border ${selected.isEligible ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'}`}>
              <div className="flex items-center gap-2">
                {selected.isEligible
                  ? <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                  : <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
                }
                <div>
                  <p className={`text-sm font-black ${selected.isEligible ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {selected.isEligible ? '年度达标 — 建议升级' : '年度未达标 — 原险续保'}
                  </p>
                  {!selected.isEligible && selected.failedGates.length > 0 && (
                    <p className="text-xs text-amber-600 mt-0.5">
                      未通过：{selected.failedGates.join('、')}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Key evidence */}
            <div>
              <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-3">关键证据（审核依据）</p>
              <div className="grid grid-cols-2 gap-2">
                {selected.populationType === 'CHRONIC' && (<>
                  <EvidenceCard label="PDC 用药覆盖率" value={selected.pdcValue !== undefined ? `${selected.pdcValue}%` : '—'} pass={selected.pdcValue !== undefined && selected.pdcValue >= 80} />
                  <EvidenceCard label="年度必做筛查" value={selected.annualScreeningDone ? '已完成' : '未完成'} pass={!!selected.annualScreeningDone} />
                  <EvidenceCard label="季度监测次数" value={selected.quarterlyCount !== undefined ? `${selected.quarterlyCount}/4 次` : '—'} pass={selected.quarterlyCount !== undefined && selected.quarterlyCount >= 3} />
                  <EvidenceCard label="无新发严重并发症" value={selected.noNewComplication ? '确认无' : '有新发'} pass={!!selected.noNewComplication} />
                </>)}
                {selected.populationType === 'HEALTHY_ADULT' && (<>
                  <EvidenceCard label="年度健康体检" value={selected.checkupDone ? '已完成' : '未完成'} pass={!!selected.checkupDone} />
                  <EvidenceCard label="适龄癌症早筛" value={selected.cancerScreeningDone ? '已完成' : '未完成'} pass={!!selected.cancerScreeningDone} />
                </>)}
                {selected.populationType === 'CHILD' && (<>
                  <EvidenceCard label="年度视力检查" value={selected.visionDone ? '已完成' : '未完成'} pass={!!selected.visionDone} />
                  <EvidenceCard label="年度口腔检查" value={selected.dentalDone ? '已完成' : '未完成'} pass={!!selected.dentalDone} />
                  <EvidenceCard label="BMI测量" value={selected.bmiDone ? '已完成' : '未完成'} pass={!!selected.bmiDone} />
                  <EvidenceCard label="心理健康测评" value={selected.mentalDone ? '已完成' : '未完成'} pass={!!selected.mentalDone} />
                </>)}
              </div>
            </div>

            {/* Actions */}
            {selected.status === 'PENDING_REVIEW' && (
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => handleAction(selected.id, 'APPROVED')}
                  disabled={actioning}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-bold hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  批准升级
                </button>
                <button
                  onClick={() => handleAction(selected.id, 'REJECTED')}
                  disabled={actioning}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-white border-2 border-red-200 text-red-600 rounded-xl text-sm font-bold hover:bg-red-50 disabled:opacity-50 transition-colors"
                >
                  <XCircle className="w-4 h-4" />
                  驳回
                </button>
              </div>
            )}
            {selected.status !== 'PENDING_REVIEW' && selected.reviewedAt && (
              <p className="text-xs text-gray-400 text-center">
                已于 {new Date(selected.reviewedAt).toLocaleString('zh-CN')} 处理
              </p>
            )}
          </div>
        ) : (
          <div className="flex-1 bg-white rounded-xl border border-gray-100 flex flex-col items-center justify-center text-gray-400">
            <ShieldCheck className="w-10 h-10 mb-3 opacity-20" />
            <p className="text-sm font-semibold">选择左侧工单查看详情</p>
          </div>
        )}
      </div>
    </div>
  );
};

// ─── Sub-component: Evidence Card ────────────────────────────────────────────

const EvidenceCard: React.FC<{ label: string; value: string; pass: boolean }> = ({ label, value, pass }) => (
  <div className={`rounded-lg border p-3 ${pass ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}>
    <p className="text-[10px] text-gray-500 mb-1">{label}</p>
    <div className="flex items-center gap-1.5">
      {pass
        ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
        : <XCircle className="w-3.5 h-3.5 text-red-500 shrink-0" />
      }
      <span className={`text-sm font-bold ${pass ? 'text-emerald-700' : 'text-red-700'}`}>{value}</span>
    </div>
  </div>
);

export default RenewalIncentivePage;
