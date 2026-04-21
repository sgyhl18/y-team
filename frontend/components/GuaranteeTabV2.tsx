import React, { useState, useEffect } from 'react';
import {
  Shield, PlusCircle, Lock, Info, ArrowRight, BarChart2, Pill,
  Loader, ChevronDown, ChevronUp, Sparkles, ShieldCheck, Heart,
  Zap, ChevronRight
} from 'lucide-react';
import { PersonaKey, Page, MainTab, HealthSubTab } from '../types';
import { getGuarantee, getScoreExplain, initDemoSession, CoverageAnalysisItem, ScoreExplainData, MOCK_LTC_ASSESSMENT } from '../api';
import { cityConfig } from '../shared/city-configs';

interface GuaranteeTabV2Props {
  persona: PersonaKey;
  onNavigatePage: (page: Page) => void;
  onNavigateHealth: (tab: MainTab, subTab?: HealthSubTab) => void;
}

// ─── 重度失能居家权益卡组件 ─────────────────────────────────────────────────

const SEVERE_PACKAGE_TIERS = [
  {
    tierId: 'BASIC' as const,
    tierName: '基础版',
    pricing: '长护基金待遇',
    pricingNote: '无需额外付费',
    ltcFundDesc: '全护包≥30h/月 · 专护包≥16h/月 · 基础生活照料 + 护士督导',
    items: [
      { name: '医护风险评估建档',     freq: '1次' },
      { name: '线上医护随访',         freq: '1次/月' },
      { name: '护理关键操作教学',     freq: '1次/季' },
      { name: '互联网康复评估与指导', freq: '1次/季' },
      { name: '互联网药物管理',       freq: '1次/月' },
    ],
    ctaLabel: '查看当前待遇',
    ctaColor: 'bg-orange-100 text-orange-700',
    badge: undefined as string | undefined,
    badgeCls: undefined as string | undefined,
    addOns: undefined as { name: string; desc: string }[] | undefined,
  },
  {
    tierId: 'PLUS' as const,
    tierName: '升级版',
    badge: '热门推荐',
    badgeCls: 'bg-amber-100 text-amber-700',
    pricing: '¥299/月',
    pricingNote: '含基础版全部待遇',
    ltcFundDesc: '全护包≥30h/月 · 专护包≥16h/月 · 基础生活照料 + 护士督导',
    items: [
      { name: '喘息照护扩容(小时包)',   freq: '+10h/月' },
      { name: '基础医疗护理(上门)',     freq: '1次/月' },
      { name: '个性化康复方案+上门指导', freq: '1次/月' },
      { name: '慢病基础管理(线上)',     freq: '1次/月' },
      { name: '互联网开药+免费邮寄',   freq: '1次/月' },
    ],
    ctaLabel: '咨询升级版',
    ctaColor: 'bg-orange-500 text-white',
    addOns: undefined as { name: string; desc: string }[] | undefined,
  },
  {
    tierId: 'PREMIUM' as const,
    tierName: '豪华版',
    badge: '全方位托底',
    badgeCls: 'bg-purple-100 text-purple-700',
    pricing: '¥599/月',
    pricingNote: '含升级版全部待遇',
    ltcFundDesc: '全护包≥30h/月 · 专护包≥16h/月 · 基础生活照料 + 护士督导',
    items: [
      { name: '喘息照护扩容(小时包)',   freq: '+30h/月' },
      { name: 'MDT远程多学科会诊',     freq: '1次/季' },
      { name: '24小时医康养团队服务',   freq: '7×24' },
      { name: '绿色转诊优先',           freq: '随需' },
      { name: '康复设备租赁',           freq: '1种/月' },
    ],
    ctaLabel: '定制豪华版',
    ctaColor: 'bg-purple-500 text-white',
    addOns: [
      { name: '24小时居家护士', desc: '突发应对' },
      { name: 'MDT多学科会诊', desc: '复杂病情' },
      { name: '康复工程与辅具', desc: '辅具适配' },
      { name: '康复设备租赁',   desc: '按需租赁' },
    ] as { name: string; desc: string }[],
  },
];

interface CarePackageSevereCardProps {
  onNavigatePage: (page: Page) => void;
}

const CarePackageSevereCard: React.FC<CarePackageSevereCardProps> = ({ onNavigatePage }) => {
  const [activeTier, setActiveTier] = useState<'BASIC' | 'PLUS' | 'PREMIUM'>('BASIC');
  const tier = SEVERE_PACKAGE_TIERS.find(t => t.tierId === activeTier)!;

  return (
    <div className="bg-white rounded-2xl border border-orange-100 shadow-sm overflow-hidden mb-5">
      {/* 区块标题 */}
      <div className="bg-gradient-to-r from-orange-50 to-amber-50 px-4 pt-4 pb-3 border-b border-orange-100">
        <p className="text-xs font-black text-orange-500 uppercase tracking-widest mb-0.5">居家长护权益卡</p>
        <p className="text-[10px] text-gray-400">长护险待遇 + 商保增值，共3档</p>
      </div>

      {/* 3段 Tab 切换 */}
      <div className="flex border-b border-gray-100">
        {SEVERE_PACKAGE_TIERS.map(t => (
          <button
            key={t.tierId}
            onClick={() => setActiveTier(t.tierId)}
            className={`flex-1 py-2.5 text-xs font-black transition-colors relative ${
              activeTier === t.tierId
                ? 'text-orange-600 bg-orange-50/50'
                : 'text-gray-400 hover:text-gray-600'
            }`}
          >
            {t.tierName}
            {t.badge && (
              <span className={`absolute -top-0.5 right-1 text-[7px] font-black px-1 py-0.5 rounded ${t.badgeCls ?? ''}`}>
                {t.badge}
              </span>
            )}
            {activeTier === t.tierId && (
              <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-orange-500 rounded-full" />
            )}
          </button>
        ))}
      </div>

      {/* 内容区 */}
      <div className="p-4 space-y-3">
        {/* 定价 */}
        <div className="flex items-baseline gap-1.5">
          <span className="text-lg font-black text-gray-900">{tier.pricing}</span>
          {tier.pricingNote && <span className="text-[10px] text-gray-400">{tier.pricingNote}</span>}
        </div>

        {/* 长护基金待遇 */}
        {tier.ltcFundDesc && (
          <div className="bg-blue-50 rounded-xl p-3">
            <p className="text-[9px] font-black text-blue-500 uppercase tracking-wide mb-1">政策待遇</p>
            <p className="text-[11px] text-blue-700 leading-relaxed">{tier.ltcFundDesc}</p>
          </div>
        )}

        {/* 商保增值服务 */}
        <div className="bg-orange-50/60 rounded-xl p-3">
          <p className="text-[9px] font-black text-orange-500 uppercase tracking-wide mb-2">商保增值服务</p>
          <div className="space-y-1.5">
            {tier.items.map((item, i) => (
              <div key={i} className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <div className="w-3.5 h-3.5 rounded-full bg-orange-100 flex items-center justify-center shrink-0">
                    <div className="w-1.5 h-1.5 rounded-full bg-orange-400" />
                  </div>
                  <span className="text-[11px] text-gray-700">{item.name}</span>
                </div>
                <span className="text-[9px] font-bold text-orange-500 bg-orange-100 px-1.5 py-0.5 rounded shrink-0">{item.freq}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 豪华版高阶货架 */}
        {tier.tierId === 'PREMIUM' && tier.addOns && (
          <div>
            <p className="text-[9px] font-bold text-gray-400 mb-1.5">通用高阶货架</p>
            <div className="grid grid-cols-2 gap-1.5">
              {tier.addOns.map((ao, i) => (
                <div key={i} className="bg-gray-50 border border-gray-100 rounded-lg px-2.5 py-2">
                  <p className="text-[10px] font-bold text-gray-700">{ao.name}</p>
                  <p className="text-[9px] text-gray-400">{ao.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CTA */}
        <button
          onClick={() => onNavigatePage('product-recommendation')}
          className={`w-full py-3 rounded-xl text-sm font-black transition-colors ${tier.ctaColor} active:opacity-80`}
        >
          {tier.ctaLabel}
        </button>
      </div>
    </div>
  );
};

const GuaranteeTabV2: React.FC<GuaranteeTabV2Props> = ({ persona, onNavigatePage, onNavigateHealth }) => {
  const isEmployee = persona === 'li_main' || persona === 'li_father' || persona === 'li_wife';
  const ltcTier = MOCK_LTC_ASSESSMENT[persona] ?? null;
  const [expandedDims, setExpandedDims] = useState<Set<string>>(new Set());
  const [showCalc, setShowCalc] = useState(false);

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

  // ── Derived values ───────────────────────────────────────────────────────
  const p = apiData?.p ?? 52;
  const heldCodes = apiData?.heldCodes ?? [];
  const hasHeldPolicies = heldCodes.length > 0;
  const oopAbove = apiData?.oopAbovePi ?? 0;
  const pb = apiExplain?.pBreakdown;
  const piThreshold = pb?.piThreshold ?? 32_000;

  const hasCap = heldCodes.includes('baiwanyiliao');
  const hasScopeExt = heldCodes.some(c => ['xintuanxian', 'huimibao'].includes(c));
  const hasDepthBoost = heldCodes.some(c => ['xintuanxian', 'qibuchang'].includes(c));

  const depthSevere = (apiData?.account ?? 0) > 2000;
  const scopeSevere = apiData?.drugGap === true || oopAbove > 10_000;
  const capSevere = !hasCap && oopAbove > 5_000;

  const pLabel = p >= 85 ? '保障完善' : p >= 75 ? '基本覆盖，存在缺口' : p >= 60 ? '保障较弱，需补充' : '风险敞口大，亟需修复';
  const pColor = p >= 85 ? '#34d399' : p >= 75 ? '#60a5fa' : p >= 60 ? '#fbbf24' : '#f87171';
  const riskCn = apiData?.risk === 'high' ? '高' : apiData?.risk === 'medium' ? '中' : '低';
  const riskBadgeCls = apiData?.risk === 'high'
    ? 'bg-red-500/25 text-red-300'
    : apiData?.risk === 'medium'
    ? 'bg-amber-400/25 text-amber-300'
    : 'bg-emerald-400/25 text-emerald-300';

  // Dimension scores
  const depthScore = hasDepthBoost ? 36 : depthSevere ? 20 : 28;
  const scopeScore  = hasScopeExt  ? 35 : apiData?.drugGap ? 10 : 22;
  const capScore    = hasCap ? 19 : (oopAbove > 5_000) ? 5 : 12;

  const toggleDim = (id: string) => setExpandedDims(prev => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });

  // ── Bill simulator ───────────────────────────────────────────────────────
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
    }, 0),
  );
  const heldOop  = Math.max(3_000, baseOop - heldCoveredEst);
  const recCovered = Math.min(baseOop - 3_000, Math.max(0, baseOop - 10_000) * 0.8 + Math.min(baseOop * 0.3, 10_000));
  const recOop   = Math.max(3_000, baseOop - recCovered);

  // ── Patch recommendations ────────────────────────────────────────────────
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
  const patchDimMap: Record<string, string> = {
    baiwanyiliao: '大额止损 维度',
    xintuanxian:  '深度 · 覆盖 维度',
    huimibao:     '覆盖范围 维度',
    qibuchang:    '自负比例 维度',
  };
  const patchImpactMap: Record<string, string> = {
    baiwanyiliao: `止损维度 ${capScore}→${Math.min(19, capScore + (patchDeltaMap.baiwanyiliao ?? 0))} 分，封住灾难性风险`,
    xintuanxian:  '深度+覆盖双维度同步提升',
    huimibao:     `覆盖维度 ${scopeScore}→${Math.min(35, scopeScore + (patchDeltaMap.huimibao ?? 0))} 分，院外药费有兜底`,
    qibuchang:    `自负比例维度 ${depthScore}→${Math.min(36, depthScore + (patchDeltaMap.qibuchang ?? 0))} 分，自付比例降至15%以内`,
  };

  // ── Persona-specific recommendation ─────────────────────────────────────
  const personaRec: Record<PersonaKey, { products: string[]; price: string; tagline: string; bg: string }> = {
    li_main:   { products: ['基础医疗险', '高端医疗险'], price: '咨询报价',  tagline: '门诊住院全覆盖，体检正常可参保，完成健康任务可升级次年保障', bg: 'from-violet-600 to-purple-700' },
    li_wife:   { products: ['基础医疗险', '高端医疗险'], price: '咨询报价',  tagline: '门诊住院全覆盖，体检正常可参保，完成健康任务可升级次年保障', bg: 'from-violet-600 to-purple-700' },
    li_mother: { products: ['专病防治险', '沪动保'],    price: '¥588/年起', tagline: '特定疾病住院保障 + 康复医疗，搭配运动激励慢病管理形成完整保障闭环', bg: 'from-emerald-600 to-teal-700' },
    li_father: { products: ['政策型长护险', '补充护理康复服务包'],            price: '咨询报价',  tagline: '已通过政策型长护待遇审核，具备居家长护增值权益卡购买资格', bg: 'from-orange-500 to-amber-600' },
    li_child:  { products: ['少儿升级学平险'],          price: '¥79/年起',  tagline: '意外门急诊住院全保障 + 疾病住院100万，完成健康任务可升级次年保障', bg: 'from-sky-500 to-blue-600' },
  };
  const rec = personaRec[persona];

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="pb-28 bg-gray-50 min-h-full">

      {/* ── Hero: 诊断摘要 ─────────────────────────────────────────────── */}
      <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-800 px-5 pt-6 pb-5 relative overflow-hidden">
        <div className="absolute top-0 right-0 opacity-[0.04] pointer-events-none">
          <Shield className="w-48 h-48 -mr-10 -mt-10" />
        </div>

        {loading ? (
          <div className="flex justify-center py-8 opacity-40">
            <Loader className="w-6 h-6 animate-spin text-white" />
          </div>
        ) : (
          <>
            {/* P score + risk */}
            <div className="flex items-start justify-between mb-4">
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
                {pb && (
                  <span className={`text-[9px] font-black px-2 py-0.5 rounded-full ${
                    pb.rTier === 'R3' ? 'bg-red-500/25 text-red-300'
                    : pb.rTier === 'R2' ? 'bg-orange-400/25 text-orange-300'
                    : pb.rTier === 'R1' ? 'bg-blue-400/25 text-blue-300'
                    : 'bg-emerald-400/25 text-emerald-300'
                  }`}>
                    风险分层 {pb.rTier}
                  </span>
                )}
              </div>
            </div>

            {/* P分计算依据 — 可折叠 */}
            {pb && (
              <div className="mb-4">
                <button
                  onClick={() => setShowCalc(v => !v)}
                  className="flex items-center gap-1.5 text-white/35 active:text-white/60 transition-colors"
                >
                  <Info className="w-3 h-3" />
                  <span className="text-[9px] font-bold">查看 P 分计算依据</span>
                  {showCalc
                    ? <ChevronUp className="w-3 h-3" />
                    : <ChevronDown className="w-3 h-3" />
                  }
                </button>
                {showCalc && (
                  <div className="mt-2 bg-white/8 border border-white/10 rounded-xl p-3 space-y-2.5">
                    {/* two metrics */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <p className="text-[8px] text-white/35 font-bold uppercase tracking-wider mb-0.5">灾难性支出概率</p>
                        <p className={`text-base font-black tabular-nums ${
                          pb.probDisaster >= 30 ? 'text-red-400'
                          : pb.probDisaster >= 15 ? 'text-amber-400'
                          : 'text-emerald-400'
                        }`}>
                          {pb.probDisaster}%
                        </p>
                        <p className="text-[8px] text-white/25 mt-0.5">
                          OOP &gt; ¥{(pb.piThreshold / 10000).toFixed(0)}万 的模拟概率
                        </p>
                      </div>
                      <div>
                        <p className="text-[8px] text-white/35 font-bold uppercase tracking-wider mb-0.5">当前自付比例</p>
                        <p className={`text-base font-black tabular-nums ${
                          pb.currentOopRatio >= 40 ? 'text-red-400'
                          : pb.currentOopRatio >= 25 ? 'text-amber-400'
                          : 'text-emerald-400'
                        }`}>
                          {pb.currentOopRatio}%
                        </p>
                        <p className="text-[8px] text-white/25 mt-0.5">
                          预期年度自付 ¥{pb.expectedOopAmount.toLocaleString()}
                        </p>
                      </div>
                    </div>
                    {/* divider */}
                    <div className="border-t border-white/10" />
                    {/* formula */}
                    <div className="flex items-center justify-between">
                      <span className="text-[8px] text-white/30 font-bold">P 分公式</span>
                      <span className="text-[9px] font-black text-indigo-300 font-mono">{pb.pFormula}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[8px] text-white/30 font-bold">调整系数</span>
                      <span className="text-[9px] text-white/50 font-bold">{pb.rTier}  ×{pb.rCoeff.toFixed(2)}</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Three dimension mini chips — tap to jump & expand */}
            <div className="grid grid-cols-3 gap-2 mb-4">
              {([
                { id: 'cap',   label: '大额止损', score: capScore,   max: 20, boosted: hasCap,        severe: capSevere },
                { id: 'scope', label: '覆盖范围', score: scopeScore,  max: 40, boosted: hasScopeExt,  severe: scopeSevere && !hasScopeExt },
                { id: 'depth', label: '自负比例', score: depthScore, max: 40, boosted: hasDepthBoost, severe: depthSevere && !hasDepthBoost },
              ] as const).map(dim => {
                const pct = dim.score / dim.max;
                const statusColor = dim.boosted ? '#34d399' : dim.severe ? '#f87171' : '#fbbf24';
                const statusLabel = dim.boosted ? '良好' : dim.severe ? '缺失' : '待改善';
                return (
                  <button
                    key={dim.id}
                    onClick={() => toggleDim(dim.id)}
                    className="bg-white/10 border border-white/10 rounded-xl p-2.5 text-left active:bg-white/20 transition-colors"
                  >
                    <p className="text-[9px] text-white/50 font-bold mb-1">{dim.label}</p>
                    <p className="text-sm font-black text-white tabular-nums leading-none mb-1.5">
                      {dim.score}<span className="text-[9px] font-bold text-white/30">/{dim.max}</span>
                    </p>
                    <div className="h-1 bg-white/10 rounded-full overflow-hidden mb-1.5">
                      <div className="h-full rounded-full" style={{ width: `${pct * 100}%`, background: statusColor }} />
                    </div>
                    <span className="text-[8px] font-black" style={{ color: statusColor }}>{statusLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Primary CTA */}
            <button
              onClick={() => onNavigatePage('my-policies')}
              className="w-full bg-indigo-500 text-white font-bold text-xs py-3 rounded-xl flex items-center justify-center gap-2 active:bg-indigo-400 shadow-lg shadow-indigo-900/40"
            >
              <PlusCircle className="w-4 h-4" />
              录入商保，让诊断更精准
            </button>
          </>
        )}
      </div>

      <div className="px-4 pt-5 space-y-5">

        {/* ── 三维诊断 ─────────────────────────────────────────────────── */}
        <div>
          <SectionHeader title="保障三维诊断" sub="点击维度卡，了解为什么这项会影响 P 分" />
          <div className="space-y-3">

            <DimCard
              id="cap"
              icon={<Lock className="w-4 h-4" />}
              title="大额止损"
              subtitle={`超过¥${piThreshold.toLocaleString()}的大额账单，谁来兜底？`}
              score={capScore}
              maxScore={20}
              statusLabel={hasCap ? '已覆盖' : capSevere ? '完全敞口' : '无封顶'}
              statusCls={hasCap ? 'bg-emerald-100 text-emerald-700' : capSevere ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}
              barColor={hasCap ? '#34d399' : '#f87171'}
              expanded={expandedDims.has('cap')}
              onToggle={() => toggleDim('cap')}
            >
              <ExplainBlock
                label="是什么"
                content={`灾难性自付阈值 π ≈ ¥${piThreshold.toLocaleString()}（上海人均可支配收入×40%）。一旦单次医疗费用超过这条线，就可能引发家庭财务危机——这是 P 分模型中权重最高的维度。`}
              />
              <ExplainBlock
                label="你的情况"
                content={hasCap
                  ? '百万医疗险已覆盖大额住院，灾难性自付风险较低，止损维度基本达标。'
                  : oopAbove > 5_000
                  ? `年度目录外自付已达¥${oopAbove.toLocaleString()}，超过灾难性阈值的风险较高，当前无任何商保封顶。`
                  : '目前未出现大额自付，但缺乏止损工具——一旦发生重大疾病，将面临完全敞口。'
                }
              />
              <ExplainBlock
                label="怎么改"
                content="百万医疗险：年保费¥600-800，覆盖百万级住院费用（超免赔额¥1万后按比例赔付），是止损维度的核心工具，优先级最高。"
              />
              <button
                onClick={() => onNavigatePage('my-policies')}
                className="flex items-center gap-1 text-[10px] font-black text-indigo-600 active:opacity-70"
              >
                <ArrowRight className="w-3 h-3" />
                了解百万医疗险
              </button>
            </DimCard>

            <DimCard
              id="scope"
              icon={<Pill className="w-4 h-4" />}
              title="覆盖范围"
              subtitle="院外用药、创新药械，有没有兜底？"
              score={scopeScore}
              maxScore={40}
              statusLabel={hasScopeExt ? '部分覆盖' : scopeSevere ? '缺口大' : '有盲区'}
              statusCls={hasScopeExt ? 'bg-emerald-100 text-emerald-700' : scopeSevere ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}
              barColor={hasScopeExt ? '#34d399' : scopeSevere ? '#f87171' : '#fbbf24'}
              expanded={expandedDims.has('scope')}
              onToggle={() => toggleDim('scope')}
            >
              <ExplainBlock
                label="是什么"
                content="医保目录只覆盖常规药品和耗材。院外特效药（如靶向药）、进口创新药械、特需门诊——这些全部需要自费，金额往往是普通费用的数倍。"
              />
              <ExplainBlock
                label="你的情况"
                content={apiData?.drugGap
                  ? '检测到院外特效药缺口：你有目录外创新药或进口耗材费用，当前完全自付，无任何商保兜底。'
                  : hasScopeExt
                  ? '已有部分商保覆盖院外用药，但康复照护与特殊诊疗场景仍存在盲区。'
                  : '目前未检测到严重的院外费用，但一旦需要靶向药或创新治疗，将面临完全自付风险。'
                }
              />
              <ExplainBlock
                label="怎么改"
                content="沪惠保 / 新团险可报销院外特效药及目录外自费，年保费¥188-600，无需健康告知即可参保，是性价比最高的覆盖补丁。"
              />
              <button
                onClick={() => onNavigatePage('my-policies')}
                className="flex items-center gap-1 text-[10px] font-black text-indigo-600 active:opacity-70"
              >
                <ArrowRight className="w-3 h-3" />
                查看覆盖范围方案
              </button>
            </DimCard>

            <DimCard
              id="depth"
              icon={<BarChart2 className="w-4 h-4" />}
              title="自负比例"
              subtitle="生病后，你实际要自付多少比例？"
              score={depthScore}
              maxScore={40}
              statusLabel={hasDepthBoost ? '已优化' : depthSevere ? '偏高' : '待改善'}
              statusCls={hasDepthBoost ? 'bg-emerald-100 text-emerald-700' : depthSevere ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}
              barColor={hasDepthBoost ? '#34d399' : depthSevere ? '#f87171' : '#fbbf24'}
              expanded={expandedDims.has('depth')}
              onToggle={() => toggleDim('depth')}
            >
              <ExplainBlock
                label="是什么"
                content="自负比例 = 看病时你实际要掏多少钱的比例。医保有起付线和自付比例，目录内项目并不是全报——个人还是要承担一部分。"
              />
              <ExplainBlock
                label="你的情况"
                content={hasDepthBoost
                  ? '检测到你已有职工补充团险，目录内自付已降至合理水平（≤15%），自负比例维度基本达标。'
                  : depthSevere
                  ? '过去6个月住院自付金额偏高，个人承担比例超过合理共付线15%，日常就医存在较明显的财务压力。'
                  : '目录内项目自付比例处于临界水平，有优化空间但尚未严重影响保障能力。'
                }
              />
              <ExplainBlock
                label="怎么改"
                content="职工补充团险（起补偿）可将目录内个人自付直接降至15%以内，年保费约¥600-900，是降低自负比例最高性价比的选择。"
              />
              <button
                onClick={() => onNavigatePage('my-policies')}
                className="flex items-center gap-1 text-[10px] font-black text-indigo-600 active:opacity-70"
              >
                <ArrowRight className="w-3 h-3" />
                查看起补偿方案
              </button>
            </DimCard>

          </div>
        </div>

        {/* ── 完善诊断数据 ──────────────────────────────────────────────── */}
        <div>
          <SectionHeader title="完善诊断数据" sub="以上基于医保结算数据，录入商保后结果更精准" />
          {!hasHeldPolicies ? (
            <div className="bg-white rounded-2xl shadow-sm border border-dashed border-indigo-200 p-4">
              <p className="text-[10px] text-gray-500 leading-relaxed mb-3">
                系统已读取你的医保数据。录入现有商业保险保单后，系统将重新模拟真实保障覆盖，
                <span className="font-black text-indigo-600"> P 分和三维评分将更准确反映你的真实情况</span>。
              </p>
              <button
                onClick={() => onNavigatePage('my-policies')}
                className="w-full bg-indigo-600 text-white font-bold text-sm py-3 rounded-xl flex items-center justify-center gap-2 active:bg-indigo-700 shadow-md shadow-indigo-100"
              >
                <PlusCircle className="w-4 h-4" />
                录入我的商保保单
              </button>
              <p className="text-center text-[10px] text-gray-400 font-bold mt-2 py-1">我还没有商业保险，跳过</p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-4 pt-4 pb-3 border-b border-gray-50 flex items-center justify-between">
                <div>
                  <p className="text-sm font-black text-gray-800">已录入 {heldCodes.length} 款保单</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">诊断已纳入商保覆盖重新计算</p>
                </div>
                <button onClick={() => onNavigatePage('my-policies')} className="text-[10px] text-indigo-600 font-black flex items-center gap-0.5">
                  管理 <ChevronRight className="w-3 h-3" />
                </button>
              </div>
              <div className="divide-y divide-gray-50">
                {(apiData?.coverage ?? []).filter(c => heldCodes.includes(c.code)).map(c => (
                  <div key={c.code} className="px-4 py-3 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-gray-800">{c.name}</p>
                      <p className="text-[9px] text-gray-400 mt-0.5">年保费 ¥{c.premium.toLocaleString()}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-black text-emerald-600">+¥{c.covered.toLocaleString()} 覆盖</p>
                      <p className={`text-[9px] font-bold ${c.netBenefit >= 0 ? 'text-emerald-500' : 'text-red-400'}`}>
                        净收益 {c.netBenefit >= 0 ? '+' : ''}¥{c.netBenefit.toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── 诊断验证（账单对比）──────────────────────────────────────── */}
        <div>
          <SectionHeader title="诊断验证" sub="按当前保障结构，¥10万住院你要掏多少？" />
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-4 py-4 space-y-4">
              {([
                { label: '仅公共医保', oop: baseOop, desc: isEmployee ? '职工医保统筹报销后' : '居民医保统筹报销后', barCls: 'bg-red-400' },
                ...(hasHeldPolicies ? [{ label: '已录入保单', oop: heldOop, desc: `商保已覆盖 ¥${(baseOop - heldOop).toLocaleString()}`, barCls: 'bg-amber-400' }] : []),
                { label: '推荐方案后', oop: recOop, desc: '最优保障组合下估算', barCls: 'bg-emerald-500' },
              ] as { label: string; oop: number; desc: string; barCls: string }[]).map(item => (
                <div key={item.label}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-bold text-gray-700">{item.label}</span>
                    <span className={`text-sm font-black ${item.oop <= recOop + 1_000 ? 'text-emerald-600' : item.oop < baseOop * 0.6 ? 'text-amber-600' : 'text-red-600'}`}>
                      自付 ¥{item.oop.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full transition-all duration-700 ${item.barCls}`} style={{ width: `${(item.oop / simTotal) * 100}%` }} />
                  </div>
                  <p className="text-[9px] text-gray-400 mt-1">{item.desc}</p>
                </div>
              ))}
            </div>
            <div className="px-4 pb-4">
              <div className="bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-[9px] text-slate-500 leading-relaxed">
                <span className="font-black text-slate-600">灾难性阈值 π ≈ ¥{piThreshold.toLocaleString()}</span>
                — 超出此线视为灾难性自付，P 分将显著下降
              </div>
            </div>
          </div>
        </div>

        {/* ── 处方建议 ──────────────────────────────────────────────────── */}
        {patches.length > 0 && (
          <div>
            <SectionHeader title="处方建议" sub="针对你的三维缺口，精准匹配补丁方案" />
            <div className="space-y-3">
              {patches.map((patch, i) => {
                const delta   = patchDeltaMap[patch.code] ?? 5;
                const dimLabel = patchDimMap[patch.code]  ?? '保障补充';
                const impact   = patchImpactMap[patch.code] ?? `预估 P↑+${delta}`;
                const isPrimary = i === 0;
                return (
                  <div key={patch.code} className={`rounded-2xl shadow-sm border overflow-hidden ${isPrimary ? 'bg-indigo-600 border-indigo-500' : 'bg-white border-gray-100'}`}>
                    {isPrimary && (
                      <div className="bg-indigo-500 px-4 py-1.5 flex items-center gap-1.5">
                        <Sparkles className="w-3 h-3 text-indigo-200" />
                        <p className="text-[9px] font-black text-indigo-200 uppercase tracking-widest">优先修复</p>
                      </div>
                    )}
                    <div className="p-4 flex items-start gap-3">
                      <div className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center ${isPrimary ? 'bg-white/20' : 'bg-indigo-50'}`}>
                        <ShieldCheck className={`w-5 h-5 ${isPrimary ? 'text-white' : 'text-indigo-500'}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <p className={`font-black text-sm ${isPrimary ? 'text-white' : 'text-gray-900'}`}>{patch.name}</p>
                          <div className={`text-center shrink-0 px-2 py-1 rounded-lg ${isPrimary ? 'bg-white/20' : 'bg-indigo-50'}`}>
                            <p className={`text-xs font-black ${isPrimary ? 'text-white' : 'text-indigo-600'}`}>+{delta}分</p>
                            <p className={`text-[8px] ${isPrimary ? 'text-white/60' : 'text-indigo-400'}`}>P预估↑</p>
                          </div>
                        </div>
                        <span className={`inline-block text-[8px] font-black px-2 py-0.5 rounded-full mb-2 ${isPrimary ? 'bg-white/20 text-white/80' : 'bg-indigo-50 text-indigo-600'}`}>
                          {dimLabel}
                        </span>
                        <p className={`text-[10px] mb-2 leading-relaxed ${isPrimary ? 'text-indigo-100' : 'text-gray-500'}`}>{impact}</p>
                        <div className={`flex items-center justify-between text-[10px] pt-2 border-t ${isPrimary ? 'border-white/15' : 'border-gray-100'}`}>
                          <span className={isPrimary ? 'text-white/70' : 'text-gray-500'}>
                            年保费 ¥{patch.premium.toLocaleString()} · 预计覆盖 ¥{patch.covered.toLocaleString()}
                          </span>
                          <button onClick={() => onNavigatePage('my-policies')} className={`font-black flex items-center gap-0.5 ${isPrimary ? 'text-white' : 'text-indigo-600'} active:opacity-70`}>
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

        {/* ── 居家长护权益卡（仅重度失能展示）──────────────────────────── */}
        {ltcTier === 'SEVERE' && (
          <CarePackageSevereCard onNavigatePage={onNavigatePage} />
        )}

        {/* ── 为你量身推荐 ──────────────────────────────────────────────── */}
        <div>
          <SectionHeader title="为你量身推荐" sub="根据保障缺口与人群特征匹配" />
          <div className={`bg-gradient-to-br ${rec.bg} rounded-2xl p-5 text-white shadow-lg relative overflow-hidden`}>
            <div className="absolute right-0 top-0 w-32 h-32 bg-white/10 rounded-full -mr-12 -mt-12 blur-xl" />
            <div className="relative z-10">
              <div className="flex flex-wrap gap-1.5 mb-3">
                {rec.products.map((prod, i) => (
                  <span key={i} className="text-[10px] font-black px-2.5 py-1 bg-white/20 border border-white/20 rounded-full">{prod}</span>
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

        {/* ── 其他降风险路径 ────────────────────────────────────────────── */}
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
                <p className="text-[10px] text-gray-400">住院/急诊少了，灾难性风险自然降低</p>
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
                <p className="text-[10px] text-gray-400">规范门慢特/长护，降低阈值内负担</p>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
            </button>
          </div>
        </div>

        {/* ── 计算说明 ──────────────────────────────────────────────────── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <button onClick={() => setShowCalc(v => !v)} className="w-full px-4 py-4 flex items-center justify-between active:bg-gray-50">
            <div className="flex items-center gap-2.5">
              <Info className="w-4 h-4 text-gray-400 shrink-0" />
              <span className="text-xs font-bold text-gray-600">计算说明与数据来源</span>
            </div>
            {showCalc ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
          </button>
          {showCalc && (
            <div className="px-4 pb-5 border-t border-gray-50 space-y-3 pt-3">
              <CalcRow label="P 分模型" value="Monte Carlo V3.0 · Gamma(α=1.2) 1000次模拟" />
              <CalcRow label="数据来源" value={`${cityConfig.cityName}市医保年度就诊结算记录（${cityConfig.sampleDistrict}口径）`} />
              <CalcRow label="灾难性阈值 π" value={`¥${piThreshold.toLocaleString()}（上海人均可支配收入×40%）`} />
              <CalcRow label="合理共付线 β" value="12%（目录内个人承担占总费用）" />
              <CalcRow label="OOP 曲线" value={`${isEmployee ? '职工' : '居民'}医保分段报销率模拟（7个费用区间）`} />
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

// ── Sub-components ────────────────────────────────────────────────────────────

const SectionHeader: React.FC<{ title: string; sub?: string }> = ({ title, sub }) => (
  <div className="mb-3">
    <div className="flex items-center gap-2">
      <p className="text-[10px] font-black text-gray-600 uppercase tracking-widest whitespace-nowrap">{title}</p>
      <div className="flex-1 h-px bg-gray-200" />
    </div>
    {sub && <p className="text-[9px] text-gray-400 mt-0.5">{sub}</p>}
  </div>
);

interface DimCardProps {
  id: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  score: number;
  maxScore: number;
  statusLabel: string;
  statusCls: string;
  barColor: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

const DimCard: React.FC<DimCardProps> = ({
  icon, title, subtitle, score, maxScore,
  statusLabel, statusCls, barColor, expanded, onToggle, children,
}) => (
  <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
    <button onClick={onToggle} className="w-full p-4 text-left active:bg-gray-50">
      <div className="flex items-start gap-3 mb-2.5">
        <div className="w-9 h-9 rounded-xl bg-gray-100 flex items-center justify-center text-gray-500 shrink-0">{icon}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className="font-black text-gray-900 text-sm">{title}</p>
            <span className={`text-[9px] font-black px-2 py-1 rounded-lg shrink-0 ${statusCls}`}>{statusLabel}</span>
          </div>
          <p className="text-[10px] text-gray-400 mt-0.5">{subtitle}</p>
        </div>
      </div>
      <div>
        <div className="flex justify-between items-center mb-1.5">
          <span className="text-[9px] text-gray-400 font-bold">{score}/{maxScore} 分</span>
          <span className="text-[9px] text-gray-400">{expanded ? '收起 ↑' : '展开了解 ↓'}</span>
        </div>
        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${(score / maxScore) * 100}%`, background: barColor }}
          />
        </div>
      </div>
    </button>
    {expanded && (
      <div className="px-4 pb-4 border-t border-gray-50 space-y-3 pt-3">
        {children}
      </div>
    )}
  </div>
);

const ExplainBlock: React.FC<{ label: string; content: string }> = ({ label, content }) => (
  <div>
    <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">{label}</p>
    <p className="text-[10px] text-gray-600 leading-relaxed">{content}</p>
  </div>
);

const CalcRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex gap-3">
    <span className="text-[10px] font-bold text-gray-500 shrink-0 w-24">{label}</span>
    <span className="text-[10px] text-gray-400 leading-relaxed">{value}</span>
  </div>
);

export default GuaranteeTabV2;
