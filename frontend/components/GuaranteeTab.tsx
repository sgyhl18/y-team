import React, { useState, useEffect, useRef } from 'react';
import {
  Shield, ChevronRight, Heart, Zap, ShieldCheck, PlusCircle,
  Lock, TrendingUp, Info, ArrowRight, BarChart2, Pill,
  Activity, Loader, CheckCircle, XCircle, ChevronDown, ChevronUp,
  Sparkles, AlertTriangle
} from 'lucide-react';
import { PersonaKey, Page, MainTab, HealthSubTab } from '../types';
import { getGuarantee, getScoreExplain, initDemoSession, CoverageAnalysisItem, ScoreExplainData } from '../api';
import { cityConfig } from '../shared/city-configs';

interface GuaranteeTabProps {
  persona: PersonaKey;
  onNavigatePage: (page: Page) => void;
  onNavigateHealth: (tab: MainTab, subTab?: HealthSubTab) => void;
}

const GuaranteeTab: React.FC<GuaranteeTabProps> = ({ persona, onNavigatePage, onNavigateHealth }) => {
  const isEmployee = persona === 'li_main' || persona === 'li_father' || persona === 'li_wife';
  const [showCalc, setShowCalc] = useState(false);
  const dragsRef = useRef<HTMLDivElement>(null);

  const [apiData, setApiData] = useState<{
    p: number; cash: number; account: number;
    risk: string; drugGap: boolean; riskDesc: string;
    heldCodes: string[];
    coverage: CoverageAnalysisItem[];
    oopAbovePi?: number;
  } | null>(null);
  const [apiExplain, setApiExplain] = useState<ScoreExplainData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setApiData(null); setApiExplain(null); setLoading(true);
    initDemoSession().then(() => {
      Promise.all([
        getGuarantee(persona).then(d => setApiData({
          p: d.pScore, cash: Number(d.cashPaid6m), account: Number(d.accountPaid6m),
          risk: d.riskLevel, drugGap: d.drugGap,
          riskDesc: d.riskDesc, heldCodes: d.heldPolicyCodes ?? [],
          coverage: d.coverageAnalysis ?? [], oopAbovePi: d.oopAbovePi,
        })).catch(() => {}),
        getScoreExplain(persona).then(setApiExplain).catch(() => {}),
      ]).finally(() => setLoading(false));
    }).catch(() => setLoading(false));
  }, [persona]);

  // ── Derived values ──────────────────────────────────────────────────────────
  const p = apiData?.p ?? 72;
  const heldCodes = apiData?.heldCodes ?? [];
  const hasHeldPolicies = heldCodes.length > 0;
  const oopAbove = apiData?.oopAbovePi ?? 0;
  const pb = apiExplain?.pBreakdown;
  const piThreshold = pb?.piThreshold ?? 32_000;

  const hasCap = heldCodes.includes('baiwanyiliao');
  const hasScopeExt = heldCodes.some(c => ['xintuanxian', 'huimibao'].includes(c));
  const hasDepthBoost = heldCodes.some(c => ['xintuanxian', 'qibuchang'].includes(c));

  const pLabel = p >= 85 ? '保障完善' : p >= 75 ? '基本覆盖，存在缺口' : p >= 60 ? '保障较弱，需补充' : '风险敞口大，亟需修复';
  const pColor = p >= 85 ? '#34d399' : p >= 75 ? '#60a5fa' : p >= 60 ? '#fbbf24' : '#f87171';
  const riskCn = apiData?.risk === 'high' ? '高' : apiData?.risk === 'medium' ? '中' : '低';
  const riskBadgeCls = apiData?.risk === 'high'
    ? 'bg-red-500/25 text-red-300' : apiData?.risk === 'medium'
    ? 'bg-amber-400/25 text-amber-300' : 'bg-emerald-400/25 text-emerald-300';

  // Structural diagnosis
  const depthSevere = (apiData?.account ?? 0) > 2000;
  const scopeSevere = apiData?.drugGap === true || oopAbove > 10_000;
  const capSevere = !hasCap && oopAbove > 5_000;
  const issues = [depthSevere && '保障深度不足', scopeSevere && '覆盖有盲区', capSevere && '止损机制缺失'].filter(Boolean) as string[];
  const diagnosis = issues.length === 0
    ? '保障结构均衡，抗风险能力较强'
    : issues.length === 1
    ? `结构诊断：${issues[0]}，其余维度尚可`
    : `结构诊断：${issues.join('＋')}，抗风险结构失衡`;

  // 3 drag cards (Depth / Scope / Cap)
  const dragCards = [
    {
      id: 'depth', Icon: BarChart2,
      title: '保障深度不足',
      subtitle: '常规费用段个人承担比例偏高（建议 ≤15%）',
      detail: pb?.burdenLevel.desc
        ?? '医保目录内项目存在起付线与自付比例，个人承担仍超过合理共付线，日常就医有财务压力。',
      fix: '职工补充团险（起补偿）可直接补贴目录内自付，将个人承担降至 15% 以内。',
      fixCta: '补充团险起补偿',
      severe: depthSevere || hasDepthBoost ? false : true,
      score: hasDepthBoost ? 36 : depthSevere ? 20 : 28,
      maxScore: 40,
      accentBg: hasDepthBoost ? 'bg-emerald-50' : 'bg-amber-50',
      accentBorder: hasDepthBoost ? 'border-emerald-100' : 'border-amber-100',
      barColor: hasDepthBoost ? 'bg-emerald-400' : 'bg-amber-400',
      iconCls: hasDepthBoost ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600',
      tagCls: hasDepthBoost ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700',
    },
    {
      id: 'scope', Icon: Pill,
      title: '覆盖范围有盲区',
      subtitle: '院外特效药 / 创新药械缺乏兜底',
      detail: apiData?.drugGap
        ? '检测到院外特效药缺口：目录外创新药、进口耗材等费用当前完全自付，无商保覆盖。'
        : hasScopeExt
        ? '院外特效药已有部分覆盖，但康复照护与特殊诊疗仍存在盲区。'
        : '住院、门诊之外的特殊治疗场景（院外用药、康复、特需门诊）目前无保障。',
      fix: '沪惠保 / 新团险可报销院外特效药及目录外自费，是性价比最高的覆盖补丁。',
      fixCta: '查看覆盖方案',
      severe: scopeSevere && !hasScopeExt,
      score: hasScopeExt ? 35 : apiData?.drugGap ? 10 : 22,
      maxScore: 40,
      accentBg: hasScopeExt ? 'bg-emerald-50' : 'bg-red-50',
      accentBorder: hasScopeExt ? 'border-emerald-100' : 'border-red-100',
      barColor: hasScopeExt ? 'bg-emerald-400' : 'bg-red-400',
      iconCls: hasScopeExt ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-500',
      tagCls: hasScopeExt ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700',
    },
    {
      id: 'cap', Icon: Lock,
      title: '大额账单无封顶',
      subtitle: `超过 π=¥${piThreshold.toLocaleString()} 的自付缺乏止损`,
      detail: hasCap
        ? '百万医疗险已覆盖大额住院，灾难性自付风险较低。'
        : `年度目录外高额自付目前无封底保障，单次重疾账单可能超过灾难性阈值 π≈¥${piThreshold.toLocaleString()}，引发家庭财务危机。`,
      fix: '百万医疗险：年保费 ¥600-800，覆盖百万级住院费用，是止损的核心工具，优先级最高。',
      fixCta: '了解百万医疗险',
      severe: capSevere,
      score: hasCap ? 19 : pb?.hasAnnualStats && oopAbove > 5_000 ? 5 : 12,
      maxScore: 20,
      accentBg: hasCap ? 'bg-emerald-50' : 'bg-red-50',
      accentBorder: hasCap ? 'border-emerald-100' : 'border-red-100',
      barColor: hasCap ? 'bg-emerald-400' : 'bg-red-400',
      iconCls: hasCap ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-500',
      tagCls: hasCap ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700',
    },
  ];

  // Bill simulator (¥10万 hospitalization scenario)
  const simTotal = 100_000;
  const baseOop = isEmployee ? 25_000 : 39_000;
  const heldCoveredEst = Math.min(
    baseOop - 3_000,
    heldCodes.reduce((sum, code) => {
      if (code === 'baiwanyiliao') return sum + Math.max(0, baseOop - 10_000) * 0.8;
      if (code === 'xintuanxian') return sum + Math.min(baseOop * 0.5, 14_000);
      if (code === 'huimibao')    return sum + Math.min(baseOop * 0.3, 7_000);
      if (code === 'qibuchang')   return sum + Math.min(baseOop * 0.2, 4_000);
      return sum;
    }, 0)
  );
  const heldOop = Math.max(3_000, baseOop - heldCoveredEst);
  const recCovered = Math.min(baseOop - 3_000, Math.max(0, baseOop - 10_000) * 0.8 + Math.min(baseOop * 0.3, 10_000));
  const recOop = Math.max(3_000, baseOop - recCovered);

  const simScenarios = [
    { label: '仅公共医保', oop: baseOop, desc: isEmployee ? '职工医保统筹报销后' : '居民医保统筹报销后', barCls: 'bg-red-400' },
    ...(hasHeldPolicies ? [{ label: '已录入保单', oop: heldOop, desc: `商保已覆盖 ¥${(baseOop - heldOop).toLocaleString()}`, barCls: 'bg-amber-400' }] : []),
    { label: '推荐方案', oop: recOop, desc: '最优保障组合下估算', barCls: 'bg-emerald-500' },
  ];

  // Recommended patches (not held, positive net benefit)
  const patches = (apiData?.coverage ?? [])
    .filter(c => c.recommended && !heldCodes.includes(c.code))
    .sort((a, b) => b.netBenefit - a.netBenefit)
    .slice(0, 2);

  const patchDeltaMap: Record<string, number> = {
    baiwanyiliao: Math.min(20, Math.round(Math.max(oopAbove, 5_000) / 1_500)),
    xintuanxian:  Math.min(15, 10 + (apiData?.drugGap ? 4 : 0)),
    huimibao:     apiData?.drugGap ? 8 : 4,
    qibuchang:    depthSevere ? 7 : 4,
  };
  const patchGapMap: Record<string, string> = {
    baiwanyiliao: '止损 · 大额住院封顶',
    xintuanxian:  '深度 · 院外药 · 目录外自费',
    huimibao:     '覆盖 · 院外特效药',
    qibuchang:    '深度 · 目录内自付起补偿',
  };

  // Gap analysis (why not 80+ even with policies)
  const gapReasons = [];
  if (!hasDepthBoost) gapReasons.push({ label: '门诊/住院自付偏高', desc: '缺乏起补偿险，目录内自付仍高于 15%', gain: 6 });
  if (!hasScopeExt && (apiData?.drugGap || oopAbove > 5_000)) gapReasons.push({ label: '院外药 / 目录外自费', desc: '现有保单未覆盖院外特效药或创新药械', gain: 8 });
  if (!hasCap) gapReasons.push({ label: '大额账单无封顶', desc: '缺乏百万医疗险，极端费用仍完全敞口', gain: 12 });

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="pb-28 bg-gray-50 min-h-full">

      {/* ── 1. Hero Card ───────────────────────────────────────────────────── */}
      <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-800 px-5 pt-6 pb-5 relative overflow-hidden">
        {/* Background shield */}
        <div className="absolute top-0 right-0 opacity-[0.04] pointer-events-none">
          <Shield className="w-48 h-48 -mr-10 -mt-10" />
        </div>

        {loading && (
          <div className="flex justify-center py-8 opacity-40">
            <Loader className="w-6 h-6 animate-spin text-white" />
          </div>
        )}

        {!loading && (
          <>
            {/* P score + risk badge */}
            <div className="flex items-start justify-between mb-3">
              <div>
                <p className="text-[9px] font-bold text-white/40 uppercase tracking-widest mb-1">保障分 P</p>
                <div className="flex items-end gap-1.5">
                  <span className="text-[52px] font-black tabular-nums leading-none" style={{ color: pColor }}>{p}</span>
                  <span className="text-lg font-bold text-white/30 mb-1">/100</span>
                </div>
                <p className="text-xs font-bold text-white/60 mt-1">{pLabel}</p>
              </div>
              <div className="flex flex-col items-end gap-2 mt-1">
                <span className={`text-[9px] font-black px-2.5 py-1 rounded-full ${riskBadgeCls}`}>
                  高额风险 {riskCn}
                </span>
                {pb?.hasAnnualStats && (
                  <span className="text-[9px] text-white/30 font-bold">年度数据已纳入</span>
                )}
              </div>
            </div>

            {/* Structural diagnosis */}
            <div className="bg-white/10 border border-white/10 rounded-xl px-4 py-3 mb-4">
              <p className="text-[11px] text-white/75 leading-relaxed font-medium">{diagnosis}</p>
            </div>

            {/* CTA buttons */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => {
                  setTimeout(() => dragsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
                }}
                className="bg-white/10 border border-white/15 text-white font-bold text-xs py-3 rounded-xl flex items-center justify-center gap-1.5 active:bg-white/20"
              >
                <Info className="w-3.5 h-3.5" />
                看懂原因
              </button>
              <button
                onClick={() => onNavigatePage('my-policies')}
                className="bg-indigo-500 text-white font-bold text-xs py-3 rounded-xl flex items-center justify-center gap-1.5 active:bg-indigo-400 shadow-lg shadow-indigo-900/40"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                录入保单
              </button>
            </div>
          </>
        )}
      </div>

      <div className="px-4 pt-5 space-y-6">

        {/* ── 2. 为什么只有X分 ─────────────────────────────────────────────── */}
        <div ref={dragsRef}>
          <SectionHeader title={`为什么只有 ${p} 分？`} sub="三大结构短板逐条拆解" />
          <div className="space-y-3">
            {dragCards.map(card => (
              <div key={card.id} className={`bg-white rounded-2xl shadow-sm border overflow-hidden ${card.accentBorder}`}>
                <div className="p-4">
                  {/* Header row */}
                  <div className="flex items-start gap-3 mb-2.5">
                    <div className={`w-9 h-9 rounded-xl shrink-0 flex items-center justify-center ${card.iconCls}`}>
                      <card.Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-black text-gray-900 text-sm leading-tight">{card.title}</p>
                      <p className="text-[10px] text-gray-400 mt-0.5 leading-snug">{card.subtitle}</p>
                    </div>
                    <span className={`text-[10px] font-black px-2 py-1 rounded-lg shrink-0 ml-1 ${card.tagCls}`}>
                      {card.score}/{card.maxScore}
                    </span>
                  </div>

                  {/* Score bar */}
                  <div className="mb-3">
                    <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${card.barColor}`}
                        style={{ width: `${(card.score / card.maxScore) * 100}%` }}
                      />
                    </div>
                  </div>

                  {/* Detail text */}
                  <p className="text-[10px] text-gray-500 leading-relaxed mb-3">{card.detail}</p>

                  {/* Fix hint + CTA */}
                  <div className={`rounded-lg px-3 py-2.5 flex items-start gap-2 ${card.accentBg}`}>
                    <Sparkles className="w-3 h-3 shrink-0 mt-0.5 text-gray-500" />
                    <p className="text-[10px] text-gray-600 leading-relaxed flex-1">{card.fix}</p>
                  </div>
                  <button
                    onClick={() => onNavigatePage('my-policies')}
                    className="mt-2.5 flex items-center gap-1 text-[10px] font-black text-indigo-600 active:opacity-70"
                  >
                    <ArrowRight className="w-3 h-3" />
                    {card.fixCta}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── 3. 把你的保单算进去 ──────────────────────────────────────────── */}
        <div>
          <SectionHeader title="把你的保单算进去" sub="录入后重新模拟真实保障覆盖" />

          {!hasHeldPolicies ? (
            <div className="bg-white rounded-2xl shadow-sm border border-dashed border-indigo-200 p-5">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5 text-indigo-400" />
                </div>
                <div>
                  <p className="text-sm font-black text-gray-800">填报保单，让 P 分更准确</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">录入后系统重新模拟，显示真实还要掏多少</p>
                </div>
              </div>
              <button
                onClick={() => onNavigatePage('my-policies')}
                className="w-full bg-indigo-600 text-white font-bold text-sm py-3 rounded-xl flex items-center justify-center gap-2 active:bg-indigo-700 shadow-md shadow-indigo-100"
              >
                <PlusCircle className="w-4 h-4" />
                录入我的保单
              </button>
              <p className="text-center text-[10px] text-gray-400 font-bold mt-2.5 py-1">我先跳过</p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-4 pt-4 pb-3 border-b border-gray-50 flex items-center justify-between">
                <div>
                  <p className="text-sm font-black text-gray-800">已录入 {heldCodes.length} 款保单</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">P 分已纳入商保覆盖重新模拟</p>
                </div>
                <button
                  onClick={() => onNavigatePage('my-policies')}
                  className="text-[10px] text-indigo-600 font-black flex items-center gap-0.5"
                >
                  管理 <ChevronRight className="w-3 h-3" />
                </button>
              </div>
              <div className="divide-y divide-gray-50">
                {(apiData?.coverage ?? [])
                  .filter(c => heldCodes.includes(c.code))
                  .map(c => (
                    <div key={c.code} className="px-4 py-3 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-gray-800">{c.name}</p>
                        <p className="text-[9px] text-gray-400 mt-0.5">保费 ¥{c.premium.toLocaleString()} / 年</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-black text-emerald-600">+¥{c.covered.toLocaleString()} 覆盖</p>
                        <p className={`text-[9px] font-bold ${c.netBenefit >= 0 ? 'text-emerald-500' : 'text-red-400'}`}>
                          净收益 {c.netBenefit >= 0 ? '+' : ''}¥{c.netBenefit.toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ))
                }
              </div>
              {apiData?.oopAbovePi != null && (
                <div className="mx-4 mb-4 bg-emerald-50 rounded-xl px-3 py-2.5 text-[10px] text-emerald-700 leading-relaxed">
                  年度目录外自费 ¥{(apiData.oopAbovePi ?? 0).toLocaleString()}，
                  商保预计覆盖 ¥{(apiData.coverage.filter(c => heldCodes.includes(c.code)).reduce((s, c) => s + c.covered, 0)).toLocaleString()}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── 4. 账单模拟器 ──────────────────────────────────────────────────── */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">账单模拟器</p>
            <div className="flex-1 h-px bg-gray-200" />
            <span className="text-[9px] text-gray-400 font-bold bg-gray-100 px-2 py-0.5 rounded-full">¥10万住院为例</span>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="bg-gray-50 border-b border-gray-100 px-4 py-3">
              <p className="text-[10px] text-gray-500 font-bold">
                同样一笔 <span className="text-gray-800 font-black">¥100,000</span> 住院账单，你要掏多少？
              </p>
            </div>
            <div className="px-4 py-4 space-y-4">
              {simScenarios.map(item => (
                <div key={item.label}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-bold text-gray-700">{item.label}</span>
                    <span className={`text-sm font-black ${
                      item.oop <= recOop + 1_000 ? 'text-emerald-600'
                      : item.oop < baseOop * 0.6 ? 'text-amber-600'
                      : 'text-red-600'
                    }`}>
                      自付 ¥{item.oop.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${item.barCls}`}
                      style={{ width: `${(item.oop / simTotal) * 100}%` }}
                    />
                  </div>
                  <p className="text-[9px] text-gray-400 mt-1">{item.desc}</p>
                </div>
              ))}
            </div>
            <div className="px-4 pb-4">
              <div className="bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-[9px] text-slate-500 leading-relaxed">
                <span className="font-black text-slate-600">灾难性阈值 π ≈ ¥{piThreshold.toLocaleString()}</span>
                （上海人均可支配收入×40%）— 超出此线视为灾难性自付，P 分将显著下降
              </div>
            </div>
          </div>
        </div>

        {/* ── 5. 短板定位（录了保单后仍未到80+）────────────────────────────── */}
        {hasHeldPolicies && p < 80 && gapReasons.length > 0 && (
          <div>
            <SectionHeader title="录了保单，为何还不到 80？" sub="以下短板仍在拖分" />
            <div className="bg-white rounded-2xl shadow-sm border border-orange-100 overflow-hidden">
              <div className="bg-orange-50 border-b border-orange-100 px-4 py-3 flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                <p className="text-[10px] font-black text-orange-700">
                  现有保单结构尚有 {gapReasons.length} 处缺口未补齐
                </p>
              </div>
              <div className="divide-y divide-gray-50">
                {gapReasons.map((g, i) => (
                  <div key={i} className="px-4 py-3 flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-gray-800">{g.label}</p>
                      <p className="text-[10px] text-gray-400 mt-0.5 leading-snug">{g.desc}</p>
                    </div>
                    <div className="shrink-0 bg-orange-50 px-2 py-1 rounded-lg text-center">
                      <p className="text-[9px] font-black text-orange-600">+{g.gain}</p>
                      <p className="text-[8px] text-orange-400">估算</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="px-4 pb-4 pt-2">
                <p className="text-[9px] text-gray-400 leading-relaxed">
                  以上为结构性缺口估算，实际 P 分提升受个人医疗费用数据影响
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ── 6. 补丁方案 ──────────────────────────────────────────────────── */}
        {patches.length > 0 && (
          <div>
            <SectionHeader title="推荐补丁方案" sub="最匹配你当前缺口的 1–2 款保险" />
            <div className="space-y-3">
              {patches.map((patch, i) => {
                const delta = patchDeltaMap[patch.code] ?? 5;
                const gapLabel = patchGapMap[patch.code] ?? '保障补充';
                const isPrimary = i === 0;
                return (
                  <div
                    key={patch.code}
                    className={`rounded-2xl shadow-sm border overflow-hidden ${
                      isPrimary
                        ? 'bg-indigo-600 border-indigo-500 text-white'
                        : 'bg-white border-gray-100 text-gray-800'
                    }`}
                  >
                    {isPrimary && (
                      <div className="bg-indigo-500 px-4 py-1.5 flex items-center gap-1.5">
                        <Sparkles className="w-3 h-3 text-indigo-200" />
                        <p className="text-[9px] font-black text-indigo-200 uppercase tracking-widest">优先推荐</p>
                      </div>
                    )}
                    <div className="p-4 flex items-start gap-3">
                      <div className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center ${
                        isPrimary ? 'bg-white/20' : 'bg-indigo-50'
                      }`}>
                        <ShieldCheck className={`w-5 h-5 ${isPrimary ? 'text-white' : 'text-indigo-500'}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <p className={`font-black text-sm ${isPrimary ? 'text-white' : 'text-gray-900'}`}>
                            {patch.name}
                          </p>
                          <div className={`text-center shrink-0 px-2 py-1 rounded-lg ${
                            isPrimary ? 'bg-white/20' : 'bg-indigo-50'
                          }`}>
                            <p className={`text-xs font-black ${isPrimary ? 'text-white' : 'text-indigo-600'}`}>
                              +{delta}分
                            </p>
                            <p className={`text-[8px] ${isPrimary ? 'text-white/60' : 'text-indigo-400'}`}>预估P↑</p>
                          </div>
                        </div>
                        <p className={`text-[9px] mb-2 ${isPrimary ? 'text-indigo-200' : 'text-gray-400'}`}>
                          补丁类型：{gapLabel}
                        </p>
                        <div className={`flex items-center justify-between text-[10px] pt-2 border-t ${
                          isPrimary ? 'border-white/15' : 'border-gray-100'
                        }`}>
                          <span className={isPrimary ? 'text-white/70' : 'text-gray-500'}>
                            年保费 ¥{patch.premium.toLocaleString()} · 预计覆盖 ¥{patch.covered.toLocaleString()}
                          </span>
                          <button
                            onClick={() => onNavigatePage('my-policies')}
                            className={`font-black flex items-center gap-0.5 ${
                              isPrimary ? 'text-white' : 'text-indigo-600'
                            } active:opacity-70`}
                          >
                            添加 <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── 6.5 为您量身推荐 — 个性化保障方案入口（每位成员均显示） ──── */}
        {(() => {
          const personaRec: Record<PersonaKey, {
            products: string[];
            price: string;
            tagline: string;
            bg: string;
          }> = {
            li_main:   { products: ['基础医疗险', '高端医疗险'],        price: '咨询报价',     tagline: '门诊住院全覆盖，体检正常可参保，完成健康任务可升级次年保障及优惠投保高端医疗险', bg: 'from-violet-600 to-purple-700' },
            li_wife:   { products: ['基础医疗险', '高端医疗险'],        price: '咨询报价',     tagline: '门诊住院全覆盖，体检正常可参保，完成健康任务可升级次年保障及优惠投保高端医疗险', bg: 'from-violet-600 to-purple-700' },
            li_mother: { products: ['专病防治险', '沪动保'],            price: '¥588/年起',    tagline: '特定疾病住院保障 + 康复医疗，搭配运动激励慢病管理形成完整保障闭环',          bg: 'from-emerald-600 to-teal-700' },
            li_father: { products: ['政策型长护险'],                    price: '咨询报价',    tagline: '已通过政策型长护待遇审核，具备居家长护增值权益卡购买资格，购买可享受更全面的失能照护保障', bg: 'from-orange-500 to-amber-600' },
            li_child:  { products: ['少儿升级学平险'],                  price: '¥79/年起',     tagline: '意外门急诊住院全保障 + 疾病住院100万，完成健康任务可升级次年保障',            bg: 'from-sky-500 to-blue-600' },
          };
          const rec = personaRec[persona];
          return (
            <div>
              <SectionHeader title="为您量身推荐" sub="根据保障缺口与人群特征匹配" />
              <div className={`bg-gradient-to-br ${rec.bg} rounded-2xl p-5 text-white shadow-lg relative overflow-hidden`}>
                <div className="absolute right-0 top-0 w-32 h-32 bg-white/10 rounded-full -mr-12 -mt-12 blur-xl" />
                <div className="relative z-10">
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {rec.products.map((p, i) => (
                      <span key={i} className="text-[10px] font-black px-2.5 py-1 bg-white/20 border border-white/20 rounded-full">{p}</span>
                    ))}
                  </div>
                  <p className="text-[11px] leading-relaxed opacity-85 mb-5">{rec.tagline}</p>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[9px] opacity-60 font-bold uppercase tracking-widest">预估保费</p>
                      <p className="text-lg font-black">{rec.price}</p>
                    </div>
                    <button
                      onClick={() => onNavigatePage('product-recommendation')}
                      className="px-4 py-2.5 bg-white text-gray-900 rounded-xl text-[11px] font-black shadow-lg flex items-center gap-1.5 active:scale-95 transition-transform"
                    >
                      查看完整方案 <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* ── 7. 其他降风险路径（底部，不抢主流程） ───────────────────────── */}
        <div>
          <SectionHeader title="其他降风险路径" sub="长期价值，辅助主保障" />
          <div className="space-y-2.5">
            <button
              onClick={() => onNavigateHealth('health', 'management')}
              className="w-full bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center gap-3.5 active:bg-gray-50"
            >
              <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center text-blue-500 shrink-0">
                <Heart className="w-4 h-4" />
              </div>
              <div className="flex-1 text-left">
                <p className="text-sm font-black text-gray-800">预防疾病，降低发病率</p>
                <p className="text-[10px] text-gray-400">住院/急诊少了，灾难性风险 f 自然降低</p>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
            </button>

            <button
              onClick={() => onNavigatePage('medical-policy')}
              className="w-full bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center gap-3.5 active:bg-gray-50"
            >
              <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-500 shrink-0">
                <Zap className="w-4 h-4" />
              </div>
              <div className="flex-1 text-left">
                <p className="text-sm font-black text-gray-800">用好医保政策</p>
                <p className="text-[10px] text-gray-400">规范门慢特/长护，降低阈值内负担 g</p>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
            </button>
          </div>
        </div>

        {/* ── 8. 计算说明（折叠） ─────────────────────────────────────────── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <button
            onClick={() => setShowCalc(v => !v)}
            className="w-full px-4 py-4 flex items-center justify-between active:bg-gray-50"
          >
            <div className="flex items-center gap-2.5">
              <Info className="w-4 h-4 text-gray-400 shrink-0" />
              <span className="text-xs font-bold text-gray-600">计算说明与数据来源</span>
            </div>
            {showCalc
              ? <ChevronUp className="w-4 h-4 text-gray-400" />
              : <ChevronDown className="w-4 h-4 text-gray-400" />
            }
          </button>
          {showCalc && (
            <div className="px-4 pb-5 border-t border-gray-50 space-y-3 pt-3">
              <CalcRow label="P 分模型" value="Monte Carlo V3.0 · Gamma(α=1.2) 1000次模拟" />
              <CalcRow label="数据来源" value={`${cityConfig.cityName}市医保年度就诊结算记录（${cityConfig.sampleDistrict}口径）`} />
              <CalcRow label="灾难性阈值 π" value={`¥${piThreshold.toLocaleString()}（上海人均可支配收入×40%）`} />
              <CalcRow label="合理共付线 β" value="12%（目录内个人承担占总费用）" />
              <CalcRow label="OOP 曲线" value={`${isEmployee ? '职工' : '居民'}医保分段报销率模拟（7个费用区间）`} />
              <CalcRow label="商保覆盖" value="按产品条款实际模拟，含免赔额/赔付比例/封顶线" />
              <p className="text-[9px] text-gray-400 leading-relaxed pt-1 border-t border-gray-50">
                以上测算为辅助参考，不作为实际理赔依据。参数基于群体统计数据，个人实际结果可能存在偏差。
              </p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};

// ── Reusable sub-components ───────────────────────────────────────────────────

const SectionHeader: React.FC<{ title: string; sub?: string }> = ({ title, sub }) => (
  <div className="mb-3">
    <div className="flex items-center gap-2">
      <p className="text-[10px] font-black text-gray-600 uppercase tracking-widest whitespace-nowrap">{title}</p>
      <div className="flex-1 h-px bg-gray-200" />
    </div>
    {sub && <p className="text-[9px] text-gray-400 mt-0.5">{sub}</p>}
  </div>
);

const CalcRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex gap-3">
    <span className="text-[10px] font-bold text-gray-500 shrink-0 w-24">{label}</span>
    <span className="text-[10px] text-gray-400 leading-relaxed">{value}</span>
  </div>
);

export default GuaranteeTab;
