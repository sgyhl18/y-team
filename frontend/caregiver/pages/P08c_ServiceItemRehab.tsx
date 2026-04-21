import React, { useEffect, useMemo, useState } from 'react';
import { PageId } from '../types';
import {
  AlertTriangle, CheckCircle2, Clock, Send, Camera,
  ChevronDown, ChevronUp, Shield, Dumbbell, Sparkles,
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

interface RehabItem {
  id: number;
  name: string;
  category: string;
  requiredRole: string;
  duration: number;
  injuryType: string;
  planStage: string;
}

// ROM joints config
const ROM_JOINTS = [
  { key: 'shoulder_flex', label: '肩关节屈曲', unit: '°', normal: 180 },
  { key: 'elbow_flex',    label: '肘关节屈曲', unit: '°', normal: 150 },
  { key: 'wrist_ext',     label: '腕关节背伸', unit: '°', normal: 70  },
  { key: 'finger_flex',   label: '握拳（MCP）', unit: '°', normal: 90  },
];

// MMT muscle groups
const MMT_MUSCLES = [
  { key: 'deltoid',    label: '三角肌' },
  { key: 'biceps',     label: '肱二头肌' },
  { key: 'triceps',    label: '肱三头肌' },
  { key: 'wrist_ext_m', label: '腕伸肌群' },
];

const MMT_GRADES = ['0', '1', '2', '3', '4', '5'] as const;
type MmtGrade = typeof MMT_GRADES[number];

const MMT_LABELS: Record<MmtGrade, string> = {
  '0': '无收缩',
  '1': '可见收缩',
  '2': '重力消除',
  '3': '抗重力',
  '4': '抗阻',
  '5': '正常',
};

// Functional movement tests
const FUNC_TESTS = [
  { key: 'grip',      label: '握力测试（≥50%健侧）' },
  { key: 'pinch',     label: '捏力测试' },
  { key: 'pronation', label: '前臂旋前/旋后' },
  { key: 'adl',       label: 'ADL模拟任务' },
];
type FuncResult = '能' | '辅助下能' | '不能' | null;

// SOP rehab steps
const SOP_STEPS = [
  '评估患者当日状态及疼痛等级（VAS ≥7 暂停训练）',
  '关节活动度主动/被动训练（每组10次×3组）',
  '肌力强化训练（弹力带 / 哑铃抗阻）',
  '精细运动与协调训练（捏豆训练 / 夹板操作）',
  '功能性作业训练（模拟日常生活动作）',
  '训练结束评估 + 家庭作业交代',
];

const P08c_ServiceItemRehab: React.FC<Props> = ({
  orderId,
  itemId,
  visitDetail,
  visitExecutions = [],
  refreshExecutions,
  onNavigate,
}) => {
  const currentAction = useMemo(() => {
    return (visitDetail?.actions ?? []).find((item) => item.id === itemId)
      ?? (visitDetail?.actions ?? []).find((item) => item.structuredType === 'rehab')
      ?? (visitDetail?.actions ?? []).find((item) => item.category === '康复训练')
      ?? null;
  }, [itemId, visitDetail]);
  const currentExecution = useMemo(
    () => visitExecutions.find((item) => item.actionId === Number(currentAction?.id)),
    [currentAction, visitExecutions]
  );
  const [item, setItem] = useState<RehabItem | null>(null);
  const [sopSteps, setSopSteps] = useState(SOP_STEPS);
  // ROM state: { jointKey: { active: string, passive: string } }
  const [romValues, setRomValues] = useState<Record<string, { active: string; passive: string }>>({});
  // MMT state: { muscleKey: grade }
  const [mmtGrades, setMmtGrades] = useState<Record<string, MmtGrade>>({});
  // VAS pain
  const [vas, setVas] = useState<number>(3);
  // Functional tests
  const [funcResults, setFuncResults] = useState<Record<string, FuncResult>>({});
  // SOP steps checked
  const [sopChecked, setSopChecked] = useState<boolean[]>(new Array(SOP_STEPS.length).fill(false));
  // Notes
  const [note, setNote] = useState('');
  const [nextPlan, setNextPlan] = useState('');
  // Sections collapsed
  const [collapsed, setCollapsed] = useState({ rom: false, mmt: false, func: false, sop: false });
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!currentAction) {
      return;
    }
    const parsedSteps = parseSopSteps(currentAction.sopStepsJson);
    setItem({
      id: currentAction.id,
      name: currentAction.actionName,
      category: currentAction.category ?? '康复',
      requiredRole: '康复治疗师',
      duration: currentAction.duration ?? 45,
      injuryType: '康复训练',
      planStage: '当前阶段',
    });
    setSopSteps(parsedSteps.length > 0 ? parsedSteps : SOP_STEPS);
  }, [currentAction]);

  useEffect(() => {
    setSopChecked(new Array(sopSteps.length).fill(false));
  }, [sopSteps]);

  if (!item) {
    return visitDetail ? <EmptyView text="本次访问未配置康复项目" /> : <LoadingView />;
  }

  const aiExplain = resolveCaregiverAiExplain(visitDetail, item.id, item.category, currentAction?.structuredType);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2400);
  };

  const toggleRom = (key: string, field: 'active' | 'passive', value: string) => {
    setRomValues(prev => ({
      ...prev,
      [key]: { ...prev[key], [field]: value },
    }));
  };

  const toggleSop = (idx: number) => {
    setSopChecked(prev => prev.map((v, i) => i === idx ? !v : v));
  };

  const sopDone = sopChecked.filter(Boolean).length;
  const canSubmit = sopDone >= Math.min(4, sopSteps.length) && vas !== null;

  const vasColor = vas <= 3 ? 'text-emerald-600' : vas <= 6 ? 'text-amber-600' : 'text-red-600';
  const vasLabel = vas <= 3 ? '轻度' : vas <= 6 ? '中度' : '重度';

  return (
    <div className="min-h-full bg-slate-50 pb-10">

      {/* Role Banner */}
      <div className="mx-4 mt-4 bg-purple-50 border border-purple-200 rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 bg-purple-100 rounded-xl flex items-center justify-center shrink-0">
            <Shield size={16} className="text-purple-600" />
          </div>
          <div className="flex-1">
            <p className="text-xs font-black text-purple-800 mb-0.5">康复治疗项目</p>
            <p className="text-[10px] text-purple-700 leading-relaxed">
              本项目由<strong>康复治疗师（PT）</strong>执行。请按 SOP 步骤完成训练并记录临床指标。
            </p>
          </div>
        </div>
      </div>

      {/* Item Header */}
      <div className="mx-4 mt-3 bg-gradient-to-br from-purple-600 to-violet-700 rounded-2xl p-4">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
            <Dumbbell size={20} className="text-white" />
          </div>
          <div>
            <p className="text-white font-black text-base">{item.name}</p>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span className="text-[9px] bg-white/20 text-white px-2 py-0.5 rounded-full font-bold">{item.category}</span>
              <span className="text-[9px] bg-white/20 text-white px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                <Clock size={9} /> {item.duration}分钟
              </span>
              <span className="text-[9px] bg-amber-400/80 text-white px-2 py-0.5 rounded-full font-bold">
                {item.injuryType}
              </span>
            </div>
          </div>
        </div>
        <div className="bg-white/10 rounded-xl px-3 py-2 mt-1">
          <p className="text-[10px] text-white/80">康复计划阶段：<span className="font-bold text-white">{item.planStage}</span></p>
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

      {/* VAS Pain Assessment */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">疼痛评估 VAS</p>
        <div className="flex items-center gap-3 mb-2">
          <span className={`text-2xl font-black ${vasColor}`}>{vas}</span>
          <span className={`text-xs font-bold ${vasColor}`}>{vasLabel}疼痛</span>
          {vas >= 7 && (
            <span className="ml-auto flex items-center gap-1 text-[9px] bg-red-50 text-red-600 font-bold px-2 py-0.5 rounded-full border border-red-100">
              <AlertTriangle size={10} /> 暂停训练
            </span>
          )}
        </div>
        <input
          type="range"
          min={0}
          max={10}
          value={vas}
          onChange={e => setVas(Number(e.target.value))}
          className="w-full accent-purple-600"
        />
        <div className="flex justify-between text-[9px] text-slate-400 mt-1">
          <span>0 无痛</span>
          <span>5 中度</span>
          <span>10 极痛</span>
        </div>
      </div>

      {/* ROM Section */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
        <button
          onClick={() => setCollapsed(c => ({ ...c, rom: !c.rom }))}
          className="w-full flex items-center justify-between mb-2"
        >
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">关节活动度 ROM（°）</p>
          {collapsed.rom ? <ChevronDown size={14} className="text-slate-400" /> : <ChevronUp size={14} className="text-slate-400" />}
        </button>
        {!collapsed.rom && (
          <div className="space-y-3">
            {ROM_JOINTS.map(joint => {
              const vals = romValues[joint.key] || { active: '', passive: '' };
              return (
                <div key={joint.key}>
                  <p className="text-[10px] font-bold text-slate-600 mb-1">
                    {joint.label}
                    <span className="ml-1 text-slate-400 font-normal">（正常值 {joint.normal}°）</span>
                  </p>
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <p className="text-[9px] text-slate-400 mb-1">主动</p>
                      <input
                        type="number"
                        value={vals.active}
                        onChange={e => toggleRom(joint.key, 'active', e.target.value)}
                        placeholder="—"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5 text-xs text-center focus:outline-none focus:border-purple-400"
                      />
                    </div>
                    <div className="flex-1">
                      <p className="text-[9px] text-slate-400 mb-1">被动</p>
                      <input
                        type="number"
                        value={vals.passive}
                        onChange={e => toggleRom(joint.key, 'passive', e.target.value)}
                        placeholder="—"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5 text-xs text-center focus:outline-none focus:border-purple-400"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* MMT Section */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
        <button
          onClick={() => setCollapsed(c => ({ ...c, mmt: !c.mmt }))}
          className="w-full flex items-center justify-between mb-2"
        >
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">肌力评定 MMT</p>
          {collapsed.mmt ? <ChevronDown size={14} className="text-slate-400" /> : <ChevronUp size={14} className="text-slate-400" />}
        </button>
        {!collapsed.mmt && (
          <div className="space-y-3">
            {MMT_MUSCLES.map(muscle => {
              const grade = mmtGrades[muscle.key];
              return (
                <div key={muscle.key}>
                  <p className="text-[10px] font-bold text-slate-600 mb-1.5">{muscle.label}</p>
                  <div className="flex gap-1.5 flex-wrap">
                    {MMT_GRADES.map(g => (
                      <button
                        key={g}
                        onClick={() => setMmtGrades(prev => ({ ...prev, [muscle.key]: g }))}
                        className={`flex flex-col items-center px-2.5 py-1.5 rounded-xl border text-[9px] font-bold transition-colors ${
                          grade === g
                            ? 'bg-purple-600 text-white border-purple-600'
                            : 'bg-slate-50 text-slate-500 border-slate-200'
                        }`}
                      >
                        <span className="text-xs">{g}</span>
                        <span className="leading-tight">{MMT_LABELS[g]}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Functional Tests */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
        <button
          onClick={() => setCollapsed(c => ({ ...c, func: !c.func }))}
          className="w-full flex items-center justify-between mb-2"
        >
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">功能性测试</p>
          {collapsed.func ? <ChevronDown size={14} className="text-slate-400" /> : <ChevronUp size={14} className="text-slate-400" />}
        </button>
        {!collapsed.func && (
          <div className="space-y-2.5">
            {FUNC_TESTS.map(test => {
              const result = funcResults[test.key] ?? null;
              return (
                <div key={test.key}>
                  <p className="text-[10px] font-bold text-slate-600 mb-1">{test.label}</p>
                  <div className="flex gap-1.5">
                    {(['能', '辅助下能', '不能'] as const).map(opt => (
                      <button
                        key={opt}
                        onClick={() => setFuncResults(prev => ({ ...prev, [test.key]: opt }))}
                        className={`px-3 py-1.5 rounded-xl text-[9px] font-bold border transition-colors ${
                          result === opt
                            ? opt === '能'
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : opt === '辅助下能'
                              ? 'bg-amber-500 text-white border-amber-500'
                              : 'bg-red-500 text-white border-red-500'
                            : 'bg-slate-50 text-slate-500 border-slate-200'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SOP Steps */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
        <button
          onClick={() => setCollapsed(c => ({ ...c, sop: !c.sop }))}
          className="w-full flex items-center justify-between mb-2"
        >
          <div className="flex items-center gap-2">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">SOP 执行步骤</p>
            <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${sopDone === SOP_STEPS.length ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
              {sopDone}/{SOP_STEPS.length}
            </span>
          </div>
          {collapsed.sop ? <ChevronDown size={14} className="text-slate-400" /> : <ChevronUp size={14} className="text-slate-400" />}
        </button>
        {!collapsed.sop && (
          <div className="space-y-0.5">
              {sopSteps.map((step, i) => (
              <button
                key={i}
                onClick={() => toggleSop(i)}
                className={`w-full flex items-start gap-3 p-2.5 rounded-xl transition-colors text-left ${
                  sopChecked[i] ? 'bg-emerald-50' : 'hover:bg-slate-50'
                }`}
              >
                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                  sopChecked[i] ? 'bg-emerald-500 border-emerald-500' : 'border-slate-300'
                }`}>
                  {sopChecked[i] && <CheckCircle2 size={12} className="text-white" />}
                </div>
                <span className={`text-[10px] leading-relaxed ${sopChecked[i] ? 'text-emerald-700 font-bold' : 'text-slate-600'}`}>
                  {step}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Photo Evidence */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">照片证据</p>
        <button
          onClick={() => showToast('请调用相机拍摄训练照片')}
          className="w-full flex items-center justify-center gap-2 py-3 border-2 border-dashed border-slate-200 rounded-xl text-slate-400 text-xs font-bold hover:border-purple-300 hover:text-purple-500 transition-colors"
        >
          <Camera size={16} />
          拍摄训练照片
        </button>
      </div>

      {/* Notes + Next Session */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-3">
        <div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">训练备注</p>
          <textarea
            value={note}
            onChange={e => setNote(e.target.value)}
            rows={2}
            placeholder="记录本次训练亮点、患者反馈、注意事项..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-[10px] text-slate-700 focus:outline-none focus:border-purple-400 resize-none"
          />
        </div>
        <div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">下次训练建议</p>
          <textarea
            value={nextPlan}
            onChange={e => setNextPlan(e.target.value)}
            rows={2}
            placeholder="下次训练重点、调整计划..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-[10px] text-slate-700 focus:outline-none focus:border-purple-400 resize-none"
          />
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="mx-4 mt-4 space-y-2">
        {vas >= 7 && (
          <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">
            <AlertTriangle size={14} className="text-red-500 shrink-0" />
            <p className="text-[10px] text-red-700 font-bold">VAS ≥ 7，建议暂停训练并上报异常</p>
          </div>
        )}
        <button
          disabled={!canSubmit}
          onClick={async () => {
            if (currentExecution && currentExecution.status === 'started') {
              await completeExecution(currentExecution.id, {
                structuredData: JSON.stringify({
                  type: 'rehab',
                  payload: { vas, romValues, mmtGrades, funcResults, note, nextPlan },
                }),
                note,
                durationSec: item.duration * 60,
              });
              await refreshExecutions?.();
            }
            showToast('训练记录已提交');
            setTimeout(() => onNavigate(PageId.SERVICE_CONTROL, { orderId }), 1200);
          }}
          className={`w-full py-3.5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all ${
            canSubmit
              ? 'bg-purple-600 text-white shadow-lg shadow-purple-100 active:scale-[0.98]'
              : 'bg-slate-200 text-slate-400 cursor-not-allowed'
          }`}
        >
          <Send size={16} /> 提交训练记录
        </button>
        <p className="text-center text-[9px] text-slate-400">
          {canSubmit ? '记录将同步至专案管理师工作台' : `至少完成 4 个 SOP 步骤后可提交（当前 ${sopDone}/${sopSteps.length})`}
        </p>
      </div>

      {toast && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-slate-900/90 text-white text-xs font-bold px-4 py-2.5 rounded-full z-50 shadow-lg whitespace-nowrap pointer-events-none">
          {toast}
        </div>
      )}
    </div>
  );
};

export default P08c_ServiceItemRehab;
