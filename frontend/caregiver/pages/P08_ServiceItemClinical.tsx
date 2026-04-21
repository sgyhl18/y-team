import React, { useEffect, useMemo, useState } from 'react';
import { PageId } from '../types';
import {
  AlertTriangle, CheckCircle2, Activity, Clock, Phone,
  FileText, User, Shield, ChevronRight, Eye, Lock, Sparkles,
  ThumbsUp, Send
} from 'lucide-react';
import { ActionExecution, completeExecution, parseSopSteps, VisitRecord } from '../api';
import { EmptyView, LoadingView } from '../../shared/StateViews';
import { resolveCaregiverAiExplain } from '../ai';

interface Props {
  orderId: number | null;
  itemId: number | null;
  visitDetail?: VisitRecord | null;
  visitExecutions?: ActionExecution[];
  refreshExecutions?: () => Promise<void> | void;
  onNavigate: (page: PageId, params?: any) => void;
}

interface ClinicalItem {
  id: number;
  name: string;
  category: string;
  requiredRole: string;
  duration: number;
  doctorOrderStatus: string;
  doctorOrder: { no: string; doctor: string; content: string };
}

const ServiceItemClinical: React.FC<Props> = ({
  orderId,
  itemId,
  visitDetail,
  visitExecutions = [],
  refreshExecutions,
  onNavigate,
}) => {
  const currentAction = useMemo(() => {
    return (visitDetail?.actions ?? []).find((item) => item.id === itemId)
      ?? (visitDetail?.actions ?? []).find((item) => item.category === '临床护理')
      ?? null;
  }, [itemId, visitDetail]);
  const currentExecution = useMemo(
    () => visitExecutions.find((item) => item.actionId === Number(currentAction?.id)),
    [currentAction, visitExecutions]
  );
  const [item, setItem] = useState<ClinicalItem | null>(null);
  const [glucValue, setGlucValue] = useState('');
  const [mealTiming, setMealTiming] = useState<'空腹' | '餐后2h' | '随机'>('空腹');
  const [abnormals, setAbnormals] = useState<string[]>([]);
  const [obsNote, setObsNote] = useState('');
  const [toast, setToast] = useState('');
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 2200); };

  useEffect(() => {
    if (!currentAction) {
      return;
    }
    const steps = parseSopSteps(currentAction.sopStepsJson);
    setItem({
      id: currentAction.id,
      name: currentAction.actionName,
      category: currentAction.category ?? '临床护理',
      requiredRole: currentAction.needOrder ? '护士' : '照护师',
      duration: currentAction.duration ?? 15,
      doctorOrderStatus: currentAction.needOrder ? '已具备' : '不需要',
      doctorOrder: {
        no: `AUTO-${currentAction.serviceCode ?? 'CLINICAL'}`,
        doctor: '张建国',
        content: steps[0] ?? '根据医嘱执行观察记录',
      },
    });
  }, [currentAction]);

  if (!item) {
    return visitDetail ? <EmptyView text="本次访问未配置临床护理项目" /> : <LoadingView />;
  }

  const aiExplain = resolveCaregiverAiExplain(visitDetail, item.id, item.category, currentAction?.structuredType);

  const toggleAbnormal = (tag: string) =>
    setAbnormals(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);

  return (
    <div className="min-h-full bg-slate-50 pb-8">

      {/* Role Warning Banner */}
      <div className="mx-4 mt-4 bg-amber-50 border border-amber-200 rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 bg-amber-100 rounded-xl flex items-center justify-center shrink-0">
            <Shield size={16} className="text-amber-600" />
          </div>
          <div className="flex-1">
            <p className="text-xs font-black text-amber-800 mb-0.5">权限提示：临床护理项目</p>
            <p className="text-[10px] text-amber-700 leading-relaxed">
              该项目需要<strong>执业护士</strong>执行（您的当前角色：照护师）。
              您可记录观察信息，但无法完成临床操作和结算。
            </p>
            <button className="mt-2 flex items-center gap-1.5 bg-blue-600 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg">
              <Phone size={11} /> 呼叫协同护士·刘晓燕
            </button>
          </div>
        </div>
      </div>

      {/* Item Header */}
      <div className="mx-4 mt-3 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl p-4">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
            <Activity size={20} className="text-white" />
          </div>
          <div>
            <p className="text-white font-black text-base">{item.name}</p>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-[9px] bg-white/20 text-white px-2 py-0.5 rounded-full font-bold">{item.category}</span>
              <span className="text-[9px] bg-white/20 text-white px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                <Clock size={9} /> {item.duration}分钟
              </span>
              <span className="text-[9px] bg-amber-400/80 text-white px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                <Lock size={9} /> {item.requiredRole}专属
              </span>
            </div>
          </div>
        </div>
      </div>

      {aiExplain && (
        <div className="mx-4 mt-3 bg-indigo-50 border border-indigo-100 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center gap-1.5 mb-2">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <span className="text-[10px] font-black text-indigo-700 uppercase tracking-widest">AI说</span>
          </div>
          <p className="text-[11px] text-indigo-700 leading-relaxed">{aiExplain}</p>
        </div>
      )}

      {/* Doctor Order (read-only) */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">医嘱信息</p>
        <div className="flex items-center gap-2 mb-2">
          <CheckCircle2 size={14} className="text-emerald-500" />
          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">医嘱已具备</span>
        </div>
        <div className="space-y-1.5 text-[10px]">
          <div className="flex gap-2"><span className="text-slate-400 w-14 shrink-0">医嘱编号</span><span className="text-slate-700 font-bold">{item.doctorOrder.no}</span></div>
          <div className="flex gap-2"><span className="text-slate-400 w-14 shrink-0">开具医生</span><span className="text-slate-700 font-bold">{item.doctorOrder.doctor}</span></div>
          <div className="flex gap-2"><span className="text-slate-400 w-14 shrink-0">医嘱内容</span><span className="text-slate-700 leading-relaxed">{item.doctorOrder.content}</span></div>
        </div>
      </div>

      {/* Observation Record (caregiver CAN fill) */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">观察记录（照护师可填）</p>
          <span className="text-[9px] text-blue-600 bg-blue-50 px-2 py-0.5 rounded font-bold flex items-center gap-1"><Eye size={9} /> 仅观察记录</span>
        </div>

        {/* Blood glucose value */}
        <div className="mb-3">
          <p className="text-[10px] font-bold text-slate-600 mb-1.5">血糖值（观察记录）</p>
          <div className="flex items-center gap-2">
            <input
              type="number"
              value={glucValue}
              onChange={e => setGlucValue(e.target.value)}
              placeholder="如 6.8"
              className="w-28 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-blue-300 text-center"
            />
            <span className="text-xs text-slate-500 font-bold">mmol/L</span>
          </div>
        </div>

        {/* Meal timing */}
        <div className="mb-3">
          <p className="text-[10px] font-bold text-slate-600 mb-1.5">测量时机</p>
          <div className="flex gap-2">
            {(['空腹', '餐后2h', '随机'] as const).map(t => (
              <button
                key={t}
                onClick={() => setMealTiming(t)}
                className={`px-3 py-1.5 rounded-xl text-[10px] font-bold border transition-colors ${
                  mealTiming === t ? 'bg-blue-600 text-white border-blue-600' : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Abnormal flags */}
        <div className="mb-3">
          <p className="text-[10px] font-bold text-slate-600 mb-1.5">观察标记</p>
          <div className="flex flex-wrap gap-1.5">
            {['血糖偏高', '血糖偏低', '有头晕症状', '有出汗', '无异常'].map(tag => (
              <button
                key={tag}
                onClick={() => toggleAbnormal(tag)}
                className={`text-[9px] font-bold px-2.5 py-1 rounded-full border transition-colors ${
                  abnormals.includes(tag)
                    ? 'bg-amber-50 text-amber-700 border-amber-300'
                    : 'bg-slate-50 text-slate-500 border-slate-200'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        {/* Notes */}
        <textarea
          value={obsNote}
          onChange={e => setObsNote(e.target.value)}
          rows={2}
          placeholder="观察备注（选填）..."
          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-[10px] text-slate-700 focus:outline-none focus:border-blue-300 resize-none"
        />

        <div className="mt-2 p-2.5 bg-blue-50 rounded-xl border border-blue-100">
          <p className="text-[9px] text-blue-600 leading-relaxed">
            此记录仅为护理观察，不作为临床处置记录。需护士刘晓燕审核确认后方可计入履约证据。
          </p>
        </div>
      </div>

      {/* Locked clinical steps */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4 opacity-50">
        <div className="flex items-center gap-2 mb-3">
          <Lock size={13} className="text-slate-400" />
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">临床操作步骤（护士执行）</p>
        </div>
        {['血糖仪校准与试纸检查', '75%酒精消毒采血部位', '采血并读取血糖值', '记录结果与签名'].map((step, i) => (
          <div key={i} className="flex items-center gap-3 py-2 border-b border-slate-50 last:border-0">
            <div className="w-5 h-5 rounded-full border-2 border-slate-200 flex items-center justify-center shrink-0">
              <span className="text-[9px] text-slate-300 font-bold">{i + 1}</span>
            </div>
            <span className="text-[10px] text-slate-400">{step}</span>
            <Lock size={10} className="text-slate-300 ml-auto shrink-0" />
          </div>
        ))}
      </div>

      {/* Bottom actions */}
      <div className="mx-4 mt-4 space-y-2">
        <button
          onClick={() => showToast('已呼叫护士刘晓燕，预计5分钟内到达')}
          className="w-full py-3.5 bg-blue-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-blue-100 active:scale-[0.98] transition-transform flex items-center justify-center gap-2"
        >
          <Phone size={16} /> 联系护士刘晓燕
        </button>
        <button
          onClick={async () => {
            if (currentExecution && currentExecution.status === 'started') {
              await completeExecution(currentExecution.id, {
                structuredData: JSON.stringify({
                  type: 'clinicalNote',
                  payload: {
                    observation: obsNote,
                    skinCondition: abnormals.join('、'),
                    painLevel: null,
                    glucose: glucValue,
                    mealTiming,
                  },
                }),
                note: obsNote,
                durationSec: item.duration * 60,
              });
              await refreshExecutions?.();
            }
            showToast('观察记录已提交');
            setTimeout(() => onNavigate(PageId.SERVICE_CONTROL, { orderId }), 1000);
          }}
          className="w-full py-3 bg-white border border-slate-200 text-slate-700 rounded-2xl font-bold text-sm active:bg-slate-50 transition-colors flex items-center justify-center gap-2"
        >
          <Send size={14} /> 提交观察记录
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

export default ServiceItemClinical;
