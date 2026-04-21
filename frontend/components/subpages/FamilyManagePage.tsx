import React, { useEffect, useState } from 'react';
import { ArrowLeft, UserPlus, Check, X, ChevronRight, ShieldCheck, QrCode, Gift, Bell, Heart, Users, Zap, Star, Phone, AlertCircle } from 'lucide-react';
import { PersonaKey } from '../../types';
import { personas } from '../Header';
import { getEmergencyContacts, EmergencyContact } from '../../api';

interface FamilyManagePageProps {
  onBack: () => void;
  persona: PersonaKey;
  onSwitchPersona: (key: PersonaKey) => void;
}

const RELATIONS: Record<PersonaKey, { relation: string; phone: string; authorized: boolean; ltcLinked: boolean }> = {
  li_main:   { relation: '本人（账号所有者）', phone: '138-0013-8000', authorized: true, ltcLinked: false },
  li_father: { relation: '父亲', phone: '---（代录入）', authorized: true, ltcLinked: true },
  li_mother: { relation: '母亲', phone: '137-XXXX-XXXX', authorized: true, ltcLinked: false },
  li_wife:   { relation: '配偶', phone: '139-XXXX-XXXX', authorized: false, ltcLinked: false },
  li_child:  { relation: '子女', phone: '（未成年）', authorized: true, ltcLinked: false },
};

// Relation-specific invite benefits
const INVITE_BENEFITS: Record<string, { icon: string; unlocks: string[]; color: string; borderColor: string }> = {
  配偶: {
    icon: '👫',
    unlocks: ['解锁家庭账单对比（双人支出横向对比）', '双人步数 PK 榜 · 互相激励运动', '家庭 HGI 综合分纳入评估'],
    color: 'bg-pink-50',
    borderColor: 'border-pink-100',
  },
  子女: {
    icon: '👦',
    unlocks: ['开启儿童发育专项评估', '解锁少儿学平险推荐方案', '校园体检结果同步到家庭档案'],
    color: 'bg-sky-50',
    borderColor: 'border-sky-100',
  },
  父母: {
    icon: '👴👵',
    unlocks: ['开启亲属代办功能（替父母预约挂号）', '父母血压/血糖异常时推送到你', '长护险申请与照护确认直接在此管理'],
    color: 'bg-amber-50',
    borderColor: 'border-amber-100',
  },
  兄弟姐妹: {
    icon: '🤝',
    unlocks: ['共享家庭健康档案视图', '家庭 HGI 综合分纳入评估'],
    color: 'bg-indigo-50',
    borderColor: 'border-indigo-100',
  },
  其他: {
    icon: '👥',
    unlocks: ['共享家庭健康档案视图'],
    color: 'bg-gray-50',
    borderColor: 'border-gray-100',
  },
};

const FamilyManagePage: React.FC<FamilyManagePageProps> = ({ onBack, persona, onSwitchPersona }) => {
  const [showInvite, setShowInvite] = useState(false);
  const [invitePhone, setInvitePhone] = useState('');
  const [inviteRelation, setInviteRelation] = useState('父母');
  const [inviteSent, setInviteSent] = useState(false);
  const [toast, setToast] = useState('');
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 2500); };
  // C-05: 紧急联系人数据(按 priority 排序)
  const [emergencyContacts, setEmergencyContacts] = useState<EmergencyContact[]>([]);

  useEffect(() => {
    getEmergencyContacts(persona)
      .then(cs => setEmergencyContacts([...cs].sort((a, b) => a.priority - b.priority)))
      .catch(() => setEmergencyContacts([]));
  }, [persona]);

  const authorizedCount = Object.values(RELATIONS).filter(r => r.authorized).length;
  const totalCount = Object.keys(RELATIONS).length;

  const handleInvite = () => {
    if (!invitePhone || invitePhone.length < 11) return;
    setInviteSent(true);
    setTimeout(() => {
      setShowInvite(false);
      setInviteSent(false);
      setInvitePhone('');
      showToast('邀请已发送，对方接受后将出现在成员列表');
    }, 2000);
  };

  const currentBenefits = INVITE_BENEFITS[inviteRelation] ?? INVITE_BENEFITS['其他'];

  return (
    <div className="min-h-full bg-gray-50 flex flex-col">
      <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
        <button onClick={onBack} className="p-1 -ml-1 text-gray-500"><ArrowLeft className="w-5 h-5" /></button>
        <h1 className="font-bold text-gray-900 text-base">家庭成员管理</h1>
        <button
          onClick={() => setShowInvite(true)}
          className="ml-auto flex items-center gap-1 bg-indigo-600 text-white px-3 py-1.5 rounded-xl text-xs font-bold shadow-sm active:scale-95"
        >
          <UserPlus className="w-3.5 h-3.5" /> 邀请成员
        </button>
      </div>

      <div className="flex-1 px-4 py-5 space-y-4 pb-24">

        {/* C-05: 紧急联系人(emergency_contacts,1-3 个,按 priority 排序) */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500" />
              <p className="text-sm font-black text-gray-900">紧急联系人</p>
            </div>
            <span className="text-[10px] text-gray-400">按 priority 顺序拨打</span>
          </div>

          {emergencyContacts.length === 0 ? (
            <div className="bg-red-50 border border-red-100 rounded-xl p-3">
              <p className="text-[11px] text-red-700 font-bold">尚未设置紧急联系人</p>
              <p className="text-[10px] text-red-500 mt-0.5">为保证紧急场景服务连续性,至少需要 1 位</p>
              <button
                onClick={() => showToast('请在设置中添加紧急联系人')}
                className="mt-2 px-3 py-1 bg-red-600 text-white text-[10px] font-bold rounded-lg active:bg-red-700"
              >
                立即添加
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {emergencyContacts.map((c, idx) => {
                const priorityColor =
                  c.priority === 1 ? 'bg-red-100 text-red-700 border-red-200' :
                  c.priority === 2 ? 'bg-amber-100 text-amber-700 border-amber-200' :
                  'bg-slate-100 text-slate-600 border-slate-200';
                return (
                  <div key={idx} className="flex items-center gap-3 bg-gray-50 rounded-xl p-3">
                    <span className={`shrink-0 w-6 h-6 rounded-full text-[10px] font-black flex items-center justify-center border ${priorityColor}`}>
                      {c.priority}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-black text-gray-900">{c.name}</p>
                      <p className="text-[10px] text-gray-500">{c.relation} · {c.phone}</p>
                    </div>
                    <a
                      href={`tel:${c.phone.replace(/-/g, '')}`}
                      className="shrink-0 w-8 h-8 bg-emerald-500 text-white rounded-lg flex items-center justify-center active:bg-emerald-600"
                    >
                      <Phone className="w-3.5 h-3.5" />
                    </a>
                  </div>
                );
              })}
              {emergencyContacts.length < 3 && (
                <button
                  onClick={() => showToast('紧急联系人可添加至 3 位,当前 ' + emergencyContacts.length)}
                  className="w-full py-2 bg-slate-50 border border-dashed border-slate-200 rounded-xl text-[10px] text-slate-400 font-bold active:bg-slate-100"
                >
                  + 添加联系人(最多 3 位)
                </button>
              )}
            </div>
          )}
        </div>

        {/* Invite incentive banner */}
        <div className="bg-gradient-to-br from-indigo-600 to-blue-600 text-white rounded-2xl p-4 shadow-md relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-12 -mt-12 blur-xl" />
          <div className="relative z-10">
            <div className="flex items-center gap-2 mb-2">
              <Users className="w-4 h-4 text-white/80" />
              <p className="text-sm font-black">家庭越完整，档案越准确</p>
            </div>
            <p className="text-[11px] text-white/70 leading-relaxed mb-3">
              家庭成员全部加入后，可解锁家庭HGI综合评分、父母健康预警推送和家庭版权益中心
            </p>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex -space-x-1.5">
                  {['👴', '👵', '👩', '👦', '👧'].slice(0, authorizedCount).map((e, i) => (
                    <div key={i} className="w-7 h-7 bg-white/20 border-2 border-white/30 rounded-full flex items-center justify-center text-sm">{e}</div>
                  ))}
                </div>
                <span className="text-xs font-bold text-white/80">{authorizedCount}/{totalCount} 已加入</span>
              </div>
              <button
                onClick={() => setShowInvite(true)}
                className="flex items-center gap-1 bg-white/20 border border-white/30 px-3 py-1.5 rounded-xl text-xs font-bold active:bg-white/30"
              >
                邀请 <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* li_wife pending invite prompt */}
        {!RELATIONS.li_wife.authorized && (
          <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 flex items-start gap-3">
            <Bell className="w-5 h-5 text-orange-500 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-bold text-orange-900">配偶尚未接受邀请</p>
              <p className="text-[11px] text-orange-700 mt-0.5 leading-relaxed">
                邀请配偶后可解锁家庭账单双人对比、步数PK榜，家庭HGI综合评分也会更准确
              </p>
            </div>
            <button
              onClick={() => { setInviteRelation('配偶'); setShowInvite(true); }}
              className="shrink-0 text-[10px] font-bold text-orange-600 bg-orange-100 px-2.5 py-1.5 rounded-xl"
            >
              催一催
            </button>
          </div>
        )}

        {/* Member list */}
        <div className="space-y-2">
          {(Object.entries(personas) as [PersonaKey, any][]).map(([key, data]) => {
            const rel = RELATIONS[key];
            const isMe = key === 'li_main';
            return (
              <div key={key} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-4 flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-gray-100 overflow-hidden shrink-0">
                    <img src={data.avatar} alt={data.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-bold text-gray-900">{data.name}</p>
                      {isMe && <span className="text-[9px] bg-indigo-100 text-indigo-600 px-1.5 py-0.5 rounded-full font-bold">主账号</span>}
                      {rel.ltcLinked && <span className="text-[9px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded-full font-bold">长护</span>}
                    </div>
                    <p className="text-[10px] text-gray-400 mt-0.5">{rel.relation} · {rel.phone}</p>
                    <div className="flex items-center gap-1 mt-1">
                      {rel.authorized ? (
                        <span className="flex items-center gap-0.5 text-[9px] text-emerald-600 font-bold">
                          <ShieldCheck className="w-3 h-3" /> 已授权代办
                        </span>
                      ) : (
                        <span className="flex items-center gap-0.5 text-[9px] text-orange-500 font-bold">
                          ⏳ 待接受邀请
                        </span>
                      )}
                    </div>
                  </div>
                  {!isMe && (
                    <button
                      onClick={() => { onSwitchPersona(key); onBack(); }}
                      className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1.5 rounded-xl shrink-0"
                    >
                      切换视角
                    </button>
                  )}
                </div>

                {/* What this member unlocks */}
                {!isMe && rel.authorized && (
                  <div className="px-4 pb-3 flex gap-2 flex-wrap border-t border-gray-50 pt-2.5">
                    {['查看档案', '预约挂号', rel.ltcLinked ? '代办长护' : '用药提醒'].map((perm, i) => (
                      <span key={i} className="text-[9px] bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">{perm}</span>
                    ))}
                    <button onClick={() => showToast('权限管理功能开发中')} className="text-[9px] text-indigo-600 font-bold ml-auto flex items-center gap-0.5">
                      管理权限 <ChevronRight className="w-2.5 h-2.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* QR invite */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-3">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-indigo-500" />
            <p className="text-sm font-bold text-gray-800">二维码邀请</p>
            <span className="text-[9px] text-gray-400 ml-auto">微信扫码即可加入</span>
          </div>
          <div className="bg-gradient-to-br from-indigo-50 to-blue-50 rounded-xl h-36 flex items-center justify-center border border-indigo-100">
            <div className="text-center">
              <div className="w-20 h-20 bg-white rounded-xl mx-auto mb-2 flex items-center justify-center shadow-sm border border-indigo-100">
                <QrCode className="w-12 h-12 text-indigo-400" />
              </div>
              <p className="text-[10px] text-indigo-500 font-bold">李健的家庭健康共享圈</p>
            </div>
          </div>
          <p className="text-[10px] text-gray-400 text-center">将此二维码发送给家人，扫码后自动关联您的家庭档案</p>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-900/90 text-white text-xs font-bold px-4 py-2.5 rounded-full z-50 shadow-lg whitespace-nowrap pointer-events-none">
          {toast}
        </div>
      )}

      {/* Invite modal — with relation-specific benefits */}
      {showInvite && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center">
          <div className="bg-white w-full max-w-md rounded-t-[32px] overflow-hidden">
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 bg-gray-200 rounded-full" />
            </div>

            <div className="px-6 pb-8 space-y-4 overflow-y-auto max-h-[90vh]">
              <div className="flex items-center justify-between py-2">
                <h3 className="text-base font-black text-gray-900">邀请家庭成员</h3>
                <button onClick={() => setShowInvite(false)}>
                  <X className="w-5 h-5 text-gray-400" />
                </button>
              </div>

              {inviteSent ? (
                <div className="flex flex-col items-center gap-3 py-6">
                  <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center">
                    <Check className="w-8 h-8 text-emerald-500" />
                  </div>
                  <p className="font-black text-gray-900">邀请已发送！</p>
                  <p className="text-xs text-gray-400 text-center leading-relaxed">对方接受邀请后将自动出现在<br />您的家庭成员列表中</p>
                </div>
              ) : (
                <>
                  {/* Relation selector first */}
                  <div>
                    <label className="text-[11px] font-black text-gray-500 mb-2 block uppercase tracking-wider">选择关系</label>
                    <div className="flex gap-2 flex-wrap">
                      {['父母', '配偶', '子女', '兄弟姐妹', '其他'].map(r => (
                        <button
                          key={r}
                          onClick={() => setInviteRelation(r)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                            inviteRelation === r
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                              : 'bg-gray-50 text-gray-500 border-gray-100'
                          }`}
                        >
                          {INVITE_BENEFITS[r]?.icon ?? '👥'} {r}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Dynamic benefit preview */}
                  <div className={`${currentBenefits.color} ${currentBenefits.borderColor} border rounded-2xl p-4 space-y-2`}>
                    <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest flex items-center gap-1.5">
                      <Gift className="w-3 h-3" />
                      邀请{inviteRelation}后，您将解锁
                    </p>
                    {currentBenefits.unlocks.map((benefit, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <Star className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                        <p className="text-[11px] text-gray-700 font-medium leading-snug">{benefit}</p>
                      </div>
                    ))}
                  </div>

                  {/* Phone input */}
                  <div>
                    <label className="text-[11px] font-black text-gray-500 mb-2 block uppercase tracking-wider">手机号</label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={invitePhone}
                      onChange={e => setInvitePhone(e.target.value)}
                      placeholder="输入对方手机号"
                      className="w-full border border-gray-200 rounded-xl px-4 py-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 font-medium"
                    />
                  </div>

                  <button
                    onClick={handleInvite}
                    disabled={invitePhone.length < 11}
                    className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black text-sm shadow-lg shadow-indigo-100 active:scale-95 transition-transform disabled:opacity-50"
                  >
                    发送邀请
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FamilyManagePage;
