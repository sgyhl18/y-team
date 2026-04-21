import React, { useState, useEffect } from 'react';
import {
  ChevronLeft, ChevronRight, Gift, Lock, CheckCircle2,
  Activity, Pill, Shield, Clock, Sparkles, ArrowRight,
  MessageSquare, ShoppingBag, CalendarCheck, FileText,
} from 'lucide-react';
import { PersonaKey } from '../../types';
import {
  getPatientBenefits, PatientBenefitEntry,
  getMemberPointAccount, getMemberBenefitGrants,
  MemberPointAccount, MemberBenefitGrant,
} from '../../api';
import { cityConfig } from '../../shared/city-configs';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { EMPTY_MESSAGES, EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';

interface Props {
  onBack: () => void;
  persona?: PersonaKey;
  onNavigateToTask: (task: 'appointment' | 'bp') => void;
  onNavigateToGuarantee: () => void;
}

// ─── Benefit types ─────────────────────────────────────────────────────────

type BenefitStatus = 'available' | 'used' | 'upcoming';

interface EarnedBenefit {
  id: string;
  name: string;
  category: string;
  value: string;
  icon: React.FC<any>;
  iconBg: string;
  iconColor: string;
  status: BenefitStatus;
  earnedDate?: string;
  expireDate?: string;
  usedDate?: string;
  source: string;         // milestone step name
  milestoneLabel: string; // short label e.g. "高血压管理 · 入组评估"
  conditionTodo?: string; // for upcoming: what to do
}

// ─── Per-persona mock earned benefits ──────────────────────────────────────

const BENEFITS_BY_PERSONA: Partial<Record<PersonaKey, EarnedBenefit[]>> = {
  li_father: [
    // ── 可使用 (4项) ──
    {
      id: 'b1', name: '在线问诊 1次', category: '健康咨询', value: '1次',
      icon: MessageSquare, iconBg: 'bg-blue-100', iconColor: 'text-blue-600',
      status: 'available', earnedDate: '2026-02-03', expireDate: '2026-03-05',
      source: '完成首次评估问卷', milestoneLabel: '高血压管理 · 入组评估',
    },
    {
      id: 'b2', name: '生活券 10元', category: '生活权益', value: '¥10',
      icon: Gift, iconBg: 'bg-orange-100', iconColor: 'text-orange-500',
      status: 'available', earnedDate: '2026-02-05', expireDate: '2026-02-19',
      source: '完成7天家庭血压打卡', milestoneLabel: '高血压管理 · 入组评估',
    },
    {
      id: 'b3', name: '购药券 20元', category: '慢病管理', value: '¥20',
      icon: ShoppingBag, iconBg: 'bg-green-100', iconColor: 'text-green-600',
      status: 'available', earnedDate: '2026-02-18', expireDate: '2026-03-18',
      source: '降压药续方购药记录', milestoneLabel: '高血压管理 · 30天用药',
    },
    {
      id: 'b4', name: '检验报告解读 1次', category: '健康咨询', value: '1次',
      icon: FileText, iconBg: 'bg-purple-100', iconColor: 'text-purple-600',
      status: 'available', earnedDate: '2026-02-18', expireDate: '2026-03-04',
      source: '入组后补充完善健康档案', milestoneLabel: '高血压管理 · 入组奖励',
    },
    // ── 已使用 (1项) ──
    {
      id: 'b5', name: '在线问诊 1次', category: '健康咨询', value: '1次',
      icon: MessageSquare, iconBg: 'bg-gray-100', iconColor: 'text-gray-400',
      status: 'used', earnedDate: '2026-01-28', usedDate: '2026-02-02',
      source: '首次入组奖励', milestoneLabel: '高血压管理 · 早期激励',
    },
    // ── 即将获得 ──
    {
      id: 'b6', name: '购药券 20元', category: '慢病管理', value: '¥20',
      icon: ShoppingBag, iconBg: 'bg-green-100', iconColor: 'text-green-600',
      status: 'upcoming',
      source: '完成30天随访/问诊', milestoneLabel: '高血压管理 · 30天用药',
      conditionTodo: '还有2天，预约一次随访即可解锁',
    },
    {
      id: 'b7', name: '生活券 10元', category: '生活权益', value: '¥10',
      icon: Gift, iconBg: 'bg-orange-100', iconColor: 'text-orange-500',
      status: 'upcoming',
      source: '完成90天心电图检查', milestoneLabel: '高血压管理 · 90天关键检查',
      conditionTodo: '入组第30天起可预约心电图',
    },
  ],
  li_mother: [
    {
      id: 'm1', name: '在线问诊 1次', category: '健康咨询', value: '1次',
      icon: MessageSquare, iconBg: 'bg-blue-100', iconColor: 'text-blue-600',
      status: 'available', earnedDate: '2026-02-01', expireDate: '2026-03-03',
      source: '完成糖尿病首次评估', milestoneLabel: '糖尿病管理 · 入组评估',
    },
    {
      id: 'm2', name: '血糖试纸/针头券 1份', category: '慢病耗材', value: '1份',
      icon: Activity, iconBg: 'bg-red-100', iconColor: 'text-red-500',
      status: 'available', earnedDate: '2026-02-06', expireDate: '2026-03-08',
      source: '7天血糖记录打卡完成', milestoneLabel: '糖尿病管理 · 入组评估',
    },
    {
      id: 'm3', name: '购药券 30元', category: '慢病管理', value: '¥30',
      icon: ShoppingBag, iconBg: 'bg-green-100', iconColor: 'text-green-600',
      status: 'available', earnedDate: '2026-02-20', expireDate: '2026-03-20',
      source: '30天随访/问诊完成', milestoneLabel: '糖尿病管理 · 90天用药',
    },
    {
      id: 'm4', name: '检验报告解读 1次', category: '健康咨询', value: '1次',
      icon: FileText, iconBg: 'bg-purple-100', iconColor: 'text-purple-600',
      status: 'available', earnedDate: '2026-02-20', expireDate: '2026-03-06',
      source: '入组健康档案完善', milestoneLabel: '糖尿病管理 · 入组奖励',
    },
    {
      id: 'm5', name: '眼底检查券 1次', category: '专项检查', value: '1次',
      icon: CalendarCheck, iconBg: 'bg-teal-100', iconColor: 'text-teal-600',
      status: 'upcoming',
      source: '完成180天眼底检查', milestoneLabel: '糖尿病管理 · 180天关键检查',
      conditionTodo: '入组满90天后可预约指定机构',
    },
    {
      id: 'm6', name: '购药券 30元', category: '慢病管理', value: '¥30',
      icon: ShoppingBag, iconBg: 'bg-green-100', iconColor: 'text-green-600',
      status: 'upcoming',
      source: '完成糖化血红蛋白检查', milestoneLabel: '糖尿病管理 · 180天关键检查',
      conditionTodo: '预约医院检查，完成后自动发放',
    },
  ],
};

// Fallback for other personas (li_main / li_wife / li_child)
const DEFAULT_BENEFITS: EarnedBenefit[] = [
  {
    id: 'd1', name: '血压检测礼包', category: '健康检测', value: '1次',
    icon: Activity, iconBg: 'bg-blue-100', iconColor: 'text-blue-600',
    status: 'available', earnedDate: '2026-01-20', expireDate: '2026-12-31',
    source: '完成健康档案激活', milestoneLabel: '健康成人 · 主动健康启动',
  },
  {
    id: 'd2', name: '健康讲座优先报名', category: '健康教育', value: '1次',
    icon: Shield, iconBg: 'bg-green-100', iconColor: 'text-green-600',
    status: 'available', earnedDate: '2026-01-20', expireDate: '2026-12-31',
    source: '完成健康档案激活', milestoneLabel: '健康成人 · 主动健康启动',
  },
  {
    id: 'd3', name: '药师用药咨询', category: '健康咨询', value: '1次',
    icon: Pill, iconBg: 'bg-purple-100', iconColor: 'text-purple-600',
    status: 'available', earnedDate: '2026-02-01', expireDate: '2026-12-31',
    source: '完成年度体检预约', milestoneLabel: '健康成人 · 年度体检',
  },
  {
    id: 'd4', name: '体检报告解读 1次', category: '健康咨询', value: '1次',
    icon: FileText, iconBg: 'bg-orange-100', iconColor: 'text-orange-500',
    status: 'upcoming',
    source: '完成年度体检到检', milestoneLabel: '健康成人 · 年度体检',
    conditionTodo: '完成体检后自动解锁',
  },
];

// ─── Component ──────────────────────────────────────────────────────────────

const RightsCenterPage: React.FC<Props> = ({
  onBack, persona = 'li_main', onNavigateToTask, onNavigateToGuarantee,
}) => {
  const [selectedBenefit, setSelectedBenefit] = useState<EarnedBenefit | null>(null);
  const [activeTab, setActiveTab] = useState<'available' | 'upcoming' | 'used'>('available');
  const [apiBenefits, setApiBenefits] = useState<PatientBenefitEntry[]>([]);
  const [benefitsLoading, setBenefitsLoading] = useState(true);
  const [benefitsError, setBenefitsError] = useState(false);
  const [pointAccount, setPointAccount] = useState<MemberPointAccount | null>(null);
  const [recentGrants, setRecentGrants] = useState<MemberBenefitGrant[]>([]);

  // Fetch milestone-based benefits (to upgrade upcoming → available)
  useEffect(() => {
    setBenefitsLoading(true);
    setBenefitsError(false);
    getPatientBenefits(persona).then(setApiBenefits).catch(() => {
      setApiBenefits([]);
      setBenefitsError(true);
    }).finally(() => setBenefitsLoading(false));
  }, [persona]);

  // Fetch point account balance and recent grant history
  useEffect(() => {
    getMemberPointAccount(persona).then(acc => setPointAccount(acc)).catch(() => {});
    getMemberBenefitGrants(persona).then(grants => setRecentGrants(grants)).catch(() => {});
  }, [persona]);

  // Merge API data with mock: if API reports a benefit as "earned", upgrade its status
  const baseBenefits = BENEFITS_BY_PERSONA[persona] ?? DEFAULT_BENEFITS;
  const earnedCodes = new Set(apiBenefits.filter(b => b.status === 'earned').map(b => b.benefitCode));
  const allBenefits = baseBenefits.map(b => {
    // If API says this benefit code is earned and it was upcoming, upgrade to available
    if (earnedCodes.size > 0 && b.status === 'upcoming') {
      // Match by benefit code prefix (mock ids don't exactly match API codes)
      const matched = apiBenefits.find(a => a.status === 'earned' && b.name.includes(a.benefitName.split(' ')[0]));
      if (matched) {
        return { ...b, status: 'available' as BenefitStatus, earnedDate: matched.earnedAt };
      }
    }
    return b;
  });
  const available = allBenefits.filter(b => b.status === 'available');
  const upcoming  = allBenefits.filter(b => b.status === 'upcoming');
  const used      = allBenefits.filter(b => b.status === 'used');

  const isChronicPersona = persona === 'li_father' || persona === 'li_mother';
  const totalValue = available.reduce((sum, b) => {
    const n = parseFloat(b.value.replace('¥', '').replace('次', '').replace('份', '') || '0');
    return isNaN(n) ? sum : sum + n;
  }, 0);

  const daysUntilExpiry = (dateStr?: string) => {
    if (!dateStr) return null;
    const d = Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000);
    return d;
  };

  return (
    <div className="h-full bg-gray-50 flex flex-col">
      {/* Header */}
      <div className="bg-white px-4 py-3 flex items-center border-b border-gray-100 sticky top-0 z-10">
        <button onClick={onBack} className="p-1 -ml-2">
          <ChevronLeft className="w-6 h-6 text-gray-700" />
        </button>
        <h1 className="text-base font-bold text-gray-900 flex-1 text-center">我的权益中心</h1>
        <DataLevelBadge level="seed" />
      </div>

      <div className="flex-1 overflow-y-auto pb-8">
        {benefitsLoading ? (
          <div className="px-4 pt-4">
            <div className="bg-white rounded-2xl p-6 shadow-sm">
              <LoadingView text="正在加载权益记录" />
            </div>
          </div>
        ) : benefitsError ? (
          <div className="px-4 pt-4">
            <div className="bg-white rounded-2xl p-6 shadow-sm">
              <ErrorView text="权益记录加载失败，请刷新重试" />
            </div>
          </div>
        ) : allBenefits.length === 0 ? (
          <div className="px-4 pt-4">
            <div className="bg-white rounded-2xl p-6 shadow-sm">
              <EmptyView text={EMPTY_MESSAGES.patient.benefits} />
            </div>
          </div>
        ) : (
          <>

        {/* ── Hero summary card ── */}
        <div className={`p-5 text-white ${isChronicPersona
          ? 'bg-gradient-to-br from-blue-600 via-blue-500 to-indigo-600'
          : 'bg-gradient-to-br from-orange-400 via-orange-500 to-red-500'}`}>
          <div className="flex items-start justify-between mb-4">
            <div>
              <p className="text-white/70 text-xs mb-1">健康行动积累权益</p>
              <h2 className="text-2xl font-black">{available.length} 项可使用</h2>
              {isChronicPersona && (
                <p className="text-white/80 text-xs mt-1">
                  来自{persona === 'li_father' ? '高血压' : '糖尿病'}专病管理里程碑奖励
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="text-white/70 text-xs">权益总价值</p>
              <p className="text-2xl font-black">
                ¥{totalValue > 0 ? totalValue : '--'}
              </p>
            </div>
          </div>

          {/* Stats row */}
          <div className="flex gap-3 mb-3">
            {[
              { label: '可使用', count: available.length, color: 'bg-white/20' },
              { label: '即将获得', count: upcoming.length, color: 'bg-white/10' },
              { label: '已使用', count: used.length, color: 'bg-white/10' },
            ].map(s => (
              <div key={s.label} className={`flex-1 ${s.color} rounded-xl px-3 py-2 text-center`}>
                <p className="text-lg font-black">{s.count}</p>
                <p className="text-[10px] text-white/80">{s.label}</p>
              </div>
            ))}
          </div>

          {/* Point account balance row */}
          <div className="bg-white/10 rounded-xl px-4 py-2.5 flex items-center justify-between">
            <span className="text-white/80 text-xs">积分余额</span>
            <div className="flex items-center gap-3 text-white text-xs">
              <span>
                <span className="font-black text-base">{pointAccount?.balance ?? '--'}</span> 分
              </span>
              <span className="text-white/50">|</span>
              <span>累计获得 {pointAccount?.totalEarned ?? '--'}</span>
              <span className="text-white/50">|</span>
              <span>已兑换 {pointAccount?.totalRedeemed ?? '--'}</span>
            </div>
          </div>
        </div>

        {/* ── Recent grant notifications strip ── */}
        {recentGrants.length > 0 && (
          <div className="mx-4 mt-3 bg-white rounded-xl border border-gray-100 shadow-sm divide-y divide-gray-50 overflow-hidden">
            <p className="px-4 py-2 text-[11px] font-bold text-gray-500 uppercase tracking-wide">最近发放记录</p>
            {recentGrants.slice(0, 3).map(g => (
              <div key={g.id} className="px-4 py-2.5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-gray-800">{g.description ?? g.grantType}</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">{g.grantedAt.slice(0, 10)}</p>
                </div>
                <span className={`text-sm font-black ${g.status === 'REDEEMED' ? 'text-gray-400 line-through' : 'text-yellow-500'}`}>
                  +{g.amount}分
                </span>
              </div>
            ))}
          </div>
        )}

        {/* ── Tab bar ── */}
        <div className="flex bg-white border-b border-gray-100 sticky top-[57px] z-10">
          {([
            { key: 'available', label: `可使用 ${available.length}` },
            { key: 'upcoming',  label: `即将获得 ${upcoming.length}` },
            { key: 'used',      label: `已使用 ${used.length}` },
          ] as { key: typeof activeTab; label: string }[]).map(t => (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`flex-1 py-3 text-xs font-bold transition-colors border-b-2 ${
                activeTab === t.key
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* ── Benefit list ── */}
        <div className="px-4 py-4 space-y-3">

          {/* Available */}
          {activeTab === 'available' && (
            <>
              {available.length === 0 && (
                <div className="text-center py-12 text-gray-400 text-sm">暂无可使用权益</div>
              )}
              {available.map(b => {
                const days = daysUntilExpiry(b.expireDate);
                const nearExpiry = days !== null && days <= 7;
                return (
                  <div
                    key={b.id}
                    onClick={() => setSelectedBenefit(b)}
                    className={`bg-white rounded-xl border shadow-sm p-4 flex items-center gap-3 active:scale-[0.99] transition-transform cursor-pointer ${
                      nearExpiry ? 'border-orange-200' : 'border-gray-100'
                    }`}
                  >
                    <div className={`w-12 h-12 rounded-xl ${b.iconBg} flex items-center justify-center shrink-0`}>
                      <b.icon className={`w-6 h-6 ${b.iconColor}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-900 text-sm">{b.name}</span>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                          b.category === '慢病管理' ? 'bg-green-100 text-green-700' :
                          b.category === '健康咨询' ? 'bg-blue-100 text-blue-700' :
                          b.category === '生活权益' ? 'bg-orange-100 text-orange-700' :
                          'bg-purple-100 text-purple-700'
                        }`}>{b.category}</span>
                      </div>
                      <p className="text-[11px] text-gray-400 mt-0.5 truncate">
                        来源：{b.milestoneLabel}
                      </p>
                      {days !== null && (
                        <p className={`text-[11px] mt-0.5 font-medium ${nearExpiry ? 'text-orange-500' : 'text-gray-400'}`}>
                          {nearExpiry ? `⚡ 仅剩${days}天到期` : `有效至 ${b.expireDate}`}
                        </p>
                      )}
                    </div>
                    <div className="shrink-0 flex flex-col items-end gap-1">
                      <span className={`text-lg font-black ${b.iconColor}`}>{b.value}</span>
                      <span className="text-[10px] text-blue-500 flex items-center gap-0.5">
                        去使用 <ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {/* Upcoming */}
          {activeTab === 'upcoming' && (
            <>
              {upcoming.length === 0 && (
                <div className="text-center py-12 text-gray-400 text-sm">暂无待解锁权益</div>
              )}
              {upcoming.map(b => (
                <div key={b.id} className="bg-white rounded-xl border border-dashed border-blue-200 p-4 flex items-center gap-3">
                  <div className={`w-12 h-12 rounded-xl ${b.iconBg} flex items-center justify-center shrink-0 opacity-60`}>
                    <Lock className={`w-5 h-5 ${b.iconColor}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-gray-700 text-sm">{b.name}</p>
                    <p className="text-[11px] text-gray-400 mt-0.5">{b.milestoneLabel}</p>
                    {b.conditionTodo && (
                      <p className="text-[11px] text-blue-500 mt-1 font-medium">✦ {b.conditionTodo}</p>
                    )}
                  </div>
                  <div className="shrink-0 flex flex-col items-end gap-2">
                    <span className="text-lg font-black text-gray-400">{b.value}</span>
                    <button
                      onClick={() => onNavigateToTask('appointment')}
                      className="text-[10px] bg-blue-50 text-blue-600 font-bold px-2 py-1 rounded-full flex items-center gap-0.5"
                    >
                      去完成 <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}

              {/* Upcoming hint */}
              {upcoming.length > 0 && (
                <div className="bg-blue-50 rounded-xl p-4 flex items-start gap-3">
                  <Sparkles className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
                  <p className="text-xs text-blue-700 leading-relaxed">
                    完成专病里程碑任务，系统自动发放对应权益到此页面。
                    权益到账后会收到消息通知，请及时使用。
                  </p>
                </div>
              )}
            </>
          )}

          {/* Used */}
          {activeTab === 'used' && (
            <>
              {used.length === 0 && (
                <div className="text-center py-12 text-gray-400 text-sm">暂无使用记录</div>
              )}
              {used.map(b => (
                <div key={b.id} className="bg-white rounded-xl border border-gray-100 p-4 flex items-center gap-3 opacity-60">
                  <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-6 h-6 text-gray-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-gray-500 text-sm">{b.name}</p>
                    <p className="text-[11px] text-gray-400 mt-0.5">{b.milestoneLabel}</p>
                    {b.usedDate && (
                      <p className="text-[11px] text-gray-400 mt-0.5">已使用：{b.usedDate}</p>
                    )}
                  </div>
                  <span className="text-sm font-bold text-gray-400 shrink-0">{b.value}</span>
                </div>
              ))}
            </>
          )}
        </div>

        {/* ── Insurance add-ons (bottom, always visible) ── */}
        <div className="px-4 mb-4">
          <div className="bg-gradient-to-br from-indigo-50 to-white rounded-xl border border-indigo-100 p-4">
            <h3 className="font-bold text-indigo-900 mb-3 flex items-center justify-between text-sm">
              选配补充保险后可叠加
              <ChevronRight className="w-4 h-4 opacity-50" />
            </h3>
            <ul className="space-y-2 mb-4">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-indigo-500 mt-0.5 shrink-0" />
                <span className="text-xs text-gray-600">OOP封顶方案：费用试算与报销指引、出院随访复盘</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-indigo-500 mt-0.5 shrink-0" />
                <span className="text-xs text-gray-600">惠民保/特药：特药提醒、理赔材料指引</span>
              </li>
            </ul>
            <button
              onClick={onNavigateToGuarantee}
              className="w-full py-2 bg-white border border-indigo-200 text-indigo-600 rounded-lg text-sm font-bold shadow-sm"
            >
              了解保障方案
            </button>
          </div>
        </div>
          </>
        )}
      </div>

      {/* ── Benefit detail modal ── */}
      {selectedBenefit && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm max-w-md mx-auto left-0 right-0"
          onClick={() => setSelectedBenefit(null)}
        >
          <div
            className="bg-white w-full rounded-t-2xl p-6 animate-in slide-in-from-bottom"
            onClick={e => e.stopPropagation()}
          >
            <div className={`w-14 h-14 rounded-2xl ${selectedBenefit.iconBg} flex items-center justify-center mb-4`}>
              <selectedBenefit.icon className={`w-7 h-7 ${selectedBenefit.iconColor}`} />
            </div>
            <h3 className="font-bold text-xl text-gray-900 mb-1">{selectedBenefit.name}</h3>
            <p className="text-sm text-gray-500 mb-1">
              来源：{selectedBenefit.source}
            </p>
            <p className="text-xs text-gray-400 mb-1">{selectedBenefit.milestoneLabel}</p>
            {selectedBenefit.expireDate && (
              <p className="text-xs text-orange-500 font-medium mb-4 flex items-center gap-1">
                <Clock className="w-3 h-3" /> 有效期至 {selectedBenefit.expireDate}
              </p>
            )}
            <div className="bg-gray-50 p-4 rounded-xl text-sm text-gray-600 mb-6">
              {`凭此权益卡到${cityConfig.cityName}${cityConfig.sampleDistrict}内指定合作机构，向服务人员出示即可享受。购药券可在合作药房扫码核销。`}
            </div>
            <button
              onClick={() => setSelectedBenefit(null)}
              className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold"
            >
              我知道了
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default RightsCenterPage;
