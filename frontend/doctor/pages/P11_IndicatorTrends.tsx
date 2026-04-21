
import React, { useState, useEffect } from 'react';
import { PageId } from '../types';
import { getPatientVitals, recordDoctorPatientVital } from '../api';
import {
  AlertCircle,
  ChevronRight,
  PlusCircle,
  Calendar,
  Loader2,
  X
} from 'lucide-react';
import diseaseMetricMatrix from '../../config/disease-metric-matrix.json';

// Mock resident ID → real personaKey mapping (until doctor app fully uses API residents)
const RESIDENT_PERSONA_MAP: Record<string, string> = {
  r1: 'li_father',
  r2: 'li_mother',
  r3: 'li_wife',
  r4: 'li_main',
  r5: 'li_child',
};

const PERSONA_DISEASE_CODE_MAP: Record<string, string> = {
  li_father: 'STROKE_rehab',
  li_mother: 'DM_comp',
  li_wife: 'HEALTHY_ADULT',
  li_main: 'HEALTHY_ADULT',
  li_child: 'CHILDREN',
};

interface VitalRecord {
  id: number;
  value1: number;
  value2: number | null;
  unit: string;
  measuredAt: string;
  source: string;
}

interface IndicatorTrendsProps {
  residentId: string | null;
  onNavigate: (page: PageId, params?: any) => void;
}

type MetricKey = 'blood_pressure' | 'blood_glucose' | 'heart_rate';

const METRIC_CFG: Record<MetricKey, { threshold: number; base: number; scale: number; unit: string; label: string }> = {
  blood_pressure: { threshold: 160, base: 80, scale: 1.5, unit: 'mmHg', label: '血压' },
  blood_glucose: { threshold: 10, base: 3, scale: 10, unit: 'mmol/L', label: '血糖' },
  heart_rate: { threshold: 110, base: 50, scale: 2, unit: '次/分', label: '心率' },
};

const MATRIX_TO_METRIC: Record<string, MetricKey | null> = {
  blood_pressure: 'blood_pressure',
  blood_glucose: 'blood_glucose',
  blood_glucose_hba1c: 'blood_glucose',
  hba1c: 'blood_glucose',
  heart_rate: 'heart_rate',
  blood_pressure_systolic: 'blood_pressure',
  blood_pressure_diastolic: 'blood_pressure',
  medication_pdc: null,
  weight: null,
  bmi: null,
  kidney_function: null,
  ldl_c: null,
  exercise_capacity: null,
  spo2: null,
  breath_frequency: null,
  fev1: null,
  exacerbation_history: null,
  adl_barthel: null,
  rehab_progress: null,
  swallow_assessment: null,
  height: null,
  vision: null,
  dental: null,
  vaccine_progress: null,
  steps: null,
  sleep_hours: null,
};

const sourceLabel = (source?: string) => {
  if (!source) return '用户自录';
  if (source === 'HIS_SYNC') return 'HIS同步';
  if (source === 'DOCTOR_ENTRY' || source === '医生代录') return '医生代录';
  if (source === 'USER_SELF') return '用户自录';
  return source;
};

const IndicatorTrends: React.FC<IndicatorTrendsProps> = ({ residentId, onNavigate }) => {
  const personaKey = RESIDENT_PERSONA_MAP[residentId ?? ''] ?? residentId ?? 'li_father';
  const diseaseCode = PERSONA_DISEASE_CODE_MAP[personaKey] ?? 'HEALTHY_ADULT';
  const diseaseEntry = (diseaseMetricMatrix.by_disease_code as Record<string, { name: string; default_metrics: string[] }>)[diseaseCode];
  const metricOptions = (diseaseEntry?.default_metrics ?? ['blood_pressure', 'blood_glucose', 'heart_rate'])
    .map((item) => MATRIX_TO_METRIC[item])
    .filter((item, index, list): item is MetricKey => !!item && list.indexOf(item) === index);

  const [metric, setMetric] = useState<MetricKey>(metricOptions[0] ?? 'blood_pressure');
  const [vitals, setVitals] = useState<VitalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showRecordDrawer, setShowRecordDrawer] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [recordValue1, setRecordValue1] = useState('');
  const [recordValue2, setRecordValue2] = useState('');

  const loadVitals = () => {
    setLoading(true);
    getPatientVitals(personaKey, metric)
      .then((data: any) => {
        const records = Array.isArray(data) ? data : (data?.data ?? []);
        setVitals(records);
      })
      .catch(() => setVitals([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadVitals();
  }, [personaKey, metric]);

  useEffect(() => {
    if (!metricOptions.includes(metric)) {
      setMetric(metricOptions[0] ?? 'blood_pressure');
    }
  }, [metric, metricOptions]);

  // Chart data: last 7 records, newest first → reverse for left-to-right display
  const chartData = vitals.slice(0, 7).reverse();
  const cfg = METRIC_CFG[metric];
  const abnormalRecords = vitals.filter(v => v.value1 > cfg.threshold);
  const latestRecord = vitals[0];

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    } catch { return ''; }
  };
  const formatDateTime = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    } catch { return dateStr; }
  };

  const handleRecordVital = async () => {
    const value1 = parseFloat(recordValue1);
    const value2 = recordValue2 ? parseFloat(recordValue2) : undefined;
    if (Number.isNaN(value1)) {
      setRecordError('请填写有效数值');
      return;
    }
    if (metric === 'blood_pressure') {
      if (value2 === undefined || Number.isNaN(value2)) {
        setRecordError('请填写舒张压');
        return;
      }
      if (value1 < 60 || value1 > 260) {
        setRecordError('收缩压范围 60–260 mmHg');
        return;
      }
      if (value2 < 40 || value2 > 180) {
        setRecordError('舒张压范围 40–180 mmHg');
        return;
      }
    }
    if (metric === 'blood_glucose' && (value1 < 1 || value1 > 35)) {
      setRecordError('血糖范围 1–35 mmol/L');
      return;
    }

    setRecording(true);
    setRecordError(null);
    try {
      await recordDoctorPatientVital(personaKey, {
        metricType: metric,
        value1,
        value2,
        unit: metric === 'blood_pressure' ? 'mmHg' : metric === 'blood_glucose' ? 'mmol/L' : '次/分',
        source: '医生代录',
      });
      setShowRecordDrawer(false);
      setRecordValue1('');
      setRecordValue2('');
      loadVitals();
    } catch {
      setRecordError('保存失败，请稍后重试');
    } finally {
      setRecording(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-24">
      {/* Tab switcher */}
      <div className="bg-white p-4 border-b border-slate-100 flex items-center justify-between shrink-0">
        <div className="flex bg-slate-100 p-1 rounded-xl">
          {(metricOptions.length > 0 ? metricOptions : (['blood_pressure', 'blood_glucose', 'heart_rate'] as MetricKey[])).map((key) => (
            <button
              key={key}
              onClick={() => setMetric(key as any)}
              className={`px-4 py-1.5 rounded-lg text-[10px] font-bold ${metric === key ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400'}`}
            >{METRIC_CFG[key].label}</button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-[10px] text-slate-500 font-bold">
          <Calendar size={14} />
          {chartData.length > 0 ? `近${chartData.length}条` : '暂无'}
        </div>
      </div>

      {/* Chart area */}
      <div className="bg-white p-6 mb-4">
        <div className="mb-4 rounded-2xl border border-slate-100 bg-slate-50 p-4">
          <div className="text-[10px] font-bold text-slate-400">{diseaseEntry?.name ?? '个性化指标'} · 最新值</div>
          <div className="mt-1 flex items-center justify-between gap-3">
            <div>
              <div className="text-xl font-black text-slate-900">
                {latestRecord ? `${latestRecord.value1}${latestRecord.value2 ? `/${latestRecord.value2}` : ''} ${latestRecord.unit}` : '—'}
              </div>
              <div className="mt-1 text-[10px] text-slate-500">
                参考阈值 {cfg.threshold} {cfg.unit}
              </div>
            </div>
            {latestRecord && (
              <span className="rounded-full bg-blue-50 px-2 py-1 text-[10px] font-bold text-blue-600">
                {sourceLabel(latestRecord.source)}
              </span>
            )}
          </div>
        </div>
        {loading ? (
          <div className="h-48 flex items-center justify-center">
            <Loader2 size={24} className="animate-spin text-slate-300" />
          </div>
        ) : chartData.length === 0 ? (
          <div className="h-48 flex items-center justify-center text-slate-400 text-sm">暂无{metric === 'blood_pressure' ? '血压' : metric === 'blood_glucose' ? '血糖' : '心率'}记录</div>
        ) : (
          <div className="h-48 w-full bg-slate-50 rounded-2xl border border-slate-100 relative flex items-end justify-between px-6 pb-4">
            {chartData.map((v, i) => {
              const val = v.value1;
              const isAbnormal = val > cfg.threshold;
              return (
                <div key={v.id ?? i} className="flex flex-col items-center gap-2 group relative">
                  <div
                    className={`w-3 h-3 rounded-full border-2 border-white shadow-sm z-10 ${isAbnormal ? 'bg-red-500' : 'bg-blue-500'}`}
                    style={{ marginBottom: `${Math.max(0, (val - cfg.base) * cfg.scale)}px` }}
                  />
                  <span className="text-[8px] text-slate-400 font-bold">{formatDate(v.measuredAt)}</span>
                  {isAbnormal && (
                    <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[8px] px-2 py-1 rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">
                      异常值: {val}{v.value2 ? `/${v.value2}` : ''} {v.unit}
                    </div>
                  )}
                </div>
              );
            })}
            {/* Alert threshold line */}
            <div className="absolute left-0 right-0 border-t border-red-200 border-dashed" style={{ bottom: `${(cfg.threshold - cfg.base) * cfg.scale + 28}px` }} />
            <span className="absolute right-2 text-[8px] text-red-400 font-bold" style={{ bottom: `${(cfg.threshold - cfg.base) * cfg.scale + 32}px` }}>预警线 {cfg.threshold} {cfg.unit}</span>
          </div>
        )}
      </div>

      {/* Abnormal records list */}
      <div className="px-4">
        <h3 className="text-sm font-black text-slate-900 mb-4 flex items-center gap-2">
          <AlertCircle size={16} className="text-red-500" />
          异常数据记录 {abnormalRecords.length > 0 && <span className="text-[10px] text-red-400 font-bold">({abnormalRecords.length}条)</span>}
        </h3>
        {!loading && abnormalRecords.length === 0 && (
          <div className="bg-white p-6 rounded-2xl border border-slate-100 text-center text-slate-400 text-sm">暂无异常记录</div>
        )}
        <div className="space-y-3">
          {abnormalRecords.slice(0, 10).map((item) => (
            <div key={item.id} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
              <div>
                <div className="text-xs font-black text-slate-800 mb-1">
                  {item.value1}{item.value2 ? `/${item.value2}` : ''} {item.unit}
                </div>
                <div className="text-[10px] text-slate-400">{formatDateTime(item.measuredAt)}</div>
              </div>
              {/* D-21 修复:卡片本身没有 onClick,删除 ChevronRight 图标避免"看似可点其实不可点"的误导 */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-blue-600">{sourceLabel(item.source)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom action button */}
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-[390px] bg-white border-t border-slate-100 p-4 z-50 space-y-2">
        {metric !== 'heart_rate' && (
          <button
            onClick={() => setShowRecordDrawer(true)}
            className="w-full bg-blue-600 text-white py-3 rounded-2xl font-bold text-sm shadow-lg shadow-blue-100 flex items-center justify-center gap-2"
          >
            <PlusCircle size={18} />
            医生代录{metric === 'blood_pressure' ? '血压' : '血糖'}
          </button>
        )}
        <button
          onClick={() => onNavigate(PageId.TASK_DETAIL, { taskId: 'new' })}
          className="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold text-sm shadow-lg shadow-slate-200 flex items-center justify-center gap-2"
        >
          <PlusCircle size={18} />
          基于异常点生成干预任务
        </button>
      </div>

      {showRecordDrawer && (
        <>
          <div className="fixed inset-0 bg-black/40 z-[60]" onClick={() => setShowRecordDrawer(false)} />
          <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-[390px] bg-white rounded-t-[2rem] p-5 z-[70] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">医生代录{metric === 'blood_pressure' ? '血压' : metric === 'blood_glucose' ? '血糖' : '心率'}</h3>
              <button onClick={() => setShowRecordDrawer(false)} className="text-slate-400">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="number"
                inputMode="decimal"
                value={recordValue1}
                onChange={(e) => setRecordValue1(e.target.value)}
                placeholder={metric === 'blood_pressure' ? '收缩压' : metric === 'blood_glucose' ? '血糖值' : '心率值'}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-300"
              />
              {metric === 'blood_pressure' && (
                <input
                  type="number"
                  inputMode="decimal"
                  value={recordValue2}
                  onChange={(e) => setRecordValue2(e.target.value)}
                  placeholder="舒张压"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-300"
                />
              )}
              {recordError && <div className="text-[11px] text-red-500 font-bold">{recordError}</div>}
              <div className="text-[10px] text-slate-400">保存后将以 `医生代录` 作为数据来源，并沿用现有 care gap 自动关闭逻辑。</div>
            </div>
            <button
              onClick={handleRecordVital}
              disabled={recording}
              className="w-full bg-blue-600 text-white py-3.5 rounded-2xl font-bold text-sm disabled:opacity-70"
            >
              {recording ? '保存中...' : '保存指标'}
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default IndicatorTrends;
