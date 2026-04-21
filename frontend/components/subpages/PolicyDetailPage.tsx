import React, { useState, useEffect } from 'react';
import { ArrowLeft, ShieldCheck, CheckCircle, Clock, XCircle, TrendingUp, ChevronRight, Hash, Building2, AlertTriangle, Gift, Sparkles } from 'lucide-react';
import { PersonaKey } from '../../types';
import { getPolicyDetail, HeldPolicyDetail, PolicyHealthTask } from '../../api';
import { EmptyView } from '../../shared/StateViews';

interface PolicyDetailPageProps {
  onBack: () => void;
  persona: PersonaKey;
  productCode: string;
  onNavigateUpgradeProgress?: () => void;
}

const taskIcon = (status: PolicyHealthTask['status']) => {
  if (status === 'done')    return <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />;
  if (status === 'failed')  return <XCircle     className="w-4 h-4 text-red-400 shrink-0" />;
  return                           <Clock       className="w-4 h-4 text-amber-400 shrink-0" />;
};

const taskTextColor = (status: PolicyHealthTask['status']) => {
  if (status === 'done')   return 'text-emerald-700';
  if (status === 'failed') return 'text-red-600';
  return 'text-amber-700';
};

const PolicyDetailPage: React.FC<PolicyDetailPageProps> = ({
  onBack, persona, productCode, onNavigateUpgradeProgress,
}) => {
  const [detail, setDetail] = useState<HeldPolicyDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    getPolicyDetail(persona, productCode).then(setDetail).finally(() => setLoading(false));
  }, [persona, productCode]);

  const safeDaysUntilExpiry = detail?.daysUntilExpiry ?? 0;

  // days-remaining progress bar (assuming 365-day policy)
  const daysProgress = detail
    ? Math.max(0, Math.min(100, Math.round((safeDaysUntilExpiry / 365) * 100)))
    : 0;

  const taskSummary = detail
    ? { done: detail.healthTasks.filter(t => t.status === 'done').length, total: detail.healthTasks.length }
    : { done: 0, total: 0 };

  return (
    <div className="min-h-full bg-gray-50 flex flex-col">
      {/* Header */}
      <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
        <button onClick={onBack} className="p-1 -ml-1 text-gray-500">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-bold text-gray-900 text-base truncate flex-1">
          {loading ? '保单详情' : (detail?.productName ?? '保单详情')}
        </h1>
      </div>

      {loading && (
        <div className="flex-1 flex items-center justify-center text-gray-300">
          <div className="w-6 h-6 border-2 border-gray-200 border-t-indigo-400 rounded-full animate-spin" />
        </div>
      )}

      {!loading && !detail && (
        <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">暂无保单详情</div>
      )}

      {!loading && detail && (
        <div className="flex-1 px-4 py-5 space-y-4 pb-24">

          {/* Status card */}
          <div className="bg-gradient-to-br from-emerald-500 to-teal-500 text-white rounded-2xl p-4 shadow-md relative overflow-hidden">
            <div className="absolute top-0 right-0 w-20 h-20 bg-white/10 rounded-full -mr-6 -mt-6 blur-xl" />
            <div className="relative z-10">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <p className="font-black text-sm leading-tight">{detail.productName}</p>
                  <p className="text-[11px] text-white/70 mt-0.5">{detail.description}</p>
                </div>
                <span className="bg-white/20 text-white text-[10px] font-black px-2.5 py-1 rounded-full border border-white/30">
                  {detail.policyStatus ?? '暂无数据'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <Hash className="w-3 h-3 text-white/60" />
                  <span className="text-white/80">保单号</span>
                  <span className="font-bold ml-1">{detail.policyNo}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Building2 className="w-3 h-3 text-white/60" />
                  <span className="text-white/80 truncate">{detail.insurer}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Policy dates */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-3">保障期间</p>
            <div className="flex items-center justify-between text-xs mb-2">
              <div>
                <p className="text-[9px] text-gray-400 mb-0.5">起保日期</p>
                <p className="font-bold text-gray-800">{detail.startDate ?? '暂无数据'}</p>
              </div>
              <div className="text-center">
                <p className="text-[9px] text-gray-400 mb-0.5">剩余</p>
                <p className={`font-black text-sm ${
                  detail.daysUntilExpiry !== null && detail.daysUntilExpiry <= 30 ? 'text-red-500' : 'text-indigo-600'
                }`}>
                  {detail.daysUntilExpiry !== null ? `${detail.daysUntilExpiry} 天` : '暂无数据'}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[9px] text-gray-400 mb-0.5">到期日期</p>
                <p className="font-bold text-gray-800">{detail.endDate ?? '暂无数据'}</p>
              </div>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
              <div
                className={`h-1.5 rounded-full transition-all ${
                  detail.daysUntilExpiry !== null && detail.daysUntilExpiry <= 30 ? 'bg-red-400' : 'bg-indigo-400'
                }`}
                style={{ width: `${daysProgress}%` }}
              />
            </div>
            {detail.daysUntilExpiry !== null && detail.daysUntilExpiry <= 30 && (
              <div className="flex items-center gap-1.5 mt-2">
                <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0" />
                <p className="text-[10px] text-amber-600 font-bold">即将到期，请尽快续保</p>
              </div>
            )}
          </div>

          {/* Health task compliance */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">健康任务达标情况</p>
              <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                {taskSummary.done}/{taskSummary.total} 达标
              </span>
            </div>
            <div className="space-y-3">
              {detail.healthTasks.length > 0 ? detail.healthTasks.map((task, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  {taskIcon(task.status)}
                  <div className="flex-1 min-w-0">
                    <p className={`text-xs font-bold ${taskTextColor(task.status)}`}>{task.label}</p>
                    <p className="text-[10px] text-gray-400 mt-0.5">{task.detail}</p>
                  </div>
                </div>
              )) : (
                <EmptyView text="暂无健康数据" />
              )}
            </div>
          </div>

          {/* Upgrade reward */}
          {detail.upgradeReward && (
            <div className="bg-gradient-to-br from-indigo-50 to-purple-50 rounded-2xl border border-indigo-100 shadow-sm p-4">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-7 h-7 bg-indigo-100 rounded-lg flex items-center justify-center shrink-0">
                  <Gift className="w-3.5 h-3.5 text-indigo-600" />
                </div>
                <div>
                  <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">健康达标可升级至</p>
                  <p className="text-xs font-black text-indigo-700 mt-0.5">{detail.upgradeReward.targetProductName}</p>
                </div>
              </div>
              <div className="space-y-2">
                {detail.upgradeReward.benefits.map((b, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <Sparkles className="w-3 h-3 text-indigo-400 shrink-0 mt-0.5" />
                    <p className="text-[11px] text-indigo-800 leading-snug">{b}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Upgrade progress CTA */}
          {onNavigateUpgradeProgress && (
            <button
              onClick={onNavigateUpgradeProgress}
              className="w-full bg-indigo-600 text-white rounded-2xl p-4 flex items-center justify-between shadow-md active:scale-[0.98] transition-transform"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <div className="text-left">
                  <p className="font-black text-sm">查看续保升级达标进度</p>
                  <p className="text-[11px] text-white/70 mt-0.5">查看续保升级门槛完成情况</p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-white/70 shrink-0" />
            </button>
          )}

          <p className="text-[9px] text-gray-400 text-center pt-1 pb-4 leading-relaxed">
            保单信息仅供参考，以保险公司实际出单为准
          </p>
        </div>
      )}
    </div>
  );
};

export default PolicyDetailPage;
