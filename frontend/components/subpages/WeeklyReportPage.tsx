import React, { useState, useEffect } from 'react';
import {
  ChevronLeft, Share2, AlertTriangle, CheckCircle2, ChevronRight,
  Heart, Bell, Activity, Shield, Users,
} from 'lucide-react';
import { PersonaKey, Page, MainTab } from '../../types';
import { getWeeklyReport, WeeklyReportData } from '../../api';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { EMPTY_MESSAGES, EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';

interface Props {
  onBack: () => void;
  persona: PersonaKey;
  onNavigatePage: (page: Page) => void;
  onNavigateTab: (tab: MainTab) => void;
}

// ── SVG mini sparkline ───────────────────────────────────────────────────────
const Sparkline: React.FC<{ data: number[]; color?: string }> = ({ data, color = '#818cf8' }) => {
  const W = 72, H = 32;
  const min = Math.min(...data), max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * (W - 8) + 4;
    const y = H - 4 - ((v - min) / range) * (H - 10);
    return `${x},${y}`;
  }).join(' ');
  const last = pts.trim().split(' ').pop()!.split(',');
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2.5"
        strokeLinecap="round" strokeLinejoin="round" opacity="0.8" />
      <circle cx={+last[0]} cy={+last[1]} r="3" fill={color} />
    </svg>
  );
};

// ── 7-day medication adherence dots ─────────────────────────────────────────
const MedDots: React.FC<{ taken: number; total?: number }> = ({ taken, total = 7 }) => (
  <div className="flex gap-1 mt-1">
    {Array.from({ length: total }).map((_, i) => (
      <div key={i} className={`w-3 h-3 rounded-full ${i < taken ? 'bg-emerald-400' : 'bg-gray-200'}`} />
    ))}
  </div>
);

// ── Percentile bar ───────────────────────────────────────────────────────────
const PercentBar: React.FC<{ pct: number; color?: string }> = ({ pct, color = '#6366f1' }) => (
  <div className="relative w-full h-2 bg-gray-100 rounded-full overflow-hidden">
    <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
    <div className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 border-white shadow"
      style={{ left: `calc(${pct}% - 6px)`, background: color }} />
  </div>
);


// ── Helper ────────────────────────────────────────────────────────────────────
function DeltaBadge({ n }: { n: number }) {
  if (n > 0) return <span className="text-emerald-600 font-black text-xs">↑{n}</span>;
  if (n < 0) return <span className="text-red-500 font-black text-xs">↓{Math.abs(n)}</span>;
  return <span className="text-gray-400 text-xs">—</span>;
}

// ── Component ─────────────────────────────────────────────────────────────────
const WeeklyReportPage: React.FC<Props> = ({ onBack, persona, onNavigatePage, onNavigateTab }) => {
  const [d, setD] = useState<WeeklyReportData | null>(null);
  const [error, setError] = useState(false);
  const [showFormula, setShowFormula] = useState(false);

  useEffect(() => {
    setD(null);
    setError(false);
    getWeeklyReport(persona).then(setD).catch(() => setError(true));
  }, [persona]);

  if (!d) {
    return (
      <div className="h-full bg-gray-100 flex flex-col">
        <div className="bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-500 px-5 pt-4 pb-12">
          <button onClick={onBack}
            className="w-8 h-8 bg-white/20 rounded-xl flex items-center justify-center">
            <ChevronLeft className="w-5 h-5 text-white" />
          </button>
        </div>
        <div className="px-4 -mt-7 space-y-4 relative z-10">
          <div className="bg-white rounded-2xl p-6 shadow-sm">
            {error
              ? <ErrorView text="健康周报加载失败，请刷新重试" />
              : <LoadingView text="正在加载健康周报" />}
          </div>
        </div>
      </div>
    );
  }

  const isEmptyReport = d.members.length === 0 && d.parents.length === 0 && d.alerts.length === 0;
  if (isEmptyReport) {
    return (
      <div className="h-full bg-gray-100 flex flex-col">
        <div className="bg-white px-4 py-3 flex items-center border-b border-gray-100 h-[64px] shrink-0">
          <button onClick={onBack} className="p-1 -ml-2">
            <ChevronLeft className="w-6 h-6 text-gray-700" />
          </button>
          <h1 className="text-base font-bold text-gray-900 flex-1 text-center">家庭健康周报</h1>
          <DataLevelBadge level="real" />
        </div>
        <div className="px-4 py-6">
          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <EmptyView text={EMPTY_MESSAGES.patient.weeklyReport} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full bg-gray-100 overflow-y-auto no-scrollbar pb-10">

      {/* ── 封面 Header ─────────────────────────────────────────── */}
      <div className="relative bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-500 px-5 pt-4 pb-12 overflow-hidden">
        <div className="absolute -top-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-28 h-28 bg-white/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex items-center justify-between mb-5">
          <button onClick={onBack}
            className="w-8 h-8 bg-white/20 rounded-xl flex items-center justify-center active:bg-white/30">
            <ChevronLeft className="w-5 h-5 text-white" />
          </button>
          <button className="flex items-center gap-1.5 bg-white/20 rounded-xl px-3 py-1.5 text-white text-xs font-bold active:bg-white/30">
            <Share2 className="w-3.5 h-3.5" />
            分享给家人
          </button>
        </div>

        <div className="relative z-10">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="inline-flex items-center gap-1.5 bg-white/15 rounded-full px-3 py-1">
              <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
              <span className="text-white/80 text-[10px] font-black uppercase tracking-widest">GRYBY · 家庭健康保障周报</span>
            </div>
            <DataLevelBadge level="real" />
          </div>
          <p className="text-white text-2xl font-black">{d.weekLabel}</p>
          <p className="text-white/60 text-xs mt-0.5">{d.dateRange}</p>
        </div>
      </div>

      <div className="px-4 space-y-4 -mt-7 relative z-10">

        {/* ── 1. 家庭综合 HGI（大数字冲击 + 趋势） ────────────── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
          <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-3">家庭综合健康保障指数 (HGI)</p>
          <div className="flex items-end justify-between mb-4">
            <div>
              <div className="flex items-end gap-3 mb-2">
                <span className="text-7xl font-black text-gray-900 leading-none">{d.familyHgi.score}</span>
                <div className="pb-1.5 flex flex-col items-start gap-0.5">
                  <DeltaBadge n={d.familyHgi.change} />
                  <p className="text-[9px] text-gray-400">较上周</p>
                </div>
              </div>
              <p className="text-xs text-gray-500 leading-relaxed max-w-[200px]">{d.familyHgi.reason}</p>
            </div>
            <div className="flex flex-col items-end gap-1 pb-1">
              <Sparkline data={d.familyHgi.trend} color="#6366f1" />
              <p className="text-[9px] text-gray-400">近5周趋势</p>
            </div>
          </div>

          {/* 同城家庭排名 — 比较心理锚点 */}
          <div className="bg-indigo-50 rounded-xl p-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs text-indigo-700 font-medium">
                超过同城 <span className="font-black text-indigo-900">{d.familyHgi.familyRankPct}%</span> 的家庭
              </p>
              <span className="text-[9px] text-indigo-400">{d.familyHgi.totalFamilies.toLocaleString()} 个家庭参与</span>
            </div>
            <PercentBar pct={d.familyHgi.familyRankPct} color="#6366f1" />
            <p className="text-[9px] text-indigo-400 mt-1.5">继续完成健康任务，冲击前30%！</p>
          </div>

          {/* ── 计算规则说明（可折叠） ─────────────────────────── */}
          <div className="mt-3">
            <button
              className="w-full flex items-center justify-between text-[10px] text-indigo-500 font-semibold py-1"
              onClick={() => setShowFormula(f => !f)}
            >
              <span>📐 这个分数怎么算出来的？</span>
              <span className="text-gray-400">{showFormula ? '收起 ▲' : '展开 ▼'}</span>
            </button>

            {showFormula && (
              <div className="mt-2 bg-slate-50 rounded-xl p-3 space-y-2">
                <p className="text-[11px] text-slate-700 leading-relaxed">
                  家庭综合 HGI <strong>不是</strong>简单平均——而是看每位成员在<strong>自己的健康条件下</strong>管理得有多好。
                  患有慢病的父母若能超出同风险档的平均水平，对家庭分的贡献会更大。
                </p>

                {/* 成员达标率明细 */}
                <div className="space-y-1.5">
                  {(d.familyHgi.memberBreakdown ?? []).map((m, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="text-sm shrink-0">{m.emoji}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-slate-600">{m.name}</span>
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                            m.label === '超出预期'
                              ? 'bg-emerald-100 text-emerald-700'
                              : m.label === '达标'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-orange-100 text-orange-700'
                          }`}>
                            {m.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 mt-0.5">
                          <div className="flex-1 h-1 bg-gray-200 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                m.mgmtRate >= 1.0 ? 'bg-emerald-400' : 'bg-orange-400'
                              }`}
                              style={{ width: `${Math.min(m.mgmtRate * 80, 100)}%` }}
                            />
                          </div>
                          <span className="text-[9px] text-slate-400 shrink-0">
                            {m.hgi}/{m.baseline}分 · {m.rTier}档
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <p className="text-[9px] text-slate-400 pt-1 border-t border-slate-100">
                  每位成员与同风险档人群对比，超出预期的成员贡献更大。患有慢病仍能坚持管理，比健康人维持现状更有价值。
                </p>
              </div>
            )}
          </div>
        </div>

        {/* ── 2. 父母健康速报（孝心文化 · 情感最强锚点） ─────── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="bg-gradient-to-r from-rose-50 to-orange-50 border-b border-rose-100 px-5 py-3 flex items-center gap-2">
            <Heart className="w-4 h-4 text-rose-400 shrink-0" />
            <p className="text-xs font-black text-rose-700">父母本周健康速报</p>
            <span className="ml-auto text-[9px] bg-rose-100 text-rose-600 px-2 py-0.5 rounded-full font-bold">重点关注</span>
          </div>
          <div className="p-4 space-y-3">
            {d.parents.map((p, i) => (
              <button key={i} onClick={() => onNavigatePage(p.navigatePage as Page)} className="w-full text-left active:opacity-80">
                <div className={`rounded-xl p-3 ${
                  p.status === 'alert'
                    ? 'bg-red-50 border border-red-100'
                    : 'bg-green-50 border border-green-100'
                }`}>
                  <div className="flex items-start gap-3">
                    <span className="text-2xl shrink-0 mt-0.5">{p.emoji}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="text-xs font-bold text-gray-800">{p.name}</span>
                        {p.status === 'alert'
                          ? <span className="text-[9px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded-full font-black">⚠️ 需关注</span>
                          : <span className="text-[9px] bg-green-100 text-green-600 px-1.5 py-0.5 rounded-full font-bold">✅ 良好</span>
                        }
                      </div>
                      <p className={`text-xs font-bold ${p.status === 'alert' ? 'text-red-700' : 'text-green-700'}`}>
                        {p.headline}
                      </p>
                      <p className="text-[10px] text-gray-500 mt-0.5 leading-relaxed">{p.detail}</p>
                      {/* 用药依从可视化 */}
                      <div className="mt-1.5">
                        <p className="text-[9px] text-gray-400 mb-0.5">本周服药 {p.medTakenDays}/7 天</p>
                        <MedDots taken={p.medTakenDays} />
                      </div>
                    </div>
                    <div className="text-right shrink-0 pl-1">
                      <p className={`text-2xl font-black ${p.status === 'alert' ? 'text-red-600' : 'text-green-600'}`}>
                        {p.score}
                      </p>
                      <DeltaBadge n={p.change} />
                      <ChevronRight className="w-3.5 h-3.5 text-gray-300 ml-auto mt-1" />
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* ── 3. 您的个人状态 + 同龄人对比（比较心理） ───────── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
          <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-3">您的本周状态 · 李健</p>
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div className="bg-blue-50 rounded-xl p-3.5">
              <p className="text-[10px] font-black text-blue-500 mb-1">健康分 H</p>
              <div className="flex items-end gap-2 mb-1">
                <span className="text-4xl font-black text-blue-700">{d.personal.h}</span>
                <DeltaBadge n={d.personal.hChange} />
              </div>
              <p className="text-[10px] text-blue-400">{d.personal.hReason}</p>
            </div>
            <div className="bg-purple-50 rounded-xl p-3.5">
              <p className="text-[10px] font-black text-purple-500 mb-1">保障分 P</p>
              <div className="flex items-end gap-2 mb-1">
                <span className="text-4xl font-black text-purple-700">{d.personal.p}</span>
                <DeltaBadge n={d.personal.pChange} />
              </div>
              <p className="text-[10px] text-purple-400">{d.personal.pReason}</p>
            </div>
          </div>

          {/* 同龄人百分位 */}
          <div className="bg-amber-50 border border-amber-100 rounded-xl p-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs text-amber-800">
                健康分超过同城 <span className="font-black text-amber-900">{d.personal.peerPct}%</span> 的{d.personal.peerGroup}
              </p>
              <span className="text-lg">🥇</span>
            </div>
            <PercentBar pct={d.personal.peerPct} color="#f59e0b" />
          </div>
        </div>

        {/* ── 4. 全家成员概况 ──────────────────────────────────── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-gray-400" />
              <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">全家成员概况</p>
            </div>
            <button onClick={() => onNavigatePage('family-manage')}
              className="text-[10px] text-blue-500 font-bold flex items-center gap-0.5">
              管理 <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          <div className="space-y-1.5">
            {d.members.map((m, i) => (
              <div key={i} className={`flex items-center gap-2.5 py-2 px-3 rounded-xl ${
                m.status === 'hint' ? 'bg-amber-50 border border-amber-100' : 'bg-gray-50 border border-gray-100'
              }`}>
                <span className="text-base shrink-0">{m.emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[11px] font-bold text-gray-800">{m.name}</p>
                    {m.status === 'hint' && <span className="text-[9px] text-amber-500 font-black">●</span>}
                  </div>
                  <p className="text-[9px] text-gray-400 truncate">{m.highlight}</p>
                </div>
                <div className="flex items-baseline gap-1 shrink-0">
                  <p className="text-sm font-black text-gray-700">{m.score}</p>
                  <DeltaBadge n={m.change} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── 5. 本周健康任务（成就感 + 损失厌恶） ───────────── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">本周健康任务</p>
            <span className="text-xs font-black text-blue-600">
              {d.tasks.done} / {d.tasks.total} 完成
            </span>
          </div>

          {/* 进度条 */}
          <div className="flex items-center gap-2 mb-4">
            <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all"
                style={{ width: `${(d.tasks.done / d.tasks.total) * 100}%` }} />
            </div>
            <span className="text-[10px] font-black text-gray-400">
              {Math.round((d.tasks.done / d.tasks.total) * 100)}%
            </span>
          </div>

          {/* 未完成任务可获得的总分 — 损失厌恶 */}
          {d.tasks.items.filter(t => !t.done).length > 0 && (
            <div className="bg-orange-50 border border-orange-100 rounded-xl px-3 py-2 flex items-center gap-2 mb-3">
              <span className="text-sm shrink-0">⚡</span>
              <p className="text-[11px] text-orange-700">
                还有 <span className="font-black">{d.tasks.items.filter(t => !t.done).reduce((s, t) => s + t.pts, 0)} 分</span> 待领取，完成未完成任务可提升 HGI！
              </p>
            </div>
          )}

          <div className="space-y-2">
            {d.tasks.items.map((item, i) => (
              <div key={i} className={`rounded-xl overflow-hidden border ${
                item.done ? 'bg-emerald-50 border-emerald-100' : 'bg-white border-gray-100 shadow-sm'
              }`}>
                <div className="flex items-center gap-2.5 px-3 py-2.5">
                  {item.done
                    ? <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    : <div className="w-4 h-4 rounded-full border-2 border-gray-300 shrink-0" />
                  }
                  <p className={`text-[11px] flex-1 font-medium leading-snug ${item.done ? 'text-emerald-700 line-through decoration-emerald-300' : 'text-gray-800'}`}>
                    {item.title}
                  </p>
                  {item.done ? (
                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded-lg shrink-0 bg-emerald-100 text-emerald-600">
                      +{item.pts}分
                    </span>
                  ) : (
                    <button
                      onClick={() => onNavigatePage(item.navigatePage as Page)}
                      className="text-[10px] font-black px-2.5 py-1 rounded-lg shrink-0 bg-blue-600 text-white active:bg-blue-700 transition-colors"
                    >
                      去完成 +{item.pts}分
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── 6. 本周健康成就（成就感 · 游戏化） ─────────────── */}
        <div className="bg-gradient-to-br from-indigo-50 to-blue-50 rounded-2xl border border-indigo-100 p-5">
          <p className="text-[9px] font-black text-indigo-400 uppercase tracking-widest mb-3">本周健康成就 🏆</p>
          <div className="grid grid-cols-3 gap-2 mb-3">
            <div className="bg-white rounded-xl p-3 text-center shadow-sm">
              <p className="text-2xl font-black text-indigo-600 leading-tight">
                {(d.stats.familySteps / 10000).toFixed(1)}
                <span className="text-sm font-bold">万</span>
              </p>
              <p className="text-[9px] text-gray-500 font-bold mt-1">家庭步数</p>
              <p className="text-[9px] text-indigo-500 mt-0.5">超过{d.stats.stepRankPct}%家庭</p>
            </div>
            <div className="bg-white rounded-xl p-3 text-center shadow-sm">
              <p className="text-2xl font-black text-emerald-600 leading-tight">
                {d.stats.medAdherence}
                <span className="text-sm font-bold">%</span>
              </p>
              <p className="text-[9px] text-gray-500 font-bold mt-1">用药依从</p>
              <p className="text-[9px] text-emerald-500 mt-0.5">较上周 +8%</p>
            </div>
            <div className="bg-white rounded-xl p-3 text-center shadow-sm">
              <p className="text-2xl font-black text-orange-500 leading-tight">
                {d.stats.exerciseDays}
                <span className="text-sm font-bold">天</span>
              </p>
              <p className="text-[9px] text-gray-500 font-bold mt-1">运动天数</p>
              <p className="text-[9px] text-orange-500 mt-0.5">🔥连续{d.stats.streak}周</p>
            </div>
          </div>
          <div className="bg-white/70 rounded-xl px-3 py-2 flex items-center gap-2">
            <Activity className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <p className="text-[11px] text-indigo-700">
              本周全家消耗热量 <span className="font-black">{d.stats.caloriesBurned.toLocaleString()} kcal</span>，相当于爬了 <span className="font-black">284</span> 层楼 🏃
            </p>
          </div>
        </div>

        {/* ── 7. 本周重要提醒（行动引导） ─────────────────────── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
          <div className="flex items-center gap-2 mb-3">
            <Bell className="w-3.5 h-3.5 text-gray-500" />
            <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">本周重要提醒</p>
          </div>
          <div className="space-y-2.5">
            {d.alerts.map((a, i) => (
              <div key={i} className={`flex items-start gap-3 p-3.5 rounded-xl ${
                a.urgency === 'high'
                  ? 'bg-red-50 border border-red-100'
                  : 'bg-amber-50 border border-amber-100'
              }`}>
                <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${
                  a.urgency === 'high' ? 'text-red-500' : 'text-amber-500'
                }`} />
                <div className="flex-1 min-w-0">
                  <p className={`text-xs font-bold ${a.urgency === 'high' ? 'text-red-700' : 'text-amber-700'}`}>
                    {a.title}
                  </p>
                  <p className="text-[10px] text-gray-500 mt-0.5 leading-relaxed">{a.desc}</p>
                </div>
                <button onClick={() => onNavigatePage(a.navigatePage as Page)}
                  className={`shrink-0 text-[10px] font-black px-2.5 py-1.5 rounded-lg self-start mt-0.5 text-white ${
                    a.urgency === 'high' ? 'bg-red-500 active:bg-red-600' : 'bg-amber-500 active:bg-amber-600'
                  }`}>
                  {a.btn}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* ── 8. 下周目标预览 ──────────────────────────────────── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
          <div className="flex items-center gap-2 mb-3">
            <Shield className="w-3.5 h-3.5 text-blue-500" />
            <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">下周健康目标</p>
          </div>
          <div className="space-y-2">
            {[
              { icon: '🎯', text: '完成慢病档案完善，健康分可达 77+', key: '77+' },
              { icon: '👴', text: '陪爸爸预约家庭医生复诊，本周内', key: '爸爸' },
              { icon: '🏃', text: '维持连续运动，冲击达标第3周', key: '3周' },
            ].map((g, i) => (
              <div key={i} className="flex items-center gap-2.5 p-2.5 bg-blue-50 rounded-xl">
                <span className="text-sm shrink-0">{g.icon}</span>
                <p className="text-xs text-blue-700">{g.text}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── 9. 分享裂变卡（情感叙事 · 家庭故事 · 病毒传播） ── */}
        <div className="space-y-3">
          {/* Emotional share card preview */}
          <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl p-5 text-white relative overflow-hidden shadow-xl">
            <div className="absolute top-0 right-0 w-40 h-40 bg-violet-500/20 rounded-full -mr-16 -mt-16 blur-3xl" />
            <div className="absolute bottom-0 left-0 w-28 h-28 bg-blue-500/20 rounded-full -ml-10 -mb-10 blur-2xl" />

            <div className="relative z-10">
              {/* Header */}
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 bg-indigo-600 rounded-lg flex items-center justify-center font-black text-xs shrink-0">H</div>
                <span className="text-[10px] font-bold text-white/60">GRYBY · {d.weekLabel}家庭健康周报</span>
              </div>

              {/* Family story — the emotional hook */}
              <div className="space-y-2 mb-4">
                {d.parents.map((p, i) => (
                  <div key={i} className={`flex items-center gap-2 px-3 py-2 rounded-xl ${
                    p.status === 'alert' ? 'bg-red-500/20 border border-red-500/30' : 'bg-emerald-500/20 border border-emerald-500/30'
                  }`}>
                    <span className="text-lg shrink-0">{p.emoji}</span>
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-black ${p.status === 'alert' ? 'text-red-200' : 'text-emerald-200'}`}>
                        {p.name} · {p.status === 'alert' ? '⚠️ 需关注' : `✓ 本周坚持用药 ${p.medTakenDays}/7 天`}
                      </p>
                      <p className="text-[10px] text-white/50 truncate">{p.headline}</p>
                    </div>
                    <p className={`text-lg font-black shrink-0 ${p.status === 'alert' ? 'text-red-300' : 'text-emerald-300'}`}>{p.score}</p>
                  </div>
                ))}
              </div>

              {/* Family HGI big number */}
              <div className="bg-white/10 border border-white/10 rounded-xl p-3 mb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[9px] text-white/40 uppercase tracking-wider mb-0.5">家庭综合 HGI</p>
                    <div className="flex items-end gap-2">
                      <span className="text-5xl font-black">{d.familyHgi.score}</span>
                      <span className={`text-sm font-black pb-1 ${d.familyHgi.change >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {d.familyHgi.change >= 0 ? `↑${d.familyHgi.change}` : `↓${Math.abs(d.familyHgi.change)}`}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[9px] text-white/40">同城排名</p>
                    <p className="text-xl font-black text-indigo-300">前 {100 - d.familyHgi.familyRankPct}%</p>
                  </div>
                </div>
              </div>

              {/* CTA copy */}
              <div className="flex items-center gap-2 mb-1">
                <p className="text-[10px] text-white/50 flex-1">你家的健康保障分是多少？扫码激活档案</p>
                <div className="w-10 h-10 bg-white/10 border border-white/20 rounded-lg flex items-center justify-center shrink-0">
                  <p className="text-[8px] text-white/40 text-center leading-tight">QR<br/>码</p>
                </div>
              </div>
            </div>
          </div>

          {/* Share action buttons */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => onNavigatePage('share-card')}
              className="bg-white border border-gray-200 text-gray-800 font-black text-xs py-3.5 rounded-2xl flex items-center justify-center gap-1.5 active:scale-95 transition-transform shadow-sm"
            >
              <Heart className="w-3.5 h-3.5 text-rose-500" />
              生成专属健康卡
            </button>
            <button className="bg-gradient-to-r from-violet-600 to-indigo-600 text-white font-black text-xs py-3.5 rounded-2xl flex items-center justify-center gap-1.5 active:scale-95 transition-transform shadow-lg shadow-indigo-200">
              <Share2 className="w-3.5 h-3.5" />
              分享给家人
            </button>
          </div>

          <p className="text-center text-[9px] text-gray-300">
            收到分享的家人可扫码激活自己的健康保障档案 →
          </p>
        </div>

        <p className="text-center text-[10px] text-gray-400 pb-2">
          由 GRYBY 健康保障系统自动生成 · 每周一 08:00 更新
        </p>
      </div>
    </div>
  );
};

export default WeeklyReportPage;
