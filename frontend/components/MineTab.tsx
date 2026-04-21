
import React, { useState, useEffect } from 'react';
import { User, Users, Shield, CreditCard, Gift, Settings, ChevronRight, Bell, ShieldCheck, Share2, ClipboardList, Heart, CheckCircle2, ArrowRight, Loader2, QrCode, UserCircle2 } from 'lucide-react';
import { PersonaKey, Page } from '../types';
import { personas } from './Header';
import { getMyPolicies, PolicyProductItem } from '../api';
import { cityConfig } from '../shared/city-configs';

interface MineTabProps {
  persona: PersonaKey;
  onSwitchPersona: (key: PersonaKey) => void;
  onNavigatePage: (page: Page) => void;
  onNavigatePolicyDetail?: (productCode: string) => void;
}

const MineTab: React.FC<MineTabProps> = ({ persona, onSwitchPersona, onNavigatePage, onNavigatePolicyDetail }) => {
  const [toast, setToast] = useState('');
  const [policies, setPolicies] = useState<PolicyProductItem[]>([]);
  const [policiesLoading, setPoliciesLoading] = useState(true);
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 2500); };

  useEffect(() => {
    setPoliciesLoading(true);
    getMyPolicies(persona)
      .then(setPolicies)
      .catch(() => setPolicies([]))
      .finally(() => setPoliciesLoading(false));
  }, [persona]);

  const currentPersona = personas[persona];
  const liMain = personas.li_main;
  const isDelegated = persona !== 'li_main';

  const heldCommercial = policies.filter(p => p.held);
  const hasRecommended = policies.some(p => !p.held);

  return (
    <div className="pb-24 bg-gray-50 min-h-full">
      {/* 身份英雄卡 — 靛蓝渐变 + 3 键操作条 */}
      <div className="px-4 pt-4 pb-3">
        <div className="relative overflow-hidden rounded-3xl p-5 text-white bg-gradient-to-br from-indigo-600 via-indigo-500 to-indigo-400 shadow-[0_12px_28px_rgba(79,70,229,0.28)]">
          {/* 装饰圆 */}
          <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-white/15 blur-2xl pointer-events-none"></div>
          <div className="absolute right-10 -bottom-8 w-24 h-24 rounded-full bg-amber-300/25 blur-2xl pointer-events-none"></div>

          <div className="relative flex items-center gap-3.5">
            <div className="w-[68px] h-[68px] rounded-2xl bg-white/20 border-2 border-white/40 overflow-hidden shrink-0 shadow-[0_8px_20px_rgba(0,0,0,0.15)]">
              <img src={currentPersona.avatar} alt={currentPersona.name} className="w-full h-full object-cover" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xl font-bold truncate">{currentPersona.name}</span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/20">
                  {persona === 'li_main' ? '主账户' : `${currentPersona.role}`}
                </span>
              </div>
              <div className="text-[11.5px] opacity-85 mt-0.5 truncate">
                {currentPersona.age} · {currentPersona.insurance} · ID {persona.replace(/_/g, '').slice(0, 2).toUpperCase()}****{String(persona.length * 37).slice(-3)}
              </div>
              <div className="text-[10.5px] opacity-75 mt-1 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-200" />
                {isDelegated ? `由李健代办 · ${currentPersona.status}` : `当前身份 · ${currentPersona.status}`}
              </div>
            </div>
          </div>

          {/* 3 键操作条 */}
          <div className="relative mt-4 grid grid-cols-3 rounded-2xl overflow-hidden bg-white/10 border border-white/15">
            {([
              ['专属码', QrCode, () => showToast('专属码弹窗功能开发中')],
              ['健康名片', Share2, () => onNavigatePage('share-card')],
              ['编辑资料', UserCircle2, () => showToast('资料编辑功能开发中')],
            ] as const).map(([label, Icn, onClick], i) => (
              <button
                key={label}
                onClick={onClick}
                className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium active:bg-white/10 transition-colors ${i < 2 ? 'border-r border-white/15' : ''}`}
              >
                <Icn className="w-4 h-4" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 家庭健康共享 —— 圆形 chip + 光圈 */}
      <div className="px-4 pb-3">
        <div className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)]">
          <div className="flex justify-between items-start mb-3">
            <div>
              <div className="text-[13.5px] font-semibold text-gray-900 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-indigo-600" />
                家庭健康共享
              </div>
              <div className="text-[11px] text-gray-500 mt-0.5">
                当前以 <b className="text-indigo-600">{currentPersona.role} · {currentPersona.name}</b> 的身份查看
              </div>
            </div>
            <button
              onClick={() => onNavigatePage('family-manage')}
              className="text-[11px] text-indigo-600 font-medium flex items-center gap-0.5 shrink-0 active:opacity-70"
            >
              管理 <ChevronRight className="w-3 h-3" />
            </button>
          </div>

          <div className="flex gap-2.5 overflow-x-auto no-scrollbar -mx-1 px-1 pb-1">
            {(Object.entries(personas) as [PersonaKey, any][]).map(([key, data]) => {
              const on = key === persona;
              return (
                <button
                  key={key}
                  onClick={() => onSwitchPersona(key)}
                  className="flex flex-col items-center gap-1.5 shrink-0 min-w-[52px] active:scale-95 transition-transform"
                >
                  <div className={`w-[52px] h-[52px] rounded-full overflow-hidden transition-all ${on ? 'ring-2 ring-indigo-500 ring-offset-2 ring-offset-white' : 'opacity-80'}`}>
                    <img src={data.avatar} alt={data.name} className="w-full h-full object-cover bg-gray-100" />
                  </div>
                  <span className={`text-[11px] leading-none ${on ? 'text-indigo-600 font-semibold' : 'text-gray-600 font-normal'}`}>
                    {data.name}
                  </span>
                  <span className="text-[9px] leading-none text-gray-400 -mt-1">{data.role}</span>
                </button>
              );
            })}
            {/* 添加家人 */}
            <button
              onClick={() => onNavigatePage('family-manage')}
              className="flex flex-col items-center gap-1.5 shrink-0 min-w-[52px]"
            >
              <div className="w-[52px] h-[52px] rounded-full border-[1.5px] border-dashed border-gray-300 flex items-center justify-center text-gray-400">
                <span className="text-lg leading-none">+</span>
              </div>
              <span className="text-[11px] text-gray-400 leading-none">添加</span>
            </button>
          </div>
        </div>
      </div>

      {/* 我的保障 — 2 格 grid：左 基本医保（每人必有） + 右 商业保险（动态） */}
      <div className="px-4 pb-3">
        <div className="bg-white rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] overflow-hidden">
          <div className="px-4 py-3 flex items-center justify-between border-b border-gray-50">
            <div className="flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-indigo-600" />
              <h3 className="text-[13.5px] font-semibold text-gray-900">
                我的保障
                {persona !== 'li_main' && (
                  <span className="ml-1.5 text-[10px] font-normal text-gray-400">({currentPersona.name})</span>
                )}
              </h3>
            </div>
            <button
              onClick={() => onNavigatePage('product-recommendation')}
              className="text-[11px] text-indigo-600 font-medium flex items-center gap-0.5 active:opacity-70"
            >
              全部 <ChevronRight className="w-3 h-3" />
            </button>
          </div>

          <div className="px-4 py-3">
            {policiesLoading ? (
              <div className="flex justify-center items-center py-4">
                <Loader2 className="w-4 h-4 animate-spin text-gray-300" />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {/* 左：基本医保 — 每个 persona 都有，从 personas[key].insurance 取 */}
                <div className="rounded-xl p-3 bg-gradient-to-br from-blue-50 to-blue-100 border border-blue-200">
                  <div className="text-[10.5px] font-medium text-blue-700">基本医保</div>
                  <div className="text-[16px] font-bold text-blue-900 tabular-nums mt-0.5 leading-none">已参保</div>
                  <div className="text-[10px] text-indigo-500 mt-1.5">{currentPersona.insurance} · 参保中</div>
                </div>

                {/* 右：商业保险 — 根据 policies (held:true) 判断 */}
                {heldCommercial.length > 0 ? (
                  <button
                    onClick={() => onNavigatePage('product-recommendation')}
                    className="rounded-xl p-3 bg-gradient-to-br from-emerald-50 to-emerald-100 border border-emerald-200 text-left active:opacity-80 transition-opacity"
                  >
                    <div className="text-[10.5px] font-medium text-emerald-700">商业保险</div>
                    <div className="text-[16px] font-bold text-emerald-900 tabular-nums mt-0.5 leading-none">保障中</div>
                    <div className="text-[10px] text-emerald-600 mt-1.5 truncate">
                      {heldCommercial.length === 1 ? heldCommercial[0].productName : `${heldCommercial.length} 份商保`}
                    </div>
                  </button>
                ) : (
                  <button
                    onClick={() => onNavigatePage('product-recommendation')}
                    className="rounded-xl p-3 bg-gray-50 border border-dashed border-gray-200 text-left active:bg-gray-100 transition-colors"
                  >
                    <div className="text-[10.5px] font-medium text-gray-500">商业保险</div>
                    <div className="text-[16px] font-bold text-gray-400 tabular-nums mt-0.5 leading-none">暂无</div>
                    <div className="text-[10px] text-indigo-600 mt-1.5">
                      {hasRecommended ? '+ 查看推荐' : '+ 录入保单'}
                    </div>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 医保服务 */}
      <div className="px-4 pb-3">
        <div className="text-[11.5px] text-gray-500 font-medium px-1 pb-2">医保服务</div>
        <div className="bg-white rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] overflow-hidden">
          {([
            { icon: ClipboardList, label: '门慢特待遇申请', sub: '提升慢性病就诊报销比例', page: 'chronic-benefit' as Page, tag: null },
            { icon: Heart,         label: '长护险申请 · 详情', sub: '居家护理 · 日间照料待遇', page: 'ltc-apply' as Page, tag: '新' },
            { icon: Share2,        label: '分享健康名片', sub: '分享 HGI 综合评分卡片', page: 'share-card' as Page, tag: null },
          ]).map((item, i, arr) => (
            <button
              key={item.label}
              onClick={() => onNavigatePage(item.page)}
              className={`w-full flex items-center gap-3 px-4 py-3.5 active:bg-gray-50 transition-colors ${i < arr.length - 1 ? 'border-b border-gray-50' : ''}`}
            >
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <item.icon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0 text-left">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13.5px] font-medium text-gray-900">{item.label}</span>
                  {item.tag && (
                    <span className="text-[9.5px] font-semibold px-1.5 py-[1px] rounded bg-rose-50 text-rose-600">{item.tag}</span>
                  )}
                </div>
                <div className="text-[11px] text-gray-500 mt-0.5">{item.sub}</div>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
            </button>
          ))}
        </div>
      </div>

      {/* 授权与隐私 (李健账号) */}
      <div className="px-4 pb-3">
        <div className="text-[11.5px] text-gray-500 font-medium px-1 pb-2">授权与隐私 · {liMain.name}账号</div>
        <div className="bg-white rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] overflow-hidden">
          <button
            onClick={() => showToast('个账家庭共济管理功能开发中')}
            className="w-full flex items-center gap-3 px-4 py-3.5 border-b border-gray-50 active:bg-gray-50 transition-colors"
          >
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <CreditCard className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0 text-left">
              <div className="text-[13.5px] font-medium text-gray-900">个账家庭共济绑定</div>
              <div className="text-[11px] text-gray-500 mt-0.5">已授权给：父母、配偶、子女</div>
            </div>
            <div className="flex items-center gap-1 text-[10.5px] text-gray-400 shrink-0">
              去管理 <ChevronRight className="w-4 h-4 text-gray-300" />
            </div>
          </button>
          <button
            onClick={() => showToast('代办授权中心功能开发中')}
            className="w-full flex items-center gap-3 px-4 py-3.5 active:bg-gray-50 transition-colors"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0 text-left">
              <div className="text-[13.5px] font-medium text-gray-900">家庭代办授权中心</div>
              <div className="text-[11px] text-gray-500 mt-0.5">包含：李长护长护险、王双控慢病等</div>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
          </button>
        </div>
      </div>

      {/* 其他 */}
      <div className="px-4 pb-4">
        <div className="bg-white rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_16px_rgba(15,23,42,0.04)] overflow-hidden">
          {([
            { icon: Gift,     label: '我的权益中心', badge: (persona === 'li_father' || persona === 'li_mother') ? '4项可用' : '3项可用', page: 'rights-center' as Page | null, toast: null },
            { icon: Bell,     label: '提醒与随访设置', badge: '已开启', page: null as Page | null, toast: '随访提醒设置功能开发中' },
            { icon: Settings, label: '通用设置与安全', badge: '', page: null as Page | null, toast: '设置功能开发中' },
          ]).map((item, i, arr) => (
            <button
              key={item.label}
              onClick={() => item.page ? onNavigatePage(item.page) : item.toast && showToast(item.toast)}
              className={`w-full flex items-center gap-3 px-4 py-3.5 active:bg-gray-50 transition-colors ${i < arr.length - 1 ? 'border-b border-gray-50' : ''}`}
            >
              <item.icon className="w-4 h-4 text-gray-400 shrink-0" />
              <span className="flex-1 text-left text-[13.5px] font-medium text-gray-700">{item.label}</span>
              {item.badge && (
                <span className="text-[9.5px] font-semibold px-2 py-[2px] rounded-full bg-rose-50 text-rose-600 shrink-0">{item.badge}</span>
              )}
              <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
            </button>
          ))}
        </div>
      </div>

      <p className="text-[10px] text-center text-gray-400 font-medium mt-2 tracking-wide">
        HGI HEALTH ARCHIVE v2.1 · {cityConfig.cityName}{cityConfig.sampleDistrict}专版
      </p>

      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-900/90 text-white text-xs font-medium px-4 py-2.5 rounded-full z-50 shadow-lg whitespace-nowrap pointer-events-none">
          {toast}
        </div>
      )}
    </div>
  );
};

export default MineTab;
