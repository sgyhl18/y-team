import React, { useEffect, useState } from 'react';
import { ArrowLeft, Footprints, Target, Trophy, ChevronRight, TrendingUp, Flame, CheckCircle2, Zap, Gift, Star, Activity } from 'lucide-react';
import { PersonaKey } from '../../types';
import { getVitals, type VitalData } from '../../api';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';

interface StepsDetailPageProps {
  onBack: () => void;
  persona: PersonaKey;
}

const MOCK_7D: { day: string; steps: number }[] = [
  { day: '周一', steps: 4200 },
  { day: '周二', steps: 8500 },
  { day: '周三', steps: 6100 },
  { day: '周四', steps: 11000 },
  { day: '周五', steps: 5200 },
  { day: '周六', steps: 9400 },
  { day: '周日', steps: 7800 },
];

const MOCK_30D: { day: string; steps: number }[] = Array.from({ length: 30 }, (_, i) => ({
  day: `${i + 1}日`,
  steps: 3000 + Math.floor(Math.random() * 9000),
}));

const GOAL = 8000;

const weekdayLabel = (date: Date) => ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][date.getDay()];

const mapStepsData = (vitals: VitalData[]) =>
  vitals
    .map((vital) => {
      const date = new Date(vital.measuredAt);
      return {
        measuredAt: vital.measuredAt,
        day7: weekdayLabel(date),
        day30: `${date.getMonth() + 1}/${date.getDate()}`,
        steps: Number(vital.value1),
      };
    })
    .filter((item) => !Number.isNaN(item.steps));

const StepsDetailPage: React.FC<StepsDetailPageProps> = ({ onBack, persona }) => {
  const [range, setRange] = useState<'7d' | '30d'>('7d');
  const [apiData, setApiData] = useState<{ day: string; steps: number }[] | null>(null);

  const totalSteps = data.reduce((s, d) => s + d.steps, 0);
  const avgSteps = Math.round(totalSteps / data.length);
  const goalDays = data.filter(d => d.steps >= GOAL).length;

  // li_wife hasn't authorized yet
  const defaultAuthorized = persona !== 'li_wife';
  const [authorized, setAuthorized] = useState(defaultAuthorized);
  const [authorizing, setAuthorizing] = useState(false);
  const [toast, setToast] = useState('');
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 2500); };

  useEffect(() => {
    if (!authorized) return;
    getVitals(persona, 'steps')
      .then((vitals) => {
        const mapped = mapStepsData(vitals);
        const selected = range === '7d'
          ? mapped.slice(0, 7).reverse().map((item) => ({ day: item.day7, steps: item.steps }))
          : mapped.slice(0, 30).reverse().map((item) => ({ day: item.day30, steps: item.steps }));
        if (selected.length > 0) setApiData(selected);
      })
      .catch(() => {
        console.warn('[HYBRID fallback] StepsDetailPage using MOCK data');
      });
  }, [authorized, persona, range]);

  const data = apiData ?? (range === '7d' ? MOCK_7D : MOCK_30D);

  const handleAuthorize = () => {
    setAuthorizing(true);
    setTimeout(() => {
      setAuthorizing(false);
      setAuthorized(true);
      showToast('步数授权成功，活力GO激励已开通 🎉');
    }, 1200);
  };

  // ── AUTHORIZATION GATE — redesigned with benefit-first approach ─────────────
  if (!authorized) {
    return (
      <div className="min-h-full bg-gray-50 flex flex-col">
        <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
          <button onClick={onBack} className="p-1 -ml-1 text-gray-500">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-bold text-gray-900 text-base">步数详情</h1>
        </div>

        <div className="flex-1 px-4 py-6 pb-32 space-y-4">
          {/* Hero */}
          <div className="bg-gradient-to-br from-orange-500 to-amber-500 text-white rounded-2xl p-5 text-center relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-12 -mt-12 blur-2xl" />
            <div className="relative z-10">
              <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-3 border border-white/30">
                <Footprints className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-lg font-black mb-1">授权步数，开启活力GO</h2>
              <p className="text-white/80 text-[12px] leading-relaxed">
                同步微信/健康App步数，HGI分更准确<br />每月达标还能获得保费折扣奖励
              </p>
            </div>
          </div>

          {/* What you get — explicit benefit list */}
          <div>
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3 px-1">授权后立即解锁</p>
            <div className="space-y-2.5">
              {[
                {
                  icon: <Trophy className="w-5 h-5 text-amber-500" />,
                  bg: 'bg-amber-50',
                  title: '活力GO步数激励资格',
                  desc: '每月步数达标 ≥20 天，可兑换次年保费折扣券（¥50-300 不等）',
                  tag: '限时开通',
                  tagColor: 'bg-amber-100 text-amber-700',
                },
                {
                  icon: <TrendingUp className="w-5 h-5 text-indigo-500" />,
                  bg: 'bg-indigo-50',
                  title: 'HGI健康分 M4预防维度计入',
                  desc: '步数数据提升 HGI 健康分精确度，每周达标天数 ≥4 可加分',
                  tag: '提升评分',
                  tagColor: 'bg-indigo-100 text-indigo-700',
                },
                {
                  icon: <Star className="w-5 h-5 text-emerald-500" />,
                  bg: 'bg-emerald-50',
                  title: '90天达标挑战计入运动项',
                  desc: '连续90天完成每周4天步数达标，可解锁绿通就医权益与专属健康顾问',
                  tag: '权益解锁',
                  tagColor: 'bg-emerald-100 text-emerald-700',
                },
                {
                  icon: <Gift className="w-5 h-5 text-pink-500" />,
                  bg: 'bg-pink-50',
                  title: '全家步数PK榜',
                  desc: '与家庭成员共同参与运动挑战，激励全家一起动起来',
                  tag: '家庭互动',
                  tagColor: 'bg-pink-100 text-pink-700',
                },
              ].map((item, i) => (
                <div key={i} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-start gap-3">
                  <div className={`w-10 h-10 ${item.bg} rounded-xl flex items-center justify-center shrink-0`}>
                    {item.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-0.5">
                      <p className="text-sm font-bold text-gray-900">{item.title}</p>
                      <span className={`text-[9px] font-black px-1.5 py-0.5 rounded ${item.tagColor}`}>{item.tag}</span>
                    </div>
                    <p className="text-[11px] text-gray-500 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Privacy note */}
          <div className="bg-gray-50 border border-gray-100 rounded-xl p-3 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
            <p className="text-[11px] text-gray-400 leading-relaxed">
              授权仅读取步数数据，不涉及位置轨迹、联系人或其他隐私信息。可随时在"我的"中取消授权。
            </p>
          </div>
        </div>

        {/* Fixed bottom CTA */}
        <div className="fixed bottom-0 left-0 right-0 max-w-md mx-auto p-4 bg-white border-t border-gray-100 shadow-[0_-4px_12px_rgba(0,0,0,0.06)]">
          <button
            onClick={handleAuthorize}
            disabled={authorizing}
            className="w-full py-4 bg-orange-500 text-white rounded-2xl font-black text-sm shadow-lg shadow-orange-200 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-70"
          >
            {authorizing ? (
              <>
                <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                授权中…
              </>
            ) : (
              <>
                <Zap className="w-4 h-4" />
                一键授权步数，开启活力GO
              </>
            )}
          </button>
          <p className="text-center text-[10px] text-gray-400 mt-2">
            仅读取步数 · 随时可撤销 · 不额外收费
          </p>
        </div>

        {toast && (
          <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-900/90 text-white text-xs font-bold px-4 py-2.5 rounded-full z-50 shadow-lg whitespace-nowrap pointer-events-none">
            {toast}
          </div>
        )}
      </div>
    );
  }

  // ── STEPS DETAIL PAGE ──────────────────────────────────────────────────────
  const barColor = (steps: number) => steps >= GOAL ? '#f97316' : '#e5e7eb';
  const monthGoalPct = Math.round((goalDays / data.length) * 100);

  return (
    <div className="min-h-full bg-gray-50 flex flex-col">
      <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
        <button onClick={onBack} className="p-1 -ml-1 text-gray-500">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-bold text-gray-900 text-base">步数详情</h1>
        <div className="ml-auto flex items-center gap-1 bg-emerald-50 border border-emerald-100 px-2 py-1 rounded-full">
          <CheckCircle2 className="w-3 h-3 text-emerald-500" />
          <span className="text-[9px] font-bold text-emerald-600">活力GO 已开通</span>
        </div>
      </div>

      <div className="flex-1 px-4 py-5 space-y-4 pb-24">
        {/* 运动处方信息条（医生端 P19 下发后显示） */}
        {(() => {
          try {
            const exRaw = localStorage.getItem(`gryby_exercise_prescription_${persona}`);
            if (exRaw) {
              const ex = JSON.parse(exRaw);
              return (
                <div className="bg-blue-50 border border-blue-100 rounded-2xl p-3.5 flex items-start gap-2.5">
                  <Activity className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-blue-800">{ex.prescribedBy}医生运动处方已激活</p>
                    <p className="text-[11px] text-blue-600 mt-0.5 leading-relaxed">
                      每日{ex.targetSteps}步 · 推荐场馆：{ex.venue}
                    </p>
                  </div>
                </div>
              );
            }
          } catch {}
          return null;
        })()}
        {/* Summary cards */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
            <Footprints className="w-5 h-5 text-orange-500 mx-auto mb-1" />
            <p className="text-xl font-black text-gray-900">{avgSteps.toLocaleString()}</p>
            <p className="text-[10px] text-gray-400 mt-0.5">日均步数</p>
          </div>
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
            <Target className="w-5 h-5 text-emerald-500 mx-auto mb-1" />
            <p className="text-xl font-black text-gray-900">{goalDays}</p>
            <p className="text-[10px] text-gray-400 mt-0.5">达标天数</p>
          </div>
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
            <Flame className="w-5 h-5 text-red-400 mx-auto mb-1" />
            <p className="text-xl font-black text-gray-900">{Math.round(avgSteps * 0.04)}</p>
            <p className="text-[10px] text-gray-400 mt-0.5">日均消耗(kcal)</p>
          </div>
        </div>

        {/* 活力GO progress — prominent */}
        <div className="bg-gradient-to-br from-orange-500 to-amber-500 text-white rounded-2xl p-4 shadow-md">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-yellow-300" />
              <div>
                <p className="text-sm font-black">活力GO 本月激励</p>
                <p className="text-[10px] opacity-70">达标 20 天解锁保费折扣券</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-2xl font-black">{goalDays}</p>
              <p className="text-[10px] opacity-70">/20 天</p>
            </div>
          </div>
          <div className="w-full h-2 bg-white/20 rounded-full overflow-hidden mb-1">
            <div className="h-full bg-white rounded-full transition-all" style={{ width: `${Math.min(100, (goalDays / 20) * 100)}%` }} />
          </div>
          <p className="text-[10px] opacity-70 text-right">
            {goalDays >= 20 ? '🎉 已达标！可领取折扣券' : `还需 ${20 - goalDays} 天达标`}
          </p>
        </div>

        {/* Chart */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-gray-900 text-sm">步数趋势</h3>
            <div className="flex bg-gray-100 p-0.5 rounded-lg">
              <button
                onClick={() => setRange('7d')}
                className={`px-3 py-1 text-[11px] font-bold rounded-md transition-all ${range === '7d' ? 'bg-white text-orange-500 shadow-sm' : 'text-gray-400'}`}
              >
                近7天
              </button>
              <button
                onClick={() => setRange('30d')}
                className={`px-3 py-1 text-[11px] font-bold rounded-md transition-all ${range === '30d' ? 'bg-white text-orange-500 shadow-sm' : 'text-gray-400'}`}
              >
                近30天
              </button>
            </div>
          </div>

          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 5, right: 5, bottom: 5, left: -25 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis dataKey="day" tick={{ fontSize: 9 }} axisLine={false} tickLine={false} interval={range === '30d' ? 4 : 0} />
                <YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v: number) => [`${v.toLocaleString()} 步`, '步数']}
                  contentStyle={{ fontSize: 11, borderRadius: 8, border: '1px solid #e5e7eb' }}
                />
                <ReferenceLine
                  y={GOAL}
                  stroke="#f59e0b"
                  strokeDasharray="4 3"
                  label={{ value: '目标 8000', position: 'insideTopRight', fill: '#d97706', fontSize: 9, fontWeight: 700 }}
                />
                <Bar dataKey="steps" radius={[3, 3, 0, 0]} fill="#f97316" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center gap-4 mt-3 pt-3 border-t border-gray-50">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm bg-orange-500" />
              <span className="text-[10px] text-gray-500">≥8000步（达标）</span>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-3">
          <h3 className="font-bold text-gray-900 text-sm">周期统计</h3>
          {[
            { label: '总步数', value: `${totalSteps.toLocaleString()} 步` },
            { label: '最高单日', value: `${Math.max(...data.map(d => d.steps)).toLocaleString()} 步` },
            { label: '最低单日', value: `${Math.min(...data.map(d => d.steps)).toLocaleString()} 步` },
            { label: '达标率', value: `${monthGoalPct}%` },
          ].map((item, i) => (
            <div key={i} className="flex justify-between items-center py-2 border-b border-gray-50 last:border-0">
              <span className="text-sm text-gray-500">{item.label}</span>
              <span className="text-sm font-bold text-gray-900">{item.value}</span>
            </div>
          ))}
        </div>

        {/* Insight */}
        <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-4 flex gap-3">
          <TrendingUp className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-emerald-800">运动趋势分析</p>
            <p className="text-[11px] text-emerald-700 mt-0.5 leading-relaxed">
              {avgSteps >= GOAL
                ? `日均步数 ${avgSteps.toLocaleString()} 超过目标，保持此强度可持续改善代谢健康，H分预计下周+1。`
                : `日均步数 ${avgSteps.toLocaleString()}，距目标 ${(GOAL - avgSteps).toLocaleString()} 步。每天多走20分钟（约2000步）即可稳定达标。`}
            </p>
          </div>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-900/90 text-white text-xs font-bold px-4 py-2.5 rounded-full z-50 shadow-lg whitespace-nowrap pointer-events-none">
          {toast}
        </div>
      )}
    </div>
  );
};

export default StepsDetailPage;
