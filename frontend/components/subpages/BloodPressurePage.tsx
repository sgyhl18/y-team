import React, { useState, useEffect } from 'react';
import {
  ChevronLeft,
  Plus,
  X,
  Save,
  Info,
  TrendingUp,
  TrendingDown,
  Minus,
  Clock,
  Calendar,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ReferenceArea,
  Legend,
} from 'recharts';
import { PersonaKey } from '../../types';
import { getManagementTasks, getVitals, recordVital, VitalData } from '../../api';

// ─── Constants ──────────────────────────────────────────────────────────────

const SBP_TARGET = 130;
const DBP_TARGET = 80;

// ─── Mock Data ───────────────────────────────────────────────────────────────

const MOCK_7D = [
  { date: '02-19', sbp: 138, dbp: 86 },
  { date: '02-20', sbp: 142, dbp: 88 },
  { date: '02-21', sbp: 135, dbp: 82 },
  { date: '02-22', sbp: 145, dbp: 90 },
  { date: '02-23', sbp: 140, dbp: 87 },
  { date: '02-24', sbp: 136, dbp: 84 },
  { date: '02-25', sbp: 139, dbp: 85 },
];

const MOCK_30D = [
  { date: '01-27', sbp: 145, dbp: 92 },
  { date: '01-28', sbp: 148, dbp: 94 },
  { date: '01-29', sbp: 143, dbp: 89 },
  { date: '01-30', sbp: 141, dbp: 88 },
  { date: '01-31', sbp: 146, dbp: 91 },
  { date: '02-01', sbp: 144, dbp: 90 },
  { date: '02-02', sbp: 140, dbp: 87 },
  { date: '02-03', sbp: 142, dbp: 88 },
  { date: '02-04', sbp: 137, dbp: 85 },
  { date: '02-05', sbp: 139, dbp: 86 },
  { date: '02-06', sbp: 143, dbp: 89 },
  { date: '02-07', sbp: 141, dbp: 87 },
  { date: '02-08', sbp: 138, dbp: 85 },
  { date: '02-09', sbp: 136, dbp: 83 },
  { date: '02-10', sbp: 140, dbp: 86 },
  { date: '02-11', sbp: 144, dbp: 90 },
  { date: '02-12', sbp: 142, dbp: 88 },
  { date: '02-13', sbp: 139, dbp: 86 },
  { date: '02-14', sbp: 137, dbp: 84 },
  { date: '02-15', sbp: 141, dbp: 87 },
  { date: '02-16', sbp: 143, dbp: 89 },
  { date: '02-17', sbp: 140, dbp: 86 },
  ...MOCK_7D,
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

interface DayEntry {
  date: string;
  sbp: number;
  dbp: number;
}

/** Extract MM-DD from an ISO date/datetime string */
function toMMDD(dt: string): string {
  // handles "2025-02-25T10:30:00" and "2025-02-25"
  return (dt || '').substring(5, 10);
}

/** Convert raw VitalData[] into aggregated daily DayEntry[] (highest SBP per day) */
function vitalsToChartData(vitals: VitalData[]): DayEntry[] {
  const map = new Map<string, DayEntry>();
  for (const v of vitals) {
    const date = toMMDD(v.measuredAt);
    const sbp = Number(v.value1);
    const dbp = Number(v.value2 ?? 0);
    const existing = map.get(date);
    if (!existing || sbp > existing.sbp) {
      map.set(date, { date, sbp, dbp });
    }
  }
  // Sort ascending by date string (MM-DD lexicographic — good enough for within-year data)
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

function calcAvg(data: DayEntry[]): { sbp: number; dbp: number } {
  if (data.length === 0) return { sbp: 0, dbp: 0 };
  const sbp = Math.round(data.reduce((s, d) => s + d.sbp, 0) / data.length);
  const dbp = Math.round(data.reduce((s, d) => s + d.dbp, 0) / data.length);
  return { sbp, dbp };
}

function calcTargetDays(data: DayEntry[]): number {
  return data.filter(d => d.sbp < SBP_TARGET && d.dbp < DBP_TARGET).length;
}

type FluctuationLevel = '低' | '中' | '高';

function calcFluctuation(data: DayEntry[]): { level: FluctuationLevel; maxDiff: number } {
  if (data.length === 0) return { level: '低', maxDiff: 0 };
  const sbpMax = Math.max(...data.map(d => d.sbp));
  const sbpMin = Math.min(...data.map(d => d.sbp));
  const maxDiff = sbpMax - sbpMin;
  const level: FluctuationLevel = maxDiff >= 20 ? '高' : maxDiff >= 10 ? '中' : '低';
  return { level, maxDiff };
}

interface InsightConfig {
  status: 'good' | 'warning' | 'poor';
  summary: string;
  trend: string;
  compliance: string;
  risk: string;
  nextStep: string;
  bg: string;
  border: string;
  textColor: string;
  labelColor: string;
}

function buildInsight(
  avg: { sbp: number; dbp: number },
  targetDays: number,
  total: number,
  fluctLevel: FluctuationLevel,
  sbpDiff: number,
): InsightConfig {
  const ratio = total > 0 ? targetDays / total : 0;

  const trendText = sbpDiff === 0
    ? '与上期持平'
    : sbpDiff > 0
    ? `较上期收缩压升高 ${sbpDiff} mmHg`
    : `较上期收缩压降低 ${Math.abs(sbpDiff)} mmHg（改善）`;

  const complianceText = `${targetDays}/${total} 天达标（目标 <${SBP_TARGET}/${DBP_TARGET} mmHg）`;

  const fluctRisk: Record<FluctuationLevel, string> = {
    '低': '波动较小，血压稳定',
    '中': '波动中等，注意避免情绪激动和晨峰高血压',
    '高': '波动较大，警惕高血压危象，应避免剧烈运动',
  };

  if (avg.sbp < SBP_TARGET && avg.dbp < DBP_TARGET && ratio >= 5 / 7) {
    return {
      status: 'good',
      summary: `近${total}天平均 ${avg.sbp}/${avg.dbp} mmHg，血压控制良好`,
      trend: trendText,
      compliance: complianceText,
      risk: fluctRisk[fluctLevel],
      nextStep: '继续保持，建议每日固定时间测量以保持一致性',
      bg: 'bg-green-50',
      border: 'border-green-100',
      textColor: 'text-green-800',
      labelColor: 'text-green-600',
    };
  }
  if (ratio >= 3 / 7) {
    return {
      status: 'warning',
      summary: `近${total}天平均 ${avg.sbp}/${avg.dbp} mmHg，收缩压偏高`,
      trend: trendText,
      compliance: complianceText,
      risk: `${fluctRisk[fluctLevel]}；低盐饮食有助控压`,
      nextStep: '每日食盐<5g，增加有氧运动（每周≥150分钟中等强度）',
      bg: 'bg-yellow-50',
      border: 'border-yellow-100',
      textColor: 'text-yellow-800',
      labelColor: 'text-yellow-600',
    };
  }
  return {
    status: 'poor',
    summary: `近${total}天平均 ${avg.sbp}/${avg.dbp} mmHg，血压持续偏高`,
    trend: trendText,
    compliance: complianceText,
    risk: `${fluctRisk[fluctLevel]}；持续偏高需要医疗干预`,
    nextStep: '尽快联系主治医生评估用药方案，监测每日晨起血压',
    bg: 'bg-red-50',
    border: 'border-red-100',
    textColor: 'text-red-800',
    labelColor: 'text-red-600',
  };
}

function renderBpTrendSummary(latest: DayEntry | null, previous: DayEntry | null): string {
  if (!latest) return '暂无有效血压记录，补充测量后可生成趋势说明。';
  const latestText = `${latest.sbp}/${latest.dbp} mmHg`;
  if (!previous) return `最新值 ${latestText}，当前缺少对比记录，建议继续固定时间测量。`;
  const diff = latest.sbp - previous.sbp;
  const trend = diff > 0 ? '较上次上升' : diff < 0 ? '较上次下降' : '较上次持平';
  const band = latest.sbp < SBP_TARGET && latest.dbp < DBP_TARGET
    ? '在目标范围内'
    : latest.sbp < 140 && latest.dbp < 90
      ? '接近目标值，请继续关注'
      : '偏高，建议优先控压';
  return `最新值 ${latestText}，${trend}${diff === 0 ? '' : ` ${Math.abs(diff)} mmHg`}，${band}。`;
}

// ─── Source Options ───────────────────────────────────────────────────────────

const SOURCE_OPTIONS = ['自测', '药房', '医院'];

// ─── Today helpers ────────────────────────────────────────────────────────────

function todayISODate(): string {
  return new Date().toISOString().substring(0, 10);
}

function nowHHMM(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

// ─── Component ────────────────────────────────────────────────────────────────

interface Props {
  onBack: () => void;
  persona: PersonaKey;
}

const BloodPressurePage: React.FC<Props> = ({ onBack, persona }) => {
  // ── Data state ──
  const [vitals, setVitals] = useState<VitalData[]>([]);
  const [loading, setLoading] = useState(true);

  // ── Range selection ──
  const [range, setRange] = useState<'7d' | '30d'>('7d');

  // ── Entry form state ──
  const [showForm, setShowForm] = useState(false);
  const [formSbp, setFormSbp] = useState('');
  const [formDbp, setFormDbp] = useState('');
  const [formDate, setFormDate] = useState(todayISODate);
  const [formTime, setFormTime] = useState(nowHHMM);
  const [formSource, setFormSource] = useState('自测');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [formError, setFormError] = useState('');
  const [gapClosedMessage, setGapClosedMessage] = useState('');

  // ── Load vitals ──
  useEffect(() => {
    setLoading(true);
    getVitals(persona, 'blood_pressure')
      .then(setVitals)
      .catch(() => setVitals([]))
      .finally(() => setLoading(false));
  }, [persona]);

  // ── Derive chart data ──
  const allDayData = vitals.length > 0 ? vitalsToChartData(vitals) : MOCK_30D;
  const chartData = range === '7d' ? allDayData.slice(-7) : allDayData.slice(-30);
  const latestEntry = chartData.length > 0 ? chartData[chartData.length - 1] : null;
  const previousEntry = chartData.length > 1 ? chartData[chartData.length - 2] : null;

  // ── Statistics ──
  const days = range === '7d' ? 7 : 30;
  const avg = calcAvg(chartData);
  const targetDays = calcTargetDays(chartData);
  const { level: fluctLevel, maxDiff } = calcFluctuation(chartData);

  // Previous period comparison (for summary card 1) — must be before buildInsight
  const prevData = range === '7d' ? allDayData.slice(-14, -7) : allDayData.slice(-60, -30);
  const prevAvg = calcAvg(prevData);
  const sbpDiff = prevAvg.sbp > 0 ? avg.sbp - prevAvg.sbp : 0;

  const insight = buildInsight(avg, targetDays, chartData.length, fluctLevel, sbpDiff);

  // Best/worst records
  const maxSbpEntry = chartData.length > 0
    ? chartData.reduce((a, b) => (a.sbp >= b.sbp ? a : b))
    : null;
  const minSbpEntry = chartData.length > 0
    ? chartData.reduce((a, b) => (a.sbp <= b.sbp ? a : b))
    : null;

  // Morning average (using vitals with measuredAt hour 05-10)
  const morningVitals = vitals.filter(v => {
    const hourStr = (v.measuredAt || '').substring(11, 13);
    const hour = parseInt(hourStr, 10);
    return hour >= 5 && hour <= 10;
  });
  const morningAvg = morningVitals.length > 0
    ? calcAvg(vitalsToChartData(morningVitals))
    : null;

  const measuredDays = chartData.length;
  const insufficientData = measuredDays < 4;

  // ── Today entry check ──
  const todayMMDD = todayISODate().substring(5, 10);
  const hasTodayEntry = allDayData.some(d => d.date === todayMMDD);

  // ── Entry form save ──
  const handleSave = async () => {
    const sbp = Number(formSbp);
    const dbp = Number(formDbp);
    if (!formSbp || !formDbp || isNaN(sbp) || isNaN(dbp)) {
      setFormError('请填写收缩压和舒张压');
      return;
    }
    if (sbp < 60 || sbp > 260 || dbp < 40 || dbp > 160) {
      setFormError('请输入合理的血压数值');
      return;
    }
    setFormError('');
    setSaving(true);
    setSaveMsg('');
    setGapClosedMessage('');
    try {
      const measuredAt = `${formDate}T${formTime}:00`;
      const saved = await recordVital(persona, {
        metricType: 'blood_pressure',
        value1: sbp,
        value2: dbp,
        unit: 'mmHg',
        source: formSource,
        measuredAt,
      });
      setVitals(prev => [saved, ...prev]);
      // Write evidence to localStorage for CARE GAP closure (li_mother demo)
      if (persona === 'li_mother') {
        try {
          const existing = JSON.parse(localStorage.getItem('gryby_metric_result_li_mother') || '{}');
          const updated = {
            ...existing,
            bp: { sbp, dbp },
            measuredAt: new Date().toISOString(),
            measuredBy: '自测上传',
            location: '居家自测',
            evidenceFor: [...new Set([...(existing.evidenceFor || []), 'DM_HBA1C_Q3', 'DM_BP_CTRL', 'HTN_BP_MEAS_Q1'])],
          };
          localStorage.setItem('gryby_metric_result_li_mother', JSON.stringify(updated));
          window.dispatchEvent(new CustomEvent('gryby:metric_done', { detail: updated }));
        } catch { /* ignore */ }
      }
      setSaveMsg('保存成功');
      try {
        const tasks = await getManagementTasks(persona);
        const closedGap = tasks.find(t => t.actionType === 'blood_pressure' && t.completed);
        if (closedGap) {
          setGapClosedMessage('血压达标 - 照护缺口已关闭，健康分已更新');
        }
      } catch {
        // ignore task refresh failure
      }
      setFormSbp('');
      setFormDbp('');
      setFormDate(todayISODate());
      setFormTime(nowHHMM());
      setFormSource('自测');
      setTimeout(() => {
        setShowForm(false);
        setSaveMsg('');
      }, 800);
    } catch {
      setSaveMsg('保存失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  // ── Trend icon for compare ──
  const TrendIcon = sbpDiff > 0 ? TrendingUp : sbpDiff < 0 ? TrendingDown : Minus;
  const trendColor = sbpDiff > 0 ? 'text-red-500' : sbpDiff < 0 ? 'text-green-500' : 'text-gray-400';

  // ── Fluctuation color ──
  const fluctColor =
    fluctLevel === '低' ? 'text-green-600 bg-green-50' :
    fluctLevel === '中' ? 'text-yellow-600 bg-yellow-50' :
    'text-red-600 bg-red-50';

  return (
    <div className="min-h-full bg-gray-50 flex flex-col">

      {/* ── Header ── */}
      <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-20">
        <button onClick={onBack} className="p-1 -ml-1 text-gray-500">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="font-bold text-gray-900 text-base">血压详情</h1>
      </div>

      <div className="flex-1 px-4 py-5 space-y-4 pb-28 overflow-y-auto">

        {/* ── Loading ── */}
        {loading && (
          <div className="flex items-center justify-center py-12">
            <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {!loading && (
          <>
            {gapClosedMessage && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 mb-1">
                <p className="text-sm font-bold text-emerald-700">✓ {gapClosedMessage}</p>
              </div>
            )}
            {/* ── Today no-entry CTA ── */}
            {!hasTodayEntry && (
              <button
                onClick={() => { setShowForm(true); setSaveMsg(''); setFormError(''); }}
                className="w-full bg-orange-50 border border-orange-200 rounded-2xl px-4 py-3 flex items-center gap-3 active:bg-orange-100 transition-colors"
              >
                <div className="w-9 h-9 bg-orange-100 rounded-xl flex items-center justify-center shrink-0">
                  <Plus className="w-5 h-5 text-orange-600" />
                </div>
                <div className="flex-1 text-left">
                  <p className="text-xs font-black text-orange-800">今日血压未记录</p>
                  <p className="text-[10px] text-orange-500 mt-0.5">点击立即录入，维持连续监测</p>
                </div>
                <Info className="w-4 h-4 text-orange-300 shrink-0" />
              </button>
            )}

            {/* ── Summary Cards ── */}
            <div className="grid grid-cols-3 gap-2.5">
              {/* Card 1: 近N天平均
                  P-25 修复:用户只输入 1~2 天数据时,显示"近 7 天平均"是误导(分母被夸大)
                  改为根据实际记录天数显示真实文案 */}
              <div className="bg-white rounded-2xl p-3 shadow-sm border border-gray-100 text-center">
                <p className="text-[10px] text-gray-400 mb-1">
                  {chartData.length > 0 && chartData.length < days
                    ? `已记录${chartData.length}天平均`
                    : `近${days}天平均`}
                </p>
                <p className="text-base font-black text-gray-900 leading-tight">
                  {avg.sbp}/{avg.dbp}
                </p>
                <p className="text-[9px] text-gray-400">mmHg</p>
                {prevAvg.sbp > 0 && (
                  <div className={`flex items-center justify-center gap-0.5 mt-1 ${trendColor}`}>
                    <TrendIcon className="w-2.5 h-2.5" />
                    <span className="text-[9px] font-bold">
                      较上周 {sbpDiff > 0 ? '+' : ''}{sbpDiff}
                    </span>
                  </div>
                )}
              </div>

              {/* Card 2: 达标天数 */}
              <div className="bg-white rounded-2xl p-3 shadow-sm border border-gray-100 text-center">
                <p className="text-[10px] text-gray-400 mb-1">达标天数</p>
                <p className="text-base font-black text-gray-900 leading-tight">
                  {targetDays}/{Math.min(days, chartData.length)}天
                </p>
                <p className="text-[9px] text-gray-400">SBP&lt;130, DBP&lt;80</p>
              </div>

              {/* Card 3: 波动程度 */}
              <div className="bg-white rounded-2xl p-3 shadow-sm border border-gray-100 text-center">
                <p className="text-[10px] text-gray-400 mb-1">波动程度</p>
                <span className={`inline-block text-sm font-black px-2 py-0.5 rounded-full ${fluctColor}`}>
                  {fluctLevel}
                </span>
                <p className="text-[9px] text-gray-400 mt-1">最大差 {maxDiff}mmHg</p>
              </div>
            </div>

            {/* ── Time Range Switcher ── */}
            <div className="flex bg-gray-100 p-0.5 rounded-xl self-start">
              <button
                onClick={() => setRange('7d')}
                className={`px-4 py-1.5 text-xs font-bold rounded-xl transition-all ${
                  range === '7d' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400'
                }`}
              >
                近7天
              </button>
              <button
                onClick={() => setRange('30d')}
                className={`px-4 py-1.5 text-xs font-bold rounded-xl transition-all ${
                  range === '30d' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400'
                }`}
              >
                近30天
              </button>
            </div>

            {/* ── Insufficient Data Notice ── */}
            {insufficientData && (
              <div className="bg-blue-50 border border-blue-100 rounded-2xl p-3 flex items-start gap-2">
                <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                <p className="text-xs text-blue-700 leading-relaxed">
                  建议至少记录4天后查看趋势分析（当前已记录 {measuredDays} 天）
                </p>
              </div>
            )}

            {/* ── Main Chart ── */}
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
              <h3 className="font-bold text-gray-900 text-sm mb-4">血压趋势</h3>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 5, right: 8, bottom: 5, left: -20 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 9 }}
                      axisLine={false}
                      tickLine={false}
                      interval={range === '30d' ? 4 : 0}
                    />
                    <YAxis
                      tick={{ fontSize: 9 }}
                      axisLine={false}
                      tickLine={false}
                      domain={[60, 'auto']}
                    />
                    <Tooltip
                      formatter={(value: number, name: string) => [
                        `${value} mmHg`,
                        name === 'sbp' ? '收缩压' : '舒张压',
                      ]}
                      contentStyle={{ fontSize: 11, borderRadius: 8, border: '1px solid #e5e7eb' }}
                    />
                    <Legend
                      formatter={(value) => (
                        <span style={{ fontSize: 10, color: '#6b7280' }}>
                          {value === 'sbp' ? '收缩压' : '舒张压'}
                        </span>
                      )}
                      iconSize={8}
                    />
                    {/* Normal BP target zone (light green band) */}
                    <ReferenceArea
                      y1={DBP_TARGET}
                      y2={SBP_TARGET}
                      fill="#22c55e"
                      fillOpacity={0.06}
                    />
                    {/* Target reference lines */}
                    <ReferenceLine
                      y={SBP_TARGET}
                      stroke="#ef4444"
                      strokeDasharray="4 3"
                      label={{ value: '130', position: 'insideTopRight', fill: '#dc2626', fontSize: 9, fontWeight: 700 }}
                    />
                    <ReferenceLine
                      y={DBP_TARGET}
                      stroke="#f97316"
                      strokeDasharray="4 3"
                      label={{ value: '80', position: 'insideTopRight', fill: '#ea580c', fontSize: 9, fontWeight: 700 }}
                    />
                    <Line
                      name="sbp"
                      type="monotone"
                      dataKey="sbp"
                      stroke="#2563eb"
                      strokeWidth={2.5}
                      dot={{ r: 3, fill: '#2563eb' }}
                      activeDot={{ r: 5 }}
                    />
                    <Line
                      name="dbp"
                      type="monotone"
                      dataKey="dbp"
                      stroke="#10b981"
                      strokeWidth={2.5}
                      dot={{ r: 3, fill: '#10b981' }}
                      activeDot={{ r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="flex items-center gap-4 mt-2 pt-3 border-t border-gray-50">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-0.5 bg-red-500" style={{ borderTop: '2px dashed #ef4444' }} />
                  <span className="text-[9px] text-gray-400">SBP目标 130</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-0.5" style={{ borderTop: '2px dashed #f97316' }} />
                  <span className="text-[9px] text-gray-400">DBP目标 80</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
              <p className="text-xs font-black text-gray-900">
                最新: {latestEntry ? `${latestEntry.sbp}/${latestEntry.dbp} mmHg` : '—'}
                <span className="ml-1 text-[10px] font-normal text-gray-400">
                  {latestEntry?.date ?? ''}
                </span>
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-gray-600">
                {renderBpTrendSummary(latestEntry, previousEntry)}
              </p>
            </div>

            {/* ── Insights Card ── */}
            <div className={`${insight.bg} border ${insight.border} rounded-2xl p-4`}>
              <div className="flex items-start gap-2 mb-3">
                <Info className={`w-4 h-4 shrink-0 mt-0.5 ${insight.labelColor}`} />
                <p className={`text-xs font-bold leading-relaxed ${insight.textColor}`}>
                  {insight.summary}
                </p>
              </div>
              <div className={`space-y-2 border-t ${insight.border} pt-3`}>
                {[
                  { label: '趋势', value: insight.trend },
                  { label: '达标', value: insight.compliance },
                  { label: '风险提示', value: insight.risk },
                  { label: '下一步', value: insight.nextStep },
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <span className={`text-[9px] font-black ${insight.labelColor} whitespace-nowrap mt-0.5 w-8 shrink-0`}>{item.label}</span>
                    <p className={`text-[11px] ${insight.textColor} leading-relaxed`}>{item.value}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* ── Statistics Section ── */}
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-0">
              <h3 className="font-bold text-gray-900 text-sm mb-3">统计数据</h3>
              {[
                {
                  label: '测量天数',
                  value: `${measuredDays} / ${days} 天`,
                  sub: measuredDays < days ? '数据有缺失，建议每日监测' : '记录完整',
                },
                {
                  label: '最高记录',
                  value: maxSbpEntry ? `${maxSbpEntry.sbp}/${maxSbpEntry.dbp} mmHg` : '—',
                  sub: maxSbpEntry ? maxSbpEntry.date : '',
                },
                {
                  label: '最低记录',
                  value: minSbpEntry ? `${minSbpEntry.sbp}/${minSbpEntry.dbp} mmHg` : '—',
                  sub: minSbpEntry ? minSbpEntry.date : '',
                },
                {
                  label: '晨起均值',
                  value: morningAvg
                    ? `${morningAvg.sbp}/${morningAvg.dbp} mmHg`
                    : '—',
                  sub: morningAvg ? `基于 ${morningVitals.length} 条晨起记录` : '补充记录可生成',
                },
              ].map((item, i, arr) => (
                <div
                  key={i}
                  className={`flex justify-between items-center py-3 ${i < arr.length - 1 ? 'border-b border-gray-50' : ''}`}
                >
                  <span className="text-sm text-gray-500">{item.label}</span>
                  <div className="text-right">
                    <p className="text-sm font-bold text-gray-900">{item.value}</p>
                    {item.sub && <p className="text-[10px] text-gray-400 mt-0.5">{item.sub}</p>}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* ── Floating Add Button ── */}
      <button
        onClick={() => {
          setShowForm(true);
          setSaveMsg('');
          setFormError('');
        }}
        className="fixed bottom-6 right-6 z-30 w-14 h-14 bg-blue-600 text-white rounded-full shadow-lg shadow-blue-200 flex items-center justify-center active:scale-95 transition-transform"
        aria-label="添加血压记录"
      >
        <Plus className="w-7 h-7" />
      </button>

      {/* ── Slide-up Entry Form ── */}
      {showForm && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setShowForm(false)}
          />

          {/* Sheet */}
          <div className="relative bg-white rounded-t-3xl px-5 pt-5 pb-8 shadow-2xl space-y-5">
            {/* Sheet handle + header */}
            <div className="flex items-center justify-between mb-1">
              <h2 className="font-bold text-gray-900 text-base">录入血压</h2>
              <button
                onClick={() => setShowForm(false)}
                className="p-1.5 rounded-full bg-gray-100 text-gray-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* SBP & DBP inputs */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-gray-400 mb-1.5 block">
                  收缩压 (mmHg)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder="如 130"
                  value={formSbp}
                  onChange={e => setFormSbp(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-3 text-xl font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-gray-400 mb-1.5 block">
                  舒张压 (mmHg)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder="如 80"
                  value={formDbp}
                  onChange={e => setFormDbp(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-3 text-xl font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>
            </div>

            {/* Date & Time */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-gray-400 mb-1.5 flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> 监测日期
                </label>
                <input
                  type="date"
                  value={formDate}
                  onChange={e => setFormDate(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-gray-400 mb-1.5 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> 测量时间
                </label>
                <input
                  type="time"
                  value={formTime}
                  onChange={e => setFormTime(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>
            </div>

            {/* Source */}
            <div>
              <label className="text-[11px] font-bold text-gray-400 mb-1.5 block">来源</label>
              <div className="flex gap-2">
                {SOURCE_OPTIONS.map(src => (
                  <button
                    key={src}
                    onClick={() => setFormSource(src)}
                    className={`flex-1 py-2 text-xs font-bold rounded-xl border transition-all ${
                      formSource === src
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-gray-50 text-gray-500 border-gray-200'
                    }`}
                  >
                    {src}
                  </button>
                ))}
              </div>
            </div>

            {/* Error / success messages */}
            {formError && (
              <p className="text-xs text-red-500 font-bold -mt-2">{formError}</p>
            )}
            {saveMsg && (
              <p className={`text-xs font-bold text-center -mt-2 ${saveMsg.includes('成功') ? 'text-green-600' : 'text-red-500'}`}>
                {saveMsg}
              </p>
            )}

            {/* Save button */}
            <button
              onClick={handleSave}
              disabled={saving}
              className="w-full bg-blue-600 text-white py-3.5 rounded-2xl font-bold flex items-center justify-center gap-2 shadow-md shadow-blue-100 active:scale-95 transition-transform disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? '保存中…' : '保存记录'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default BloodPressurePage;
