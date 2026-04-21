import React, { useState } from 'react';
import { ChevronLeft, FileText, CreditCard, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { PersonaKey } from '../../types';
import { personas } from '../Header';
import { submitWorkOrder } from '../../api';

interface Props {
  onBack: () => void;
  persona: PersonaKey;
}

const PAY_OPTIONS = [
  { id: 'personal_account', label: '医保个账支付', sub: '余额充足', color: 'bg-blue-50', icon: 'text-blue-600', defaultChecked: true },
  { id: 'pooled',           label: '医保统筹结算', sub: '符合慢病特门报销条件', color: 'bg-green-50', icon: 'text-green-600' },
  { id: 'self',             label: '自费结算',     sub: '支持微信/支付宝', color: 'bg-gray-100', icon: 'text-gray-600' },
];

const OnlineRxPage: React.FC<Props> = ({ onBack, persona }) => {
  const [payMode, setPayMode]     = useState('personal_account');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone]           = useState(false);
  const [error, setError]         = useState('');
  const [toast, setToast]         = useState('');
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 2500); };

  const patient = personas[persona];

  const handlePay = async () => {
    setSubmitting(true);
    setError('');
    try {
      await submitWorkOrder(persona, {
        type: 'prescription',
        title: `线上续方申请 · ${patient.name} · 慢病复诊 · ${payMode === 'personal_account' ? '个账支付' : payMode === 'pooled' ? '统筹结算' : '自费'}`,
      });
      setDone(true);
    } catch {
      setError('提交失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <div className="h-full bg-white flex flex-col items-center justify-center p-8 text-center">
        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-6">
          <CheckCircle2 className="w-10 h-10 text-green-600" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">问诊申请已提交</h2>
        <p className="text-gray-500 text-sm mb-1">家庭医生将在今日工作时间内审阅并开具处方</p>
        <p className="text-gray-400 text-xs mb-8">处方开具后将通过消息通知您</p>
        <button onClick={onBack} className="w-full py-3.5 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-100">
          返回
        </button>
      </div>
    );
  }

  return (
    <div className="h-full bg-gray-50 flex flex-col">
      <div className="bg-white px-4 py-3 flex items-center border-b border-gray-100 sticky top-0 z-10">
        <button onClick={onBack} className="p-1 -ml-2">
          <ChevronLeft className="w-6 h-6 text-gray-700" />
        </button>
        <h1 className="text-base font-bold text-gray-900 flex-1 text-center pr-6">线上开方</h1>
      </div>

      <div className="bg-yellow-50 px-4 py-2 flex items-center gap-2">
        <AlertCircle className="w-4 h-4 text-yellow-600" />
        <span className="text-xs text-yellow-700">医生将根据您的情况评估并开具处方，必要时建议线下就诊。</span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Patient Card */}
        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
          <div className="flex justify-between items-center mb-3">
            <h3 className="font-bold text-gray-800 text-sm">就诊人信息</h3>
            <span className="text-xs bg-blue-50 text-blue-600 px-2 py-1 rounded font-bold">慢病复诊</span>
          </div>
          <div className="flex items-center gap-3">
            <img src={patient.avatar} alt="avatar" className="w-10 h-10 rounded-full object-cover" />
            <div>
              <span className="text-sm font-bold text-gray-900">{patient.name}</span>
              <p className="text-[10px] text-gray-400 mt-0.5">{patient.insurance} · {patient.age}</p>
            </div>
          </div>
        </div>

        {/* Payment Methods */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-4 py-3 bg-gray-50 border-b border-gray-100">
            <h3 className="font-bold text-gray-800 text-sm">选择支付方式</h3>
          </div>
          <div className="divide-y divide-gray-50">
            {PAY_OPTIONS.map(opt => (
              <label key={opt.id} className="flex items-center justify-between p-4 cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 ${opt.color} rounded-lg flex items-center justify-center`}>
                    <CreditCard className={`w-5 h-5 ${opt.icon}`} />
                  </div>
                  <div>
                    <div className="font-bold text-gray-900 text-sm">{opt.label}</div>
                    <div className="text-xs text-gray-500">{opt.sub}</div>
                  </div>
                </div>
                <input
                  type="radio"
                  name="pay"
                  value={opt.id}
                  checked={payMode === opt.id}
                  onChange={() => setPayMode(opt.id)}
                  className="w-5 h-5 text-blue-600"
                />
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="bg-white border-t border-gray-100 p-4 safe-area-pb">
        <div className="flex justify-between items-center mb-3">
          <span className="text-sm font-bold text-gray-500">预估诊查费</span>
          <span className="text-xl font-bold text-red-600">¥ 12.00</span>
        </div>
        {error && <p className="text-xs text-red-500 font-bold text-center mb-2">{error}</p>}
        <button
          onClick={handlePay}
          disabled={submitting}
          className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold active:scale-[0.98] transition-transform shadow-lg shadow-blue-100 disabled:opacity-60 flex items-center justify-center gap-2"
        >
          {submitting ? <><Loader2 className="w-4 h-4 animate-spin" /> 提交中…</> : '立即支付并问诊'}
        </button>
        <div className="flex justify-center gap-6 mt-4 text-xs text-gray-500">
          <button onClick={() => showToast('暂无问诊记录')} className="flex items-center gap-1 active:opacity-60"><FileText className="w-3 h-3" /> 问诊记录</button>
          <button onClick={() => showToast('暂无处方记录')} className="flex items-center gap-1 active:opacity-60"><FileText className="w-3 h-3" /> 处方记录</button>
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

export default OnlineRxPage;
