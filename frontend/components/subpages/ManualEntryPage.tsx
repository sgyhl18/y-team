import React, { useState } from 'react';
import { ArrowLeft, Activity, CheckCircle, Loader, Calendar } from 'lucide-react';
import { PersonaKey } from '../../types';
import { recordVital } from '../../api';

interface ManualEntryPageProps {
  onBack: () => void;
  persona: PersonaKey;
}

type MetricType = 'blood_pressure' | 'blood_glucose' | 'height_weight' | 'vision';

const METRIC_OPTIONS: { key: MetricType; label: string; show: (p: PersonaKey) => boolean }[] = [
  { key: 'blood_pressure',  label: '血压',   show: (p) => ['li_main', 'li_father', 'li_mother'].includes(p) },
  { key: 'blood_glucose',   label: '血糖',   show: (p) => ['li_father', 'li_mother'].includes(p) },
  { key: 'height_weight',   label: '身高体重', show: (p) => p === 'li_child' },
  { key: 'vision',          label: '视力',   show: (p) => p === 'li_child' },
];

const SOURCES: { key: string; label: string }[] = [
  { key: '家庭自测',   label: '家庭自测' },
  { key: '华氏大药房', label: '华氏大药房' },
  { key: '医院门诊',  label: '医院门诊' },
];

const ManualEntryPage: React.FC<ManualEntryPageProps> = ({ onBack, persona }) => {
  const todayStr = () => new Date().toISOString().substring(0, 10);
  const nowTimeStr = () => new Date().toTimeString().substring(0, 5);

  const availableMetrics = METRIC_OPTIONS.filter(m => m.show(persona));
  const [metric, setMetric] = useState<MetricType>(availableMetrics[0]?.key ?? 'blood_pressure');
  const [source, setSource] = useState('家庭自测');
  const [v1, setV1] = useState('');
  const [v2, setV2] = useState('');
  const [measuredDate, setMeasuredDate] = useState(todayStr);
  const [measuredTime, setMeasuredTime] = useState(nowTimeStr);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isBP  = metric === 'blood_pressure';
  const isBG  = metric === 'blood_glucose';
  const isHW  = metric === 'height_weight';
  const isVis = metric === 'vision';

  const validate = (): string | null => {
    const n1 = parseFloat(v1);
    if (isNaN(n1)) return '请填写数值';
    if (isBP && (n1 < 60 || n1 > 260)) return '收缩压范围60-260 mmHg';
    if (isBG && (n1 < 1 || n1 > 35)) return '血糖范围1-35 mmol/L';
    if (isHW) {
      const n2 = parseFloat(v2);
      if (isNaN(n2)) return '请填写体重';
      if (n1 < 50 || n1 > 220) return '身高范围50-220 cm';
      if (n2 < 5 || n2 > 200) return '体重范围5-200 kg';
    }
    if (isBP) {
      const n2 = parseFloat(v2);
      if (isNaN(n2)) return '请填写舒张压';
      if (n2 < 40 || n2 > 180) return '舒张压范围40-180 mmHg';
    }
    if (isVis) {
      const n2 = parseFloat(v2);
      if (isNaN(n2) || isNaN(n1)) return '请填写双眼视力';
      if (n1 < 0.01 || n1 > 2.0 || n2 < 0.01 || n2 > 2.0) return '视力范围0.01-2.0';
    }
    return null;
  };

  const handleSave = async () => {
    const err = validate();
    if (err) { setError(err); return; }
    setError(null);
    setSaving(true);
    try {
      await recordVital(persona, {
        metricType: metric,
        value1: parseFloat(v1),
        value2: v2 ? parseFloat(v2) : undefined,
        unit: isBP ? 'mmHg' : isBG ? 'mmol/L' : isHW ? 'cm/kg' : '',
        source,
        measuredAt: `${measuredDate}T${measuredTime}:00`,
      });
      setSaved(true);
      setV1(''); setV2('');
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError('提交失败，请检查网络连接后重试');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-full bg-gray-50 flex flex-col">
      {/* Header */}
      <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
        <button onClick={onBack} className="p-1 -ml-1 text-gray-500">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-bold text-gray-900 text-base">手动录入指标</h1>
      </div>

      <div className="flex-1 px-4 py-5 space-y-5">
        {/* Success banner */}
        {saved && (
          <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-4 flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
            <div>
              <p className="text-sm font-bold text-emerald-800">录入成功</p>
              <p className="text-[11px] text-emerald-600">数据已保存，健康档案已更新</p>
            </div>
          </div>
        )}

        {/* Metric selector */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-3">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">选择指标类型</p>
          <div className="flex flex-wrap gap-2">
            {availableMetrics.map(m => (
              <button
                key={m.key}
                onClick={() => { setMetric(m.key); setV1(''); setV2(''); setError(null); }}
                className={`px-4 py-2 rounded-xl text-sm font-bold border transition-all ${
                  metric === m.key
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                    : 'bg-gray-50 text-gray-600 border-gray-100'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Input fields */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-4">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">
            录入数值
          </p>

          {(isBP || isBG) && (
            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-bold text-gray-500 mb-1 block">
                  {isBP ? '收缩压 (mmHg)' : '血糖值 (mmol/L)'}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={v1}
                  onChange={e => setV1(e.target.value)}
                  placeholder={isBP ? '如 120' : '如 6.5'}
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
              </div>
              {isBP && (
                <div>
                  <label className="text-[11px] font-bold text-gray-500 mb-1 block">舒张压 (mmHg)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    value={v2}
                    onChange={e => setV2(e.target.value)}
                    placeholder="如 80"
                    className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                  />
                </div>
              )}
            </div>
          )}

          {isHW && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-gray-500 mb-1 block">身高 (cm)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={v1}
                  onChange={e => setV1(e.target.value)}
                  placeholder="如 142.5"
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-gray-500 mb-1 block">体重 (kg)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={v2}
                  onChange={e => setV2(e.target.value)}
                  placeholder="如 34.2"
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
              </div>
            </div>
          )}

          {isVis && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-gray-500 mb-1 block">右眼视力</label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={v1}
                  onChange={e => setV1(e.target.value)}
                  placeholder="如 0.8"
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-gray-500 mb-1 block">左眼视力</label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={v2}
                  onChange={e => setV2(e.target.value)}
                  placeholder="如 0.9"
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
              </div>
            </div>
          )}

          {/* Source selector */}
          <div>
            <label className="text-[11px] font-bold text-gray-500 mb-2 block uppercase tracking-wider">测量来源</label>
            <div className="flex gap-2 flex-wrap">
              {SOURCES.map(s => (
                <button
                  key={s.key}
                  onClick={() => setSource(s.key)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all ${
                    source === s.key
                      ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                      : 'bg-gray-50 text-gray-500 border-gray-100'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Measurement date and time */}
          <div>
            <label className="text-[11px] font-bold text-gray-500 mb-2 flex items-center gap-1 uppercase tracking-wider">
              <Calendar className="w-3 h-3" /> 监测日期与时间
            </label>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                value={measuredDate}
                onChange={e => setMeasuredDate(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
              <input
                type="time"
                value={measuredTime}
                onChange={e => setMeasuredTime(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
            </div>
            <p className="text-[9px] text-gray-400 mt-1">支持补录历史日期（如昨天或更早的测量记录）</p>
          </div>

          {/* Reference ranges */}
          {isBP && (
            <div className="bg-blue-50 rounded-xl p-3 text-[10px] text-blue-700 leading-relaxed">
              参考范围：正常收缩压 90–140 mmHg，舒张压 60–90 mmHg。连续 3 次超出请及时就诊。
            </div>
          )}
          {isBG && (
            <div className="bg-blue-50 rounded-xl p-3 text-[10px] text-blue-700 leading-relaxed">
              参考范围：空腹血糖正常值 3.9–6.1 mmol/L，餐后2h ≤ 7.8 mmol/L。
            </div>
          )}

          {/* Error */}
          {error && (
            <p className="text-[11px] text-red-500 font-bold">{error}</p>
          )}
        </div>

        {/* Nearby measurement entries */}
        <div className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100">
          <div className="px-4 py-3 border-b border-gray-50 flex items-center gap-2">
            <Activity className="w-4 h-4 text-gray-400" />
            <p className="text-xs font-bold text-gray-700">附近测量点</p>
          </div>
          {[
            { name: '华氏大药房·鞍山路店', dist: '0.3 km', avail: '免费自测' },
            { name: '定海社区卫生服务站', dist: '0.7 km', avail: '护士辅助' },
          ].map((loc, i) => (
            <div key={i} className="px-4 py-3 flex justify-between items-center border-b border-gray-50 last:border-0">
              <div>
                <p className="text-sm font-bold text-gray-800">{loc.name}</p>
                <p className="text-[11px] text-gray-400">{loc.dist} · {loc.avail}</p>
              </div>
              <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded-lg">去这里</span>
            </div>
          ))}
        </div>

        {/* Save button */}
        <button
          onClick={handleSave}
          disabled={saving || !v1}
          className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-indigo-100 active:scale-95 transition-transform disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {saving ? <Loader className="w-4 h-4 animate-spin" /> : null}
          {saving ? '保存中...' : '保存记录'}
        </button>
      </div>
    </div>
  );
};

export default ManualEntryPage;
