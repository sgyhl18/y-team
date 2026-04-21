import React, { useEffect, useState } from 'react';
import { PageId } from '../types';
import { 
  Bell,
  ArrowUpCircle
} from 'lucide-react';
import { getDoctorTaskTracking, sendTaskReminder, type TrackedTask } from '../api';

interface TaskTrackingProps {
  onNavigate: (page: PageId, params?: any) => void;
}

const tasks = [
  { id: 'tr1', name: '王大爷', type: '血压复测', time: '10:28', deadline: '明日 09:00', status: '进行中', reminders: 0 },
  { id: 'tr2', name: '李阿姨', type: '空腹血糖', time: '昨天', deadline: '今日 09:00', status: '已逾期', reminders: 2 },
  { id: 'tr3', name: '赵先生', type: '满意度问卷', time: '周二', deadline: '周五', status: '进行中', reminders: 0 },
];

const TaskTracking: React.FC<TaskTrackingProps> = ({ onNavigate }) => {
  const [apiTasks, setApiTasks] = useState<typeof tasks | null>(null);
  const [loading, setLoading] = useState(true);
  const [sendingId, setSendingId] = useState<string | null>(null);

  useEffect(() => {
    getDoctorTaskTracking()
      .then((data: TrackedTask[]) => {
        if (data.length > 0) {
          setApiTasks(data.map((task) => ({
            id: task.id.toString(),
            name: task.name,
            type: task.type,
            time: task.time,
            deadline: task.deadline,
            status: task.status,
            reminders: task.reminders,
          })));
        }
      })
      .catch(() => {
        console.warn('[HYBRID fallback] P15 TaskTracking using hardcoded tasks');
      })
      .finally(() => setLoading(false));
  }, []);

  const displayTasks = apiTasks ?? tasks;

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-20">
      <div className="bg-white p-4 border-b border-slate-100 shrink-0">
        <h3 className="text-sm font-black text-slate-900 mb-1">我下发的任务追踪</h3>
        <p className="text-[10px] text-slate-400">居民在手机端完成任务后，系统将自动核销并提醒您</p>
      </div>

      <div className="p-4 space-y-3">
        {loading ? (
          <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm text-[10px] text-slate-400 text-center">
            正在加载任务追踪...
          </div>
        ) : displayTasks.map(task => (
          <div key={task.id} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
            <div className="flex justify-between items-start mb-3">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 font-black text-sm">
                  {task.name[0]}
                </div>
                <div>
                  <div className="text-xs font-black text-slate-900">{task.name}</div>
                  <div className="text-[9px] text-slate-400">{task.type}</div>
                </div>
              </div>
              <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                task.status === '已完成' ? 'bg-emerald-50 text-emerald-600'
                : task.status === '进行中' ? 'bg-blue-50 text-blue-600'
                : 'bg-red-50 text-red-600'
              }`}>
                {task.status}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 py-3 border-y border-slate-50 mb-3">
              <div>
                <div className="text-[9px] text-slate-400 font-bold mb-1">下发时间</div>
                <div className="text-[10px] font-bold text-slate-700">{task.time}</div>
              </div>
              <div>
                <div className="text-[9px] text-slate-400 font-bold mb-1">截止时间</div>
                <div className="text-[10px] font-bold text-slate-700">{task.deadline}</div>
              </div>
            </div>

            <div className="flex gap-2">
              {task.status !== '已完成' && (
                <button
                  onClick={async () => {
                    setSendingId(task.id);
                    try {
                      await sendTaskReminder(task.id);
                      setApiTasks((prev) => prev?.map((item) => item.id === task.id
                        ? { ...item, reminders: item.reminders + 1 }
                        : item) ?? null);
                    } finally {
                      setSendingId(null);
                    }
                  }}
                  className="flex-1 py-2 bg-slate-50 text-slate-600 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
                >
                  <Bell size={12} />
                  {sendingId === task.id ? '发送中...' : task.reminders > 0 ? `已提醒 ${task.reminders} 次` : '一键提醒'}
                </button>
              )}
              {task.status === '已逾期' && (
                <button
                  onClick={() => onNavigate(PageId.TASK_RED_PROCESS, { residentId: task.id })}
                  className="flex-1 py-2 bg-red-50 text-red-600 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
                >
                  <ArrowUpCircle size={12} />
                  升级为电话核实
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default TaskTracking;
