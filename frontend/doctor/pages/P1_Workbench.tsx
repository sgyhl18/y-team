
import React, { useState, useEffect } from 'react';
import { PageId } from '../types';
import {
  CheckCircle2,
  Clock,
  LayoutGrid,
  Send,
  Users,
  PlusCircle,
  TrendingUp,
  Bot,
  ChevronDown,
  ChevronUp,
  Workflow,
} from 'lucide-react';
import { getDoctorPriorityTasks, getDoctorTaskStats, type PriorityTask as ApiPriorityTask } from '../api';
import { DOCTOR_TASK_AI, TaskAiSummary } from '../../shared/aiPersonaConfig';
import { StateContainer } from '../../shared/StateViews';

const DEFAULT_AI_SUMMARY: TaskAiSummary = {
  patientContext: '患者信息加载中，请稍候',
  urgencyReason: '系统正在分析最新健康数据',
  draftPlan: '',
  suggestedActions: [],
};

type PriorityTaskCard = ApiPriorityTask;

const PRIORITY_AI_RESIDENT_MAP: Record<string, string> = {
  li_father: 'r1',
  li_mother: 'r2',
  li_main: 'r3',
  li_wife: 'r4',
  huang_ayi: 'r6',
};

function formatRemainingHours(hours: number | null | undefined): string {
  if (hours == null || Number.isNaN(hours)) return '—';
  if (hours < 0) return '逾期';
  if (hours < 24) return `${hours.toFixed(hours < 10 ? 1 : 0)}h`;
  const days = Math.max(1, Math.round(hours / 24));
  return `${days}天`;
}

function taskTone(taskType: string) {
  switch (taskType) {
    case '红':
      return {
        border: 'border-red-500',
        badge: 'bg-red-100 text-red-600',
        button: 'bg-red-500 text-white',
        muted: 'text-red-500',
      };
    case '蓝':
      return {
        border: 'border-blue-500',
        badge: 'bg-blue-100 text-blue-600',
        button: 'bg-blue-500 text-white',
        muted: 'text-blue-500',
      };
    case '黄':
    default:
      return {
        border: 'border-amber-500',
        badge: 'bg-amber-100 text-amber-600',
        button: 'bg-slate-50 text-slate-400 border border-slate-100',
        muted: 'text-amber-500',
      };
  }
}

interface WorkbenchProps {
  onNavigate: (page: PageId, params?: any) => void;
}

const Workbench: React.FC<WorkbenchProps> = ({ onNavigate }) => {
  const [stats, setStats] = useState({ todayPending: 0, overdue: 0, completed: 0 });
  const [statsLoaded, setStatsLoaded] = useState(false);
  const [priorityTasks, setPriorityTasks] = useState<PriorityTaskCard[]>([]);
  const [priorityLoading, setPriorityLoading] = useState(true);
  const [priorityError, setPriorityError] = useState(false);
  const [aiExpanded, setAiExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    getDoctorTaskStats()
      .then(s => {
        setStats({ todayPending: s.todayPending, overdue: s.overdue, completed: s.completed });
        setStatsLoaded(true);
      })
      .catch(() => {
        setStatsLoaded(true);
      });
    getDoctorPriorityTasks()
      .then(tasks => {
        setPriorityTasks(tasks);
      })
      .catch(() => {
        setPriorityError(true);
      })
      .finally(() => setPriorityLoading(false));
  }, []);

  const displayStat = (value: number) => statsLoaded ? String(value).padStart(2, '0') : '-';

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-20">
      {/* 模块 1：今日概览 */}
      <div className="p-4 bg-white border-b border-slate-100">
        <div className="flex items-center justify-between mb-4">
          {/* D-04 修复:删除"更新于 09:30"硬编码时间。芹芹答案"不需要更新时间,任务来源是医疗工单(实时)" */}
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <LayoutGrid size={16} className="text-blue-600" />
            今日概览
          </h3>
        </div>
        
        <div className="grid grid-cols-2 gap-3">
          <div 
            onClick={() => onNavigate(PageId.TASK_CENTER)}
            className="bg-slate-900 p-4 rounded-2xl shadow-lg shadow-slate-200 cursor-pointer active:scale-95 transition-transform"
          >
            <div className="text-[10px] text-slate-400 font-bold mb-1">待处理任务</div>
            <div className="flex items-end gap-2">
              <span className="text-2xl font-black text-white">{displayStat(stats.todayPending)}</span>
              <div className="flex gap-1 mb-1">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
              </div>
            </div>
          </div>
          
          <div className="grid grid-rows-2 gap-3">
            <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-100 flex justify-between items-center">
              <span className="text-[10px] text-emerald-700 font-bold">今日已完成</span>
              <span className="text-lg font-black text-emerald-700">{displayStat(stats.completed)}</span>
            </div>
            <div className="bg-amber-50 p-3 rounded-xl border border-amber-100 flex justify-between items-center">
              <span className="text-[10px] text-amber-700 font-bold">待居民配合</span>
              <span className="text-lg font-black text-amber-700">{displayStat(stats.overdue)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 模块 2：优先级队列 */}
      <div className="p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <TrendingUp size={16} className="text-red-500" />
            优先级队列
          </h3>
          <button onClick={() => onNavigate(PageId.TASK_CENTER)} className="text-[10px] text-blue-600 font-bold">查看全部</button>
        </div>

        <StateContainer
          loading={priorityLoading}
          error={priorityError}
          empty={priorityTasks.length === 0}
          loadingText="正在加载优先级任务..."
          errorText="优先级任务加载失败，请稍后重试"
          emptyText="当前暂无优先级任务"
        >
        <div className="space-y-3">
          {priorityTasks.map((task, index) => {
            const taskId = String(task.taskId);
            const aiResidentId = PRIORITY_AI_RESIDENT_MAP[task.patientKey];
            const aiSummary = aiResidentId ? DOCTOR_TASK_AI[aiResidentId] ?? DEFAULT_AI_SUMMARY : DEFAULT_AI_SUMMARY;
            const isExpanded = aiExpanded[taskId] ?? false;
            const tone = taskTone(task.taskType);
            const isTopPriority = index === 0 && task.taskType === '红';

            return (
              <div
                key={taskId}
                className={`bg-white rounded-2xl border-l-4 ${tone.border} shadow-sm overflow-hidden ${task.taskType === '黄' ? 'opacity-80' : ''}`}
              >
                <div
                  onClick={() => onNavigate(PageId.TASK_DETAIL, { taskId })}
                  className="p-4 active:scale-[0.98] transition-transform cursor-pointer"
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-2">
                      <span className={`px-1.5 py-0.5 text-[9px] font-black rounded ${tone.badge}`}>
                        {task.urgencyLabel}
                      </span>
                      <span className="text-xs font-bold text-slate-900">
                        {task.patientName} · {task.diseaseName}
                      </span>
                    </div>
                    <div className={`flex items-center gap-1 text-[9px] font-bold ${tone.muted}`}>
                      <Clock size={10} />
                      剩余 {formatRemainingHours(task.remainingHours)}
                    </div>
                  </div>
                  <div className="text-xs font-bold text-slate-800 mb-1">{task.reason}</div>
                  <div className="text-[10px] text-slate-400 mb-3">
                    {task.taskNo ? `工单号：${task.taskNo}` : '建议动作：电话核实并指导复测'}
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-50">
                    <span className="text-[9px] text-slate-400">
                      {task.dueDate ? `截止 ${task.dueDate}` : '今日待办'}
                    </span>
                    <button className={`px-3 py-1 text-[10px] font-bold rounded-lg ${tone.button}`}>
                      {isTopPriority ? '去处理' : '查看详情'}
                    </button>
                  </div>
                </div>
                <div className="px-4 pb-3">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setAiExpanded(prev => ({ ...prev, [taskId]: !isExpanded }));
                    }}
                    className="flex items-center gap-1.5 text-[10px] text-purple-500 font-bold w-full"
                  >
                    <Bot size={12} className="text-purple-500" />
                    <span>AI 患者摘要</span>
                    {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                  </button>
                  {isExpanded && (
                    <div className="mt-2 bg-purple-50 rounded-lg px-3 py-2.5 space-y-1.5">
                      <p className="text-[10px] text-purple-800 font-bold leading-relaxed">
                        {aiSummary.patientContext}
                      </p>
                      <p className="text-[10px] text-purple-600 leading-relaxed">
                        {aiSummary.urgencyReason}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        </StateContainer>
      </div>

      {/* 模块 3：快捷入口 */}
      <div className="p-4 grid grid-cols-2 gap-3">
        <button onClick={() => onNavigate(PageId.FOLLOWUP_CREATE)} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col items-center gap-2 active:scale-95 transition-transform">
          <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center">
            <PlusCircle size={20} />
          </div>
          <span className="text-[10px] font-bold text-slate-700">新建随访</span>
        </button>
        
        <button 
          onClick={() => onNavigate(PageId.BATCH_BLUE)}
          className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col items-center gap-2 active:scale-95 transition-transform"
        >
          <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
            <Send size={20} />
          </div>
          <span className="text-[10px] font-bold text-slate-700">批量提醒</span>
        </button>

        <button onClick={() => onNavigate(PageId.TEAM_PANEL)} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col items-center gap-2 active:scale-95 transition-transform">
          <div className="w-10 h-10 bg-purple-50 text-purple-600 rounded-xl flex items-center justify-center">
            <Users size={20} />
          </div>
          <span className="text-[10px] font-bold text-slate-700">团队协作</span>
        </button>

        <button
          onClick={() => onNavigate(PageId.TASK_TRACKING)}
          className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col items-center gap-2 active:scale-95 transition-transform"
        >
          <div className="w-10 h-10 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center">
            <CheckCircle2 size={20} />
          </div>
          <span className="text-[10px] font-bold text-slate-700">任务追踪</span>
        </button>

        <button
          onClick={() => onNavigate(PageId.WORKFLOW_MANAGEMENT)}
          className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col items-center gap-2 active:scale-95 transition-transform"
        >
          <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center">
            <Workflow size={20} />
          </div>
          <span className="text-[10px] font-bold text-slate-700">综合管理计划</span>
        </button>
      </div>
    </div>
  );
};

export default Workbench;
