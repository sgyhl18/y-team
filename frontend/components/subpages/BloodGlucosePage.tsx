import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft, Plus, X, Save, AlertTriangle, CheckCircle, TrendingDown,
} from 'lucide-react';
import { PersonaKey } from '../../types';
import { getVitals, recordVital, VitalData } from '../../api';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, ReferenceArea,
} from 'recharts';

// ─── Types ───────────────────────────────────────────────────────────────────

interface BloodGlucosePageProps {
  onBack: () => void;
  persona: PersonaKey;
}

type GlucoseType = '空腹' | '餐后2小时' | '睡前' | '随机';
type FilterType = '全部' | GlucoseType;
type TimeRange = '近7天' | '近30天';

interface GlucosePoint {
  date: string;       // e.g. "02-19"
  bg: number;
  type: GlucoseType;
  fullDate: string;   // ISO or display string, for stats
}

// ─── Constants ───────────────────────────────────────────────────────────────

const TYPE_COLORS: Record<GlucoseType, string> = {
  '空腹':     '#6366f1', // indigo
  '餐后2小时': '#f97316', // orange
  '随机':     '#9ca3af', // gray
  '睡前':     '#a855f7', // purple
};

const TARGET_RANGES: Record<GlucoseType, { low: number; high: number }> = {
  '空腹':     { low: 3.9, high: 6.1 },
  '餐后2小时': { low: 3.9, high: 7.8 },
  '睡前':     { low: 5.0, high: 8.0 },
  '随机':     { low: 3.9, high: 11.1 },
};

const LOW_THRESHOLD = 3.9;

const MOCK_DATA: GlucosePoint[] = [
  { date: '02-19', bg: 7.2,  type: '空腹',     fullDate: '2025-02-19' },
  { date: '02-19', bg: 10.5, type: '餐后2小时', fullDate: '2025-02-19' },
  { date: '02-20', bg: 6.8,  type: '空腹',     fullDate: '2025-02-20' },
  { date: '02-21', bg: 9.8,  type: '餐后2小时', fullDate: '2025-02-21' },
  { date: '02-22', bg: 7.5,  type: '空腹',     fullDate: '2025-02-22' },
  { date: '02-23', bg: 3.2,  type: '空腹',     fullDate: '2025-02-23' },
  { date: '02-24', bg: 8.9,  type: '餐后2小时', fullDate: '2025-02-24' },
];

const FILTER_OPTIONS: FilterType[] = ['全部', '空腹', '餐后2小时', '随机', '睡前'];
const TIME_RANGES: TimeRange[] = ['近7天', '近30天'];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function parseSourceType(source: string): GlucoseType {
  if (!source) return '随机';
  if (source.includes('空腹')) return '空腹';
  if (source.includes('餐后')) return '餐后2小时';
  if (source.includes('睡前')) return '睡前';
  return '随机';
}

function vitalToPoint(v: VitalData): GlucosePoint {
  const dt = v.measuredAt || '';
  const date = dt.length >= 10 ? dt.substring(5, 10) : dt;
  return {
    date,
    bg: Number(v.value1),
    type: parseSourceType(v.source),
    fullDate: dt,
  };
}

function isInRange(bg: number, type: GlucoseType): boolean {
  const { low, high } = TARGET_RANGES[type];
  return bg >= low && bg <= high;
}

function formatDate(iso: string): string {
  if (!iso) return '';
  return iso.substring(5, 10);
}

function renderGlucoseTrendSummary(latest: GlucosePoint | null, previous: GlucosePoint | null): string {
  if (!latest) return '暂无血糖记录，补充测量后可生成趋势说明。';
  if (!previous) return `最新值 ${latest.bg} mmol/L，当前缺少对比记录，建议继续按固定时段测量。`;
  const diff = Number((latest.bg - previous.bg).toFixed(1));
  const trend = diff > 0 ? '较上次上升' : diff < 0 ? '较上次下降' : '较上次持平';
  const range = TARGET_RANGES[latest.type];
  const band = latest.bg < range.low
    ? '偏低，请警惕低血糖'
    : latest.bg > range.high
      ? '偏高，建议加强饮食和药物管理'
      : '在目标范围内';
  return `最新值 ${latest.bg} mmol/L，${trend}${diff === 0 ? '' : ` ${Math.abs(diff)}`}，${band}。`;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

interface SummaryCardProps {
  label: string;
  children: React.ReactNode;
  sub?: string;
  accent?: 'indigo' | 'green' | 'red' | 'yellow';
}

const SummaryCard: React.FC<SummaryCardProps> = ({ label, children, sub, accent = 'indigo' }) => {
  const accentMap: Record<string, string> = {
    indigo: 'text-indigo-600',
    green:  'text-emerald-600',
    red:    'text-red-500',
    yellow: 'text-amber-500',
  };
  return (
    <div className="flex-1 bg-white rounded-2xl p-3 shadow-sm border border-gray-100 flex flex-col gap-1 min-w-0">
      <p className="text-[10px] text-gray-400 font-medium truncate">{label}</p>
      <div className={`text-[13px] font-bold leading-snug ${accentMap[accent]}`}>{children}</div>
      {sub && <p className="text-[9px] text-gray-400 leading-tight">{sub}</p>}
    </div>
  );
};

// Custom dot for chart colored by type
const TypedDot = (props: any) => {
  const { cx, cy, payload } = props;
  if (!payload || cx === undefined || cy === undefined) return null;
  const color = TYPE_COLORS[payload.type as GlucoseType] || '#6366f1';
  return <circle cx={cx} cy={cy} r={4} fill={color} stroke="#fff" strokeWidth={1.5} />;
};

// Custom tooltip
const CustomTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload as GlucosePoint;
  const color = TYPE_COLORS[d.type] || '#6366f1';
  return (
    <div className="bg-white border border-gray-100 rounded-xl px-3 py-2 shadow-lg text-xs">
      <p className="font-bold text-gray-800">{d.bg} <span className="font-normal text-gray-400">mmol/L</span></p>
      <p style={{ color }} className="font-medium">{d.type}</p>
      <p className="text-gray-400">{d.date}</p>
    </div>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────

const BloodGlucosePage: React.FC<BloodGlucosePageProps> = ({ onBack, persona }) => {
  const [records, setRecords] = useState<VitalData[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<TimeRange>('近7天');
  const [filter, setFilter] = useState<FilterType>('全部');
  const [showForm, setShowForm] = useState(false);

  // Form state
  const [formValue, setFormValue] = useState('');
  const [formType, setFormType] = useState<GlucoseType>('空腹');
  const [formDate, setFormDate] = useState(() => new Date().toISOString().substring(0, 10));
  const [formTime, setFormTime] = useState(() => new Date().toTimeString().substring(0, 5));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    getVitals(persona, 'blood_glucose')
      .then(setRecords)
      .catch(() => setRecords([]))
      .finally(() => setLoading(false));
  }, [persona]);

  // Convert API records → GlucosePoints, or use mock
  const allPoints: GlucosePoint[] = useMemo(() => {
    if (records.length > 0) {
      return [...records].reverse().map(vitalToPoint);
    }
    return MOCK_DATA;
  }, [records]);

  // Filter by time range
  const rangePoints: GlucosePoint[] = useMemo(() => {
    const days = timeRange === '近7天' ? 7 : 30;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    // For mock data (no year info), just take last N by index
    if (records.length === 0) {
      return allPoints.slice(-days * 4); // generous slice for mock
    }
    return allPoints.filter(p => {
      const d = new Date(p.fullDate);
      return !isNaN(d.getTime()) && d >= cutoff;
    });
  }, [allPoints, timeRange, records.length]);

  // Filter by type for chart
  const chartPoints: GlucosePoint[] = useMemo(() => {
    if (filter === '全部') return rangePoints;
    return rangePoints.filter(p => p.type === filter);
  }, [rangePoints, filter]);
  const latestPoint = chartPoints.length > 0 ? chartPoints[chartPoints.length - 1] : null;
  const previousPoint = chartPoints.length > 1 ? chartPoints[chartPoints.length - 2] : null;

  // ─── Summary Calculations ─────────────────────────────────────────────────

  const fastingPoints = useMemo(() => rangePoints.filter(p => p.type === '空腹'), [rangePoints]);
  const postmealPoints = useMemo(() => rangePoints.filter(p => p.type === '餐后2小时'), [rangePoints]);

  const avgFasting = fastingPoints.length > 0
    ? (fastingPoints.reduce((s, p) => s + p.bg, 0) / fastingPoints.length).toFixed(1)
    : null;
  const avgPostmeal = postmealPoints.length > 0
    ? (postmealPoints.reduce((s, p) => s + p.bg, 0) / postmealPoints.length).toFixed(1)
    : null;

  const totalMeasurements = rangePoints.length;
  const inRangeCount = rangePoints.filter(p => isInRange(p.bg, p.type)).length;
  const inRangeRate = totalMeasurements > 0
    ? Math.round((inRangeCount / totalMeasurements) * 100)
    : 0;

  const lowGlucosePoints = rangePoints.filter(p => p.bg < LOW_THRESHOLD);
  const lowCount = lowGlucosePoints.length;

  // Max / Min
  const maxPoint = rangePoints.length > 0
    ? rangePoints.reduce((m, p) => p.bg > m.bg ? p : m, rangePoints[0])
    : null;
  const minPoint = rangePoints.length > 0
    ? rangePoints.reduce((m, p) => p.bg < m.bg ? p : m, rangePoints[0])
    : null;

  const uniqueDays = useMemo(() => {
    const set = new Set(rangePoints.map(p => p.date));
    return set.size;
  }, [rangePoints]);

  // ─── Insight ──────────────────────────────────────────────────────────────

  type InsightLevel = 'green' | 'yellow' | 'red';
  const insightLevel: InsightLevel = useMemo((): InsightLevel => {
    if (lowCount > 0) return 'red';
    const fOk = avgFasting ? Number(avgFasting) <= 6.1 : true;
    const pOk = avgPostmeal ? Number(avgPostmeal) <= 7.8 : true;
    return fOk && pOk ? 'green' : 'yellow';
  }, [lowCount, avgFasting, avgPostmeal]);

  const insightConfig: Record<InsightLevel, { bg: string; border: string; icon: React.ReactNode; text: string }> = {
    green: {
      bg: 'bg-emerald-50',
      border: 'border-emerald-100',
      icon: <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />,
      text: avgFasting && avgPostmeal
        ? `${timeRange}空腹平均 ${avgFasting}，餐后平均 ${avgPostmeal}，控制良好，继续保持`
        : avgFasting
        ? `${timeRange}空腹平均 ${avgFasting}，血糖控制良好，继续保持`
        : `${timeRange}血糖数据偏少，建议完善空腹与餐后记录`,
    },
    yellow: {
      bg: 'bg-amber-50',
      border: 'border-amber-100',
      icon: <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />,
      text: avgFasting && avgPostmeal
        ? `${timeRange}空腹平均 ${avgFasting}，餐后平均 ${avgPostmeal}，餐后偏高，建议关注主食量`
        : avgPostmeal
        ? `${timeRange}餐后平均 ${avgPostmeal}，偏高，建议关注主食量与运动`
        : `${timeRange}空腹平均 ${avgFasting}，偏高，建议咨询医生`,
    },
    red: {
      bg: 'bg-red-50',
      border: 'border-red-100',
      icon: <TrendingDown className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />,
      text: `${timeRange}出现 ${lowCount} 次低血糖（最低 ${minPoint?.bg ?? '--'}），建议复核用药与进食间隔`,
    },
  };

  // ─── Reference Lines ──────────────────────────────────────────────────────

  const showFastingLines = filter === '全部' || filter === '空腹';
  const showPostmealLines = filter === '全部' || filter === '餐后2小时';
  const showBedtimeLines = filter === '睡前';
  const showRandomLines = filter === '随机';

  // ─── Chart Y domain ───────────────────────────────────────────────────────

  const yMin = Math.max(2, Math.floor(Math.min(...chartPoints.map(p => p.bg), 3.9) - 0.5));
  const yMax = Math.ceil(Math.max(...chartPoints.map(p => p.bg), 8) + 0.5);

  // ─── Save Handler ─────────────────────────────────────────────────────────

  const handleSave = async () => {
    const val = parseFloat(formValue);
    if (isNaN(val) || val < 1 || val > 35) {
      setFormError('请输入有效血糖值（1–35 mmol/L）');
      return;
    }
    setFormError(null);
    setSaving(true);
    const measuredAt = `${formDate}T${formTime}:00`;
    try {
      const saved = await recordVital(persona, {
        metricType: 'blood_glucose',
        value1: val,
        unit: 'mmol/L',
        source: formType,
        measuredAt,
      });
      setRecords(prev => [saved, ...prev]);
      // Write evidence to localStorage for CARE GAP closure (li_mother demo)
      if (persona === 'li_mother') {
        try {
          const existing = JSON.parse(localStorage.getItem('gryby_metric_result_li_mother') || '{}');
          const updated = {
            ...existing,
            hba1c: val,
            measuredAt: new Date().toISOString(),
            measuredBy: '自测上传',
            location: '居家自测',
            evidenceFor: [...new Set([...(existing.evidenceFor || []), 'DM_HBA1C_Q3', 'DM_BP_CTRL', 'HTN_BP_MEAS_Q1'])],
          };
          localStorage.setItem('gryby_metric_result_li_mother', JSON.stringify(updated));
          window.dispatchEvent(new CustomEvent('gryby:metric_done', { detail: updated }));
        } catch { /* ignore */ }
      }
      setFormValue('');
      setShowForm(false);
    } catch {
      setFormError('保存失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  const insight = insightConfig[insightLevel];

  return (
    <div className="min-h-full bg-gray-50 flex flex-col">

      {/* Header */}
      <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-20">
        <button
          onClick={onBack}
          className="p-1.5 -ml-1.5 text-gray-500 active:bg-gray-100 rounded-lg"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-bold text-gray-900 text-base flex-1">血糖详情</h1>
      </div>

      <div className="flex-1 px-4 py-4 space-y-4 pb-28">

        {/* Summary Cards */}
        <div className="flex gap-2.5">
          {/* Card 1: Average */}
          <SummaryCard label={`${timeRange}平均`} accent="indigo">
            {avgFasting && avgPostmeal ? (
              <span className="text-[12px]">空腹 {avgFasting} / 餐后 {avgPostmeal}<br />
                <span className="text-[9px] font-normal text-gray-400">mmol/L</span>
              </span>
            ) : avgFasting ? (
              <span>空腹 {avgFasting}<br />
                <span className="text-[9px] font-normal text-gray-400">补充餐后记录</span>
              </span>
            ) : avgPostmeal ? (
              <span>餐后 {avgPostmeal}<br />
                <span className="text-[9px] font-normal text-gray-400">补充空腹记录</span>
              </span>
            ) : (
              <span className="text-gray-400 text-xs font-normal">暂无数据</span>
            )}
          </SummaryCard>

          {/* Card 2: In-range count */}
          <SummaryCard
            label="达标次数"
            accent={inRangeRate >= 70 ? 'green' : inRangeRate >= 50 ? 'yellow' : 'red'}
            sub="按测量条目统计"
          >
            {totalMeasurements > 0 ? `${inRangeCount}/${totalMeasurements}次` : '--'}
          </SummaryCard>

          {/* Card 3: Low glucose risk */}
          <SummaryCard
            label="低血糖风险"
            accent={lowCount > 0 ? 'red' : 'green'}
            sub={`<${LOW_THRESHOLD} mmol/L`}
          >
            <span className={lowCount > 0 ? 'text-red-500' : 'text-emerald-600'}>
              {lowCount}次
            </span>
          </SummaryCard>
        </div>

        {/* Time Range Switcher */}
        <div className="bg-gray-100 p-1 rounded-xl flex gap-1">
          {TIME_RANGES.map(r => (
            <button
              key={r}
              onClick={() => setTimeRange(r)}
              className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
                timeRange === r
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-gray-500'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        {/* Type Filter Buttons */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {FILTER_OPTIONS.map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-all shrink-0 ${
                filter === f
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : 'bg-white text-gray-500 border-gray-200'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {/* Main Chart */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-gray-900 text-sm">血糖趋势</h3>
            {/* Legend */}
            <div className="flex items-center gap-2.5">
              {(filter === '全部' ? (['空腹', '餐后2小时'] as GlucoseType[]) : filter !== '全部' ? [filter as GlucoseType] : []).map(t => (
                <div key={t} className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full inline-block" style={{ background: TYPE_COLORS[t] }} />
                  <span className="text-[9px] text-gray-500">{t}</span>
                </div>
              ))}
            </div>
          </div>
          {loading ? (
            <div className="h-48 flex items-center justify-center">
              <div className="w-6 h-6 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : chartPoints.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-sm text-gray-400">
              当前筛选条件无数据
            </div>
          ) : (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={chartPoints}
                  margin={{ top: 8, right: 8, bottom: 4, left: -20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 9, fill: '#9ca3af' }}
                    axisLine={false}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tick={{ fontSize: 9, fill: '#9ca3af' }}
                    axisLine={false}
                    tickLine={false}
                    domain={[yMin, yMax]}
                  />
                  <Tooltip content={<CustomTooltip />} />

                  {/* Target range shading bands */}
                  {showFastingLines && (
                    <ReferenceArea y1={3.9} y2={6.1} fill="#6366f1" fillOpacity={0.07} />
                  )}
                  {showPostmealLines && (
                    <ReferenceArea y1={3.9} y2={7.8} fill="#f97316" fillOpacity={0.07} />
                  )}
                  {showBedtimeLines && (
                    <ReferenceArea y1={5.0} y2={8.0} fill="#a855f7" fillOpacity={0.07} />
                  )}
                  {showRandomLines && (
                    <ReferenceArea y1={3.9} y2={11.1} fill="#9ca3af" fillOpacity={0.06} />
                  )}

                  {/* Fasting reference lines */}
                  {showFastingLines && (
                    <>
                      <ReferenceLine
                        y={6.1}
                        stroke="#6366f1"
                        strokeDasharray="4 3"
                        strokeWidth={1}
                        label={filter === '全部'
                          ? { value: '空腹 6.1', position: 'insideTopRight', fill: '#6366f1', fontSize: 8 }
                          : { value: '6.1', position: 'insideTopRight', fill: '#6366f1', fontSize: 9 }
                        }
                      />
                      <ReferenceLine
                        y={3.9}
                        stroke="#6366f1"
                        strokeDasharray="4 3"
                        strokeWidth={1}
                        label={filter === '全部'
                          ? { value: '空腹 3.9', position: 'insideBottomRight', fill: '#6366f1', fontSize: 8 }
                          : { value: '3.9', position: 'insideBottomRight', fill: '#6366f1', fontSize: 9 }
                        }
                      />
                    </>
                  )}

                  {/* Post-meal reference lines */}
                  {showPostmealLines && (
                    <ReferenceLine
                      y={7.8}
                      stroke="#f97316"
                      strokeDasharray="4 3"
                      strokeWidth={1}
                      label={filter === '全部'
                        ? { value: '餐后 7.8', position: 'insideTopRight', fill: '#f97316', fontSize: 8 }
                        : { value: '7.8', position: 'insideTopRight', fill: '#f97316', fontSize: 9 }
                      }
                    />
                  )}

                  {/* Bedtime reference lines */}
                  {showBedtimeLines && (
                    <>
                      <ReferenceLine y={8.0} stroke="#a855f7" strokeDasharray="4 3" strokeWidth={1}
                        label={{ value: '8.0', position: 'insideTopRight', fill: '#a855f7', fontSize: 9 }} />
                      <ReferenceLine y={5.0} stroke="#a855f7" strokeDasharray="4 3" strokeWidth={1}
                        label={{ value: '5.0', position: 'insideBottomRight', fill: '#a855f7', fontSize: 9 }} />
                    </>
                  )}

                  {/* Random reference lines */}
                  {showRandomLines && (
                    <ReferenceLine y={11.1} stroke="#9ca3af" strokeDasharray="4 3" strokeWidth={1}
                      label={{ value: '11.1', position: 'insideTopRight', fill: '#9ca3af', fontSize: 9 }} />
                  )}

                  {/* Low glucose warning line (always) */}
                  <ReferenceLine
                    y={LOW_THRESHOLD}
                    stroke="#ef4444"
                    strokeDasharray="2 3"
                    strokeWidth={1}
                    label={{ value: '低血糖 3.9', position: 'insideBottomLeft', fill: '#ef4444', fontSize: 8 }}
                  />

                  <Line
                    type="monotone"
                    dataKey="bg"
                    stroke="#e5e7eb"
                    strokeWidth={1}
                    strokeDasharray="4 3"
                    dot={<TypedDot />}
                    activeDot={{ r: 6, fill: '#6366f1' }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
          <p className="text-xs font-black text-gray-900">
            最新: {latestPoint ? `${latestPoint.bg} mmol/L` : '—'}
            <span className="ml-1 text-[10px] font-normal text-gray-400">
              {latestPoint ? `${latestPoint.date} · ${latestPoint.type}` : ''}
            </span>
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-gray-600">
            {renderGlucoseTrendSummary(latestPoint, previousPoint)}
          </p>
        </div>

        {/* Insights Card */}
        <div className={`rounded-2xl p-4 border ${insight.bg} ${insight.border} flex gap-2.5`}>
          {insight.icon}
          <p className="text-[12px] text-gray-700 font-medium leading-relaxed">{insight.text}</p>
        </div>

        {/* Statistics Section */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-50">
            <h3 className="font-bold text-gray-900 text-sm">统计数据</h3>
          </div>
          <div className="divide-y divide-gray-50">
            <div className="flex px-4 py-3 items-center justify-between">
              <span className="text-xs text-gray-500">测量次数</span>
              <span className="text-sm font-bold text-gray-900">{totalMeasurements} 次</span>
            </div>
            <div className="flex px-4 py-3 items-center justify-between">
              <span className="text-xs text-gray-500">测量天数</span>
              <span className="text-sm font-bold text-gray-900">{uniqueDays} 天</span>
            </div>
            <div className="flex px-4 py-3 items-center justify-between">
              <span className="text-xs text-gray-500">最高记录</span>
              {maxPoint ? (
                <span className="text-sm font-bold text-red-500">
                  {maxPoint.bg} mmol/L
                  <span className="text-[10px] font-normal text-gray-400 ml-1">{maxPoint.date}</span>
                </span>
              ) : (
                <span className="text-sm text-gray-400">--</span>
              )}
            </div>
            <div className="flex px-4 py-3 items-center justify-between">
              <span className="text-xs text-gray-500">最低记录</span>
              {minPoint ? (
                <span className={`text-sm font-bold ${minPoint.bg < LOW_THRESHOLD ? 'text-red-500' : 'text-emerald-600'}`}>
                  {minPoint.bg} mmol/L
                  <span className="text-[10px] font-normal text-gray-400 ml-1">{minPoint.date}</span>
                </span>
              ) : (
                <span className="text-sm text-gray-400">--</span>
              )}
            </div>
            <div className="flex px-4 py-3 items-center justify-between">
              <span className="text-xs text-gray-500">达标率</span>
              <span className={`text-sm font-bold ${inRangeRate >= 70 ? 'text-emerald-600' : inRangeRate >= 50 ? 'text-amber-500' : 'text-red-500'}`}>
                {totalMeasurements > 0 ? `${inRangeRate}%` : '--'}
              </span>
            </div>
          </div>
        </div>

      </div>

      {/* Floating + Button */}
      {!showForm && (
        <button
          onClick={() => setShowForm(true)}
          className="fixed bottom-24 right-5 z-30 w-13 h-13 bg-indigo-600 text-white rounded-full shadow-lg flex items-center justify-center active:scale-95 transition-transform"
          style={{ width: 52, height: 52 }}
          aria-label="添加血糖记录"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      {/* Slide-up Entry Form */}
      {showForm && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/30 z-30"
            onClick={() => setShowForm(false)}
          />
          {/* Sheet */}
          <div className="fixed bottom-0 left-0 right-0 z-40 bg-white rounded-t-3xl shadow-2xl px-5 pt-5 pb-safe-bottom"
            style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 24px)' }}
          >
            {/* Handle */}
            <div className="w-10 h-1 bg-gray-200 rounded-full mx-auto mb-4" />

            {/* Header */}
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-bold text-gray-900">录入血糖</h2>
              <button
                onClick={() => { setShowForm(false); setFormError(null); }}
                className="p-1.5 text-gray-400 active:bg-gray-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Blood glucose value */}
              <div>
                <label className="text-xs font-bold text-gray-500 mb-1.5 block">血糖值 (mmol/L)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={formValue}
                  onChange={e => setFormValue(e.target.value)}
                  placeholder="如 6.5"
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 text-xl font-bold text-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-300 placeholder:text-gray-300 placeholder:text-base placeholder:font-normal"
                />
                <p className="text-[10px] text-gray-400 mt-1">
                  参考范围：{TARGET_RANGES[formType].low}–{TARGET_RANGES[formType].high} mmol/L（{formType}）
                </p>
              </div>

              {/* Meal type */}
              <div>
                <label className="text-xs font-bold text-gray-500 mb-1.5 block">测量类型</label>
                <div className="flex gap-2 flex-wrap">
                  {(['空腹', '餐后2小时', '睡前', '随机'] as GlucoseType[]).map(t => (
                    <button
                      key={t}
                      onClick={() => setFormType(t)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                        formType === t
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-gray-200 bg-gray-50 text-gray-600'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Date & Time row */}
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="text-xs font-bold text-gray-500 mb-1.5 block">监测日期</label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={e => setFormDate(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                  />
                </div>
                <div className="flex-1">
                  <label className="text-xs font-bold text-gray-500 mb-1.5 block">测量时间</label>
                  <input
                    type="time"
                    value={formTime}
                    onChange={e => setFormTime(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                  />
                </div>
              </div>

              {/* Error */}
              {formError && (
                <p className="text-xs text-red-500 font-bold">{formError}</p>
              )}

              {/* Save button */}
              <button
                onClick={handleSave}
                disabled={saving || !formValue}
                className="w-full bg-indigo-600 text-white py-3.5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 active:scale-95 transition-transform disabled:opacity-50 shadow-sm"
              >
                <Save className="w-4 h-4" />
                {saving ? '保存中…' : '保存记录'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default BloodGlucosePage;
