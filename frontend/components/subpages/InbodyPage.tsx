import React, { useEffect, useState } from 'react';
import { ArrowLeft, Activity, TrendingUp, TrendingDown, ChevronRight } from 'lucide-react';
import { PersonaKey } from '../../types';
import { getInbodyResults, type InbodyResultData } from '../../api';

interface InbodyPageProps {
  onBack: () => void;
  persona: PersonaKey;
  onNavigatePage?: (page: string) => void;
}

const MOCK_RESULTS: Record<PersonaKey, InbodyResultData[]> = {
  li_main: [
    { date: '2025-01-15', weight: 75.2, bmi: 24.8, bodyFat: 22.1, muscleMass: 54.3, visceral: 10, bmr: 1820 },
    { date: '2024-10-10', weight: 76.8, bmi: 25.3, bodyFat: 23.5, muscleMass: 53.7, visceral: 11, bmr: 1810 },
  ],
  li_mother: [
    { date: '2025-01-20', weight: 62.5, bmi: 25.1, bodyFat: 32.4, muscleMass: 38.6, visceral: 9, bmr: 1340 },
  ],
  li_wife: [
    { date: '2025-01-08', weight: 55.0, bmi: 21.2, bodyFat: 25.3, muscleMass: 36.8, visceral: 5, bmr: 1290 },
    { date: '2024-10-01', weight: 55.8, bmi: 21.5, bodyFat: 26.0, muscleMass: 36.5, visceral: 5, bmr: 1280 },
  ],
  li_father: [],
  li_child: [
    { date: '2025-01-05', weight: 34.2, bmi: 16.8, bodyFat: 18.2, muscleMass: 25.6, visceral: 3, bmr: 1120 },
  ],
};

const InbodyPage: React.FC<InbodyPageProps> = ({ onBack, persona, onNavigatePage }) => {
  const [apiResults, setApiResults] = useState<InbodyResultData[] | null>(null);
  const [selected, setSelected] = useState(0);
  const [toast, setToast] = useState('');
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 2500); };

  useEffect(() => {
    getInbodyResults(persona)
      .then((results) => {
        if (results.length > 0) setApiResults(results);
      })
      .catch(() => {
        console.warn('[HYBRID fallback] InbodyPage using hardcoded results');
      });
  }, [persona]);

  const results = apiResults ?? (MOCK_RESULTS[persona] ?? []);

  if (results.length === 0) {
    return (
      <div className="min-h-full bg-gray-50 flex flex-col">
        <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
          <button onClick={onBack} className="p-1 -ml-1 text-gray-500"><ArrowLeft className="w-5 h-5" /></button>
          <h1 className="font-bold text-gray-900 text-base">INBODY 体成分</h1>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center px-8 gap-5 pb-20">
          <div className="w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center">
            <Activity className="w-8 h-8 text-indigo-400" />
          </div>
          <div className="text-center">
            <p className="font-bold text-gray-900 text-base mb-1">暂无体成分检测记录</p>
            <p className="text-sm text-gray-400 leading-relaxed">
              可前往华氏大药房或合作健康服务点进行 INBODY 体成分检测，结果将同步至健康档案。
            </p>
          </div>
          <div className="w-full bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
            <p className="text-xs font-bold text-gray-700 mb-2">附近检测点</p>
            <div className="flex items-center gap-3 py-2 cursor-pointer active:bg-gray-50 rounded-xl" onClick={() => onNavigatePage ? onNavigatePage('pharmacy-map') : showToast('正在跳转药店地图...')}>
              <div className="w-8 h-8 bg-indigo-50 rounded-xl flex items-center justify-center shrink-0">
                <Activity className="w-4 h-4 text-indigo-600" />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-900">华氏大药房·鞍山路店</p>
                <p className="text-[11px] text-gray-400">距您 0.3 km · 免费检测（持医保卡）</p>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-300 ml-auto" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const current = results[selected];
  const prev = results[selected + 1];

  const delta = (key: keyof InbodyResultData) => {
    if (!prev) return null;
    return (Number(current[key]) - Number(prev[key])).toFixed(1);
  };

  const DeltaBadge: React.FC<{ d: string | null; reverse?: boolean }> = ({ d, reverse }) => {
    if (!d) return null;
    const val = parseFloat(d);
    const isGood = reverse ? val < 0 : val > 0;
    const color = val === 0 ? 'text-gray-400' : isGood ? 'text-emerald-600' : 'text-red-500';
    return (
      <span className={`text-[10px] font-bold flex items-center gap-0.5 ${color}`}>
        {val > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
        {val > 0 ? '+' : ''}{d}
      </span>
    );
  };

  const bmiStatus = current.bmi < 18.5 ? '偏瘦' : current.bmi < 24 ? '正常' : current.bmi < 28 ? '超重' : '肥胖';
  const bmiColor = current.bmi < 18.5 ? 'text-blue-600' : current.bmi < 24 ? 'text-emerald-600' : current.bmi < 28 ? 'text-orange-500' : 'text-red-600';
  const fatStatus = (persona === 'li_child' || persona === 'li_wife')
    ? current.bodyFat < 30 ? '正常' : '偏高'
    : current.bodyFat < 25 ? '正常' : '偏高';

  return (
    <div className="min-h-full bg-gray-50 flex flex-col">
      <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
        <button onClick={onBack} className="p-1 -ml-1 text-gray-500"><ArrowLeft className="w-5 h-5" /></button>
        <h1 className="font-bold text-gray-900 text-base">INBODY 体成分报告</h1>
      </div>

      <div className="flex-1 px-4 py-5 space-y-4 pb-24">
        {/* Date selector */}
        {results.length > 1 && (
          <div className="flex gap-2">
            {results.map((r, i) => (
              <button
                key={i}
                onClick={() => setSelected(i)}
                className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all ${
                  selected === i ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-500 border-gray-100'
                }`}
              >
                {r.date}
              </button>
            ))}
          </div>
        )}

        {/* Hero weight card */}
        <div className="bg-gradient-to-br from-indigo-600 to-blue-700 text-white rounded-2xl p-5 shadow-lg">
          <p className="text-[10px] opacity-70 uppercase tracking-widest mb-1">体成分检测 · {current.date}</p>
          <div className="flex items-end justify-between">
            <div>
              <p className="text-5xl font-black">{current.weight}</p>
              <p className="text-white/70 text-sm mt-0.5">体重 kg</p>
            </div>
            <div className="text-right">
              <p className={`text-2xl font-black ${bmiColor.replace('text-', 'text-')}`}>{current.bmi}</p>
              <p className="text-white/70 text-xs mt-0.5">BMI · {bmiStatus}</p>
              <DeltaBadge d={delta('weight')} reverse />
            </div>
          </div>
        </div>

        {/* Metrics grid */}
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: '体脂率', value: `${current.bodyFat}%`, status: fatStatus, d: delta('bodyFat'), reverse: true },
            { label: '骨骼肌量', value: `${current.muscleMass} kg`, status: current.muscleMass > 40 ? '充足' : '偏低', d: delta('muscleMass'), reverse: false },
            { label: '内脏脂肪', value: `等级 ${current.visceral}`, status: current.visceral <= 9 ? '正常' : current.visceral <= 14 ? '偏高' : '过高', d: delta('visceral'), reverse: true },
            { label: '基础代谢', value: `${current.bmr} kcal`, status: '参考值', d: delta('bmr'), reverse: false },
          ].map((item, i) => {
            const isGood = item.status === '正常' || item.status === '充足' || item.status === '参考值';
            const statusColor = isGood ? 'text-emerald-600 bg-emerald-50' : 'text-orange-600 bg-orange-50';
            return (
              <div key={i} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
                <p className="text-[10px] text-gray-400 font-bold uppercase mb-2">{item.label}</p>
                <p className="text-xl font-black text-gray-900">{item.value}</p>
                <div className="flex items-center justify-between mt-2">
                  <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${statusColor}`}>{item.status}</span>
                  <DeltaBadge d={item.d} reverse={item.reverse} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Suggestion */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-2">
          <p className="text-xs font-bold text-gray-700">健康建议</p>
          {current.bodyFat > 25 && (
            <div className="text-[11px] text-orange-700 bg-orange-50 rounded-xl p-3 leading-relaxed">
              体脂率偏高（{current.bodyFat}%），建议增加有氧运动频率（每周 ≥150 分钟中等强度），并控制精制碳水摄入。
            </div>
          )}
          {current.muscleMass < 40 && (
            <div className="text-[11px] text-blue-700 bg-blue-50 rounded-xl p-3 leading-relaxed">
              骨骼肌量偏低，建议每周进行 2–3 次抗阻训练，配合蛋白质充足摄入（体重 × 1.2 g/天）。
            </div>
          )}
          {current.visceral > 9 && (
            <div className="text-[11px] text-red-700 bg-red-50 rounded-xl p-3 leading-relaxed">
              内脏脂肪等级偏高（等级 {current.visceral}），与代谢综合征、心血管风险相关，建议优先改善饮食结构。
            </div>
          )}
          {current.bodyFat <= 25 && current.muscleMass >= 40 && current.visceral <= 9 && (
            <div className="text-[11px] text-emerald-700 bg-emerald-50 rounded-xl p-3 leading-relaxed">
              体成分指标均在健康范围内，继续保持现有运动和饮食习惯。
            </div>
          )}
        </div>

        {/* Next scan prompt */}
        <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4 flex justify-between items-center cursor-pointer active:opacity-80" onClick={() => onNavigatePage ? onNavigatePage('appointment') : showToast('请通过预约挂号安排下次检测')}>
          <div>
            <p className="text-sm font-bold text-indigo-800">下次检测建议</p>
            <p className="text-[11px] text-indigo-600 mt-0.5">3个月后（约 2025-04-15）再次检测，对比变化趋势</p>
          </div>
          <ChevronRight className="w-4 h-4 text-indigo-400" />
        </div>
        {toast && (
          <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-900/90 text-white text-xs font-bold px-4 py-2.5 rounded-full z-50 shadow-lg whitespace-nowrap pointer-events-none">
            {toast}
          </div>
        )}
      </div>
    </div>
  );
};

export default InbodyPage;
