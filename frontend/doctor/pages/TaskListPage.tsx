import React, { useState, useEffect } from 'react';
import {
  Phone, CheckCircle, Clock, SkipForward, ChevronDown, ChevronUp,
  AlertCircle, User, RefreshCw, ClipboardList, Send, X, Loader2
} from 'lucide-react';
import { getTasks, getTaskStats, updateTask, dispatchFollowup, FollowupTaskItem, TaskStats } from '../api';

interface TaskListPageProps {
  onViewPatient: (key: string) => void;
}

type TaskFilter = 'all' | 'pending' | 'called' | 'overdue' | 'completed' | 'skipped';

const STATUS_CONFIG: Record<string, { label: string; cls: string; icon: React.FC<any> }> = {
  pending:   { label: '待拨打', cls: 'bg-amber-100 text-amber-700',  icon: Clock },
  called:    { label: '已拨打', cls: 'bg-blue-100 text-blue-700',   icon: Phone },
  overdue:   { label: '已逾期', cls: 'bg-red-100 text-red-700',     icon: AlertCircle },
  completed: { label: '已完成', cls: 'bg-green-100 text-green-700', icon: CheckCircle },
  skipped:   { label: '已跳过', cls: 'bg-gray-100 text-gray-500',   icon: SkipForward },
};

const TaskListPage: React.FC<TaskListPageProps> = ({ onViewPatient }) => {
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [tasks, setTasks] = useState<FollowupTaskItem[]>([]);
  const [stats, setStats] = useState<TaskStats>({ todayPending: 0, overdue: 0, completed: 0 });
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [submitting, setSubmitting] = useState<number | null>(null);
  const [dispatchTarget, setDispatchTarget] = useState<FollowupTaskItem | null>(null);
  const [dispatchDeadline, setDispatchDeadline] = useState('');
  const [dispatching, setDispatching] = useState(false);
  const [dispatchToast, setDispatchToast] = useState('');
  const showDispatchToast = (msg: string) => { setDispatchToast(msg); setTimeout(() => setDispatchToast(''), 3000); };

  const handleDispatch = async () => {
    if (!dispatchTarget) return;
    setDispatching(true);
    try {
      const deadline = dispatchDeadline || new Date(Date.now() + 86400000).toISOString().substring(0, 10);
      await dispatchFollowup({
        patientKey: dispatchTarget.patientKey,
        visitType: 'telephone',
        templateName: dispatchTarget.diseaseName || '慢病随访问卷',
        deadline,
        pushToPatient: true,
        note: notes[dispatchTarget.id] || undefined,
      });
      setDispatchTarget(null);
      showDispatchToast(`随访问卷已推送给 ${dispatchTarget.patientName}`);
    } catch {
      showDispatchToast('推送失败，请重试');
    } finally {
      setDispatching(false);
    }
  };

  const loadData = () => {
    setLoading(true);
    Promise.all([
      getTasks(filter === 'all' ? undefined : filter),
      getTaskStats(),
    ])
      .then(([t, s]) => {
        setTasks(t);
        setStats(s);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [filter]);

  const handleTransition = async (id: number, status: string) => {
    setSubmitting(id);
    try {
      const updated = await updateTask(id, { status, callNote: notes[id] ?? '' });
      setTasks(prev => prev.map(t => t.id === id ? { ...t, status: updated.status, callNote: updated.callNote } : t));
      setNotes(prev => ({ ...prev, [id]: '' }));
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(null);
    }
  };

  const today = new Date().toISOString().split('T')[0];

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-gray-900">随访任务</h2>
          <p className="text-sm text-gray-400 mt-0.5">慢病患者定期随访管理</p>
        </div>
        <button onClick={loadData} className="p-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
          <RefreshCw className="w-4 h-4 text-gray-500" />
        </button>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: '今日待拨', value: stats.todayPending, cls: 'bg-amber-50 border-amber-100', valueCls: 'text-amber-700' },
          { label: '逾期未完成', value: stats.overdue,     cls: 'bg-red-50 border-red-100',    valueCls: 'text-red-700' },
          { label: '已完成',    value: stats.completed,   cls: 'bg-green-50 border-green-100', valueCls: 'text-green-700' },
        ].map((s, i) => (
          <div key={i} className={`rounded-xl border p-4 ${s.cls}`}>
            <p className={`text-2xl font-black ${s.valueCls}`}>{s.value}</p>
            <p className="text-xs text-gray-500 mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 bg-white border border-gray-200 rounded-lg p-1 w-fit">
        {(['all', 'pending', 'called', 'overdue', 'completed', 'skipped'] as TaskFilter[]).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
              filter === f ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-100'
            }`}
          >
            {f === 'all' ? '全部' : STATUS_CONFIG[f]?.label ?? f}
          </button>
        ))}
      </div>

      {/* Task list */}
      <div className="space-y-3">
        {loading && [1, 2, 3].map(i => (
          <div key={i} className="bg-white rounded-xl border border-gray-100 h-20 animate-pulse" />
        ))}

        {!loading && tasks.length === 0 && (
          <div className="bg-white rounded-xl border border-gray-100 py-16 text-center text-gray-400">
            <ClipboardList className="w-10 h-10 mx-auto mb-2 opacity-30" />
            暂无随访任务
          </div>
        )}

        {tasks.map(task => {
          const st = STATUS_CONFIG[task.status] ?? STATUS_CONFIG.pending;
          const StIcon = st.icon;
          const isOpen = expandedId === task.id;
          const isOverdue = task.dueDate < today && task.status === 'pending';

          return (
            <div key={task.id} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
              <div
                className="px-5 py-4 flex items-center gap-4 cursor-pointer hover:bg-gray-50 transition-colors"
                onClick={() => setExpandedId(isOpen ? null : task.id)}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${st.cls}`}>
                      <StIcon className="w-3 h-3" /> {st.label}
                    </span>
                    {isOverdue && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                        <AlertCircle className="w-3 h-3" /> 已逾期
                      </span>
                    )}
                    <span className="text-[10px] text-gray-400">到期：{task.dueDate}</span>
                  </div>
                  <p className="text-sm font-bold text-gray-900">{task.patientName ?? task.patientKey}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{task.diseaseName} · 上次随访：{task.lastVisitDate ?? '无记录'}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={e => { e.stopPropagation(); onViewPatient(task.patientKey); }}
                    className="p-1.5 bg-blue-50 rounded-lg text-blue-600 hover:bg-blue-100 transition-colors"
                  >
                    <User className="w-3.5 h-3.5" />
                  </button>
                  {isOpen ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                </div>
              </div>

              {isOpen && (
                <div className="border-t border-gray-100 px-5 py-4 space-y-4 bg-gray-50">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-xs text-gray-400">患者姓名</span>
                      <p className="font-bold text-gray-900">{task.patientName ?? '-'}</p>
                    </div>
                    <div>
                      <span className="text-xs text-gray-400">联系电话</span>
                      <p className="font-bold text-gray-900">{task.patientPhone ?? '-'}</p>
                    </div>
                  </div>

                  {task.callNote && (
                    <div className="bg-white rounded-lg border border-gray-100 px-3 py-2">
                      <p className="text-xs text-gray-400">随访备注</p>
                      <p className="text-sm text-gray-700 mt-0.5">{task.callNote}</p>
                    </div>
                  )}

                  {(task.status === 'pending' || task.status === 'called') && (
                    <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
                      <textarea
                        value={notes[task.id] ?? ''}
                        onChange={e => setNotes(prev => ({ ...prev, [task.id]: e.target.value }))}
                        placeholder="填写随访备注..."
                        rows={2}
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-400"
                      />
                      <div className="flex gap-2 flex-wrap">
                        {task.status === 'pending' && (
                          <button
                            disabled={submitting === task.id}
                            onClick={() => handleTransition(task.id, 'called')}
                            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold disabled:opacity-60 transition-colors"
                          >
                            <Phone className="w-3.5 h-3.5" /> 已拨打
                          </button>
                        )}
                        <button
                          disabled={submitting === task.id}
                          onClick={() => { setDispatchTarget(task); setDispatchDeadline(''); }}
                          className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-colors"
                        >
                          <Send className="w-3.5 h-3.5" /> 发起随访
                        </button>
                        <button
                          disabled={submitting === task.id}
                          onClick={() => handleTransition(task.id, 'completed')}
                          className="flex items-center gap-1.5 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-bold disabled:opacity-60 transition-colors"
                        >
                          <CheckCircle className="w-3.5 h-3.5" /> 已完成
                        </button>
                        <button
                          disabled={submitting === task.id}
                          onClick={() => handleTransition(task.id, 'skipped')}
                          className="flex items-center gap-1.5 px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg text-xs font-bold disabled:opacity-60 transition-colors"
                        >
                          <SkipForward className="w-3.5 h-3.5" /> 跳过
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Dispatch followup dialog */}
      {dispatchTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setDispatchTarget(null)}>
          <div className="bg-white rounded-2xl p-5 w-full max-w-sm shadow-xl" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-gray-900">发起随访问卷</h3>
              <button onClick={() => setDispatchTarget(null)} className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-3 mb-4">
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-xs text-gray-500">患者</p>
                <p className="font-bold text-gray-900">{dispatchTarget.patientName}</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-xs text-gray-500">随访模板</p>
                <p className="font-bold text-gray-900">{dispatchTarget.diseaseName || '慢病随访问卷'}</p>
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500 block mb-1">截止日期</label>
                <input
                  type="date"
                  value={dispatchDeadline}
                  min={new Date().toISOString().substring(0, 10)}
                  onChange={e => setDispatchDeadline(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setDispatchTarget(null)} className="flex-1 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-sm font-bold">取消</button>
              <button
                onClick={handleDispatch}
                disabled={dispatching}
                className="flex-1 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold disabled:opacity-60 flex items-center justify-center gap-1.5"
              >
                {dispatching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {dispatching ? '推送中…' : '推送给患者'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {dispatchToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-gray-900/90 text-white text-xs font-bold px-4 py-2.5 rounded-full z-50 shadow-lg whitespace-nowrap pointer-events-none">
          {dispatchToast}
        </div>
      )}
    </div>
  );
};

export default TaskListPage;
