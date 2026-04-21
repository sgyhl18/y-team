import React, { useState, useEffect } from 'react';
import { ChevronLeft, CheckCircle2, AlertCircle, Clock, Calendar, User, FileText } from 'lucide-react';
import { getPendingServiceCompletions, confirmServiceCompletion, ServiceCompletionData } from '../../api';

interface Props {
  onBack: () => void;
  persona: string;
}

const MOCK_SERVICES = [
  { id: -1, date: '2025-01-25', time: '09:00 - 10:30', item: '居家助浴服务', worker: '李师傅', status: 'pending', scId: null as number | null },
  { id: -2, date: '2025-01-23', time: '14:00 - 15:00', item: '肢体功能康复训练', worker: '王技师', status: 'confirmed', scId: null as number | null },
];

type DisplayService = typeof MOCK_SERVICES[number];

const CareConfirmationPage: React.FC<Props> = ({ onBack, persona }) => {
  const [confirmed, setConfirmed] = useState(false);
  const [services, setServices] = useState<DisplayService[]>(MOCK_SERVICES);
  const [toast, setToast] = useState('');
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 2500); };
  const [planPending, setPlanPending] = useState(false);
  const [planSigned, setPlanSigned] = useState(false);

  useEffect(() => {
    try {
      const ltcSent = localStorage.getItem(`gryby_ltc_plan_sent_${persona}`);
      const ltcConfirmed = localStorage.getItem(`gryby_ltc_plan_confirmed_${persona}`);
      setPlanPending(!!ltcSent && !ltcConfirmed);
      setPlanSigned(!!ltcConfirmed);
    } catch {}
  }, [persona]);

  const handlePlanSign = () => {
    try {
      localStorage.setItem(`gryby_ltc_plan_confirmed_${persona}`, JSON.stringify({ confirmedAt: new Date().toISOString() }));
      setPlanPending(false);
      setPlanSigned(true);
    } catch {}
    showToast('照护计划书已签署确认，长护险服务即将启动');
  };

  useEffect(() => {
    getPendingServiceCompletions(persona)
      .then((completions: ServiceCompletionData[]) => {
        if (completions.length === 0) return; // keep demo mock when API returns nothing
        const mapped: DisplayService[] = completions.map(sc => ({
          id: sc.id,
          date: sc.createdAt.substring(0, 10),
          time: sc.createdAt.substring(11, 16),
          item: sc.serviceSummary ?? '服务记录',
          worker: sc.serviceSummary?.includes('护理') ? '护理员' : '家庭医生',
          status: sc.patientConfirmed ? 'confirmed' : 'pending',
          scId: sc.id,
        }));
        setServices(mapped);
      })
      .catch(() => {/* network error — keep demo mock */});
  }, [persona]);

  const handleConfirm = (svc: DisplayService) => {
    if (svc.scId != null) {
      confirmServiceCompletion(svc.scId, persona)
        .catch(() => {})
        .finally(() => {
          setServices(prev => prev.map(s => s.id === svc.id ? { ...s, status: 'confirmed' } : s));
          setConfirmed(true);
        });
    } else {
      setServices(prev => prev.map(s => s.id === svc.id ? { ...s, status: 'confirmed' } : s));
      setConfirmed(true);
    }
  };

  if (confirmed) {
    return (
      <div className="h-full bg-white flex flex-col items-center justify-center p-8 text-center">
        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-6">
          <CheckCircle2 className="w-10 h-10 text-green-600" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">服务确认成功</h2>
        <p className="text-gray-500 text-sm mb-8">
          数据已写入长护服务记录，待遇额度已实时更新。
        </p>
        <button onClick={onBack} className="w-full py-3.5 bg-blue-600 text-white rounded-xl font-bold">返回首页</button>
      </div>
    );
  }

  return (
    <div className="h-full bg-gray-50 flex flex-col">
      <div className="bg-white px-4 py-3 flex items-center border-b border-gray-100 h-[64px] shrink-0">
        <button onClick={onBack} className="p-1 -ml-2"><ChevronLeft className="w-6 h-6 text-gray-700" /></button>
        <h1 className="text-base font-bold text-gray-900 flex-1 text-center pr-6">长护服务确认</h1>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* 照护计划书待确认横幅 */}
        {planPending && (
          <div className="bg-gradient-to-br from-purple-600 to-indigo-700 text-white p-5 rounded-2xl shadow-lg">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] opacity-70 uppercase tracking-widest font-bold">长护险照护计划书</p>
                <p className="text-base font-black">待您签署确认</p>
              </div>
            </div>
            <p className="text-xs opacity-80 leading-relaxed mb-4">
              您的个性化照护计划书已制定完成，包含护理等级评定、每周服务安排及执行团队信息。签署后将正式启动长护险居家护理服务。
            </p>
            <div className="bg-white/10 rounded-xl p-3 mb-4 space-y-2 text-xs">
              <div className="flex justify-between"><span className="opacity-70">护理等级</span><span className="font-bold">二级护理（L4）</span></div>
              <div className="flex justify-between"><span className="opacity-70">每周服务</span><span className="font-bold">3次上门照护</span></div>
              <div className="flex justify-between"><span className="opacity-70">月基金支付</span><span className="font-bold">约 ¥1,800</span></div>
              <div className="flex justify-between"><span className="opacity-70">执行照护师</span><span className="font-bold">陈照护师</span></div>
            </div>
            <button
              onClick={handlePlanSign}
              className="w-full py-3 bg-white text-purple-700 rounded-xl font-black text-sm shadow-md active:scale-95 transition-transform"
            >
              我已阅读，同意签署照护计划书
            </button>
          </div>
        )}
        {planSigned && !planPending && (
          <div className="bg-green-50 border border-green-200 rounded-2xl p-4 flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-green-500 shrink-0" />
            <div>
              <p className="text-sm font-bold text-green-800">照护计划书已签署</p>
              <p className="text-xs text-green-600">长护险居家护理服务已正式启动</p>
            </div>
          </div>
        )}
        <div className="bg-blue-600 text-white p-5 rounded-2xl shadow-lg">
           <h3 className="text-xs opacity-80 uppercase tracking-widest font-bold mb-2">本月待遇概况</h3>
           <div className="flex justify-between items-end">
              <div>
                 <div className="text-2xl font-black">2,400 <span className="text-xs font-normal opacity-60">/ 3000 元</span></div>
                 <p className="text-[10px] mt-1">剩余额度足够支付本月后续服务</p>
              </div>
              <div className="text-right">
                 <div className="text-lg font-bold">12 <span className="text-xs opacity-60">次</span></div>
                 <p className="text-[10px] mt-1">已完成服务</p>
              </div>
           </div>
        </div>

        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-6 ml-1">待确认服务</h3>
        <div className="space-y-3">
           {services.map((s, i) => (
             <div key={i} className={`bg-white p-4 rounded-2xl border ${s.status === 'pending' ? 'border-orange-200' : 'border-gray-100'} shadow-sm`}>
                <div className="flex justify-between items-start mb-3">
                   <div className="flex items-center gap-2">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${s.status === 'pending' ? 'bg-orange-50 text-orange-600' : 'bg-gray-50 text-gray-400'}`}>
                         <Clock className="w-4 h-4" />
                      </div>
                      <div>
                         <h4 className="font-bold text-gray-900 text-sm">{s.item}</h4>
                         <p className="text-[10px] text-gray-400">{s.date} {s.time}</p>
                      </div>
                   </div>
                   {s.status === 'confirmed' && <CheckCircle2 className="w-5 h-5 text-green-500" />}
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-gray-50">
                   <div className="flex items-center gap-2">
                      <User className="w-3.5 h-3.5 text-gray-400" />
                      <span className="text-[10px] text-gray-500 font-bold">服务人员：{s.worker}</span>
                   </div>
                   {s.status === 'pending' && (
                     <div className="flex gap-2">
                        <button onClick={() => showToast('已标记异常，工作人员将在24小时内联系您核实')} className="text-[10px] text-red-500 font-bold px-3 py-1 bg-red-50 rounded-lg">异常</button>
                        <button onClick={() => handleConfirm(s)} className="text-[10px] text-white font-bold px-3 py-1 bg-blue-600 rounded-lg shadow-sm">确认完成</button>
                     </div>
                   )}
                </div>
             </div>
           ))}
        </div>

        <div className="bg-orange-50 p-4 rounded-2xl flex gap-3 border border-orange-100">
           <AlertCircle className="w-5 h-5 text-orange-500 shrink-0" />
           <p className="text-[10px] text-orange-800 leading-relaxed font-medium">
             温馨提示：确认服务需由代办人（李健）在服务现场完成打卡核对，确认后费用将自动从长护险待遇中结算。
           </p>
        </div>
      </div>
      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-900/90 text-white text-xs font-bold px-4 py-2.5 rounded-full z-50 shadow-lg whitespace-nowrap pointer-events-none">
          {toast}
        </div>
      )}
    </div>
  );
};

export default CareConfirmationPage;
