import React, { useState } from 'react';
import { PageId } from '../types';
import {
  CheckCircle2, Clock, Shield, TrendingUp, FileText,
  ChevronRight, Star, Upload, Sparkles, AlertTriangle,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { CAREGIVER_SERVICE_PREFILL, CAREGIVER_ORDER_CLIENT_MAP, ServicePrefill } from '../../shared/aiPersonaConfig';
import { ActionExecution, parseEvidence, VisitRecord } from '../api';

// ─── Props ────────────────────────────────────────────────────────────────────

interface Props {
  orderId: number | null;
  visitDetail?: VisitRecord | null;
  visitExecutions?: ActionExecution[];
  onNavigate: (page: PageId, params?: any) => void;
}

const COMPLETED_ITEMS = [
  { name: '翻身拍背', duration: '20分钟', evidence: 3 },
  { name: '进食照护', duration: '32分钟', evidence: 2 },
  { name: '口腔清洁', duration: '16分钟', evidence: 2 },
];

const OrderComplete: React.FC<Props> = ({ orderId, visitDetail, visitExecutions = [], onNavigate }) => {
  const clientId = visitDetail?.patientKey ?? CAREGIVER_ORDER_CLIENT_MAP[String(orderId ?? '')] ?? 'c1';
  const prefill = CAREGIVER_SERVICE_PREFILL[clientId] ?? CAREGIVER_SERVICE_PREFILL.c1;
  const completedItems = visitExecutions.filter((item) => item.status === 'completed').map((item) => ({
    name: item.actionName,
    duration: `${Math.max(1, Math.round((item.actualDurationSec ?? 0) / 60))}分钟`,
    evidence: parseEvidence(item.evidenceJson).length,
  }));
  const displayItems = completedItems.length > 0 ? completedItems : COMPLETED_ITEMS;
  const totalEvidence = visitExecutions
    .filter((item) => item.status === 'completed')
    .reduce((sum, item) => sum + parseEvidence(item.evidenceJson).length, 0);
  const totalDurationSec = visitExecutions
    .filter((item) => item.status === 'completed')
    .reduce((sum, item) => sum + (item.actualDurationSec ?? 0), 0);

  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState('');
  const [serviceNote, setServiceNote] = useState('');
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 2500); };

  const handleAiPrefill = () => {
    setServiceNote(prefill.summary);
    showToast('AI 摘要已填入');
  };

  const handleSubmit = () => {
    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      setSubmitted(true);
      showToast('已提交，等待质控审核');
    }, 1500);
  };

  return (
    <div className="min-h-full bg-slate-50 pb-8">

      {/* Hero success card */}
      <div className="mx-4 mt-4 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-3xl p-6 relative overflow-hidden">
        <div className="absolute -top-6 -right-6 w-28 h-28 bg-white/10 rounded-full blur-2xl" />
        <div className="relative z-10">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', bounce: 0.4, delay: 0.1 }}
            className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mb-4 border-2 border-white/30"
          >
            <CheckCircle2 size={32} className="text-white" />
          </motion.div>
          <h2 className="text-white text-2xl font-black mb-1">服务已完成！</h2>
          <p className="text-white/70 text-xs mb-4">{visitDetail?.patientName ?? prefill.clientName} · {new Date().toLocaleDateString('zh-CN')} 09:00–10:21</p>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: '服务时长', value: `${Math.max(1, Math.round(totalDurationSec / 60))}m` },
              { label: '完成项目', value: `${displayItems.length}/${displayItems.length}` },
              { label: '证据材料', value: `${totalEvidence}份` },
            ].map(({ label, value }) => (
              <div key={label} className="bg-white/10 rounded-xl py-2 text-center">
                <div className="text-white font-black text-sm">{value}</div>
                <div className="text-white/60 text-[9px] mt-0.5">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Completed items */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">已完成项目</p>
        <div className="space-y-2.5">
          {displayItems.map((item, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="w-6 h-6 bg-emerald-50 rounded-full flex items-center justify-center shrink-0">
                <CheckCircle2 size={14} className="text-emerald-500" />
              </div>
              <div className="flex-1">
                <span className="text-xs font-bold text-slate-800">{item.name}</span>
              </div>
              <div className="flex items-center gap-2 text-[9px] text-slate-400">
                <span className="flex items-center gap-1"><Clock size={9} />{item.duration}</span>
                <span className="text-emerald-600 font-bold">📷{item.evidence}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 pt-3 border-t border-slate-50 flex items-center gap-2">
          <Star size={13} className="text-amber-400 fill-amber-400" />
          <span className="text-[10px] text-slate-500">全部完成，履约率 100%</span>
        </div>
      </div>

      {/* Evidence & risk check */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">证据与风控状态</p>
        <div className="space-y-2">
          {[
            { label: '证据完整度', value: '3/3 完整', ok: true, icon: FileText },
            { label: '签收状态', value: '家属已签收 ✓', ok: true, icon: CheckCircle2 },
            { label: '风控自检', value: '自动审核通过', ok: true, icon: Shield },
          ].map(({ label, value, ok, icon: Icon }) => (
            <div key={label} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Icon size={13} className={ok ? 'text-emerald-500' : 'text-amber-500'} />
                <span className="text-xs text-slate-600">{label}</span>
              </div>
              <span className={`text-[10px] font-bold ${ok ? 'text-emerald-600' : 'text-amber-600'}`}>{value}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 h-2 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full w-full" />
        </div>
      </div>

      {/* Earnings estimate */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border-l-4 border-l-emerald-500 border border-slate-100 shadow-sm p-4">
        <div className="flex items-center justify-between mb-2">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">本次预估收益</p>
          <TrendingUp size={14} className="text-emerald-500" />
        </div>
        <div className="flex items-end gap-2 mb-3">
          <span className="text-2xl font-black text-slate-900">¥120</span>
          <span className="text-[10px] text-amber-500 font-bold mb-1 bg-amber-50 px-2 py-0.5 rounded-full">待结算</span>
        </div>
        <div className="space-y-1.5 text-[10px]">
          {[
            { label: '长护险服务费', value: '¥80' },
            { label: '随访工分收益', value: '¥40' },
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between">
              <span className="text-slate-500">{label}</span>
              <span className="font-bold text-slate-700">{value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* AI Prefill Summary Section */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">服务备注</p>
          <button
            onClick={handleAiPrefill}
            className="flex items-center gap-1.5 bg-indigo-50 text-indigo-600 border border-indigo-200 rounded-xl px-4 py-2 text-xs font-bold active:scale-[0.97] transition-transform"
          >
            <Sparkles className="w-3 h-3" />
            AI 预填摘要
          </button>
        </div>

        {/* AI highlights */}
        <div className="mb-3">
          <p className="text-[9px] text-gray-400 mb-1.5">AI 服务记录要点</p>
          <div className="space-y-1.5">
            {prefill.highlights.map((item, i) => (
              <div key={i} className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-px" />
                <span className="text-[10px] text-slate-600">{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Service note textarea */}
        <textarea
          value={serviceNote}
          onChange={e => setServiceNote(e.target.value)}
          placeholder="填写服务备注（可点击 AI 预填摘要自动填入）"
          rows={4}
          className="w-full text-xs text-slate-700 placeholder-slate-300 border border-slate-100 rounded-xl p-3 resize-none focus:outline-none focus:border-indigo-300 focus:ring-1 focus:ring-indigo-100 transition-colors bg-slate-50"
        />
      </div>

      {/* Follow-up banner */}
      {prefill.followUpNeeded && (
        <div className="mx-4 mt-3 bg-amber-50 border border-amber-200 rounded-xl p-3">
          <div className="flex items-center gap-1.5 mb-1">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="text-xs font-black text-amber-700">建议跟进</span>
          </div>
          <p className="text-[10px] text-amber-700">{prefill.followUpReason}</p>
          <p className="text-[10px] text-amber-500 mt-1">已自动通知家医，1周内安排随访</p>
        </div>
      )}

      {/* Action buttons */}
      <div className="mx-4 mt-4 space-y-2.5">
        {!submitted ? (
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-emerald-200 active:scale-[0.98] transition-transform disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {submitting ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <><Upload size={16} /> 提交履约记录</>
            )}
          </button>
        ) : (
          <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-center">
            <CheckCircle2 size={20} className="text-emerald-500 mx-auto mb-1" />
            <p className="text-xs font-bold text-emerald-700">已提交，等待质控审核</p>
          </div>
        )}
        <button
          onClick={() => onNavigate(PageId.TODAY)}
          className="w-full py-3 bg-white border border-slate-200 text-slate-600 rounded-2xl font-bold text-sm active:bg-slate-50 transition-colors"
        >
          返回今日服务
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

export default OrderComplete;
