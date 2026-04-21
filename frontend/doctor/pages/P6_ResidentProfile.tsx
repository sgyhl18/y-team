
import React, { useEffect, useState } from 'react';
import { PageId } from '../types';
import { ApiPatient, ApiTask, dueDateToTime, getDoctorPatient, getDoctorTasks } from '../api';
// PageId.LAB_REPORTS, PageId.FOLLOWUP_CREATE, PageId.REFERRAL_CREATE now used below
import {
  Activity,
  CreditCard,
  Pill,
  FileText,
  ChevronRight,
  MessageSquare,
  Calendar,
  ArrowRightLeft,
  TrendingDown,
  Shield
} from 'lucide-react';
import { DOCTOR_RESIDENT_RISK, ResidentAiRisk } from '../../shared/aiPersonaConfig';
import { LoadingView, ErrorView, EmptyView } from '../../shared/StateViews';

const SEVERITY_STYLES: Record<ResidentAiRisk['severity'], {
  card: string;
  badge: string;
  label: string;
  text: string;
  sub: string;
}> = {
  alert: {
    card: 'bg-red-50 border-l-4 border-red-400',
    badge: 'bg-red-100 text-red-700',
    label: 'text-red-800',
    text: 'text-red-700',
    sub: 'text-red-500',
  },
  warning: {
    card: 'bg-amber-50 border-l-4 border-amber-400',
    badge: 'bg-amber-100 text-amber-700',
    label: 'text-amber-800',
    text: 'text-amber-700',
    sub: 'text-amber-500',
  },
  normal: {
    card: 'bg-emerald-50 border-l-4 border-emerald-400',
    badge: 'bg-emerald-100 text-emerald-700',
    label: 'text-emerald-800',
    text: 'text-emerald-700',
    sub: 'text-emerald-500',
  },
};

interface ResidentProfileProps {
  residentId: string | null;
  onNavigate: (page: PageId, params?: any) => void;
}

const PERSONA_MAP: Record<string, string> = {
  r1: 'li_father',
  r2: 'li_mother',
  r3: 'li_wife',
  r4: 'li_main',
  r5: 'li_child',
};

const ResidentProfile: React.FC<ResidentProfileProps> = ({ residentId, onNavigate }) => {
  const personaKey = PERSONA_MAP[residentId ?? ''] ?? residentId ?? 'li_father';
  // Resolve AI risk data: fall back to r3 (normal) if residentId not found
  const aiRisk: ResidentAiRisk = DOCTOR_RESIDENT_RISK[residentId ?? ''] ?? DOCTOR_RESIDENT_RISK['r3'];
  const severityStyle = SEVERITY_STYLES[aiRisk.severity];
  const [patient, setPatient] = useState<ApiPatient | null>(null);
  const [patientLoading, setPatientLoading] = useState(true);
  const [patientError, setPatientError] = useState(false);
  const [tasks, setTasks] = useState<Array<{ id: string; risk: string; title: string; time: string }>>([]);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [tasksError, setTasksError] = useState(false);

  useEffect(() => {
    setPatientLoading(true);
    setPatientError(false);
    getDoctorPatient(personaKey)
      .then(setPatient)
      .catch(() => {
        setPatient(null);
        setPatientError(true);
      })
      .finally(() => setPatientLoading(false));

    setTasksLoading(true);
    setTasksError(false);
    getDoctorTasks()
      .then((apiTasks: ApiTask[]) => {
        const mine = apiTasks
          .filter(t => t.patientKey === personaKey && t.status !== 'completed')
          .slice(0, 4)
          .map(t => ({
            id: String(t.id),
            risk: t.taskType ?? '黄',
            title: t.templateName ?? `${t.diseaseName}随访`,
            time: `剩余 ${dueDateToTime(t.dueDate)}`,
          }));
        setTasks(mine);
      })
      .catch(() => {
        setTasks([]);
        setTasksError(true);
      })
      .finally(() => setTasksLoading(false));
  }, [personaKey]);

  if (patientLoading) {
    return <LoadingView text="正在加载居民档案" />;
  }

  if (patientError || !patient) {
    return <ErrorView text="居民档案加载失败，请刷新重试" />;
  }

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-24">
      {/* 模块 1：AI 风险评估 */}
      <div className="p-4">
        <div className={`p-4 rounded-2xl ${severityStyle.card}`}>
          {/* Header row: icon + title + badge */}
          <div className={`flex items-center gap-2 mb-2 ${severityStyle.label}`}>
            <Shield size={15} />
            <span className="text-xs font-black">AI 风险评估</span>
            <span className={`ml-auto px-2 py-0.5 text-[9px] font-black rounded-full ${severityStyle.badge}`}>
              {aiRisk.riskLabel}
            </span>
          </div>
          {/* AI interpretation */}
          <p className={`text-[10px] font-bold leading-relaxed mb-2 ${severityStyle.text}`}>
            {aiRisk.interpretation}
          </p>
          {/* Risk bullets */}
          <ul className="space-y-1 mb-2">
            {aiRisk.riskBullets.map((bullet, i) => (
              <li key={i} className={`flex items-start gap-1.5 text-[10px] font-semibold ${severityStyle.text}`}>
                <div className={`w-1 h-1 rounded-full mt-1.5 shrink-0 ${
                  aiRisk.severity === 'alert' ? 'bg-red-400' :
                  aiRisk.severity === 'warning' ? 'bg-amber-400' : 'bg-emerald-400'
                }`} />
                {bullet}
              </li>
            ))}
          </ul>
          {/* Recommendation */}
          <p className={`text-[9px] leading-relaxed border-t ${
            aiRisk.severity === 'alert' ? 'border-red-200' :
            aiRisk.severity === 'warning' ? 'border-amber-200' : 'border-emerald-200'
          } pt-1.5 ${severityStyle.sub}`}>
            💡 {aiRisk.recommendation}
          </p>
        </div>
      </div>

      {/* 模块 2：本周待办 */}
      <div className="px-4 mb-6">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-black text-slate-900">本周待办</h3>
          <button
            onClick={() => onNavigate(PageId.TASK_CENTER, { residentFilter: { residentId: personaKey, name: patient?.name ?? '' } })}
            className="text-[10px] text-blue-600 font-bold active:opacity-60"
          >
            查看全部
          </button>
        </div>
        {tasksLoading ? (
          <LoadingView text="正在加载待办任务" />
        ) : tasksError ? (
          <ErrorView text="待办任务加载失败" />
        ) : tasks.length === 0 ? (
          <EmptyView text="暂无待办任务" />
        ) : (
          <div className="flex gap-3 overflow-x-auto no-scrollbar">
            {tasks.map(t => (
              <div 
                key={t.id}
                onClick={() => onNavigate(PageId.TASK_DETAIL, { taskId: t.id })}
                className="min-w-[140px] bg-white p-3 rounded-2xl border border-slate-100 shadow-sm"
              >
                <div className={`px-1.5 py-0.5 text-[8px] font-black rounded w-fit mb-2 ${
                  t.risk === '红' ? 'bg-red-100 text-red-600' :
                  t.risk === '黄' ? 'bg-amber-100 text-amber-600' :
                  'bg-blue-100 text-blue-600'
                }`}>{t.risk}级</div>
                <div className="text-[10px] font-black text-slate-800 mb-1">{t.title}</div>
                <div className="text-[9px] text-slate-400">{t.time}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 模块 3：关键数据入口 */}
      <div className="px-4 space-y-3">
        <button 
          onClick={() => onNavigate(PageId.RESIDENT_TRENDS)}
          className="w-full bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between active:scale-[0.98] transition-transform"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center">
              <Activity size={20} />
            </div>
            <div className="text-left">
              <div className="text-xs font-black text-slate-900">指标趋势</div>
              <div className="text-[9px] text-slate-400">血压、血糖、心率等趋势分析</div>
            </div>
          </div>
          <ChevronRight size={18} className="text-slate-300" />
        </button>

        <button 
          onClick={() => onNavigate(PageId.RESIDENT_COSTS)}
          className="w-full bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between active:scale-[0.98] transition-transform"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
              <CreditCard size={20} />
            </div>
            <div className="text-left">
              <div className="text-xs font-black text-slate-900">医保就医看板</div>
              <div className="text-[9px] text-slate-400">
                {patient ? `${patient.insuranceType ?? '职工医保'} · ${patient.diseases?.length ?? 0} 种慢病` : '年度总费用 ¥12,500，自付 ¥3,200'}
              </div>
            </div>
          </div>
          <ChevronRight size={18} className="text-slate-300" />
        </button>

        <button 
          onClick={() => onNavigate(PageId.RESIDENT_MEDS)}
          className="w-full bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between active:scale-[0.98] transition-transform"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center">
              <Pill size={20} />
            </div>
            <div className="text-left">
              <div className="text-xs font-black text-slate-900">用药清单</div>
              <div className="text-[9px] text-slate-400">
                {patient?.diseases ? `${patient.diseases.map(d => d.diseaseName).join('、')}相关用药` : '当前在用 3 种，近90天购药 0 次'}
              </div>
            </div>
          </div>
          <ChevronRight size={18} className="text-slate-300" />
        </button>

        <button
          onClick={() => onNavigate(PageId.LAB_REPORTS)}
          className="w-full bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between active:scale-[0.98] transition-transform"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-50 text-purple-600 rounded-xl flex items-center justify-center">
              <FileText size={20} />
            </div>
            <div className="text-left">
              <div className="text-xs font-black text-slate-900">检验检查报告</div>
              <div className="text-[9px] text-slate-400">最近报告：2024-01-15 生化全套</div>
            </div>
          </div>
          <ChevronRight size={18} className="text-slate-300" />
        </button>
      </div>

      {/* 底部主按钮 */}
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-[390px] bg-white border-t border-slate-100 p-4 grid grid-cols-3 gap-3 z-50">
        <button 
          onClick={() => onNavigate(PageId.CHAT_WINDOW)}
          className="flex flex-col items-center gap-1 py-2 bg-slate-50 rounded-xl"
        >
          <MessageSquare size={18} className="text-blue-600" />
          <span className="text-[9px] font-bold text-slate-600">立即沟通</span>
        </button>
        <button
          onClick={() => onNavigate(PageId.FOLLOWUP_CREATE)}
          className="flex flex-col items-center gap-1 py-2 bg-slate-50 rounded-xl active:scale-95 transition-transform"
        >
          <Calendar size={18} className="text-emerald-600" />
          <span className="text-[9px] font-bold text-slate-600">发起随访</span>
        </button>
        <button
          onClick={() => onNavigate(PageId.REFERRAL_CREATE, { mode: 'referral' })}
          className="flex flex-col items-center gap-1 py-2 bg-slate-50 rounded-xl active:scale-95 transition-transform"
        >
          <ArrowRightLeft size={18} className="text-purple-600" />
          <span className="text-[9px] font-bold text-slate-600">发起转诊</span>
        </button>
      </div>
    </div>
  );
};

export default ResidentProfile;
