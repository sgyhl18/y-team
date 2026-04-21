import React, { useEffect, useState } from 'react';
import { PageId } from '../types';
import {
  formatYuan,
  getDoctorKpiSummary,
  getDoctorKpiDetail,
  getDoctorMe,
  getDoctorPerformance,
  getDoctorKpiScores,
  type DoctorKpiSummary,
  type KpiDetailResponse,
  type PerformanceStatsResponse,
  type QualityDimension,
  type SettlementRecord,
} from '../api';
import { LoadingView, ErrorView, EmptyView } from '../../shared/StateViews';
import KpiDimensionCard from '../../shared/KpiDimensionCard';
import {
  ChevronRight,
  Filter,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Clock,
} from 'lucide-react';

interface PerformanceStatsProps {
  onNavigate: (page: PageId, params?: any) => void;
}

const DIM_COLORS: Record<string, { bg: string; text: string; bar: string; badge: string }> = {
  CONTRACT: { bg: 'bg-emerald-50', text: 'text-emerald-700', bar: 'bg-emerald-500', badge: 'bg-emerald-100 text-emerald-700' },
  CHRONIC: { bg: 'bg-blue-50', text: 'text-blue-700', bar: 'bg-blue-500', badge: 'bg-blue-100 text-blue-700' },
  REFERRAL: { bg: 'bg-purple-50', text: 'text-purple-700', bar: 'bg-purple-500', badge: 'bg-purple-100 text-purple-700' },
  SATISFACTION: { bg: 'bg-amber-50', text: 'text-amber-700', bar: 'bg-amber-500', badge: 'bg-amber-100 text-amber-700' },
};

const statusLabel = (status: string) => {
  switch (status) {
    case 'SETTLED':
      return '已结算';
    case 'PENDING':
      return '待结算';
    case 'REVIEWING':
      return '审核中';
    case 'REJECTED':
      return '质控退回';
    default:
      return status;
  }
};

const statusTone = (status: string) => {
  switch (status) {
    case 'SETTLED':
      return {
        wrapper: 'bg-emerald-50 text-emerald-600',
        text: 'text-emerald-500',
        amount: 'text-slate-900',
        icon: <CheckCircle2 size={15} />,
      };
    case 'PENDING':
      return {
        wrapper: 'bg-blue-50 text-blue-600',
        text: 'text-blue-500',
        amount: 'text-slate-900',
        icon: <Clock size={15} />,
      };
    case 'REVIEWING':
      return {
        wrapper: 'bg-purple-50 text-purple-600',
        text: 'text-purple-500',
        amount: 'text-slate-900',
        icon: <Clock size={15} />,
      };
    default:
      return {
        wrapper: 'bg-red-50 text-red-600',
        text: 'text-red-500',
        amount: 'text-slate-300 line-through',
        icon: <AlertCircle size={15} />,
      };
  }
};

const displayDate = (value: string | null) => {
  if (!value) return '待结算';
  return value.slice(5, 10);
};

const PerformanceStats: React.FC<PerformanceStatsProps> = ({ onNavigate }) => {
  const [activeTab, setActiveTab] = useState<'收益' | '质量' | 'KPI'>('收益');
  const [data, setData] = useState<PerformanceStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [kpiData, setKpiData] = useState<KpiDetailResponse | null>(null);
  const [kpiSummary, setKpiSummary] = useState<DoctorKpiSummary | null>(null);
  const [kpiLoading, setKpiLoading] = useState(true);
  const [kpiError, setKpiError] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(false);
    getDoctorPerformance()
      .then(setData)
      .catch(() => {
        setData(null);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setKpiLoading(true);
    setKpiError(false);

    getDoctorKpiScores()
      .then((scores) => {
        if (cancelled) return null;
        if (scores.length === 0) {
          setKpiData(null);
          return null;
        }
        return getDoctorKpiDetail(scores[0].periodMonth);
      })
      .then((detail) => {
        if (cancelled || !detail) return;
        setKpiData(detail);
      })
      .catch(() => {
        if (cancelled) return;
        setKpiData(null);
        setKpiError(true);
      })
      .finally(() => {
        if (!cancelled) setKpiLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    getDoctorMe()
      .then((me) => getDoctorKpiSummary(me.doctorKey))
      .then((summary) => {
        if (!cancelled) setKpiSummary(summary);
      })
      .catch(() => {
        if (!cancelled) setKpiSummary(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return <LoadingView text="正在加载绩效数据" />;
  }

  if (error) {
    return <ErrorView text="绩效数据加载失败，请刷新重试" />;
  }

  const settlementData = data?.settlements ?? [];
  const qualityData = data?.qualityDimensions ?? [];
  const settledTotal = data?.settledTotal ?? 0;
  const pendingTotal = data?.pendingTotal ?? 0;
  const totalScore = qualityData.reduce((sum, dimension) => sum + dimension.score, 0);
  const totalPossible = qualityData.reduce((sum, dimension) => sum + dimension.total, 0);

  if (settlementData.length === 0 && qualityData.length === 0) {
    return <EmptyView text="暂无绩效数据" />;
  }

  const contractFee = settlementData
    .filter((record) => record.settlementType === '签约服务费')
    .reduce((sum, record) => sum + record.amount, 0);
  const followupIncome = settlementData
    .filter((record) => ['红级工单', '黄级工单', '蓝级批量'].includes(record.settlementType))
    .reduce((sum, record) => sum + record.amount, 0);
  const qualityReward = settlementData
    .filter((record) => record.settlementType === '质控绩效奖励')
    .reduce((sum, record) => sum + record.amount, 0);

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-20">
      <div className="bg-white p-6 border-b border-slate-100 shrink-0">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-full">
            <Calendar size={13} className="text-slate-500" />
            <span className="text-[10px] font-bold text-slate-700">2024年2月</span>
          </div>
          <button className="p-2 bg-slate-50 rounded-xl text-slate-600">
            <Filter size={17} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="bg-blue-600 p-4 rounded-2xl shadow-lg shadow-blue-100">
            <div className="text-[9px] text-blue-200 font-bold mb-0.5">已结算收益</div>
            <div className="text-xl font-black text-white">{formatYuan(settledTotal)}</div>
            <div className="text-[9px] text-blue-300 mt-0.5">较上月 +12%</div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
            <div className="text-[9px] text-slate-400 font-bold mb-0.5">待结算/审核</div>
            <div className="text-xl font-black text-slate-900">{formatYuan(pendingTotal)}</div>
            <div className="text-[9px] text-amber-500 mt-0.5">含绩效奖励{formatYuan(qualityReward)}</div>
          </div>
        </div>

        <div className="flex bg-slate-100 p-1 rounded-xl">
          {(['收益', '质量', 'KPI'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-2 rounded-lg text-[10px] font-bold transition-all ${
                activeTab === tab ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400'
              }`}
            >
              {tab === 'KPI' ? 'KPI评估' : `${tab}明细`}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'KPI' && (
        <div className="p-4">
          {kpiLoading ? (
            <LoadingView text="正在加载五维 KPI 评估" />
          ) : kpiError ? (
            <ErrorView text="KPI 数据加载失败，请联系管理员先触发计算" />
          ) : !kpiData ? (
            <EmptyView text="暂无本月 KPI 数据，请联系管理员触发计算" />
          ) : (
            <div className="space-y-4">
              {kpiSummary && (
                <div className="rounded-2xl border border-slate-100 bg-white p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="text-[10px] font-bold text-slate-400">当期绩效总分</div>
                      <div className="mt-1 text-2xl font-black text-slate-900">{kpiSummary.totalScore}</div>
                      {kpiSummary.previousTotalScore != null && (
                        <div className="mt-1 text-[10px] text-slate-500">
                          较上月 {kpiSummary.totalScore >= kpiSummary.previousTotalScore ? '▲' : '▼'}
                          {Math.abs(kpiSummary.totalScore - kpiSummary.previousTotalScore).toFixed(1)} 分
                        </div>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-slate-400">本月累计扣分</div>
                      <div className="text-lg font-black text-red-500">-{kpiSummary.deductionTotal ?? 0}</div>
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {[
                      ['结果与关键检查', kpiSummary.aOutcomeScore, 30],
                      ['CARE GAP 闭环', kpiSummary.bCareGapScore, 25],
                      ['任务时效', kpiSummary.cTimelinessScore, 20],
                      ['随访质量', kpiSummary.dFollowupScore, 15],
                      ['居民满意度', kpiSummary.eSatisfactionScore, 10],
                    ].map(([label, value, weight]) => (
                      <div key={String(label)} className="rounded-xl bg-slate-50 p-3">
                        <div className="text-[10px] text-slate-400">{label}（{weight}分）</div>
                        <div className="mt-1 text-sm font-black text-slate-900">{String(value)}</div>
                      </div>
                    ))}
                  </div>
                  {!!kpiSummary.deductionItems?.length && (
                    <div className="mt-4 rounded-xl bg-red-50 p-3">
                      <div className="text-[10px] font-bold text-red-700">扣分点</div>
                      <div className="mt-2 space-y-2">
                        {kpiSummary.deductionItems.map((point) => (
                          <div key={point.id} className="flex items-start gap-2 text-[10px]">
                            <span className="font-black text-red-500">-{point.points}</span>
                            <div>
                              <div className="text-slate-700">{point.reason}</div>
                              <div className="text-amber-500">影响下次月度评价 · 不追溯已发权益</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
              <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 text-[12px] text-blue-700">
                <div className="font-bold">当前为影子测算</div>
                <div className="mt-1">
                  仅用于口径校验，不关联真钱结算。
                  {kpiData.activeWeight < 80 && ' 当前可用权重偏低，暂不建议横向比较。'}
                </div>
              </div>
              <KpiDimensionCard
                items={kpiData.items}
                totalScore={kpiData.totalScore}
                activeWeight={kpiData.activeWeight}
                tier={kpiData.tier}
                rank={kpiData.rank}
                totalDoctors={kpiData.totalDoctors}
                maturity={kpiData.maturity}
                mode={kpiData.mode}
              />
            </div>
          )}
        </div>
      )}

      {activeTab === '质量' && (
        <div className="p-4 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
            <div className="flex items-start justify-between mb-4">
              <div>
                <div className="text-3xl font-black text-slate-900">
                  {totalScore}<span className="text-sm text-slate-400 ml-1">/ {totalPossible} 分</span>
                </div>
                <div className="text-[10px] text-emerald-600 font-bold mt-0.5">A级·优秀 · 绩效预留100%拨付</div>
              </div>
              <div className="text-right">
                <div className="text-[9px] text-slate-500 font-bold mb-1">本月绩效奖励</div>
                <div className="text-base font-black text-emerald-600">{formatYuan(qualityReward)}</div>
                <div className="text-[9px] text-slate-400">结余分享50%</div>
              </div>
            </div>
            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-emerald-500 rounded-full"
                style={{ width: `${(totalScore / totalPossible) * 100}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 mt-4">
              {qualityData.map((dimension) => {
                const colors = DIM_COLORS[dimension.dimension] ?? DIM_COLORS.CONTRACT;
                return (
                  <div key={dimension.dimension} className={`${colors.bg} rounded-xl p-2.5`}>
                    <div className="text-[8px] text-slate-500 font-bold mb-0.5 truncate">{dimension.dimensionName}</div>
                    <div className={`text-sm font-black ${colors.text}`}>
                      {dimension.score}<span className="text-[9px] opacity-60">/{dimension.total}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {qualityData.map((dimension) => {
            const colors = DIM_COLORS[dimension.dimension] ?? DIM_COLORS.CONTRACT;
            return (
              <div key={dimension.dimension} className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                <div className={`px-4 py-3 flex items-center justify-between ${colors.bg} border-b border-slate-100`}>
                  <div>
                    <span className="text-[11px] font-black text-slate-800">{dimension.dimensionName}</span>
                    <div className="h-1 w-full bg-white/60 rounded-full mt-1.5 overflow-hidden">
                      <div className={`h-full ${colors.bar} rounded-full`} style={{ width: `${(dimension.score / dimension.total) * 100}%` }} />
                    </div>
                  </div>
                  <span className={`text-sm font-black ml-3 shrink-0 ${colors.text}`}>
                    {dimension.score}<span className="text-[9px] opacity-60">/{dimension.total}</span>
                  </span>
                </div>
                <div className="p-4 space-y-2.5">
                  {dimension.items.map((item, index) => (
                    <div key={`${dimension.dimension}-${index}`} className="flex items-center gap-2 text-[10px]">
                      <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${item.ok ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                      <span className="text-slate-600 font-bold flex-1 leading-snug">{item.name}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className={`font-black ${item.ok ? 'text-emerald-600' : 'text-amber-600'}`}>{item.value}</span>
                        <span className="text-slate-300 text-[9px]">目标{item.target}</span>
                        <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full ${item.ok ? colors.badge : 'bg-amber-100 text-amber-600'}`}>
                          {item.score}/{item.total}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl text-[9px] text-blue-600 leading-relaxed text-center">
            综合评分 ≥90 → A级 → 绩效预留池100%拨付 + 结余50%分享（{formatYuan(qualityReward)}）
          </div>
        </div>
      )}

      {activeTab === '收益' && (
        <div className="p-4 space-y-3">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-3">本月收益构成</p>
            <div className="space-y-2">
              {[
                { label: '签约服务费', value: formatYuan(contractFee), color: 'text-blue-600', note: '156人 × ¥80/人/年 × 1/12' },
                { label: '随访工分收益', value: formatYuan(followupIncome), color: 'text-emerald-600', note: '红级×50 + 黄级×20 + 蓝级×5' },
                { label: '质控绩效奖励', value: formatYuan(qualityReward), color: 'text-purple-600', note: 'A级结余分享（待审核）' },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-slate-700">{item.label}</span>
                    <p className="text-[9px] text-slate-400">{item.note}</p>
                  </div>
                  <span className={`text-sm font-black ${item.color}`}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          {settlementData.map((record) => {
            const tone = statusTone(record.status);
            return (
              <div
                key={record.id}
                onClick={() => onNavigate(PageId.SETTLEMENT_DETAIL, { recordId: record.id })}
                className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm active:scale-[0.98] transition-transform cursor-pointer"
              >
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${tone.wrapper}`}>
                      {tone.icon}
                    </div>
                    <div>
                      <div className="text-xs font-black text-slate-900">{record.settlementType} · {record.residentDesc}</div>
                      <div className="text-[9px] text-slate-400">{displayDate(record.settledDate ?? record.completedAt)}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-sm font-black ${tone.amount}`}>
                      {formatYuan(record.amount)}
                    </div>
                    <div className={`text-[9px] font-bold ${tone.text}`}>
                      {statusLabel(record.status)}
                    </div>
                  </div>
                </div>
                {record.status === 'REJECTED' && record.rejectReason && (
                  <div className="mt-2 p-2 bg-red-50 rounded-lg border border-red-100 flex items-center justify-between">
                    <span className="text-[9px] text-red-600 font-bold flex-1 leading-snug">原因：{record.rejectReason}</span>
                    <ChevronRight size={12} className="text-red-300 shrink-0" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default PerformanceStats;
