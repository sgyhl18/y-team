
import React, { useState, useRef } from 'react';
import {
  ChevronLeft, Shield, CheckCircle2, Zap, ArrowRight, Activity,
  ChevronRight, TrendingUp, Pill, ShieldCheck, Trophy, History,
  Phone, Info, X, Heart, FileText, Eye, Smile,
  AlertCircle, Star, MapPin, MessageSquare, Check, ChevronDown, Loader2
} from 'lucide-react';
import { PersonaKey } from '../../types';
import { personas } from '../Header';
import { submitWorkOrder } from '../../api';

interface Props {
  onBack: () => void;
  persona: PersonaKey;
  onNavigateManagement: () => void;
  onNavigatePolicy: () => void;
}

interface CoverageItem {
  name: string;
  amount: string;
  pct: string;
  highlight?: boolean;
}

interface HealthTask {
  icon: React.ReactNode;
  name: string;
  freq: string;
  unlocks: string;
  unlockBg: string;
  unlockText: string;
}

interface Reward90 {
  name: string;
  desc: string;
  icon: React.ReactNode;
  bg: string;
  text: string;
}

interface AnnualUpgrade {
  label: string;
  from: string;
  to: string;
}

interface JourneyConfig {
  products: { name: string; badge?: string }[];
  themeColor: string;        // e.g. 'emerald', 'blue', 'orange', 'sky', 'violet'
  gradFrom: string;          // tailwind gradient from class
  gradTo: string;            // tailwind gradient to class
  reason: string;
  priceLabel: string;
  coverages: CoverageItem[];
  tasks: HealthTask[];
  rewards90: Reward90[];
  annualUpgrades: AnnualUpgrade[];
  annualNote?: string;       // extra footnote appended after 年度全周期持续参保
  ctaText: string;
}

const journeyConfigs: Record<PersonaKey, JourneyConfig> = {
  li_main: {
    products: [{ name: '职工医保', badge: '健康人群' }],
    themeColor: 'violet',
    gradFrom: 'from-violet-600',
    gradTo: 'to-purple-700',
    reason: '您目前体检结果正常，具备参保资格，通过完成健康任务，可升级次年保障及以优惠价格投保高端医疗险。',
    priceLabel: '咨询报价',
    coverages: [
      { name: '门诊急诊及住院医疗保险金', amount: '3.5万以上100%报销', pct: '保额100万', highlight: true },
    ],
    tasks: [
      {
        icon: <AlertCircle size={15} />,
        name: '异常指标复查并上传报告',
        freq: '有异常时触发',
        unlocks: '就医权益',
        unlockBg: 'bg-violet-50',
        unlockText: 'text-violet-600',
      },
      {
        icon: <FileText size={15} />,
        name: '年度体检完整报告上传',
        freq: '每年1次',
        unlocks: '专属健康顾问服务',
        unlockBg: 'bg-violet-50',
        unlockText: 'text-violet-600',
      },
      {
        icon: <Activity size={15} />,
        name: '日均步数达标(≥6000步)',
        freq: '每周',
        unlocks: '活力go奖励',
        unlockBg: 'bg-orange-50',
        unlockText: 'text-orange-500',
      },
    ],
    rewards90: [
      { name: '门诊/住院就医绿通', desc: '帮您协调优质就医资源', icon: <Star size={15} />, bg: 'bg-violet-50', text: 'text-violet-600' },
      { name: '专属健康顾问', desc: '1对1健康管理指导和报告解读', icon: <Heart size={15} />, bg: 'bg-pink-50', text: 'text-pink-500' },
      { name: '活力GO健康奖励', desc: '运动达标后可兑换奖池奖励', icon: <Trophy size={15} />, bg: 'bg-orange-50', text: 'text-orange-500' },
    ],
    annualUpgrades: [
      { label: '报销范围', from: '无创新药', to: '创新药目录' },
      { label: '报销门槛', from: '3.5万', to: '1-3.5万30%报销' },
      { label: '保额', from: '100万', to: '200万' },
      { label: '优惠投保', from: '原保费****高端医疗', to: '优惠保费***投保' },
    ],
    ctaText: '预约顾问免费评估',
  },

  li_wife: {
    products: [{ name: '职工医保', badge: '健康人群' }],
    themeColor: 'violet',
    gradFrom: 'from-violet-600',
    gradTo: 'to-purple-700',
    reason: '您目前体检结果正常，具备参保资格，通过完成健康任务，可升级次年保障及以优惠价格投保高端医疗险。',
    priceLabel: '咨询报价',
    coverages: [
      { name: '门诊急诊及住院医疗保险金', amount: '3.5万以上100%报销', pct: '保额100万', highlight: true },
    ],
    tasks: [
      {
        icon: <AlertCircle size={15} />,
        name: '异常指标复查并上传报告',
        freq: '有异常时触发',
        unlocks: '就医权益',
        unlockBg: 'bg-violet-50',
        unlockText: 'text-violet-600',
      },
      {
        icon: <FileText size={15} />,
        name: '年度体检完整报告上传',
        freq: '每年1次',
        unlocks: '专属健康顾问服务',
        unlockBg: 'bg-violet-50',
        unlockText: 'text-violet-600',
      },
      {
        icon: <Activity size={15} />,
        name: '日均步数达标(≥6000步)',
        freq: '每周',
        unlocks: '活力go奖励',
        unlockBg: 'bg-orange-50',
        unlockText: 'text-orange-500',
      },
    ],
    rewards90: [
      { name: '门诊/住院就医绿通', desc: '帮您协调优质就医资源', icon: <Star size={15} />, bg: 'bg-violet-50', text: 'text-violet-600' },
      { name: '专属健康顾问', desc: '1对1健康管理指导和报告解读', icon: <Heart size={15} />, bg: 'bg-pink-50', text: 'text-pink-500' },
      { name: '活力GO健康奖励', desc: '运动达标后可兑换奖池奖励', icon: <Trophy size={15} />, bg: 'bg-orange-50', text: 'text-orange-500' },
    ],
    annualUpgrades: [
      { label: '报销范围', from: '无创新药', to: '创新药目录' },
      { label: '报销门槛', from: '3.5万', to: '1-3.5万30%报销' },
      { label: '保额', from: '100万', to: '200万' },
      { label: '优惠投保', from: '原保费****高端医疗', to: '优惠保费***投保' },
    ],
    ctaText: '预约顾问免费评估',
  },

  li_mother: {
    products: [
      { name: '专病防治险', badge: '慢病核心' },
      { name: '沪动保', badge: '运动健康' },
    ],
    themeColor: 'emerald',
    gradFrom: 'from-emerald-600',
    gradTo: 'to-teal-700',
    reason: '王双控有2型糖尿病和高血压，属于急性心梗/脑梗高风险人群。专病防治险对心脑梗住院100%兜底，叠加沪动保的并发症保障+运动激励，形成完整的慢病管理与保障闭环。',
    priceLabel: '¥ 588 / 年起',
    coverages: [
      { name: '特定检查费（三高/ADPD/癌症筛查）', amount: '100%报销', pct: '0免赔', highlight: true },
      { name: '特定疾病住院治疗（心梗/脑梗/ADPD/恶性肿瘤）', amount: '80%报销', pct: '保额50万·0免赔' },
      { name: '特定药品权益（肿瘤特药/ADPD特药）', amount: '100%报销', pct: '保额50万·0免赔' },
      { name: '特定疾病康复医疗（9种特定疾病）', amount: '80%报销', pct: '保额5万·0免赔' },
    ],
    tasks: [
      {
        icon: <Activity size={15} />,
        name: '三高指标定期检测并上传',
        freq: '每季度',
        unlocks: '就医权益',
        unlockBg: 'bg-emerald-50',
        unlockText: 'text-emerald-600',
      },
      {
        icon: <Pill size={15} />,
        name: '用药依从性续方记录',
        freq: '每月',
        unlocks: '购药折扣权益',
        unlockBg: 'bg-emerald-50',
        unlockText: 'text-emerald-600',
      },
      {
        icon: <Activity size={15} />,
        name: '运动达标(活力GO步数)',
        freq: '每周',
        unlocks: '活力go奖励',
        unlockBg: 'bg-orange-50',
        unlockText: 'text-orange-500',
      },
    ],
    rewards90: [
      { name: '活力GO健康奖励', desc: '运动达标后可兑换奖池奖励', icon: <Trophy size={15} />, bg: 'bg-orange-50', text: 'text-orange-500' },
      { name: '门诊专家绿通', desc: '心内科/内分泌科优先预约', icon: <Star size={15} />, bg: 'bg-emerald-50', text: 'text-emerald-600' },
      { name: '就医陪诊(年1次)', desc: '专业人员全程陪同复诊', icon: <Heart size={15} />, bg: 'bg-pink-50', text: 'text-pink-500' },
    ],
    annualUpgrades: [
      { label: '报销范围', from: '无创新药', to: '创新药目录' },
      { label: '年度个人支付封顶', from: '无封顶', to: '门诊住院10万以上100%报销（除外特定疾病）' },
      { label: '保额', from: '特定疾病医疗金100万', to: '200万' },
    ],
    annualNote: '未进展并发症',
    ctaText: '立即预约评估并参保',
  },

  li_father: {
    products: [
      { name: '政策型长护险', badge: '政策型长期护理' },
    ],
    themeColor: 'orange',
    gradFrom: 'from-orange-500',
    gradTo: 'to-amber-600',
    reason: '李长护已通过政策型长护险待遇审核，享受政策型长护待遇，具备居家长护增值权益卡购买资格，购买可享受更全面的失能照护保障。',
    priceLabel: '',
    coverages: [
      { name: '政策内长护保障', amount: '具体以当地实际政策为准', pct: '', highlight: true },
    ],
    tasks: [
      {
        icon: <CheckCircle2 size={15} />,
        name: '上门服务确认签收',
        freq: '每次服务后',
        unlocks: '照护服务质量保证',
        unlockBg: 'bg-orange-50',
        unlockText: 'text-orange-600',
      },
    ],
    rewards90: [
      { name: '照护资源优先排期', desc: '服务时段及照护师优先选择权', icon: <Star size={15} />, bg: 'bg-amber-50', text: 'text-amber-600' },
    ],
    annualUpgrades: [
      { label: '家属权益', from: '无', to: '家属长期护理保险购买资格' },
    ],
    ctaText: '立即开通照护方案',
  },

  li_child: {
    products: [{ name: '少儿升级学平险（基础版）', badge: '0-18岁在校生' }],
    themeColor: 'sky',
    gradFrom: 'from-sky-500',
    gradTo: 'to-blue-600',
    reason: '李小康可投保少儿升级学平险（基础版）权益，通过完成健康任务，获得90天阶段激励，完成全年任务，可升级次年保障。',
    priceLabel: '¥ 79 / 年起',
    coverages: [
      { name: '意外门急诊医疗保险金', amount: '200元免赔，80%报销', pct: '保额1万' },
      { name: '意外住院医疗保险金', amount: '200元免赔，80%报销', pct: '保额3万' },
      { name: '疾病门急诊及住院医疗保险金', amount: '6万元以上100%报销', pct: '保额100万', highlight: true },
      { name: '疾病意外身故', amount: '8万元', pct: '全额赔付' },
      { name: '意外伤残', amount: '8万元', pct: '全额赔付' },
    ],
    tasks: [
      {
        icon: <Eye size={15} />,
        name: '视力检查并上传结果',
        freq: '每学期1次',
        unlocks: '就医权益',
        unlockBg: 'bg-sky-50',
        unlockText: 'text-sky-600',
      },
      {
        icon: <Smile size={15} />,
        name: '口腔检查/涂氟完成打卡',
        freq: '每半年1次',
        unlocks: '就医权益',
        unlockBg: 'bg-sky-50',
        unlockText: 'text-sky-600',
      },
      {
        icon: <Activity size={15} />,
        name: '户外活动达标(≥2小时/日)',
        freq: '每周',
        unlocks: '活力go奖励',
        unlockBg: 'bg-orange-50',
        unlockText: 'text-orange-500',
      },
    ],
    rewards90: [
      { name: '活力GO健康奖励', desc: '运动达标后可兑换奖池奖励', icon: <Trophy size={15} />, bg: 'bg-orange-50', text: 'text-orange-500' },
      { name: '专业陪诊(1次/季)', desc: '家长就医全程协助陪同', icon: <Heart size={15} />, bg: 'bg-pink-50', text: 'text-pink-500' },
      { name: '门诊/住院就医绿通', desc: '帮您协调优质就医资源', icon: <FileText size={15} />, bg: 'bg-sky-50', text: 'text-sky-600' },
    ],
    annualUpgrades: [
      { label: '疾病门急诊及住院保额升级', from: '100万保额', to: '200万保额' },
      { label: '住院门槛', from: '自付超6万后100%报销', to: '自付超5万后100%报销' },
    ],
    annualNote: '非严重既往症',
    ctaText: '立即为孩子升级参保',
  },
};

// ─── Color helper ────────────────────────────────────────────────────────────
const themeClasses = {
  emerald: {
    bg: 'bg-emerald-600', light: 'bg-emerald-50', text: 'text-emerald-600',
    border: 'border-emerald-100', ring: 'ring-emerald-500', pill: 'bg-emerald-100 text-emerald-700',
    btn: 'bg-emerald-600 hover:bg-emerald-700', stepDone: 'bg-emerald-600 text-white',
  },
  blue: {
    bg: 'bg-blue-600', light: 'bg-blue-50', text: 'text-blue-600',
    border: 'border-blue-100', ring: 'ring-blue-500', pill: 'bg-blue-100 text-blue-700',
    btn: 'bg-blue-600 hover:bg-blue-700', stepDone: 'bg-blue-600 text-white',
  },
  orange: {
    bg: 'bg-orange-500', light: 'bg-orange-50', text: 'text-orange-600',
    border: 'border-orange-100', ring: 'ring-orange-400', pill: 'bg-orange-100 text-orange-700',
    btn: 'bg-orange-500 hover:bg-orange-600', stepDone: 'bg-orange-500 text-white',
  },
  sky: {
    bg: 'bg-sky-500', light: 'bg-sky-50', text: 'text-sky-600',
    border: 'border-sky-100', ring: 'ring-sky-400', pill: 'bg-sky-100 text-sky-700',
    btn: 'bg-sky-500 hover:bg-sky-600', stepDone: 'bg-sky-500 text-white',
  },
  violet: {
    bg: 'bg-violet-600', light: 'bg-violet-50', text: 'text-violet-600',
    border: 'border-violet-100', ring: 'ring-violet-500', pill: 'bg-violet-100 text-violet-700',
    btn: 'bg-violet-600 hover:bg-violet-700', stepDone: 'bg-violet-600 text-white',
  },
} as const;

type ThemeKey = keyof typeof themeClasses;

// ─── Additional father service packages ──────────────────────────────────────
const fatherPackages = [
  {
    id: 'basic', name: '基础版', price: '220元/月起',
    tag: '目录内政策结算 + 医护增值服务',
    features: ['居家全护包(30小时/月)，居家专护包(16小时/月）二选一', '养老护理员上门 + 护士督导', '医院加送-医疗增值（≥150元）'],
  },
  {
    id: 'upgrade', name: '升级版', price: '咨询报价', isRecommended: true,
    tag: '时长扩容 + 辅具租赁 + 医护查体',
    features: ['喘息扩容：每月额外+10小时照护', '辅具租赁：护理床/轮椅补贴与配送', '医护查体：每月护士深度查体+康复训练'],
  },
  {
    id: 'luxury', name: '豪华版', price: '评估报价',
    tag: '医生上门 · 全托医疗级照护',
    features: ['超级喘息：每月额外+30小时照护', '医生巡诊+月度照护报告', 'VIP就医服务（5项）'],
  },
];

// ─── Main Component ───────────────────────────────────────────────────────────
const ProductRecommendationPage: React.FC<Props> = ({ onBack, persona, onNavigateManagement, onNavigatePolicy }) => {
  const config = journeyConfigs[persona];
  const tc = themeClasses[config.themeColor as ThemeKey];
  const patient = personas[persona];

  const [showFAQ, setShowFAQ] = useState(false);
  const [showActivate, setShowActivate] = useState(false);
  const [activeTier, setActiveTier] = useState<string | null>(null);
  const [bookingDone, setBookingDone] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);

  const handleConfirmBooking = async () => {
    setBookingLoading(true);
    setBookingError('');
    try {
      const productNames = config.products.map(p => p.name).join(' + ');
      const tier = activeTier ? ` · ${fatherPackages.find(p => p.id === activeTier)?.name ?? ''}` : '';
      await submitWorkOrder(persona, {
        type: 'insurance_consult',
        title: `保险咨询预约 · ${patient.name} · ${productNames}${tier}`,
      });
      setBookingDone(true);
    } catch {
      setBookingError('提交失败，请稍后重试');
    } finally {
      setBookingLoading(false);
    }
  };

  const stageRef0 = useRef<HTMLDivElement>(null);
  const stageRef1 = useRef<HTMLDivElement>(null);
  const stageRef2 = useRef<HTMLDivElement>(null);
  const stageRef3 = useRef<HTMLDivElement>(null);
  const stageRefs = [stageRef0, stageRef1, stageRef2, stageRef3];

  const scrollToStage = (idx: number) => {
    stageRefs[idx].current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const stageLabels = ['基础保障', '健康任务', '90天激励', '年度升级'];

  return (
    <div className="h-full bg-gray-50 flex flex-col overflow-hidden">
      {/* NavBar */}
      <div className="bg-white px-4 py-3 flex items-center justify-between border-b border-gray-100 h-[64px] shrink-0 sticky top-0 z-20">
        <div className="flex items-center gap-2">
          <button onClick={onBack} className="p-1 -ml-2"><ChevronLeft className="w-6 h-6 text-gray-700" /></button>
          <h1 className="text-base font-bold text-gray-900">个性化保障方案</h1>
        </div>
        <button onClick={() => setShowFAQ(true)} className="text-xs text-gray-400 font-bold flex items-center gap-1">
          说明 <Info size={13} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar pb-28">

        {/* Hero Banner */}
        <div className={`bg-gradient-to-br ${config.gradFrom} ${config.gradTo} p-5 text-white relative overflow-hidden`}>
          <div className="absolute top-0 right-0 w-48 h-48 bg-white/10 rounded-full -mr-20 -mt-20 blur-2xl" />
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-full bg-white/20 border-2 border-white/40 overflow-hidden shrink-0">
                <img src={patient.avatar} alt="avatar" className="w-full h-full object-cover" />
              </div>
              <div>
                <p className="font-black text-lg leading-tight">{patient.name}</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {config.products.map((p, i) => (
                    <span key={i} className="text-[9px] font-black px-2 py-0.5 bg-white/20 border border-white/20 rounded-full">
                      {p.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <div className="bg-white/10 border border-white/20 rounded-xl p-3 mb-2">
              <p className="text-[11px] leading-relaxed opacity-90">{config.reason}</p>
            </div>
            {/* Social proof */}
            <div className="flex items-center gap-2">
              <div className="flex -space-x-1">
                {['🧑', '👩', '👴', '👦'].map((e, i) => (
                  <div key={i} className="w-6 h-6 bg-white/20 border border-white/30 rounded-full flex items-center justify-center text-xs">{e}</div>
                ))}
              </div>
              <p className="text-[10px] text-white/70 font-medium">
                {persona === 'li_mother' ? '本月 312 人参保了此方案' :
                 persona === 'li_father' ? '本月 89 人开通了照护方案' :
                 persona === 'li_child' ? '本月 156 位家长为孩子参保' :
                 '本月 247 人预约了免费评估'}
              </p>
            </div>
          </div>
        </div>

        {/* 4-Stage Journey Stepper */}
        <div className="bg-white border-b border-gray-100 px-4 py-4 sticky top-[64px] z-10">
          <div className="flex items-center">
            {stageLabels.map((label, idx) => (
              <React.Fragment key={idx}>
                <button
                  onClick={() => scrollToStage(idx)}
                  className="flex flex-col items-center gap-1 flex-1"
                >
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black ${tc.stepDone}`}>
                    {idx + 1}
                  </div>
                  <span className={`text-[9px] font-bold ${tc.text} text-center leading-tight`}>{label}</span>
                </button>
                {idx < 3 && (
                  <div className={`h-[2px] flex-1 mx-1 ${tc.light}`} />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* ── STAGE 1: 基础保障 ───────────────────────────────────── */}
        <div ref={stageRefs[0]} className="mx-4 mt-5">
          <div className="flex items-center gap-2 mb-3">
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black text-white ${tc.bg}`}>1</div>
            <h2 className="font-black text-sm text-gray-900">基础保障</h2>
            <span className="text-[10px] text-gray-400 font-bold">— 投保即生效</span>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="divide-y divide-gray-50">
              {config.coverages.map((c, i) => (
                <div key={i} className={`flex items-center justify-between px-5 py-3.5 ${c.highlight ? tc.light : ''}`}>
                  <span className={`text-xs font-bold ${c.highlight ? tc.text : 'text-gray-600'}`}>{c.name}</span>
                  <div className="text-right shrink-0 ml-2">
                    <span className={`text-sm font-black ${c.highlight ? tc.text : 'text-gray-900'}`}>{c.amount}</span>
                    <span className="text-[10px] text-gray-400 font-bold ml-1">{c.pct}</span>
                  </div>
                </div>
              ))}
            </div>
            {config.priceLabel && (
              <div className={`px-5 py-3 ${tc.light} border-t ${tc.border} flex items-center justify-between`}>
                <p className={`text-[10px] font-bold ${tc.text}`}>
                  预估保费：<span className="text-sm font-black">{config.priceLabel}</span>
                </p>
                {/* Star rating */}
                <div className="flex items-center gap-1">
                  {[1,2,3,4,5].map(s => (
                    <Star key={s} size={10} className="fill-amber-400 text-amber-400" />
                  ))}
                  <span className="text-[9px] text-gray-400 ml-0.5">4.8</span>
                </div>
              </div>
            )}
          </div>

          {/* User testimonial */}
          <div className={`${tc.light} ${tc.border} border rounded-2xl p-4 mt-3`}>
            <div className="flex items-start gap-3">
              <div className={`w-8 h-8 rounded-full ${tc.bg} flex items-center justify-center shrink-0 text-white text-sm`}>
                {persona === 'li_mother' ? '👩' : persona === 'li_father' ? '👴' : persona === 'li_child' ? '👦' : '👨'}
              </div>
              <div>
                <div className="flex items-center gap-1.5 mb-1">
                  <p className={`text-[11px] font-black ${tc.text}`}>
                    {persona === 'li_mother' ? '张阿姨，64岁，糖尿病' : persona === 'li_father' ? '李健，71岁，长护三级' : persona === 'li_child' ? '王家长，孩子8岁' : '陈先生，42岁'}
                  </p>
                  {[1,2,3,4,5].map(s => (
                    <Star key={s} size={9} className="fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className={`text-[10px] leading-relaxed ${tc.text} opacity-80`}>
                  {persona === 'li_mother'
                    ? '"加入后心脑梗防治险覆盖了我的并发症住院，报销下来自付只有原来的三分之一，家里放心多了。"'
                    : persona === 'li_father'
                    ? '"开通升级版后，每月多了10小时照护时长，护理员服务质量也有保障，妻子不用一直守着了。"'
                    : persona === 'li_child'
                    ? '"孩子上学期摔伤去急诊，学平险直接报销了80%，¥79一年太值了。"'
                    : '"评估很专业，顾问根据我的情况推荐了最适合的方案，没有被乱推销。"'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Father-specific service package section (within stage 1) */}
        {persona === 'li_father' && (
          <div className="mx-4 mt-4">
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-3 pl-1">长护增值权益卡（3档可选）</p>
            <div className="space-y-3">
              {fatherPackages.map((pkg) => (
                <div key={pkg.id} className={`bg-white rounded-2xl p-4 shadow-sm border-2 relative overflow-hidden ${pkg.isRecommended ? 'border-orange-400' : 'border-gray-50'}`}>
                  {pkg.isRecommended && (
                    <span className="absolute top-0 right-0 bg-orange-400 text-white text-[9px] font-black px-3 py-1 rounded-bl-xl">推荐</span>
                  )}
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <span className="font-black text-sm text-gray-900">{pkg.name}</span>
                      <p className="text-[10px] text-gray-500 mt-0.5">{pkg.tag}</p>
                    </div>
                    <span className="text-sm font-black text-orange-600 whitespace-nowrap ml-2">{pkg.price}</span>
                  </div>
                  <div className="space-y-1.5 mt-3">
                    {pkg.features.map((f, i) => (
                      <div key={i} className="flex gap-2 items-start">
                        <CheckCircle2 size={12} className="text-orange-500 shrink-0 mt-0.5" />
                        <span className="text-[10px] text-gray-600 font-bold leading-tight">{f}</span>
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={() => { setActiveTier(pkg.id); setShowActivate(true); }}
                    className="mt-4 w-full py-2.5 rounded-xl bg-orange-500 text-white text-xs font-black shadow-lg shadow-orange-100 active:scale-95"
                  >
                    立即开通
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── STAGE 2: 健康管理任务 ─────────────────────────────────── */}
        <div ref={stageRefs[1]} className="mx-4 mt-7">
          <div className="flex items-center gap-2 mb-1">
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black text-white ${tc.bg}`}>2</div>
            <h2 className="font-black text-sm text-gray-900">健康管理任务</h2>
          </div>
          <p className="text-[10px] text-gray-400 font-bold pl-8 mb-3">完成任务 → 直接解锁对应保障权益</p>

          <div className="space-y-3">
            {config.tasks.map((task, i) => (
              <div key={i} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
                <div className="flex items-start gap-3">
                  <div className={`w-8 h-8 rounded-xl ${tc.light} flex items-center justify-center ${tc.text} shrink-0`}>
                    {task.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-black text-gray-900 leading-snug">{task.name}</p>
                    <span className={`inline-block text-[9px] font-bold px-2 py-0.5 rounded-full mt-1 ${tc.pill}`}>{task.freq}</span>
                  </div>
                </div>
                {/* Task → Benefit link */}
                <div className="flex items-center gap-2 mt-3 pl-11">
                  <ArrowRight size={12} className="text-gray-300 shrink-0" />
                  <span className={`text-[10px] font-black px-2.5 py-1 rounded-full ${task.unlockBg} ${task.unlockText}`}>
                    解锁：{task.unlocks}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Bridge to stage 3 */}
          <div className="mt-4 flex items-center gap-3 px-2">
            <div className="flex-1 h-px bg-gray-200" />
            <div className={`px-3 py-1.5 rounded-full ${tc.light} ${tc.text} text-[10px] font-black flex items-center gap-1.5`}>
              <Zap size={11} />
              全部达标 → 解锁90天激励包
            </div>
            <div className="flex-1 h-px bg-gray-200" />
          </div>

          <button
            onClick={onNavigateManagement}
            className={`mt-3 w-full py-3 rounded-xl border ${tc.border} ${tc.light} ${tc.text} text-[11px] font-black flex items-center justify-center gap-1`}
          >
            进入健康管理中心 查看任务进度 <ChevronRight size={13} />
          </button>
        </div>

        {/* ── STAGE 3: 90天达标激励 ─────────────────────────────────── */}
        <div ref={stageRefs[2]} className="mx-4 mt-7">
          <div className="flex items-center gap-2 mb-1">
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black text-white ${tc.bg}`}>3</div>
            <h2 className="font-black text-sm text-gray-900">90天达标激励</h2>
          </div>
          <p className="text-[10px] text-gray-400 font-bold pl-8 mb-3">连续90天完成任务后自动解锁全部权益</p>

          {/* 90-day progress bar (demo) */}
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 mb-3">
            <div className="flex justify-between items-center mb-2">
              <span className="text-[10px] text-gray-400 font-bold">当前进度（第 56 / 90 天）</span>
              <span className={`text-[10px] font-black ${tc.text}`}>62%</span>
            </div>
            <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
              <div className={`h-full rounded-full ${tc.bg}`} style={{ width: '62%' }} />
            </div>
            <p className="text-[9px] text-gray-300 font-bold mt-2">还需 34 天达标 · 届时自动解锁全部权益</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {config.rewards90.map((r, i) => (
              <div key={i} className={`bg-white rounded-2xl p-3.5 shadow-sm border border-gray-100 flex flex-col items-center gap-2 text-center ${
                config.rewards90.length % 2 === 1 && i === config.rewards90.length - 1 ? 'col-span-2' : ''
              }`}>
                <div className={`w-10 h-10 rounded-xl ${r.bg} flex items-center justify-center ${r.text}`}>
                  {r.icon}
                </div>
                <div>
                  <p className={`text-[11px] font-black ${r.text}`}>{r.name}</p>
                  <p className="text-[9px] text-gray-500 mt-0.5 leading-snug">{r.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── STAGE 4: 年度升级路径 ─────────────────────────────────── */}
        <div ref={stageRefs[3]} className="mx-4 mt-7">
          <div className="flex items-center gap-2 mb-1">
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black text-white ${tc.bg}`}>4</div>
            <h2 className="font-black text-sm text-gray-900">年度升级路径</h2>
          </div>
          <p className="text-[10px] text-gray-400 font-bold pl-8 mb-3">满1年达标后保障自动升级</p>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className={`${tc.bg} px-4 py-3 flex items-center gap-2`}>
              <TrendingUp size={14} className="text-white/80" />
              <p className="text-[11px] font-black text-white">满1年达标后保障自动升级</p>
            </div>
            <div className="p-4 grid grid-cols-2 gap-2.5">
              {config.annualUpgrades.map((u, i) => (
                <div key={i} className={`${tc.light} ${tc.border} border rounded-xl p-3`}>
                  <p className="text-[9px] text-gray-400 font-bold uppercase tracking-wider mb-1.5">{u.label}</p>
                  <p className="text-[10px] text-gray-400 line-through mb-0.5">{u.from}</p>
                  <div className="flex items-center gap-1">
                    <ArrowRight size={10} className={tc.text} />
                    <p className={`text-xs font-black ${tc.text}`}>{u.to}</p>
                  </div>
                </div>
              ))}
            </div>
            {persona === 'li_father' && (
              <div className="px-4 pb-3">
                <button
                  onClick={() => setShowActivate(true)}
                  className="w-full py-2.5 bg-amber-500 text-white rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
                >
                  <Phone size={13} /> 预约咨询家属权益
                </button>
              </div>
            )}
            <div className="px-4 pb-4">
              <p className="text-[10px] text-gray-400 leading-relaxed">
                达标认定：90天周期内任务完成率≥80% + 年度全周期持续参保
                {config.annualNote ? `，${config.annualNote}` : ''}。
              </p>
            </div>
          </div>
        </div>

        {/* Bottom padding buffer */}
        <div className="h-6" />
      </div>

      {/* Fixed Bottom CTA — tiered based on product type */}
      <div className="p-4 bg-white border-t border-gray-100 fixed bottom-0 left-0 right-0 max-w-md mx-auto z-30 shadow-[0_-8px_24px_rgba(0,0,0,0.06)]">
        {/* Urgency strip */}
        {config.priceLabel && config.priceLabel !== '咨询报价' && (
          <div className="flex items-center justify-center gap-2 mb-2">
            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            <p className="text-[10px] font-black text-red-500">本月参保名额有限，已有
              {persona === 'li_mother' ? ' 312 ' : persona === 'li_child' ? ' 156 ' : ' 89 '}
              人参保</p>
          </div>
        )}
        {/* Primary CTA */}
        <button
          onClick={() => setShowActivate(true)}
          className={`w-full py-4 ${tc.btn} text-white rounded-2xl font-black text-sm shadow-xl active:scale-[0.98] transition-all flex items-center justify-center gap-2`}
        >
          {config.priceLabel && config.priceLabel !== '咨询报价'
            ? <><Zap size={15} /> {config.priceLabel} · {config.ctaText}</>
            : config.ctaText
          }
        </button>
        {/* Secondary actions */}
        <div className="flex gap-2 mt-2">
          <button onClick={onNavigatePolicy} className="flex-1 py-2 bg-gray-50 text-gray-500 rounded-xl text-[10px] font-black border border-gray-100">了解医保政策</button>
          <button onClick={() => setShowFAQ(true)} className="flex-1 py-2 bg-gray-50 text-gray-500 rounded-xl text-[10px] font-black border border-gray-100">常见问题</button>
        </div>
        {/* Trust indicators */}
        <div className="flex items-center justify-center gap-4 mt-1.5">
          {['✓ 正规保险备案', '✓ 7天无理由退保', '✓ 理赔直付'].map((t, i) => (
            <span key={i} className="text-[9px] text-gray-400 font-medium">{t}</span>
          ))}
        </div>
      </div>

      {/* ── FAQ Drawer ─────────────────────────────────────────────── */}
      {showFAQ && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 backdrop-blur-sm" onClick={() => setShowFAQ(false)}>
          <div className="bg-white w-full max-w-md rounded-t-[36px] p-6 animate-in slide-in-from-bottom duration-300" onClick={e => e.stopPropagation()}>
            <div className="w-12 h-1.5 bg-gray-200 rounded-full mx-auto mb-5" />
            <h3 className="text-lg font-black text-gray-900 mb-5 flex items-center gap-2">
              <MessageSquare size={18} className={tc.text} /> 常见问题 FAQ
            </h3>
            <div className="space-y-3 max-h-[50vh] overflow-y-auto no-scrollbar pb-6">
              {[
                { q: '投保后保障何时生效？', a: '商业补充险一般有等待期（通常30天），等待期满后保障生效。' },
                { q: '健康任务不达标会影响理赔吗？', a: '不影响基础保障理赔，但无法解锁90天激励权益及年度升级资格。' },
                { q: '多款产品可以同时投保吗？', a: '可以，产品间保障互补，叠加投保是推荐方式。' },
                { q: '如何完成健康任务打卡？', a: '进入健康管理中心，按照每个任务的指引上传检测结果或记录运动数据。' },
              ].map((item, i) => (
                <div key={i} className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                  <p className="text-[11px] font-black text-gray-900 mb-1 flex gap-2"><span className={tc.text}>Q:</span> {item.q}</p>
                  <p className="text-[10px] text-gray-500 leading-relaxed flex gap-2"><span className="text-gray-300">A:</span> {item.a}</p>
                </div>
              ))}
            </div>
            <button onClick={() => setShowFAQ(false)} className="w-full mt-2 py-4 bg-gray-900 text-white rounded-2xl font-black text-sm">关闭</button>
          </div>
        </div>
      )}

      {/* ── Activate Confirm Modal ──────────────────────────────────── */}
      {showActivate && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-6" onClick={() => setShowActivate(false)}>
          <div className="bg-white w-full max-w-sm rounded-[32px] p-6 animate-in zoom-in-95" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-black text-gray-900">预约参保</h3>
              <button onClick={() => setShowActivate(false)} className="text-gray-300"><X size={20} /></button>
            </div>
            {bookingDone ? (
              <>
                <div className="flex flex-col items-center py-4 mb-4">
                  <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mb-3">
                    <CheckCircle2 className="w-7 h-7 text-green-600" />
                  </div>
                  <p className="text-sm font-bold text-gray-900">预约成功！</p>
                  <p className="text-xs text-gray-400 mt-1">顾问将在 1 个工作日内联系您</p>
                </div>
                <button onClick={() => { setShowActivate(false); setBookingDone(false); }} className="w-full py-3 bg-gray-100 text-gray-700 rounded-2xl font-bold text-sm">关闭</button>
              </>
            ) : (
              <>
                <p className="text-xs text-gray-500 leading-relaxed mb-6">
                  我们将安排专属健康顾问在 1 个工作日内联系您，为您完成参保评估和方案确认。
                </p>
                <div className="bg-gray-50 rounded-xl p-4 mb-6 space-y-2">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-gray-400 font-bold">参保人</span>
                    <span className="text-gray-900 font-black">{patient.name}</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-gray-400 font-bold">推荐方案</span>
                    <span className="text-gray-900 font-black">{config.products.map(p => p.name).join(' + ')}</span>
                  </div>
                  {activeTier && persona === 'li_father' && (
                    <div className="flex justify-between text-[11px]">
                      <span className="text-gray-400 font-bold">服务档位</span>
                      <span className="text-orange-600 font-black">
                        {fatherPackages.find(p => p.id === activeTier)?.name}
                      </span>
                    </div>
                  )}
                </div>
                {bookingError && <p className="text-xs text-red-500 font-bold text-center mb-3">{bookingError}</p>}
                <button
                  onClick={handleConfirmBooking}
                  disabled={bookingLoading}
                  className={`w-full py-4 ${tc.btn} text-white rounded-2xl font-black text-sm shadow-xl active:scale-[0.98] disabled:opacity-60 flex items-center justify-center gap-2`}
                >
                  {bookingLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> 提交中…</> : '确认预约'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductRecommendationPage;
