import React, { useState, useEffect } from 'react';
import { ChevronLeft, UserPlus, Phone, MessageCircle, User, ArrowUpCircle, Clock } from 'lucide-react';
import { Page } from '../../types';
import { ensurePersonaSession, getPatientReferrals, ReferralData } from '../../api';
import { cityConfig } from '../../shared/city-configs';

interface Props {
  onBack: () => void;
  onNavigatePage: (page: Page) => void;
  persona: string;
}

const URGENCY_LABEL: Record<string, string> = { urgent: '紧急', normal: '普通', routine: '常规' };
const STATUS_STYLE: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-600',
  processing: 'bg-blue-50 text-blue-600',
  completed: 'bg-green-50 text-green-600',
};
const STATUS_LABEL: Record<string, string> = { pending: '处理中', processing: '接诊中', completed: '已完成' };

const SIGNED_PERSONAS = new Set(['li_main', 'li_father', 'li_mother', 'li_wife', 'li_child']);

const FamilyDoctorPage: React.FC<Props> = ({ onBack, onNavigatePage, persona }) => {
  const [signed, setSigned] = useState(SIGNED_PERSONAS.has(persona));
  const [referrals, setReferrals] = useState<ReferralData[]>([]);

  useEffect(() => {
    if (signed) {
      ensurePersonaSession(persona)
        .then(() => getPatientReferrals(persona))
        .then(setReferrals)
        .catch(() => {});
    }
  }, [signed, persona]);

  return (
    <div className="h-full bg-gray-50 flex flex-col">
      <div className="bg-white px-4 py-3 flex items-center border-b border-gray-100 sticky top-0 z-10">
        <button onClick={onBack} className="p-1 -ml-2">
          <ChevronLeft className="w-6 h-6 text-gray-700" />
        </button>
        <h1 className="text-base font-bold text-gray-900 flex-1 text-center pr-6">家庭医生服务</h1>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {!signed ? (
          <div className="w-full max-w-sm text-center mt-10 mx-auto">
             <div className="w-24 h-24 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-6">
                <UserPlus className="w-12 h-12 text-blue-500" />
             </div>
             <h2 className="text-xl font-bold text-gray-900 mb-3">您尚未签约家庭医生</h2>
             <p className="text-gray-500 text-sm mb-10 leading-relaxed">
               签约后可享日常随访、用药指导和健康咨询。<br/>
               纳入医共体健康管理，就医更便捷。
             </p>
             <button
               onClick={() => setSigned(true)}
               className="w-full py-3.5 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-200 active:scale-[0.98] transition-transform"
             >
               去签约
             </button>
             <p className="text-xs text-gray-400 mt-4">将跳转至湘医保/居民健康卡签约页面</p>
          </div>
        ) : (
          <div className="w-full space-y-4">
             <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div className="flex items-center gap-4 mb-6">
                   <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center border-2 border-white shadow-sm">
                      <User className="w-8 h-8 text-blue-600" />
                   </div>
                   <div>
                      <h2 className="text-lg font-bold text-gray-900">张医生团队</h2>
                      <p className="text-sm text-gray-500 mt-1">{cityConfig.communityHealthCenter}</p>
                      <p className="text-xs text-gray-400 mt-0.5">家庭医生 · 已签约</p>
                   </div>
                </div>

                {/* P-18 修复:芹芹原意"视频和电话联系删除,显示家医电话"
                    - 删除原"电话联系"按钮(无真实号码数据,硬编码 0731-12345 误导用户)
                    - 保留单一"进入对话"入口(可在对话内向家医索取电话)
                    - TODO(D 类后续):接 doctor_profiles.phone 字段后,可改为显示真实号码 + 直接拨号 */}
                <button
                  onClick={() => onNavigatePage('chat')}
                  className="w-full flex flex-col items-center justify-center p-4 bg-green-50 rounded-xl border border-green-100 active:bg-green-100 transition-colors"
                >
                  <MessageCircle className="w-8 h-8 text-green-600 mb-2" />
                  <span className="text-sm font-bold text-green-800">进入对话</span>
                </button>
                <p className="text-[10px] text-gray-400 text-center mt-3">
                  如需电话沟通,请在对话中向家医索取联系方式
                </p>
             </div>

             {/* Referral status section */}
             {referrals.length > 0 && (
               <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
                 <div className="flex items-center gap-2 mb-4">
                   <ArrowUpCircle className="w-4 h-4 text-purple-600" />
                   <h3 className="text-sm font-bold text-gray-900">转诊动态</h3>
                 </div>
                 <div className="space-y-3">
                   {referrals.map(ref => (
                     <div key={ref.id} className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                       <div className="flex items-center justify-between mb-1.5">
                         <span className="text-xs font-bold text-gray-800">
                           {ref.targetName ?? '待分配'} · {ref.targetRole ?? ref.mode}
                         </span>
                         <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${STATUS_STYLE[ref.status] ?? 'bg-gray-100 text-gray-500'}`}>
                           {STATUS_LABEL[ref.status] ?? ref.status}
                         </span>
                       </div>
                       <div className="flex items-center gap-3 text-[10px] text-gray-400">
                         <span className="flex items-center gap-1">
                           <Clock className="w-3 h-3" />
                           {ref.createdAt.substring(0, 10)}
                         </span>
                         <span>紧急度：{URGENCY_LABEL[ref.urgency] ?? ref.urgency}</span>
                       </div>
                     </div>
                   ))}
                 </div>
               </div>
             )}

             <div className="bg-red-50 p-4 rounded-xl border border-red-100 text-center">
                <p className="text-xs text-red-600 font-medium">
                  如出现胸痛、呼吸困难等急症，请立即拨打120或前往急诊。
                </p>
             </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FamilyDoctorPage;
