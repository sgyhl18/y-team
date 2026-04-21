import React, { useEffect, useState } from 'react';
import { PageId } from '../types';
import { QrCode, Phone, MessageSquare, Copy, BadgeCheck } from 'lucide-react';
import { cityConfig } from '../../shared/city-configs';
import { getDoctorTeam, type TeamInfo } from '../api';
import { LoadingView, ErrorView, EmptyView } from '../../shared/StateViews';

interface TeamCardProps {
  onNavigate: (page: PageId, params?: any) => void;
}

const SERVICES = ['家庭医生签约', '慢病全程管理', '转诊绿色通道', '长护险接续', '健康档案管理', '上门护理'];

const GRAD_CYCLE = [
  'from-blue-500 to-blue-700',
  'from-emerald-500 to-teal-600',
  'from-amber-500 to-orange-500',
  'from-pink-500 to-rose-500',
  'from-purple-500 to-violet-600',
];

const BADGE_CYCLE = [
  'bg-blue-100 text-blue-700',
  'bg-emerald-100 text-emerald-700',
  'bg-amber-100 text-amber-700',
  'bg-pink-100 text-pink-700',
  'bg-purple-100 text-purple-700',
];

const TeamCard: React.FC<TeamCardProps> = ({ onNavigate }) => {
  const [toast, setToast] = useState('');
  const [apiTeam, setApiTeam] = useState<TeamInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 2200); };

  useEffect(() => {
    setLoading(true);
    setError(false);
    getDoctorTeam()
      .then((data) => {
        if (data.members && data.members.length > 0) {
          setApiTeam(data);
        } else {
          setApiTeam(null);
        }
      })
      .catch(() => {
        setApiTeam(null);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <LoadingView text="正在加载团队名片" />;
  }

  if (error) {
    return <ErrorView text="团队名片加载失败，请刷新重试" />;
  }

  if (!apiTeam || apiTeam.members.length === 0) {
    return <EmptyView text="暂无团队名片信息" />;
  }

  const displayMembers = apiTeam.members.map((member, index) => ({
    initial: member.name[0] ?? '团',
    name: member.name,
    title: member.role + (member.type !== member.role ? ' · ' + member.type : ''),
    institution: member.institution,
    tags: member.specialty ? member.specialty.split(' · ') : [],
    bio: member.specialty ? `专业方向：${member.specialty}` : '简介待补充',
    grad: GRAD_CYCLE[index % GRAD_CYCLE.length],
    badge: BADGE_CYCLE[index % BADGE_CYCLE.length],
  }));

  const teamName = apiTeam.teamName;
  const teamInstitution = apiTeam.institution;

  return (
    <div className="min-h-full bg-slate-100 overflow-y-auto custom-scrollbar pb-8">

      {/* ── 名片主卡 ── */}
      <div className="mx-4 mt-5 rounded-3xl overflow-hidden shadow-xl shadow-blue-200">
        {/* 渐变顶部 */}
        <div className="bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 px-6 pt-6 pb-5 relative overflow-hidden">
          <div className="absolute -top-8 -right-8 w-32 h-32 bg-white/10 rounded-full blur-2xl" />
          <div className="absolute -bottom-6 -left-6 w-20 h-20 bg-white/10 rounded-full blur-xl" />

          <div className="relative z-10 flex items-start gap-4 mb-4">
            {/* 团队 logo 占位 */}
            <div className="w-14 h-14 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0">
              <span className="text-white text-xl font-black">{teamName[0] ?? '团'}</span>
            </div>
            <div className="flex-1 min-w-0 pt-0.5">
              <p className="text-white font-black text-base leading-snug">{teamName}</p>
              <p className="text-blue-200 text-[10px] mt-0.5">{teamInstitution}</p>
              <div className="flex items-center gap-1 mt-1.5">
                <BadgeCheck size={11} className="text-blue-300" />
                <span className="text-[9px] text-blue-300 font-bold">{cityConfig.sampleDistrict}卫健委签约认证团队</span>
              </div>
            </div>
          </div>

          <p className="relative z-10 text-[11px] text-blue-200 leading-relaxed mb-4">
            全周期健康管理，覆盖预防、慢病、康复与长护，您身边最可信赖的健康守护者。
          </p>

          {/* 服务标签 */}
          <div className="relative z-10 flex flex-wrap gap-1.5">
            {SERVICES.map(s => (
              <span key={s} className="text-[9px] font-bold bg-white/15 border border-white/25 px-2 py-0.5 rounded-full text-white">
                {s}
              </span>
            ))}
          </div>
        </div>

        {/* 白色底部：联系 */}
        <div className="bg-white px-5 py-4 flex gap-3">
          <a
            href="tel:0731-88123456"
            className="flex-1 flex items-center justify-center gap-1.5 bg-blue-600 text-white rounded-xl py-2.5 text-[11px] font-bold shadow-sm shadow-blue-200 active:bg-blue-700"
          >
            <Phone size={13} /> 0731-88123456
          </a>
          {/* D-33 修复:删除"企微咨询"按钮。芹芹答案"不需要,删除"(企微对接非本期范围) */}
        </div>
      </div>

      {/* ── 二维码签约 ── */}
      <div className="mx-4 mt-4 bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-5 pt-4 pb-3 border-b border-slate-50">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">扫码签约 · 在线建档</p>
        </div>
        <div className="p-5 flex items-center gap-5">
          {/* 二维码占位 */}
          <div className="w-[88px] h-[88px] bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-1 shrink-0">
            <QrCode size={40} className="text-slate-500" />
            <span className="text-[8px] text-slate-400 font-bold">签约二维码</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-black text-slate-900 mb-1">扫码线上签约</p>
            <p className="text-[10px] text-slate-400 leading-relaxed mb-3">
              居民扫码后可完成签约并建立与团队的消息连接，实时接收健康任务与提醒。
            </p>
            <button
              onClick={() => showToast('签约链接已复制，可粘贴发送给居民')}
              className="flex items-center gap-1.5 text-[10px] font-bold text-blue-600 bg-blue-50 px-3 py-1.5 rounded-lg active:bg-blue-100"
            >
              <Copy size={11} /> 复制签约链接
            </button>
          </div>
        </div>
        <div className="mx-5 mb-4 p-3 bg-amber-50 border border-amber-100 rounded-xl">
          <p className="text-[9px] text-amber-700 leading-relaxed">
            签约后居民可在微信小程序中直接与团队对话，消息同步至企业微信，保障快速响应。
          </p>
        </div>
      </div>

      {/* ── 团队成员 ── */}
      <div className="mx-4 mt-4 bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-5 pt-4 pb-3 border-b border-slate-50 flex items-center justify-between">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">团队成员</p>
          <span className="text-[9px] text-slate-400">{displayMembers.length} 人</span>
        </div>
        <div className="divide-y divide-slate-50">
          {displayMembers.map(m => (
            <div key={m.name} className="px-5 py-4">
              <div className="flex items-start gap-4">
                {/* 头像占位 */}
                <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${m.grad} flex items-center justify-center shrink-0 shadow-sm`}>
                  <span className="text-white text-xl font-black">{m.initial}</span>
                </div>

                <div className="flex-1 min-w-0">
                  {/* 姓名 + 认证 */}
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-sm font-black text-slate-900">{m.name}</span>
                    <BadgeCheck size={13} className="text-blue-400 shrink-0" />
                  </div>
                  {/* 职称 */}
                  <p className="text-[10px] font-bold text-slate-500 mb-0.5">{m.title}</p>
                  {/* 机构 */}
                  <p className="text-[9px] text-slate-400 mb-2">{m.institution}</p>
                  {/* 专长标签 */}
                  <div className="flex flex-wrap gap-1 mb-2">
                    {m.tags.filter(Boolean).map(t => (
                      <span key={t} className={`text-[8px] px-1.5 py-0.5 rounded font-bold ${m.badge}`}>{t}</span>
                    ))}
                  </div>
                  {/* 简介 */}
                  <p className="text-[10px] text-slate-500 leading-relaxed">{m.bio}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── 底部操作 ── */}
      <div className="mx-4 mt-4 space-y-2.5">
        <button
          onClick={() => showToast('名片已发送至当前居民的消息')}
          className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-blue-200 active:scale-[0.98] transition-transform"
        >
          发送名片给当前居民
        </button>
        <button
          onClick={() => showToast('已复制分享链接')}
          className="w-full py-3 bg-white border border-slate-200 text-slate-600 rounded-2xl font-bold text-sm active:bg-slate-50 transition-colors"
        >
          复制链接分享
        </button>
      </div>

      {toast && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-slate-900/90 text-white text-xs font-bold px-4 py-2.5 rounded-full z-50 shadow-lg whitespace-nowrap pointer-events-none">
          {toast}
        </div>
      )}
    </div>
  );
};

export default TeamCard;
