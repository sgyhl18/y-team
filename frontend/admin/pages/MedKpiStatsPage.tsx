import React, { useEffect, useState, useRef } from 'react';
import {
  BarChart2, Info, X, Download, ChevronRight, Loader2,
} from 'lucide-react';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ResponsiveContainer,
} from 'recharts';
import {
  getAdminKpiDetail,
  getAdminKpiResidentDrill,
  getKpiRankings,
  getMedKpi,
  isComparable,
  triggerKpiCalculateAll,
  type AdminKpiDetailResponse,
  type AdminKpiResidentDrillResponse,
  type KpiRankingItem,
  type MedKpiTeamStat,
} from '../api';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';
import KpiDimensionCard from '../../shared/KpiDimensionCard';

// ─── Types ────────────────────────────────────────────────────────────────────

interface KpiDef {
  key: keyof MedKpiTeamStat;
  label: string;
  formula: string;
  target: number;
  numerator: number;
  denominator: number;
  numeratorLabel: string;
  denominatorLabel: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const PERIODS = ['本月', '上月', '本季度'] as const;
type Period = typeof PERIODS[number];

const KPI_DEFS: KpiDef[] = [
  {
    key: 'effectiveContractRate',
    label: '有效签约率',
    formula: '生效中合约数 / 签约总数 × 100%',
    target: 90,
    numerator: 1243,
    denominator: 1462,
    numeratorLabel: '生效中合约',
    denominatorLabel: '签约总数',
  },
  {
    key: 'followupCoverageRate',
    label: '随访覆盖率',
    formula: '30天内完成随访居民 / 总签约居民',
    target: 85,
    numerator: 980,
    denominator: 1200,
    numeratorLabel: '30天内随访',
    denominatorLabel: '总签约居民',
  },
  {
    key: 'careGapCloseRate',
    label: 'Care Gap 关闭率',
    formula: '本月关闭 Gap 数 / 应做 Gap 数',
    target: 75,
    numerator: 420,
    denominator: 580,
    numeratorLabel: '本月关闭',
    denominatorLabel: '应做 Gap',
  },
  {
    key: 'htnControlRate',
    label: '高血压达标率',
    formula: '收缩压<140 且舒张压<90 HTN 患者 / 全部 HTN',
    target: 70,
    numerator: 310,
    denominator: 450,
    numeratorLabel: '血压达标',
    denominatorLabel: '全部 HTN',
  },
  {
    key: 'dmControlRate',
    label: '糖尿病达标率',
    formula: 'HbA1c<7% DM 患者 / 全部 DM 患者',
    target: 65,
    numerator: 180,
    denominator: 290,
    numeratorLabel: 'HbA1c 达标',
    denominatorLabel: '全部 DM',
  },
  {
    key: 'referralCloseRate',
    label: '转诊闭环率',
    formula: '已回转/关闭转诊工单 / 全部转诊工单',
    target: 85,
    numerator: 95,
    denominator: 112,
    numeratorLabel: '已闭环',
    denominatorLabel: '全部转诊',
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function barColor(value: number, target: number): string {
  const ratio = value / target;
  if (ratio >= 1) return 'bg-emerald-500';
  if (ratio >= 0.85) return 'bg-amber-400';
  return 'bg-red-400';
}

function textColor(value: number, target: number): string {
  const ratio = value / target;
  if (ratio >= 1) return 'text-emerald-600';
  if (ratio >= 0.85) return 'text-amber-600';
  return 'text-red-500';
}

function getStatValue(team: MedKpiTeamStat, key: keyof MedKpiTeamStat): number {
  return team[key] as number;
}

function toMetricLabel(metricCode: string): string {
  if (metricCode === 'b1') return '服务执行率';
  if (metricCode === 'b2') return '缺口关闭率';
  if (metricCode === 'b3') return '服务质量';
  if (metricCode === 'b4') return '及时性';
  if (metricCode === 'b5') return '临床结果';
  return metricCode;
}

// ─── Toast ────────────────────────────────────────────────────────────────────

interface ToastProps {
  message: string;
  onClose: () => void;
}

const Toast: React.FC<ToastProps> = ({ message, onClose }) => (
  <div className="fixed top-5 right-5 z-50 flex items-center gap-3 bg-gray-900 text-white text-sm px-4 py-3 rounded-xl shadow-lg animate-fade-in">
    <span>{message}</span>
    <button onClick={onClose} className="text-gray-400 hover:text-white">
      <X className="w-4 h-4" />
    </button>
  </div>
);

// ─── KpiRow ───────────────────────────────────────────────────────────────────

interface KpiRowProps {
  def: KpiDef;
  value: number;
  onDrill: () => void;
}

const KpiRow: React.FC<KpiRowProps> = ({ def, value, onDrill }) => {
  const [showTooltip, setShowTooltip] = useState(false);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const achieved = value >= def.target;
  const barW = Math.min(value, 100);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 relative">
          <span className="text-sm font-semibold text-gray-800">{def.label}</span>
          <button
            ref={btnRef}
            onMouseEnter={() => setShowTooltip(true)}
            onMouseLeave={() => setShowTooltip(false)}
            className="text-gray-400 hover:text-blue-500 transition-colors"
          >
            <Info className="w-3.5 h-3.5" />
          </button>
          {showTooltip && (
            <div
              ref={tooltipRef}
              className="absolute left-0 top-6 z-20 w-64 bg-gray-900 text-white text-xs rounded-lg p-3 shadow-xl"
            >
              <p className="font-semibold mb-1 text-gray-200">口径说明</p>
              <p className="text-gray-300 leading-relaxed">{def.formula}</p>
              <p className="mt-2 text-gray-400">
                分子：{def.numerator} {def.numeratorLabel}
                <br />
                分母：{def.denominator} {def.denominatorLabel}
              </p>
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className={`text-sm font-bold tabular-nums ${textColor(value, def.target)}`}>
            {value}%
          </span>
          <span className="text-xs text-gray-400">目标 {def.target}%</span>
          {!achieved && (
            <button
              onClick={onDrill}
              className="text-xs text-blue-600 hover:text-blue-800 hover:underline flex items-center gap-0.5 font-medium"
            >
              查看未达标名单
              <ChevronRight className="w-3 h-3" />
            </button>
          )}
          {achieved && (
            <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
              已达标
            </span>
          )}
        </div>
      </div>
      <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor(value, def.target)}`}
          style={{ width: `${barW}%` }}
        />
      </div>
    </div>
  );
};

// ─── DrillDrawer ──────────────────────────────────────────────────────────────

interface ResidentDrillDrawerProps {
  data: AdminKpiResidentDrillResponse;
  metricName: string;
  onClose: () => void;
}

const ResidentDrillDrawer: React.FC<ResidentDrillDrawerProps> = ({ data, metricName, onClose }) => (
  <div className="fixed inset-0 z-40 flex">
    <div className="flex-1 bg-black/30" onClick={onClose} />
    <div className="w-[480px] bg-white h-full shadow-2xl flex flex-col">
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
        <div>
          <h3 className="text-base font-bold text-gray-900">
            {metricName} 居民贡献明细
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            {data.supported ? `共 ${data.residents.length} 名居民纳入统计` : (data.message || '该维度暂不支持居民级下钻')}
          </p>
        </div>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-700">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {!data.supported ? (
          <EmptyView text={data.message || '该维度暂不支持居民级下钻'} />
        ) : data.residents.length === 0 ? (
          <EmptyView text="当前无居民级明细" />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-gray-500 border-b border-gray-100">
                <th className="text-left pb-3 font-semibold">居民</th>
                <th className="text-left pb-3 font-semibold">团队</th>
                <th className="text-right pb-3 font-semibold">分子/分母</th>
                <th className="text-right pb-3 font-semibold">当前达成</th>
                <th className="text-right pb-3 font-semibold">目标差距</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {data.residents.map((resident) => (
                <tr key={resident.personaKey} className="hover:bg-gray-50 transition-colors">
                  <td className="py-3 font-medium text-gray-900">{resident.residentName}</td>
                  <td className="py-3 text-gray-500 text-xs">{resident.teamName || '--'}</td>
                  <td className="py-3 text-right text-gray-600">
                    {resident.numerator}/{resident.denominator}
                  </td>
                  <td className="py-3 text-right font-semibold text-red-500">
                    {(resident.currentRate * 100).toFixed(0)}%
                  </td>
                  <td className="py-3 text-right text-amber-600 font-semibold">
                    {(resident.gapRate * 100).toFixed(0)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  </div>
);

function toPeriodMonth(period: Period): string {
  const now = new Date();
  if (period === '本月') {
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }
  if (period === '上月') {
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
  }
  const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
  return `${now.getFullYear()}-${String(quarterStartMonth + 1).padStart(2, '0')}`;
}

interface KpiDetailDrawerProps {
  doctorName: string;
  detail: AdminKpiDetailResponse;
  onClose: () => void;
  onOpenResidentDrill: (metricCode: string, metricName: string) => void;
}

const KpiDetailDrawer: React.FC<KpiDetailDrawerProps> = ({ doctorName, detail, onClose, onOpenResidentDrill }) => (
  <div className="fixed inset-0 z-40 flex">
    <div className="flex-1 bg-black/30" onClick={onClose} />
    <div className="h-full w-[520px] overflow-y-auto bg-slate-50 shadow-2xl">
      <div className="sticky top-0 z-10 flex items-start justify-between border-b border-slate-100 bg-white px-6 py-4">
        <div>
          <h3 className="text-base font-black text-slate-900">{doctorName} · 影子绩效测算</h3>
          <p className="mt-1 text-xs text-slate-500">
            {detail.period} · {detail.tier || '--'} 档 · {detail.mode}
          </p>
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-slate-700">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="p-4">
        <div className="mb-4 rounded-2xl border border-amber-100 bg-amber-50 p-4 text-[12px] text-amber-700">
          <div className="font-bold">当前为 SHADOW 影子测算</div>
          <div className="mt-1">仅用于口径校验；activeWeight 低于 80 的结果暂不建议横向比较。</div>
        </div>
        <KpiDimensionCard
          items={detail.items.map((item) => ({
            ...item,
            metricName: item.metricName ?? item.metricCode,
            weight: item.weight ?? 0,
          }))}
          totalScore={detail.totalScore}
          activeWeight={detail.activeWeight}
          tier={detail.tier}
          rank={detail.rank}
          totalDoctors={detail.totalDoctors}
          maturity={detail.maturity}
          mode={detail.mode}
        />
        <div className="mt-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
          <div className="text-sm font-black text-slate-900">居民级下钻</div>
          <div className="mt-1 text-[11px] text-slate-400">当前仅开放 b1 / b2 / b4，b3 / b5 暂不支持居民级解释。</div>
          <div className="mt-4 space-y-3">
            {detail.items.map((item) => {
              const drillable = ['b1', 'b2', 'b4'].includes(item.metricCode);
              return (
                <div key={item.metricCode} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-3">
                  <div>
                    <div className="text-sm font-bold text-slate-800">{item.metricName || toMetricLabel(item.metricCode)}</div>
                    <div className="text-[11px] text-slate-400">{item.metricCode}</div>
                  </div>
                  {drillable ? (
                    <button
                      onClick={() => onOpenResidentDrill(item.metricCode, item.metricName || toMetricLabel(item.metricCode))}
                      className="text-xs font-bold text-blue-600 hover:text-blue-800"
                    >
                      查看居民贡献
                    </button>
                  ) : (
                    <span className="text-[11px] font-bold text-slate-400">暂不支持居民级下钻</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  </div>
);

// ─── Main Page ────────────────────────────────────────────────────────────────

const MedKpiStatsPage: React.FC = () => {
  const [teams, setTeams] = useState<MedKpiTeamStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<MedKpiTeamStat | null>(null);
  const [overviewError, setOverviewError] = useState(false);
  const [period, setPeriod] = useState<Period>('本月');
  const [toast, setToast] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'ranking'>('overview');
  const [rankingLoading, setRankingLoading] = useState(false);
  const [rankingError, setRankingError] = useState(false);
  const [rankings, setRankings] = useState<KpiRankingItem[]>([]);
  const [calculating, setCalculating] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailDoctorName, setDetailDoctorName] = useState('');
  const [detailData, setDetailData] = useState<AdminKpiDetailResponse | null>(null);
  const [residentDrillLoading, setResidentDrillLoading] = useState(false);
  const [residentDrillData, setResidentDrillData] = useState<AdminKpiResidentDrillResponse | null>(null);
  const [residentDrillMetricName, setResidentDrillMetricName] = useState('');

  useEffect(() => {
    setLoading(true);
    setOverviewError(false);
    getMedKpi()
      .then(ts => {
        setTeams(ts);
        setSelected(ts[0] ?? null);
      })
      .catch(() => {
        setTeams([]);
        setSelected(null);
        setOverviewError(true);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (activeTab !== 'ranking') return;
    setRankingLoading(true);
    setRankingError(false);
    getKpiRankings(toPeriodMonth(period))
      .then((data) => {
        setRankings(data);
      })
      .catch(() => {
        setRankings([]);
        setRankingError(true);
      })
      .finally(() => setRankingLoading(false));
  }, [activeTab, period]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const showToast = (msg: string) => setToast(msg);

  if (loading) return <LoadingView text="正在加载绩效数据" />;
  if (overviewError) return <ErrorView text="绩效数据加载失败，请刷新重试" />;
  if (!selected && activeTab === 'overview') return <EmptyView text="暂无统计数据（试点阶段）" />;

  const radarData = selected
    ? [
        { axis: '有效签约', value: selected.effectiveContractRate,  fullMark: 100 },
        { axis: '随访覆盖', value: selected.followupCoverageRate,   fullMark: 100 },
        { axis: 'Gap关闭',  value: selected.careGapCloseRate,       fullMark: 100 },
        { axis: '高血压达标', value: selected.htnControlRate,       fullMark: 100 },
        { axis: '糖尿病达标', value: selected.dmControlRate,        fullMark: 100 },
        { axis: '转诊闭环', value: selected.referralCloseRate,      fullMark: 100 },
      ]
    : [];

  const periodLabel =
    period === '本月'
      ? (() => {
          const now = new Date();
          return `${now.getFullYear()}年${now.getMonth() + 1}月`;
        })()
      : period === '上月'
        ? (() => {
            const prev = new Date();
            prev.setMonth(prev.getMonth() - 1);
            return `${prev.getFullYear()}年${prev.getMonth() + 1}月`;
          })()
        : (() => {
            const now = new Date();
            return `${now.getFullYear()}年Q${Math.floor(now.getMonth() / 3) + 1}`;
          })();

  const refreshRankings = () => {
    setRankingLoading(true);
    setRankingError(false);
    getKpiRankings(toPeriodMonth(period))
      .then((data) => setRankings(data))
      .catch(() => {
        setRankings([]);
        setRankingError(true);
      })
      .finally(() => setRankingLoading(false));
  };

  const handleTriggerCalculation = async () => {
    const periodMonth = toPeriodMonth(period);
    if (!window.confirm(`确认重新计算 ${periodMonth} 全部医生 KPI？（将覆盖该月已有数据）`)) {
      return;
    }
    setCalculating(true);
    try {
      const result = await triggerKpiCalculateAll(periodMonth);
      showToast(`已完成 ${result.calculated} 名医生 KPI 计算`);
      refreshRankings();
    } catch {
      showToast('KPI 计算失败，请稍后重试');
    } finally {
      setCalculating(false);
    }
  };

  const handleOpenDetail = async (doctorKey: string, doctorName?: string) => {
    setDetailLoading(true);
    setDetailDoctorName(doctorName || doctorKey);
    try {
      const detail = await getAdminKpiDetail(doctorKey, toPeriodMonth(period));
      setDetailData(detail);
    } catch {
      showToast('KPI 明细加载失败');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleOpenResidentDrill = async (metricCode: string, metricName: string) => {
    if (!detailData) return;
    setResidentDrillLoading(true);
    setResidentDrillMetricName(metricName);
    try {
      const drill = await getAdminKpiResidentDrill(detailData.doctorKey, metricCode, detailData.period);
      setResidentDrillData(drill);
    } catch {
      showToast('居民级下钻加载失败');
    } finally {
      setResidentDrillLoading(false);
    }
  };

  return (
    <div className="p-6 space-y-6 relative">

      {/* Toast */}
      {toast && <Toast message={toast} onClose={() => setToast(null)} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-gray-900">KPI 绩效</h1>
            <DataLevelBadge level="real" />
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            家医团队核心指标 · {periodLabel}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Period selector */}
          <div className="flex items-center bg-gray-100 rounded-lg p-1 gap-1">
            {PERIODS.map(p => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                  period === p
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          {/* Export */}
          <button
            onClick={() => {
              let csv = '';
              let filename = '';
              if (activeTab === 'ranking' && rankings.length > 0) {
                const headers = ['排名', '医生', '总分', '活跃权重', '等级', '成熟度'];
                const rows = rankings.map(r => [
                  String(r.rank), r.doctorName ?? r.doctorKey,
                  String(r.totalScore), String(r.activeWeight), r.tier, r.maturity,
                ]);
                csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
                filename = `KPI排行榜_${period}_${new Date().toISOString().slice(0, 10)}.csv`;
              } else {
                const headers = ['团队', '有效签约率', '随访覆盖率', 'CareGap关闭率', '高血压控制率', '糖尿病控制率', '满意度分'];
                const rows = teams.map(t => [
                  t.teamName,
                  `${t.effectiveContractRate}%`, `${t.followupCoverageRate}%`,
                  `${t.careGapCloseRate}%`, `${t.htnControlRate}%`, `${t.dmControlRate}%`,
                  String(t.satisfactionScore),
                ]);
                csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
                filename = `KPI团队概览_${period}_${new Date().toISOString().slice(0, 10)}.csv`;
              }
              const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url; a.download = filename; a.click();
              URL.revokeObjectURL(url);
              showToast('导出成功');
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            导出报告
          </button>
          <BarChart2 className="w-5 h-5 text-gray-300" />
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-xl bg-slate-100 p-1 w-fit">
        <button
          onClick={() => setActiveTab('overview')}
          className={`rounded-lg px-4 py-2 text-sm font-bold transition-all ${
            activeTab === 'overview' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'
          }`}
        >
          团队总览
        </button>
        <button
          onClick={() => setActiveTab('ranking')}
          className={`rounded-lg px-4 py-2 text-sm font-bold transition-all ${
            activeTab === 'ranking' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'
          }`}
        >
          医生 KPI 排行榜
        </button>
      </div>

      {activeTab === 'overview' && (
        <>
          {/* Team cards */}
          <div className="grid grid-cols-3 gap-4">
            {teams.map(t => {
              const isActive = selected?.teamId === t.teamId;
              const ecr = t.effectiveContractRate;
              const cgr = t.careGapCloseRate;
              return (
                <button
                  key={t.teamId}
                  onClick={() => setSelected(t)}
                  className={`rounded-xl border p-5 text-left transition-all ${
                    isActive
                      ? 'border-2 border-blue-500 bg-blue-50 shadow-md'
                      : 'bg-white border-gray-100 shadow-sm hover:border-blue-200 hover:shadow'
                  }`}
                >
                  <p className={`text-sm font-bold ${isActive ? 'text-blue-800' : 'text-gray-800'}`}>
                    {t.teamName}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {t.memberCount ?? 0} 人 · 薄弱项 {t.weakestDimension || '—'}
                  </p>
                  <p className={`text-2xl font-black mt-2 ${isActive ? 'text-blue-900' : 'text-gray-900'}`}>
                    {t.effectiveContractCount}
                    <span className="text-sm font-normal text-gray-400 ml-1">人</span>
                  </p>
                  <div className="flex items-center justify-between mt-3">
                    <div className="text-center">
                      <p className={`text-base font-black tabular-nums ${textColor(ecr, 90)}`}>{ecr}%</p>
                      <p className="text-xs text-gray-400 mt-0.5">有效签约</p>
                    </div>
                    <div className="w-px h-8 bg-gray-200" />
                    <div className="text-center">
                      <p className={`text-base font-black tabular-nums ${textColor(cgr, 75)}`}>{cgr}%</p>
                      <p className="text-xs text-gray-400 mt-0.5">Gap关闭</p>
                    </div>
                    <div className="w-px h-8 bg-gray-200" />
                    <div className="text-center">
                      <p className="text-base font-black tabular-nums text-amber-500">
                        {(t.satisfactionScore ?? 0).toFixed(1)}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">满意度</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detail section */}
          {selected && (
            <div className="grid grid-cols-2 gap-6">

          {/* Left: Radar + Satisfaction */}
          <div className="space-y-4">
            {/* Radar */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
              <h2 className="text-sm font-bold text-gray-700 mb-1">
                {selected.teamName} · 六维雷达图
              </h2>
              <p className="text-xs text-gray-400 mb-2">{periodLabel} 数据</p>
              <ResponsiveContainer width="100%" height={260}>
                <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="75%">
                  <PolarGrid stroke="#e5e7eb" />
                  <PolarAngleAxis
                    dataKey="axis"
                    tick={{ fontSize: 11, fill: '#6b7280', fontWeight: 600 }}
                  />
                  <PolarRadiusAxis
                    angle={90}
                    domain={[0, 100]}
                    tick={{ fontSize: 9, fill: '#9ca3af' }}
                    tickCount={4}
                  />
                  <Radar
                    name={selected.teamName}
                    dataKey="value"
                    stroke="#3b82f6"
                    fill="#3b82f6"
                    fillOpacity={0.18}
                    strokeWidth={2}
                  />
                </RadarChart>
              </ResponsiveContainer>
              {/* Legend */}
              <div className="flex items-center justify-center gap-4 mt-1">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-blue-500" />
                  <span className="text-xs text-gray-500">{selected.teamName}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-0.5 border-t-2 border-dashed border-gray-300" />
                  <span className="text-xs text-gray-400">目标基准线</span>
                </div>
              </div>
            </div>

            {/* Satisfaction card */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
              <h2 className="text-sm font-bold text-gray-700 mb-4">居民满意度</h2>
              <div className="flex items-center gap-5">
                <div className="text-center">
                  <p className="text-4xl font-black text-amber-500">
                    {(selected.satisfactionScore ?? 0).toFixed(1)}
                  </p>
                  <div className="flex justify-center mt-1">
                    {[1, 2, 3, 4, 5].map(s => (
                      <span
                        key={s}
                        className={
                          s <= Math.round(selected.satisfactionScore ?? 0)
                            ? 'text-amber-400 text-base'
                            : 'text-gray-200 text-base'
                        }
                      >
                        ★
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-gray-400 mt-1">综合评分</p>
                </div>
                <div className="flex-1 space-y-3">
                  {[
                    { label: '服务态度', score: 4.8 },
                    { label: '专业水平', score: 4.6 },
                    { label: '响应速度', score: 4.5 },
                  ].map(item => (
                    <div key={item.label}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-gray-600 font-medium">{item.label}</span>
                        <span className="font-bold text-amber-500">★{item.score}</span>
                      </div>
                      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-400 rounded-full"
                          style={{ width: `${(item.score / 5) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-gray-50 grid grid-cols-3 gap-3 text-center">
                <div>
                  <p className="text-sm font-black text-gray-900">286</p>
                  <p className="text-xs text-gray-400">累计评价</p>
                </div>
                <div>
                  <p className="text-sm font-black text-emerald-600">92%</p>
                  <p className="text-xs text-gray-400">好评率</p>
                </div>
                <div>
                  <p className="text-sm font-black text-blue-600">23</p>
                  <p className="text-xs text-gray-400">本月新增</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right: KPI bars */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-sm font-bold text-gray-700">KPI 明细指标</h2>
                <p className="text-xs text-gray-400 mt-0.5">{selected.teamName}</p>
              </div>
              <div className="flex items-center gap-2 text-xs text-gray-400">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" />达标
                <span className="inline-block w-2 h-2 rounded-full bg-amber-400 ml-1" />接近
                <span className="inline-block w-2 h-2 rounded-full bg-red-400 ml-1" />未达
              </div>
            </div>
            <div className="space-y-5">
              {KPI_DEFS.map((def, idx) => (
                <KpiRow
                  key={def.key}
                  def={def}
                  value={getStatValue(selected, def.key)}
                  onDrill={() => setActiveTab('ranking')}
                />
              ))}
            </div>

            {/* Summary row */}
            <div className="mt-6 pt-4 border-t border-gray-100">
              <div className="grid grid-cols-3 gap-3 text-center">
                {(() => {
                  let reached = 0;
                  KPI_DEFS.forEach(d => {
                    if (getStatValue(selected, d.key) >= d.target) reached++;
                  });
                  const total = KPI_DEFS.length;
                  return (
                    <>
                      <div>
                        <p className="text-xl font-black text-gray-900">{reached}/{total}</p>
                        <p className="text-xs text-gray-400 mt-0.5">指标达标</p>
                      </div>
                      <div>
                        <p className="text-xl font-black text-blue-600">
                          {Math.round(
                            KPI_DEFS.reduce((sum, d) => sum + getStatValue(selected, d.key), 0) / total
                          )}%
                        </p>
                        <p className="text-xs text-gray-400 mt-0.5">平均完成率</p>
                      </div>
                      <div>
                        <p className="text-xl font-black text-amber-500">
                          {(selected.satisfactionScore ?? 0).toFixed(1)}
                        </p>
                        <p className="text-xs text-gray-400 mt-0.5">满意度得分</p>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
            </div>
          )}
        </>
      )}

      {activeTab === 'ranking' && (
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-base font-black text-slate-900">医生 KPI 排行榜</h2>
              <p className="mt-1 text-xs text-slate-500">五维 KPI 得分、档位与口径成熟度</p>
            </div>
            <button
              onClick={handleTriggerCalculation}
              disabled={calculating}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
            >
              {calculating && <Loader2 className="h-4 w-4 animate-spin" />}
              触发计算
            </button>
          </div>

          {rankingLoading ? (
            <LoadingView text="正在加载医生 KPI 排行榜" />
          ) : rankingError ? (
            <ErrorView text="排行榜加载失败，请稍后重试" />
          ) : rankings.length === 0 ? (
            <EmptyView text="暂无 KPI 排行数据，请先触发计算" />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-100">
              <table className="min-w-full divide-y divide-slate-100 text-sm">
                <thead className="bg-slate-50 text-xs font-bold text-slate-500">
                  <tr>
                    <th className="px-4 py-3 text-left">排名</th>
                    <th className="px-4 py-3 text-left">医生</th>
                    <th className="px-4 py-3 text-left">总分</th>
                    <th className="px-4 py-3 text-left">档位</th>
                    <th className="px-4 py-3 text-left">可用权重</th>
                    <th className="px-4 py-3 text-left">口径</th>
                    <th className="px-4 py-3 text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {rankings.map((item) => {
                    const comparable = isComparable(item);
                    const tierTone =
                      item.tier === 'A' ? 'bg-emerald-50 text-emerald-700' :
                      item.tier === 'B' ? 'bg-blue-50 text-blue-700' :
                      item.tier === 'C' ? 'bg-amber-50 text-amber-700' :
                      'bg-red-50 text-red-700';
                    return (
                      <tr key={item.doctorKey} className={comparable ? '' : 'bg-slate-50 text-slate-400'}>
                        <td className="px-4 py-3 font-black">
                          {comparable ? `#${item.rank}` : '░'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{item.doctorName || item.doctorKey}</div>
                          {!comparable && (
                            <div className="mt-1 text-[11px] text-amber-600">口径未成熟</div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-black text-slate-900">{item.totalScore.toFixed(1)}</td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2 py-1 text-xs font-black ${tierTone}`}>
                            {item.tier || '--'}
                          </span>
                        </td>
                        <td
                          className="px-4 py-3 text-slate-600"
                          title={comparable ? undefined : '暂不建议横向比较'}
                        >
                          {item.activeWeight}/100
                        </td>
                        <td className="px-4 py-3 text-slate-600">{item.maturity}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => handleOpenDetail(item.doctorKey, item.doctorName)}
                            className="text-sm font-bold text-blue-600 hover:text-blue-800"
                          >
                            查看测算
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {detailLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20">
          <div className="rounded-2xl bg-white px-5 py-4 text-sm font-bold text-slate-600 shadow-xl">
            正在加载 KPI 明细...
          </div>
        </div>
      )}

      {detailData && !detailLoading && (
        <KpiDetailDrawer
          doctorName={detailDoctorName}
          detail={detailData}
          onClose={() => setDetailData(null)}
          onOpenResidentDrill={handleOpenResidentDrill}
        />
      )}

      {residentDrillLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20">
          <div className="rounded-2xl bg-white px-5 py-4 text-sm font-bold text-slate-600 shadow-xl">
            正在加载居民级明细...
          </div>
        </div>
      )}

      {residentDrillData && !residentDrillLoading && (
        <ResidentDrillDrawer
          data={residentDrillData}
          metricName={residentDrillMetricName}
          onClose={() => setResidentDrillData(null)}
        />
      )}
    </div>
  );
};

export default MedKpiStatsPage;
