import React, { useState, useEffect } from 'react';
import {
  ArrowLeft, CheckCircle2, Circle, Camera, AlertTriangle,
  Star, ChevronDown, Info, Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { PageId } from '../types';
import { ActionExecution, completeExecution, parseSopSteps, skipExecution, VisitRecord } from '../api';
import { EmptyView, LoadingView } from '../../shared/StateViews';
import { resolveCaregiverAiExplain } from '../ai';

// ─── Props ────────────────────────────────────────────────────────────────────

interface P07Props {
  orderId: number | null;
  itemId: number | null;
  visitDetail?: VisitRecord | null;
  visitExecutions?: ActionExecution[];
  refreshExecutions?: () => Promise<void> | void;
  onNavigate: (page: PageId, params?: Record<string, unknown>) => void;
}

interface LifeItem {
  id: number;
  name: string;
  serviceCode?: string;
  category: string;
  requiredRole: string;
  duration: number;
  billTo: string;
  doctorOrderStatus: string;
  consentStatus: string;
  sopSteps: string[];
  status: string;
  keyStepIndex: number;
  structuredType: string;
}

type LifeStructuredType = 'feedingCare' | 'oralCare' | 'turningCare' | 'genericLifeCare';

function inferLifeStructuredType(item: Pick<LifeItem, 'structuredType' | 'name' | 'category' | 'serviceCode'>): LifeStructuredType {
  const structured = item.structuredType || '';
  const name = item.name || '';
  const serviceCode = item.serviceCode || '';
  if (serviceCode === 'S004') return 'feedingCare';
  if (serviceCode === 'S005') return 'oralCare';
  if (serviceCode === 'S006') return 'turningCare';
  if (structured === 'feedingCare' || /进食/.test(name)) return 'feedingCare';
  if (structured === 'oralCare' || /口腔/.test(name)) return 'oralCare';
  if (structured === 'turningCare' || /翻身|拍背/.test(name)) return 'turningCare';
  return 'genericLifeCare';
}

// ─── Component ────────────────────────────────────────────────────────────────

const P07_ServiceItemLife: React.FC<P07Props> = ({
  orderId,
  itemId,
  visitDetail,
  visitExecutions = [],
  refreshExecutions,
  onNavigate,
}) => {
  const [order, setOrder] = useState<{ id: number; clientName: string; items: LifeItem[] } | null>(null);
  const [item, setItem] = useState<LifeItem | null>(null);

  // ── State ─────────────────────────────────────────────────────────────────
  const [sopChecked, setSopChecked] = useState<boolean[]>([]);
  const [processNote, setProcessNote] = useState('');
  const [abnormalFlags, setAbnormalFlags] = useState<string[]>([]);
  const [photos, setPhotos] = useState(0);

  // Feeding-specific
  const [intakePercent, setIntakePercent] = useState(60);
  const [feedingPosition, setFeedingPosition] = useState<string>('半坐位');
  const [aspirationObs, setAspirationObs] = useState<string[]>(['无异常']);

  // Oral care specific
  const [oralCondition, setOralCondition] = useState<string[]>([]);
  const [turningPosition, setTurningPosition] = useState<'左侧卧' | '右侧卧' | '平卧'>('左侧卧');
  const [skinObservation, setSkinObservation] = useState<string[]>(['无异常']);
  const [serviceTolerance, setServiceTolerance] = useState<'良好' | '一般' | '较差'>('良好');
  const [clientResponse, setClientResponse] = useState<string[]>([]);

  // Modals
  const [showKeyStepWarn, setShowKeyStepWarn] = useState(false);
  const [showMarkNotDone, setShowMarkNotDone] = useState(false);


  useEffect(() => {
    if (!visitDetail) {
      return;
    }
    const apiItems = (visitDetail.actions ?? []).map((action) => ({
      id: action.id,
      name: action.actionName,
      serviceCode: action.serviceCode,
      category: action.category ?? '生活照护',
      requiredRole: '照护师',
      duration: action.duration ?? 20,
      billTo: action.payer === 'WC' ? '工伤基金' : '基金',
      doctorOrderStatus: action.needOrder ? '已开具' : '不需要',
      consentStatus: action.needConsent ? '已签署' : '不需要',
      sopSteps: parseSopSteps(action.sopStepsJson),
      status: 'NOT_STARTED',
      keyStepIndex: 1,
      structuredType: action.structuredType ?? '',
    }));
    if (apiItems.length === 0) return;
    const nextOrder = {
      id: visitDetail.id,
      clientName: visitDetail.patientName ?? visitDetail.patientKey,
      items: apiItems,
    };
    const nextItem = nextOrder.items.find((it) => it.id === itemId)
      ?? nextOrder.items[0];
    setOrder(nextOrder);
    setItem(nextItem);
  }, [itemId, visitDetail]);

  useEffect(() => {
    if (!item) return;
    setSopChecked(new Array(item.sopSteps.length).fill(false));
  }, [item]);

  if (!order || !item) {
    return visitDetail ? <EmptyView text="本次访问未配置服务项目" /> : <LoadingView />;
  }

  const lifeType = inferLifeStructuredType(item);
  const aiExplain = resolveCaregiverAiExplain(visitDetail, item.id, item.category, item.structuredType);

  const toggleSop = (idx: number) => {
    setSopChecked(prev => {
      const next = [...prev];
      next[idx] = !next[idx];
      return next;
    });
  };

  const toggleAbnormal = (flag: string) => {
    setAbnormalFlags(prev =>
      prev.includes(flag) ? prev.filter(f => f !== flag) : [...prev, flag]
    );
  };

  const toggleAspirationObs = (obs: string) => {
    if (obs === '无异常') {
      setAspirationObs(['无异常']);
      return;
    }
    setAspirationObs(prev => {
      const filtered = prev.filter(o => o !== '无异常');
      if (filtered.includes(obs)) return filtered.filter(o => o !== obs);
      return [...filtered, obs];
    });
  };

  const toggleSkinObservation = (flag: string) => {
    if (flag === '无异常') {
      setSkinObservation(['无异常']);
      return;
    }
    setSkinObservation((prev) => {
      const filtered = prev.filter((entry) => entry !== '无异常');
      if (filtered.includes(flag)) return filtered.filter((entry) => entry !== flag);
      return [...filtered, flag];
    });
  };

  const submitCompletion = async () => {
    const execution = visitExecutions.find((entry) => entry.actionId === item.id);
    if (!execution || execution.status === 'completed') {
      onNavigate(PageId.SERVICE_CONTROL, { orderId: orderId ?? order.id });
      return;
    }
    await completeExecution(execution.id, {
          structuredData: JSON.stringify({
            type: 'lifeCare',
            payload: {
              structuredType: lifeType,
              completed: true,
              notes: processNote,
              photos,
              abnormalFlags,
              intakePercent,
              feedingPosition,
              aspirationObs,
              oralCondition,
              turningPosition,
              skinObservation,
              serviceTolerance,
              clientResponse,
            },
          }),
      evidenceJson: JSON.stringify(
        Array.from({ length: photos }, (_, idx) => ({
          type: 'photo',
          url: '',
          label: `lifeCare-photo-${idx + 1}`,
          ts: new Date().toISOString(),
        }))
      ),
      note: processNote,
      durationSec: item.duration * 60,
    });
    await refreshExecutions?.();
    onNavigate(PageId.SERVICE_CONTROL, { orderId: orderId ?? order.id });
  };

  const handleComplete = () => {
    const keyStep = item.keyStepIndex;
    if (!sopChecked[keyStep]) {
      setShowKeyStepWarn(true);
      return;
    }
    void submitCompletion();
  };

  const checkedCount = sopChecked.filter(Boolean).length;

  return (
    <div className="min-h-full bg-slate-50 pb-8">

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="shrink-0 bg-gradient-to-br from-emerald-600 to-teal-700 px-4 pt-4 pb-5">
        {/* Back row */}
        <button
          onClick={() => onNavigate(PageId.SERVICE_CONTROL, { orderId: orderId ?? order.id })}
          className="flex items-center gap-1.5 text-white/80 text-sm font-semibold mb-4 active:opacity-70"
        >
          <ArrowLeft className="w-4 h-4" />
          返回控制台
        </button>

        {/* Item title */}
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="bg-white/20 text-white text-[10px] font-black px-2.5 py-0.5 rounded-full">
                {item.category}
              </span>
              <span className="text-white/70 text-[11px]">{item.duration}分钟</span>
              <span className="text-white/70 text-[11px]">·</span>
              <span className="text-white/70 text-[11px]">{item.requiredRole}</span>
            </div>
            <h1 className="text-xl font-black text-white">{item.name}</h1>
            <p className="text-white/60 text-xs mt-1">{order.clientName}</p>
          </div>

          {/* 详情计时已去掉，总体/分项计时保留在服务控制台 */}
        </div>
      </div>

      {/* ── SOP Steps ────────────────────────────────────────────────────── */}
      <div className="mx-4 mt-4 bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-4 pt-3.5 pb-2 flex items-center justify-between">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">执行步骤</span>
          <span className="text-[11px] font-bold text-emerald-600">{checkedCount}/{item.sopSteps.length} 已完成</span>
        </div>
        <div className="divide-y divide-slate-50">
          {item.sopSteps.map((step, idx) => {
            const checked = sopChecked[idx];
            const isKey = idx === item.keyStepIndex;
            return (
              <button
                key={idx}
                onClick={() => toggleSop(idx)}
                className="w-full flex items-start gap-3 px-4 py-3.5 text-left active:bg-slate-50 transition-colors"
              >
                {checked
                  ? <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                  : <Circle className="w-5 h-5 text-slate-200 shrink-0 mt-0.5" />
                }
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`text-sm font-medium ${
                      checked ? 'line-through text-slate-400' : 'text-slate-700'
                    }`}>
                      {idx + 1}. {step}
                    </span>
                    {isKey && (
                      <span className="shrink-0 flex items-center gap-1 bg-amber-50 text-amber-600 text-[9px] font-black px-1.5 py-0.5 rounded-full">
                        <Star className="w-2.5 h-2.5" />
                        关键步骤
                      </span>
                    )}
                  </div>
                  {isKey && !checked && (
                    <p className="text-[11px] text-amber-500 mt-0.5">此步骤为关键步骤，完成前必须勾选</p>
                  )}
                </div>
              </button>
            );
          })}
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

      {/* ── Structured Record ──────────────────────────────────────────────── */}
      {lifeType === 'feedingCare' && (
        <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="px-4 pt-3.5 pb-1">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">进食情况</span>
          </div>

          {/* Intake percent */}
          <div className="px-4 pb-3.5 pt-2">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-bold text-slate-700">进食量</span>
              <span className="text-lg font-black text-emerald-600">{intakePercent}%</span>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIntakePercent(p => Math.max(0, p - 10))}
                className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center text-slate-600 font-black text-lg active:scale-[0.92] transition-transform"
              >
                −
              </button>
              <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                  style={{ width: `${intakePercent}%` }}
                />
              </div>
              <button
                onClick={() => setIntakePercent(p => Math.min(100, p + 10))}
                className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center text-slate-600 font-black text-lg active:scale-[0.92] transition-transform"
              >
                +
              </button>
            </div>
          </div>

          {/* Feeding position */}
          <div className="px-4 pb-3.5">
            <p className="text-sm font-bold text-slate-700 mb-2">进食体位</p>
            <div className="flex gap-2">
              {['半坐位', '坐位', '侧卧位'].map(pos => (
                <button
                  key={pos}
                  onClick={() => setFeedingPosition(pos)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    feedingPosition === pos
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {pos}
                </button>
              ))}
            </div>
          </div>

          {/* Aspiration risk */}
          <div className="px-4 pb-3.5">
            <p className="text-sm font-bold text-slate-700 mb-2">误吸风险观察</p>
            <div className="flex flex-wrap gap-2">
              {['无异常', '呛咳', '拒食', '情绪激动'].map(obs => (
                <button
                  key={obs}
                  onClick={() => toggleAspirationObs(obs)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    aspirationObs.includes(obs)
                      ? obs === '无异常'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-amber-500 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {obs}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {lifeType === 'oralCare' && (
        <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="px-4 pt-3.5 pb-1">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">口腔清洁记录</span>
          </div>
          <div className="px-4 pb-3.5">
            <p className="text-sm font-bold text-slate-700 mb-2">口腔情况观察</p>
            <div className="flex flex-wrap gap-2">
              {['牙龈红肿', '口腔异味', '口腔溃疡', '口腔干燥', '无明显异常'].map((flag) => (
                <button
                  key={flag}
                  onClick={() => setOralCondition((prev) => prev.includes(flag) ? prev.filter((entry) => entry !== flag) : [...prev, flag])}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    oralCondition.includes(flag) ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {flag}
                </button>
              ))}
            </div>
          </div>
          <div className="px-4 pb-3.5">
            <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3">
              <p className="text-[11px] text-emerald-700 leading-relaxed">
                重点记录牙龈、舌苔、口腔黏膜情况，若发现出血、破损或异味明显，应在异常标记中补充说明。
              </p>
            </div>
          </div>
        </div>
      )}

      {lifeType === 'turningCare' && (
        <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="px-4 pt-3.5 pb-1">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">翻身拍背记录</span>
          </div>
          <div className="px-4 pb-3.5">
            <p className="text-sm font-bold text-slate-700 mb-2">翻身体位</p>
            <div className="flex gap-2">
              {(['左侧卧', '右侧卧', '平卧'] as const).map((position) => (
                <button
                  key={position}
                  onClick={() => setTurningPosition(position)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    turningPosition === position ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {position}
                </button>
              ))}
            </div>
          </div>
          <div className="px-4 pb-3.5">
            <p className="text-sm font-bold text-slate-700 mb-2">皮肤与受压部位观察</p>
            <div className="flex flex-wrap gap-2">
              {['无异常', '局部发红', '皮肤潮湿', '疼痛不适', '压疮风险'].map((flag) => (
                <button
                  key={flag}
                  onClick={() => toggleSkinObservation(flag)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    skinObservation.includes(flag)
                      ? flag === '无异常'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-amber-500 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {flag}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {lifeType === 'genericLifeCare' && (
        <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="px-4 pt-3.5 pb-1">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">服务执行记录</span>
          </div>
          <div className="px-4 pb-3.5">
            <p className="text-sm font-bold text-slate-700 mb-2">服务耐受情况</p>
            <div className="flex gap-2">
              {(['良好', '一般', '较差'] as const).map((level) => (
                <button
                  key={level}
                  onClick={() => setServiceTolerance(level)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    serviceTolerance === level ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
          <div className="px-4 pb-3.5">
            <p className="text-sm font-bold text-slate-700 mb-2">客户反应</p>
            <div className="flex flex-wrap gap-2">
              {['配合良好', '轻度抗拒', '需要家属协助', '需再次沟通'].map((flag) => (
                <button
                  key={flag}
                  onClick={() => setClientResponse((prev) => prev.includes(flag) ? prev.filter((entry) => entry !== flag) : [...prev, flag])}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    clientResponse.includes(flag) ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {flag}
                </button>
              ))}
            </div>
            <div className="mt-3 bg-slate-50 border border-slate-100 rounded-xl p-3">
              <p className="text-[11px] text-slate-600 leading-relaxed">
                当前服务项未配置专用记录模板，先按通用生活照护记录收口。后续应继续与管理端服务项目/SOP 配置对齐。
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Process Record ─────────────────────────────────────────────────── */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-4 pt-3.5 pb-3">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">过程记录</span>
        </div>

        {/* Textarea */}
        <div className="px-4 pb-3">
          <textarea
            value={processNote}
            onChange={e => setProcessNote(e.target.value.slice(0, 500))}
            placeholder="过程记录（选填，最多500字）"
            rows={3}
            className="w-full bg-slate-50 rounded-xl px-3 py-2.5 text-sm text-slate-700 placeholder:text-slate-300 border border-slate-100 focus:outline-none focus:border-emerald-300 resize-none"
          />
          <p className="text-[11px] text-slate-400 text-right mt-1">{processNote.length}/500</p>
        </div>

        {/* Photos */}
        <div className="px-4 pb-3">
          <p className="text-sm font-bold text-slate-700 mb-2">拍照记录</p>
          <div className="flex gap-2 flex-wrap">
            {Array.from({ length: photos }).map((_, i) => (
              <div
                key={i}
                className="w-16 h-16 bg-emerald-50 rounded-xl flex items-center justify-center border border-emerald-100 relative"
              >
                <Camera className="w-5 h-5 text-emerald-400" />
                <span className="absolute bottom-1 right-1 text-[9px] text-emerald-500 font-bold">#{i + 1}</span>
              </div>
            ))}
            <button
              onClick={() => setPhotos(p => p + 1)}
              className="w-16 h-16 bg-slate-100 rounded-xl flex flex-col items-center justify-center border-2 border-dashed border-slate-200 active:scale-[0.95] transition-transform"
            >
              <Camera className="w-5 h-5 text-slate-400" />
              <span className="text-[9px] text-slate-400 mt-0.5">拍照</span>
            </button>
          </div>
        </div>

        {/* Abnormal flags */}
        <div className="px-4 pb-4">
          <p className="text-sm font-bold text-slate-700 mb-2">异常标记</p>
          <div className="flex flex-wrap gap-2">
            {['皮肤破损', '情绪激惹', '拒绝配合', '体位不耐受'].map(flag => (
              <button
                key={flag}
                onClick={() => toggleAbnormal(flag)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                  abnormalFlags.includes(flag)
                    ? 'bg-red-500 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {flag}
              </button>
            ))}
          </div>
          {abnormalFlags.length > 0 && (
            <div className="mt-2 flex items-center gap-2 bg-red-50 rounded-xl px-3 py-2">
              <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0" />
              <p className="text-[11px] text-red-600 font-semibold">
                已标记异常情况，建议完成后上报
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ── Bottom Buttons ─────────────────────────────────────────────────── */}
      <div className="shrink-0 bg-white border-t border-slate-100 px-4 pb-4 pt-3 mt-4">
        <div className="flex gap-3">
          <button
            onClick={() => setShowMarkNotDone(true)}
            className="flex-1 py-3.5 bg-white border border-slate-200 text-red-500 rounded-2xl font-bold text-sm active:scale-[0.98] transition-transform"
          >
            标记未执行
          </button>
          <button
            onClick={handleComplete}
            className="flex-1 py-3.5 bg-emerald-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-emerald-100 active:scale-[0.98] transition-transform"
          >
            完成并返回
          </button>
        </div>
      </div>

      {/* ── Key Step Warning Modal ─────────────────────────────────────────── */}
      <AnimatePresence>
        {showKeyStepWarn && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 z-50 flex items-end justify-center"
            onClick={() => setShowKeyStepWarn(false)}
          >
            <motion.div
              initial={{ y: 100, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 100, opacity: 0 }}
              transition={{ type: 'spring', damping: 25 }}
              className="w-full max-w-sm bg-white rounded-t-3xl p-6"
              onClick={e => e.stopPropagation()}
            >
              <div className="w-10 h-10 bg-amber-50 rounded-full flex items-center justify-center mb-3 mx-auto">
                <AlertTriangle className="w-5 h-5 text-amber-500" />
              </div>
              <h3 className="text-base font-black text-slate-900 text-center mb-2">关键步骤未完成</h3>
              <p className="text-sm text-slate-500 text-center mb-5">
                「{item.sopSteps[item.keyStepIndex]}」是关键步骤，需要确认执行才能完成此项目。
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowKeyStepWarn(false)}
                  className="flex-1 py-3 bg-white border border-slate-200 text-slate-600 rounded-2xl font-bold text-sm"
                >
                  返回勾选
                </button>
                <button
                  onClick={() => {
                    setShowKeyStepWarn(false);
                    void submitCompletion();
                  }}
                  className="flex-1 py-3 bg-amber-500 text-white rounded-2xl font-bold text-sm"
                >
                  强制完成
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Mark Not Done Modal ──────────────────────────────────────────────── */}
      <AnimatePresence>
        {showMarkNotDone && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 z-50 flex items-end justify-center"
            onClick={() => setShowMarkNotDone(false)}
          >
            <motion.div
              initial={{ y: 100, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 100, opacity: 0 }}
              transition={{ type: 'spring', damping: 25 }}
              className="w-full max-w-sm bg-white rounded-t-3xl p-6"
              onClick={e => e.stopPropagation()}
            >
              <h3 className="text-base font-black text-slate-900 mb-2">标记为未执行</h3>
              <p className="text-sm text-slate-500 mb-4">
                该项目将被标记为未执行，原因将记录在案并通知质控人员。请确认。
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowMarkNotDone(false)}
                  className="flex-1 py-3 bg-white border border-slate-200 text-slate-600 rounded-2xl font-bold text-sm"
                >
                  取消
                </button>
                <button
                  onClick={() => {
                    setShowMarkNotDone(false);
                    if (orderId) {
                      void skipExecution(Number(orderId), Number(item.id), '照护师标记未执行')
                        .then(async () => {
                          await refreshExecutions?.();
                          onNavigate(PageId.SERVICE_CONTROL, { orderId: orderId ?? order.id });
                        });
                    } else {
                      onNavigate(PageId.SERVICE_CONTROL, { orderId: orderId ?? order.id });
                    }
                  }}
                  className="flex-1 py-3 bg-red-600 text-white rounded-2xl font-bold text-sm"
                >
                  确认标记
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default P07_ServiceItemLife;
