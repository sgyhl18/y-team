import React, { useState, useEffect } from 'react';
import { CheckSquare } from 'lucide-react';
import { getHealthTasks, HealthTask } from '../api';

const CATEGORY_FILTERS = ['全部', '监测', '运动', '复诊', '饮食', '用药'] as const;
type CategoryFilter = (typeof CATEGORY_FILTERS)[number];

const CATEGORY_BADGE: Record<string, string> = {
  '监测': 'bg-blue-50 text-blue-600',
  '运动': 'bg-emerald-50 text-emerald-600',
  '复诊': 'bg-purple-50 text-purple-600',
  '饮食': 'bg-amber-50 text-amber-600',
  '用药': 'bg-red-50 text-red-600',
};

function completionColor(rate: number): string {
  if (rate >= 70) return 'bg-emerald-500';
  if (rate >= 50) return 'bg-amber-500';
  return 'bg-red-500';
}

const RuleTasks: React.FC = () => {
  const [tasks, setTasks] = useState<HealthTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<CategoryFilter>('全部');

  useEffect(() => {
    getHealthTasks().then(data => {
      setTasks(data);
      setLoading(false);
    });
  }, []);

  const filtered = activeFilter === '全部'
    ? tasks
    : tasks.filter(t => t.category === activeFilter);

  const totalCount = tasks.length;
  const activeCount = tasks.filter(t => t.active).length;
  const avgRate = tasks.length > 0
    ? Math.round(tasks.reduce((sum, t) => sum + t.completionRate, 0) / tasks.length)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center">
          <CheckSquare className="w-5 h-5 text-emerald-500" />
        </div>
        <div>
          <h1 className="text-xl font-black text-gray-900">健康任务库</h1>
          <p className="text-sm text-gray-500 mt-0.5">配置参保人健康积分任务及目标人群</p>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: '全部任务', value: totalCount, suffix: '个', color: 'text-gray-800' },
          { label: '活跃任务', value: activeCount, suffix: '个', color: 'text-emerald-600' },
          { label: '平均完成率', value: avgRate, suffix: '%', color: 'text-blue-600' },
        ].map(stat => (
          <div key={stat.label} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
            <p className="text-xs text-gray-500 mb-1">{stat.label}</p>
            <p className={`text-2xl font-black ${stat.color}`}>
              {stat.value}<span className="text-sm font-normal text-gray-400 ml-0.5">{stat.suffix}</span>
            </p>
          </div>
        ))}
      </div>

      {/* Category filter tabs */}
      <div className="flex items-center gap-2">
        {CATEGORY_FILTERS.map(f => (
          <button
            key={f}
            onClick={() => setActiveFilter(f)}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors ${
              activeFilter === f
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-20 text-gray-400">
            <div className="animate-spin w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <p className="text-sm">该类别暂无任务</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-4 py-3 text-left text-[10px] font-black text-gray-400 uppercase tracking-wider">任务名</th>
                <th className="px-4 py-3 text-left text-[10px] font-black text-gray-400 uppercase tracking-wider">类别</th>
                <th className="px-4 py-3 text-left text-[10px] font-black text-gray-400 uppercase tracking-wider">积分</th>
                <th className="px-4 py-3 text-left text-[10px] font-black text-gray-400 uppercase tracking-wider">频次</th>
                <th className="px-4 py-3 text-left text-[10px] font-black text-gray-400 uppercase tracking-wider">目标人群</th>
                <th className="px-4 py-3 text-left text-[10px] font-black text-gray-400 uppercase tracking-wider">完成率</th>
                <th className="px-4 py-3 text-center text-[10px] font-black text-gray-400 uppercase tracking-wider">状态</th>
                <th className="px-4 py-3 text-right text-[10px] font-black text-gray-400 uppercase tracking-wider">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map(task => {
                const badgeColor = CATEGORY_BADGE[task.category] ?? 'bg-gray-50 text-gray-600';
                const barColor = completionColor(task.completionRate);
                return (
                  <tr key={task.taskId} className={`hover:bg-gray-50 transition-colors ${!task.active ? 'opacity-50' : ''}`}>
                    {/* Name */}
                    <td className="px-4 py-3">
                      <span className="font-bold text-gray-900">{task.taskName}</span>
                    </td>
                    {/* Category badge */}
                    <td className="px-4 py-3">
                      <span className={`text-[10px] font-bold px-2 py-1 rounded-lg ${badgeColor}`}>
                        {task.category}
                      </span>
                    </td>
                    {/* Points */}
                    <td className="px-4 py-3">
                      <span className="text-sm font-bold text-amber-600">{task.points}分</span>
                    </td>
                    {/* Frequency */}
                    <td className="px-4 py-3 text-sm text-gray-600">{task.frequency}</td>
                    {/* Target tags */}
                    <td className="px-4 py-3">
                      {task.targetTags.length === 0 ? (
                        <span className="text-[11px] text-gray-400">全部人群</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {task.targetTags.map(tag => (
                            <span
                              key={tag}
                              className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-gray-100 text-gray-600"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    {/* Completion rate */}
                    <td className="px-4 py-3">
                      <div className="space-y-1 min-w-[80px]">
                        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${barColor} rounded-full`}
                            style={{ width: `${task.completionRate}%` }}
                          />
                        </div>
                        <span className={`text-[11px] font-bold ${
                          task.completionRate >= 70 ? 'text-emerald-600'
                          : task.completionRate >= 50 ? 'text-amber-600'
                          : 'text-red-600'
                        }`}>
                          {task.completionRate}%
                        </span>
                      </div>
                    </td>
                    {/* Status */}
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <div className={`w-1.5 h-1.5 rounded-full ${task.active ? 'bg-emerald-500' : 'bg-gray-300'}`} />
                        <span className={`text-[11px] font-bold ${task.active ? 'text-emerald-600' : 'text-gray-400'}`}>
                          {task.active ? '启用' : '停用'}
                        </span>
                      </div>
                    </td>
                    {/* Actions */}
                    <td className="px-4 py-3 text-right">
                      <button
                        disabled
                        title="功能开发中"
                        className="px-3 py-1.5 rounded-lg border border-gray-200 text-[11px] font-bold text-gray-300 cursor-not-allowed"
                      >
                        编辑
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default RuleTasks;
