import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, ShieldCheck, CheckCircle, Circle, Loader, RefreshCw, ChevronRight, Shield, AlertTriangle, TrendingUp, Zap } from 'lucide-react';
import { PersonaKey } from '../../types';
import { getMyPolicies, addMyPolicy, removeMyPolicy, recalculateScore, initDemoSession, PolicyProductItem } from '../../api';
import { cityConfig } from '../../shared/city-configs';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { EMPTY_MESSAGES, EmptyView } from '../../shared/StateViews';

interface MyPoliciesPageProps {
  onBack: () => void;
  persona: PersonaKey;
  onNavigateRecommendation?: () => void;
  onNavigateUpgradeProgress?: () => void;
  onNavigatePolicyDetail?: (productCode: string) => void;
}

interface EnrollCard {
  name: string;
  desc: string;
  status: 'active' | 'pending' | 'recommend';
  statusLabel: string;
  gapNote?: string;        // what the user is missing
  pScoreImpact?: number;   // estimated P-score change if added
  productCode?: string;    // for navigating to PolicyDetailPage
}

function buildEnrollmentData(cityCode: string): Record<PersonaKey, EnrollCard[]> {
  const isBJ = cityCode === 'beijing';
  const isHN = cityCode === 'yiyang';
  return {
    li_main: [
      {
        name: isBJ ? '新团险（北京版）' : isHN ? '年度风险兜底保险（湖南版）' : '沪新保',
        desc: isBJ ? '北京政府指导企补产品，最高保额 200 万元'
            : isHN ? '参保居民年度灾难性自付零负担，本地政策型商保'
            : '灵活就业者首选补充医疗险，含住院+门特',
        status: 'recommend',
        statusLabel: '了解方案',
        gapNote: '个人现金自付占比偏高，年自付风险约 ¥2,500',
        pScoreImpact: 12,
      },
      {
        name: isBJ ? '高端医疗险（北京版）' : isHN ? '高端医疗险（湖南版）' : '高端医疗险（上海版）',
        desc: '特定疾病顶尖医疗资源与创新疗法',
        status: 'active',
        statusLabel: '保障中',
        productCode: isBJ ? 'BJ_HIGH_END' : isHN ? 'HN_GAODUAN' : 'SH_HIGH_END',
      },
    ],
    li_wife: [
      {
        name: isBJ ? '高端医疗险（北京版）' : isHN ? '高端医疗险（湖南版）' : '高端医疗险（上海版）',
        desc: '特定疾病顶尖医疗资源与创新疗法',
        status: 'recommend',
        statusLabel: '了解方案',
        gapNote: '暂无商业险补充，年自付风险约 ¥1,000',
        pScoreImpact: 15,
      },
    ],
    li_mother: [
      {
        name: isBJ ? '专病防治险（北京版）' : isHN ? '专病防治险（湖南版）' : '专病防治险（上海版）',
        desc: '三高、ADPD、癌症保障，心脑梗住院100%兜底',
        status: 'active',
        statusLabel: '保障中',
        productCode: isBJ ? 'BJ_YINBAO' : isHN ? 'HN_YINBAO' : 'SH_YINBAO',
      },
    ],
    li_father: [
      {
        name: '政策型长护险',
        desc: '居家照护服务已开通，政策型保障中',
        status: 'active',
        statusLabel: '保障中',
        productCode: 'LTCI',
      },
    ],
    li_child: [
      {
        name: isBJ ? '升级学平险（北京版）' : isHN ? '升级学平险（湖南版）' : '沪儿保',
        desc: isBJ ? '在校学生住院意外全保障，仅 ¥79/年'
            : isHN ? '在校学生住院意外全保障，仅 ¥59/年'
            : '儿童门急诊及住院专属补充险，免费投保',
        status: 'active',
        statusLabel: '保障中',
        productCode: isBJ ? 'BJ_XUEPING' : isHN ? 'HN_XUEPING' : 'SH_ERBAO',
      },
    ],
  };
}
const enrollmentData = buildEnrollmentData(cityConfig.cityCode);

const statusConfig = {
  active: {
    bg: 'bg-emerald-50', border: 'border-emerald-200',
    iconBg: 'bg-emerald-100', iconColor: 'text-emerald-600',
    badgeBg: 'bg-emerald-100', badgeText: 'text-emerald-700',
    showArrow: false,
  },
  pending: {
    bg: 'bg-amber-50', border: 'border-amber-200',
    iconBg: 'bg-amber-100', iconColor: 'text-amber-600',
    badgeBg: 'bg-amber-500', badgeText: 'text-white',
    showArrow: true,
  },
  recommend: {
    bg: 'bg-white', border: 'border-gray-100',
    iconBg: 'bg-indigo-50', iconColor: 'text-indigo-500',
    badgeBg: 'bg-indigo-600', badgeText: 'text-white',
    showArrow: true,
  },
};

const typeLabel: Record<string, string> = {
  hospitalization_million: '百万医疗险',
  huimin: '普惠型医疗险',
  enterprise_new: '职工补充团险',
  enterprise_sup: '企业补充险',
};

const MyPoliciesPage: React.FC<MyPoliciesPageProps> = ({ onBack, persona, onNavigateRecommendation, onNavigateUpgradeProgress, onNavigatePolicyDetail }) => {
  const [products, setProducts] = useState<PolicyProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scoreJustUpdated, setScoreJustUpdated] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await initDemoSession();
      const data = await getMyPolicies(persona);
      setProducts(data);
    } catch {
      setError('加载失败，请确认网络连接后重试');
    } finally {
      setLoading(false);
    }
  }, [persona]);

  useEffect(() => { loadProducts(); }, [loadProducts]);

  const handleToggle = async (product: PolicyProductItem) => {
    setToggling(product.productCode);
    setScoreJustUpdated(false);
    try {
      if (product.held) {
        await removeMyPolicy(persona, product.productCode);
      } else {
        await addMyPolicy(persona, product.productCode);
      }
      setProducts(prev =>
        prev.map(p => p.productCode === product.productCode ? { ...p, held: !p.held } : p)
      );
      await recalculateScore(persona);
      setScoreJustUpdated(true);
      setTimeout(() => setScoreJustUpdated(false), 3000);
    } catch {
      setError('操作失败，请重试');
    } finally {
      setToggling(null);
    }
  };

  const cards = enrollmentData[persona] ?? [];
  const hasGap = cards.some(c => c.status !== 'active' && c.gapNote);
  const totalPScoreImpact = cards
    .filter(c => c.status !== 'active' && c.pScoreImpact)
    .reduce((sum, c) => sum + (c.pScoreImpact ?? 0), 0);

  return (
    <div className="min-h-full bg-gray-50 flex flex-col">
      <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
        <button onClick={onBack} className="p-1 -ml-1 text-gray-500">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-bold text-gray-900 text-base flex-1">我的保单</h1>
        <DataLevelBadge level="real" />
      </div>

      <div className="flex-1 px-4 py-5 space-y-5 pb-24">

        {/* P-score gap summary — only shown when there are gaps */}
        {hasGap && (
          <div className="bg-gradient-to-br from-indigo-600 to-blue-600 text-white rounded-2xl p-4 relative overflow-hidden shadow-md">
            <div className="absolute top-0 right-0 w-24 h-24 bg-white/10 rounded-full -mr-8 -mt-8 blur-xl" />
            <div className="relative z-10">
              <div className="flex items-start gap-3 mb-3">
                <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-yellow-300" />
                </div>
                <div>
                  <p className="font-black text-sm">发现保障缺口</p>
                  <p className="text-[11px] text-white/70 mt-0.5">
                    完善保障方案，保障分 P 最多可提升 <span className="text-yellow-300 font-black">+{totalPScoreImpact}</span> 分
                  </p>
                </div>
              </div>
              <button
                onClick={onNavigateRecommendation}
                className="w-full py-2.5 bg-white/20 border border-white/30 text-white rounded-xl text-xs font-black flex items-center justify-center gap-1.5 active:bg-white/30 transition-colors"
              >
                <Zap className="w-3.5 h-3.5" />
                查看个性化保障方案 <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}

        {/* P-score updated toast */}
        {scoreJustUpdated && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-500 shrink-0" />
            <p className="text-[11px] text-emerald-700 font-bold">保障分已重新计算，请前往保障页查看最新 P 分</p>
          </div>
        )}

        {/* Current enrollment status */}
        <div>
          <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-3">当前保障状态</p>
          <div className="space-y-3">
            {cards.map((card, i) => {
              const sc = statusConfig[card.status];
              return (
                <div key={i} className={`rounded-2xl border shadow-sm overflow-hidden ${sc.bg} ${sc.border}`}>
                  <div className="p-4 flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center ${sc.iconBg}`}>
                      <Shield className={`w-5 h-5 ${sc.iconColor}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-black text-gray-900 leading-tight">{card.name}</p>
                      <p className="text-[10px] text-gray-500 mt-0.5 leading-snug">{card.desc}</p>
                    </div>
                    <button
                      onClick={card.status !== 'active' ? onNavigateRecommendation : undefined}
                      className={`shrink-0 flex items-center gap-0.5 text-[10px] font-black px-2.5 py-1.5 rounded-lg ${sc.badgeBg} ${sc.badgeText}`}
                    >
                      {card.statusLabel}
                      {sc.showArrow && <ChevronRight className="w-3 h-3" />}
                    </button>
                  </div>

                  {card.status === 'active' && (
                    <div className="px-4 pb-3 flex items-center gap-1.5 -mt-1">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <p className="text-[10px] text-emerald-600 font-bold">已投保，保障生效中</p>
                    </div>
                  )}

                  {/* [PILOT-HIDDEN] 试点隐藏：保单详情入口升级中，暂不开放 */}
                  {/* [PILOT-HIDDEN] 试点隐藏：续保升级进度入口升级中，暂不开放 */}

                  {/* Gap note with P-score impact */}
                  {card.status !== 'active' && card.gapNote && (
                    <div className="px-4 pb-3 pt-0.5 border-t border-gray-100 -mt-0.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[10px] text-orange-600 font-medium leading-snug flex-1">
                          ⚠️ {card.gapNote}
                        </p>
                        {card.pScoreImpact && (
                          <span className="text-[9px] font-black text-indigo-600 bg-indigo-50 px-2 py-1 rounded-lg shrink-0">
                            P分 +{card.pScoreImpact}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* P-score input section */}
        <div>
          <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">保障分录入</p>
          <p className="text-[9px] text-gray-400 mb-3">勾选您已持有的商保，系统实时重算保障分 P</p>

          <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 text-[11px] text-indigo-700 leading-relaxed mb-4">
            <p className="font-bold mb-1">已持有保单? 录入后保障评分更准确</p>
            <p className="text-indigo-500">勾选已投保产品，系统依据年度医疗支出模拟每款产品实际保障金额，动态调整 P 分。</p>
          </div>

          {loading && (
            <div className="flex justify-center py-12 text-gray-400">
              <Loader className="w-6 h-6 animate-spin" />
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-100 rounded-xl p-5 text-center space-y-3">
              <p className="text-red-500 text-sm">{error}</p>
              <button
                onClick={loadProducts}
                className="inline-flex items-center gap-2 text-sm font-bold text-red-500 bg-red-100 px-4 py-2 rounded-lg active:bg-red-200"
              >
                <RefreshCw className="w-4 h-4" /> 重试
              </button>
            </div>
          )}

          {!loading && !error && products.map(product => (
            <button
              key={product.productCode}
              onClick={() => handleToggle(product)}
              disabled={toggling === product.productCode}
              className={`w-full text-left bg-white rounded-2xl p-4 shadow-sm border transition-all active:scale-[0.98] mb-3 ${
                product.held ? 'border-indigo-300 ring-1 ring-indigo-200' : 'border-gray-100'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 shrink-0">
                  {toggling === product.productCode ? (
                    <Loader className="w-5 h-5 text-indigo-400 animate-spin" />
                  ) : product.held ? (
                    <CheckCircle className="w-5 h-5 text-indigo-500" />
                  ) : (
                    <Circle className="w-5 h-5 text-gray-300" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-gray-900 text-sm">{product.productName}</span>
                    <span className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded font-medium">
                      {typeLabel[product.productType] ?? product.productType}
                    </span>
                    {product.held && (
                      <span className="text-[10px] bg-indigo-100 text-indigo-600 px-1.5 py-0.5 rounded font-bold">已投保</span>
                    )}
                  </div>
                  <p className="text-[10px] text-gray-400 mt-1 leading-relaxed line-clamp-2">{product.description}</p>
                  <div className="flex items-center justify-between mt-1.5">
                    <p className="text-[10px] text-gray-500 font-medium">参考保费 ¥{Number(product.annualPremium).toFixed(0)}/年</p>
                    {!product.held && (
                      <span className="text-[10px] font-bold text-indigo-600 flex items-center gap-0.5">
                        <TrendingUp className="w-3 h-3" /> 勾选可提升 P 分
                      </span>
                    )}
                  </div>
                </div>
                <ShieldCheck className={`w-5 h-5 shrink-0 mt-0.5 ${product.held ? 'text-indigo-400' : 'text-gray-200'}`} />
              </div>
            </button>
          ))}

          {!loading && !error && products.length === 0 && (
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <EmptyView text={EMPTY_MESSAGES.patient.coverage} />
            </div>
          )}

          {/* Quick link to recommendation page */}
          {!loading && !error && (
            <button
              onClick={onNavigateRecommendation}
              className="w-full py-3 bg-white border border-indigo-200 text-indigo-600 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98] transition-transform mt-2"
            >
              <Shield className="w-3.5 h-3.5" />
              没找到? 查看为您推荐的保障方案 <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}

          <p className="text-[9px] text-gray-400 text-center pt-3 pb-4 leading-relaxed">
            保单信息仅用于辅助计算保障分，不作为实际理赔依据
          </p>
        </div>
      </div>
    </div>
  );
};

export default MyPoliciesPage;
