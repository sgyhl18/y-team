
import React, { useState, useMemo, useEffect } from 'react';
import { PageId } from '../types';
import {
  Search,
  Filter,
  AlertCircle,
  CheckCircle2,
  Clock,
  ChevronRight,
  History,
  X,
} from 'lucide-react';
import { getDoctorTasksPage, mapTaskStatus, dueDateToTime } from '../api';
import { LoadingView, ErrorView, EmptyView } from '../../shared/StateViews';

import { Task } from '../types';

interface TaskCenterProps {
  onNavigate: (page: PageId, params?: any) => void;
  tasks?: Task[];
  residentFilter?: { residentId: string; name: string } | null;
  onClearFilter?: () => void;
}

type TaskItem = {
  id: string; no: string; residentId: string; name: string; risk: string; title: string;
  status: string; time: string; source: string; isGapTask?: boolean
};

function mapTaskToItem(t: Task): TaskItem {
  return {
    id: t.id,
    no: t.taskNo,
    residentId: t.residentId,
    name: t.residentName ?? t.residentId,
    risk: t.type,
    title: t.title,
    status: t.status,
    time: t.deadline,
    source: t.triggerSource,
    isGapTask: (t as Task & { isGapTask?: boolean }).isGapTask,
  };
}

type FilterType = '全部' | '红' | '黄' | '蓝' | '逾期' | '退回';

const TaskCenter: React.FC<TaskCenterProps> = ({ onNavigate, tasks, residentFilter, onClearFilter }) => {
  const [activeFilter, setActiveFilter] = useState<FilterType>('全部');
  const [searchText, setSearchText] = useState('');
  const [allTasks, setAllTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [completedTaskIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem('gryby_completed_followup_tasks');
      return raw ? new Set(JSON.parse(raw) as string[]) : new Set<string>();
    } catch { return new Set<string>(); }
  });

  useEffect(() => {
    if (tasks) {
      setAllTasks(tasks.map(mapTaskToItem));
      setLoading(false);
      setError(false);
      return;
    }
    setLoading(true);
    setError(false);
    getDoctorTasksPage(page, 20)
      .then(result => {
        const mapped: TaskItem[] = (result.content ?? []).map(t => ({
          id: String(t.id),
          no: t.taskNo ?? ('T' + String(t.id).padStart(3, '0')),
          residentId: t.patientKey,
          name: t.patientName ?? t.patientKey,
          risk: t.taskType ?? '黄',
          title: t.templateName ?? (t.diseaseName + '随访'),
          status: mapTaskStatus(t.status),
          time: dueDateToTime(t.dueDate),
          source: t.triggerSource ?? '定期计划',
          isGapTask: t.isGapTask,
        }));
        setAllTasks(prev => page === 1 ? mapped : [...prev, ...mapped]);
        setTotalPages(result.totalPages ?? 0);
      })
      .catch(() => {
        if (page === 1) setAllTasks([]);
        setError(true);
      })
      .finally(() => {
        setLoading(false);
        setLoadingMore(false);
      });
  }, [tasks, page]);

  const mergedTasks = useMemo<TaskItem[]>(() => {
    if (completedTaskIds.size > 0) {
      return allTasks.map(t => {
        if (completedTaskIds.has(t.id) || (t.source === 'CAREGAP_FOLLOWUP' && completedTaskIds.has('CAREGAP_FOLLOWUP_WANGDAMA'))) {
          return { ...t, status: '已完成' };
        }
        return t;
      });
    }
    return allTasks;
  }, [allTasks, completedTaskIds]);

  const filteredTasks = useMemo(() => {
    return mergedTasks.filter(task => {
      // Resident filter (from ResidentProfile entry)
      if (residentFilter && task.residentId !== residentFilter.residentId) return false;

      // Search filter
      const searchMatch = searchText === '' ||
        task.name.includes(searchText) ||
        task.no.toLowerCase().includes(searchText.toLowerCase()) ||
        task.title.includes(searchText);

      // Risk/status filter
      const filterMatch =
        activeFilter === '全部' ? true :
        activeFilter === '红' ? task.risk === '红' :
        activeFilter === '黄' ? task.risk === '黄' :
        activeFilter === '蓝' ? task.risk === '蓝' :
        activeFilter === '逾期' ? task.time === '逾期' :
        activeFilter === '退回' ? task.status === '待补证据' :
        true;

      return searchMatch && filterMatch;
    });
  }, [searchText, activeFilter, mergedTasks, residentFilter]);

  const filterCounts: Record<FilterType, number> = useMemo(() => ({
    '全部': mergedTasks.length,
    '红': mergedTasks.filter(t => t.risk === '红').length,
    '黄': mergedTasks.filter(t => t.risk === '黄').length,
    '蓝': mergedTasks.filter(t => t.risk === '蓝').length,
    '逾期': mergedTasks.filter(t => t.time === '逾期').length,
    '退回': mergedTasks.filter(t => t.status === '待补证据').length,
  }), [mergedTasks]);

  return (
    <div className="flex flex-col h-full bg-slate-50 pb-20">
      {residentFilter && (
        <div className="bg-blue-50 border-b border-blue-100 px-4 py-2 flex items-center justify-between shrink-0">
          <span className="text-[10px] font-bold text-blue-700">仅显示 {residentFilter.name} 的任务</span>
          <button
            onClick={() => onClearFilter?.()}
            className="text-[10px] font-bold text-blue-600 active:opacity-60"
          >
            查看全部 ×
          </button>
        </div>
      )}
      {/* 顶部筛选 */}
      <div className="bg-white p-4 border-b border-slate-100 shrink-0">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-black text-slate-900">任务中心</h2>
            <p className="text-[10px] text-slate-400">按时间查看待处理任务，Care Gap 入口按患者视角查看</p>
          </div>
          <button
            onClick={() => onNavigate(PageId.CARE_GAP_LIST)}
            className="rounded-xl bg-red-50 px-3 py-2 text-[10px] font-bold text-red-600"
          >
            Care Gap 管理
          </button>
        </div>

        <div className="flex items-center gap-3 mb-4">
          <div className="flex-1 bg-slate-100 rounded-xl px-3 py-2 flex items-center gap-2">
            <Search size={16} className="text-slate-400 shrink-0" />
            <input
              type="text"
              value={searchText}
              onChange={e => setSearchText(e.target.value)}
              placeholder="搜索居民姓名、任务编号..."
              className="bg-transparent border-none text-xs w-full focus:outline-none text-slate-700 placeholder:text-slate-400"
            />
            {searchText !== '' && (
              <button onClick={() => setSearchText('')}>
                <X size={14} className="text-slate-400" />
              </button>
            )}
          </div>
          <button className="p-2 bg-slate-100 rounded-xl text-slate-600">
            <Filter size={18} />
          </button>
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {(['全部', '红', '黄', '蓝', '逾期', '退回'] as FilterType[]).map(f => {
            const count = filterCounts[f];
            const isActive = activeFilter === f;
            const dotColor =
              f === '红' ? 'bg-red-400' :
              f === '黄' ? 'bg-amber-400' :
              f === '蓝' ? 'bg-blue-400' : '';
            return (
              <button
                key={f}
                onClick={() => setActiveFilter(f)}
                className={`px-4 py-1.5 rounded-full text-[10px] font-bold whitespace-nowrap transition-colors flex items-center gap-1 ${
                  isActive ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {dotColor && <div className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />}
                {f}
                {count > 0 && !isActive && (
                  <span className="bg-white text-slate-500 px-1 rounded-full text-[8px] font-black">{count}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 任务列表 */}
      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
        {error ? (
          <ErrorView text="医生任务加载失败，请刷新重试" />
        ) : (
          <>
            {/* 搜索结果提示 */}
            {(searchText !== '' || activeFilter !== '全部') && (
              <p className="text-[10px] text-slate-400 font-bold mb-3">
                找到 {filteredTasks.length} 项任务
                {searchText !== '' && ` · "${searchText}"`}
                {activeFilter !== '全部' && ` · ${activeFilter}级`}
              </p>
            )}

            {loading ? (
              <LoadingView text="正在同步医生任务列表" />
            ) : filteredTasks.length === 0 ? (
              <EmptyView text="暂无匹配任务" />
            ) : (
              <div className="space-y-3">
                {filteredTasks.map(task => (
                  <div
                    key={task.id}
                    onClick={() => onNavigate(PageId.TASK_DETAIL, { taskId: task.id })}
                    className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex items-center gap-2">
                        <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          task.risk === '红' ? 'bg-red-500' :
                          task.risk === '黄' ? 'bg-amber-500' : 'bg-blue-500'
                        }`} />
                        <span className="text-[10px] font-bold text-slate-400">#{task.no}</span>
                        <span className="text-xs font-black text-slate-900">{task.name}</span>
                        {task.isGapTask && (
                          <span className="ml-1 px-1.5 py-0.5 text-[10px] bg-red-100 text-red-700 rounded-full font-bold">
                            缺口
                          </span>
                        )}
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                        task.status === '已完成' ? 'bg-emerald-50 text-emerald-600' :
                        task.status === '待处理' ? 'bg-blue-50 text-blue-600' :
                        task.status === '处理中' ? 'bg-amber-50 text-amber-600' :
                        task.status === '待补证据' ? 'bg-red-50 text-red-600' :
                        task.status === '待居民配合' ? 'bg-purple-50 text-purple-600' :
                        'bg-slate-50 text-slate-400'
                      }`}>
                        {task.status}
                      </span>
                    </div>

                    <div className="text-sm font-bold text-slate-800 mb-3">{task.title}</div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-50">
                      <div className="flex items-center gap-3">
                        <div className={`flex items-center gap-1 text-[10px] font-bold ${
                          task.time === '逾期' ? 'text-red-500' : 'text-slate-400'
                        }`}>
                          <Clock size={12} />
                          {task.time === '逾期' ? '已逾期' : `剩余 ${task.time}`}
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-slate-400">
                          <History size={12} />
                          {task.source}
                        </div>
                      </div>
                      <ChevronRight size={16} className="text-slate-300" />
                    </div>
                  </div>
                ))}
                {page < totalPages && (
                  <button
                    onClick={() => {
                      setLoadingMore(true);
                      setPage(prev => prev + 1);
                    }}
                    disabled={loadingMore}
                    className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-600 shadow-sm disabled:opacity-50"
                  >
                    {loadingMore ? '加载中...' : '加载更多'}
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default TaskCenter;
