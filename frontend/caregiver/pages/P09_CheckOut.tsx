import React, { useState } from 'react';
import { PageId } from '../types';
import {
  CheckCircle2, Clock, PenLine, MessageSquare, User, ChevronRight,
  Smartphone, Fingerprint, MapPin
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ActionExecution, completeVisit, parseEvidence, parseStructuredData, VisitRecord } from '../api';

interface Props {
  orderId: number | null;
  visitDetail?: VisitRecord | null;
  visitExecutions?: ActionExecution[];
  onNavigate: (page: PageId, params?: any) => void;
}

const COMPLETED_ITEMS = [
  { name: '翻身拍背', duration: '20分钟', startTime: '09:05', endTime: '09:25', evidence: 3 },
  { name: '进食照护', duration: '32分钟', startTime: '09:28', endTime: '10:00', evidence: 2 },
  { name: '口腔清洁', duration: '16分钟', startTime: '10:05', endTime: '10:21', evidence: 2 },
];

type SignMethod = 'handwrite' | 'otp';
type CheckOutState = 'form' | 'signed' | 'success';

const CheckOut: React.FC<Props> = ({ orderId, visitDetail, visitExecutions = [], onNavigate }) => {
  const [signMethod, setSignMethod] = useState<SignMethod>('handwrite');
  const [signerName, setSignerName] = useState('');
  const [signerRelation, setSignerRelation] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [hasSigned, setHasSigned] = useState(false);
  const [checkOutState, setCheckOutState] = useState<CheckOutState>('form');
  const [toast, setToast] = useState('');
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 2200); };

  const completedItems = visitExecutions.filter((item) => item.status === 'completed').map((item) => ({
    name: item.actionName,
    structuredType: item.structuredType,
    duration: `${Math.max(1, Math.round((item.actualDurationSec ?? 0) / 60))}分钟`,
    startTime: item.startedAt ? new Date(item.startedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : '--:--',
    endTime: item.completedAt ? new Date(item.completedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : '--:--',
    evidence: parseEvidence(item.evidenceJson).length,
    data: parseStructuredData(item.structuredData),
  }));
  const displayItems = completedItems.length > 0 ? completedItems : COMPLETED_ITEMS.map((item) => ({ ...item, structuredType: null, data: null }));
  const totalDurationSec = visitExecutions
    .filter((item) => item.status === 'completed')
    .reduce((sum, item) => sum + (item.actualDurationSec ?? 0), 0);
  const totalEvidence = visitExecutions
    .filter((item) => item.status === 'completed')
    .reduce((sum, item) => sum + parseEvidence(item.evidenceJson).length, 0);

  const startOtpCountdown = () => {
    setOtpSent(true);
    setOtpCountdown(60);
    const timer = setInterval(() => {
      setOtpCountdown(prev => {
        if (prev <= 1) { clearInterval(timer); return 0; }
        return prev - 1;
      });
    }, 1000);
    showToast('验证码已发送至 138****8888');
  };

  const handleConfirmSign = () => {
    if (!signerName || !signerRelation) { showToast('请填写签收人信息'); return; }
    if (signMethod === 'handwrite' && !hasSigned) { showToast('请完成手写签名'); return; }
    if (signMethod === 'otp' && otpCode.length < 6) { showToast('请输入6位验证码'); return; }
    setCheckOutState('signed');
    const summary = {
      signerName,
      signerRelation,
      signMethod,
      completedItems: displayItems,
      totalEvidence,
      totalDurationSec,
    };
    const finalize = async () => {
      if (orderId) {
        await completeVisit(orderId, JSON.stringify(summary), '照护师签退完成');
      }
      setTimeout(() => {
        setCheckOutState('success');
        setTimeout(() => onNavigate(PageId.ORDER_COMPLETE, { orderId }), 1500);
      }, 1000);
    };
    void finalize();
  };

  const RELATIONS = ['本人', '儿子', '女儿', '配偶', '其他家属'];

  return (
    <div className="min-h-full bg-slate-50 pb-4">

      {checkOutState === 'success' && (
        <div className="fixed inset-0 bg-emerald-600 z-50 flex flex-col items-center justify-center">
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', bounce: 0.4 }}
            className="w-24 h-24 bg-white rounded-full flex items-center justify-center mb-6">
            <CheckCircle2 size={48} className="text-emerald-600" />
          </motion.div>
          <h2 className="text-2xl font-black text-white mb-2">签收完成！</h2>
          <p className="text-white/70 text-sm">正在跳转服务完成报告…</p>
        </div>
      )}

      {/* Service summary card */}
      <div className="mx-4 mt-4 bg-gradient-to-br from-emerald-600 to-teal-700 rounded-3xl p-5">
        <p className="text-white/70 text-[10px] font-bold uppercase tracking-widest mb-2">服务摘要</p>
        <h2 className="text-white text-lg font-black mb-1">服务即将完成</h2>
        <div className="flex items-center gap-2 mb-4">
          <span className="text-white/80 text-xs">{visitDetail?.patientName ?? '王奶奶'} · {new Date().toLocaleDateString('zh-CN')}</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-white/10 rounded-xl py-2 text-center">
              <div className="text-white font-black text-base">{displayItems.length}/{displayItems.length}</div>
            <div className="text-white/60 text-[9px] mt-0.5">项目完成</div>
          </div>
          <div className="bg-white/10 rounded-xl py-2 text-center">
              <div className="text-white font-black text-base">{Math.max(1, Math.round(totalDurationSec / 60))}m</div>
            <div className="text-white/60 text-[9px] mt-0.5">服务时长</div>
          </div>
          <div className="bg-white/10 rounded-xl py-2 text-center">
              <div className="text-white font-black text-base">{totalEvidence || 0}份</div>
            <div className="text-white/60 text-[9px] mt-0.5">证据材料</div>
          </div>
        </div>
      </div>

      {/* Completed items */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">项目完成清单</p>
        <div className="space-y-2">
          {displayItems.map((item, i) => (
            <div key={i} className="flex items-center gap-3">
              <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
              <div className="flex-1">
                <span className="text-xs font-bold text-slate-800">{item.name}</span>
                <div className="text-[9px] text-slate-400 flex items-center gap-2 mt-0.5">
                  <Clock size={9} /> {item.startTime}–{item.endTime} · {item.duration}
                  <span className="text-emerald-600">📷 {item.evidence}张</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sign method */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">签收方式</p>
        <div className="grid grid-cols-2 gap-2 mb-4">
          {([
            { key: 'handwrite', icon: PenLine, label: '手写签名', sublabel: '推荐' },
            { key: 'otp', icon: Smartphone, label: '短信验证码', sublabel: '家属不在场' },
          ] as const).map(({ key, icon: Icon, label, sublabel }) => (
            <button
              key={key}
              onClick={() => setSignMethod(key)}
              className={`p-3 rounded-xl border-2 text-left transition-all ${
                signMethod === key ? 'border-emerald-500 bg-emerald-50' : 'border-slate-100 bg-slate-50'
              }`}
            >
              <Icon size={18} className={signMethod === key ? 'text-emerald-600' : 'text-slate-400'} />
              <p className={`text-[10px] font-black mt-1 ${signMethod === key ? 'text-emerald-700' : 'text-slate-600'}`}>{label}</p>
              <p className="text-[9px] text-slate-400">{sublabel}</p>
            </button>
          ))}
        </div>

        {/* Signer info */}
        <div className="space-y-2 mb-3">
          <div>
            <label className="text-[10px] font-bold text-slate-600 block mb-1">签收人姓名</label>
            <input
              value={signerName}
              onChange={e => setSignerName(e.target.value)}
              placeholder="如：王小明"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-300"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-600 block mb-1">与客户关系</label>
            <div className="flex flex-wrap gap-1.5">
              {RELATIONS.map(r => (
                <button key={r} onClick={() => setSignerRelation(r)}
                  className={`text-[9px] font-bold px-2.5 py-1 rounded-full border transition-colors ${
                    signerRelation === r ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}>
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Handwrite sign area */}
        <AnimatePresence>
          {signMethod === 'handwrite' && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
              <p className="text-[10px] font-bold text-slate-600 mb-1.5">手写签名</p>
              <button
                onClick={() => setHasSigned(true)}
                className={`w-full h-28 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center transition-all ${
                  hasSigned ? 'border-emerald-300 bg-emerald-50' : 'border-slate-300 bg-slate-50'
                }`}
              >
                {hasSigned ? (
                  <>
                    <CheckCircle2 size={24} className="text-emerald-500 mb-1" />
                    <span className="text-[10px] text-emerald-600 font-bold">签名已确认</span>
                    <span className="text-[9px] text-slate-400 font-medium mt-0.5" style={{ fontFamily: 'cursive' }}>王小明</span>
                  </>
                ) : (
                  <>
                    <PenLine size={24} className="text-slate-400 mb-1" />
                    <span className="text-[10px] text-slate-400">点击模拟手写签名</span>
                  </>
                )}
              </button>
            </motion.div>
          )}

          {signMethod === 'otp' && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
              <p className="text-[10px] font-bold text-slate-600 mb-1.5">短信验证码</p>
              <p className="text-[9px] text-slate-400 mb-2">发送至家属手机 138****8888</p>
              <div className="flex gap-2 mb-2">
                <input
                  value={otpCode}
                  onChange={e => setOtpCode(e.target.value.slice(0, 6))}
                  placeholder="请输入6位验证码"
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-300 tracking-widest"
                />
                <button
                  onClick={startOtpCountdown}
                  disabled={otpCountdown > 0}
                  className={`px-3 py-2 rounded-xl text-[10px] font-bold whitespace-nowrap ${
                    otpCountdown > 0 ? 'bg-slate-100 text-slate-400' : 'bg-emerald-600 text-white'
                  }`}
                >
                  {otpCountdown > 0 ? `${otpCountdown}s` : '发送'}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Confirm button */}
      <div className="mx-4 mt-4">
        <button
          onClick={handleConfirmSign}
          disabled={checkOutState !== 'form'}
          className="w-full py-3.5 bg-emerald-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-emerald-100 active:scale-[0.98] transition-transform disabled:bg-slate-300 disabled:shadow-none"
        >
          {checkOutState === 'signed' ? '签收确认中...' : '确认签收 · 完成服务'}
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

export default CheckOut;
