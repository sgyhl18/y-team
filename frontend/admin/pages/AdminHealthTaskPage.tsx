import React, { useCallback, useEffect, useState } from 'react';
import { ListTodo, RefreshCw, CheckCircle2, Circle, Filter } from 'lucide-react';
import {
  getAdminHealthTasks,
  type AdminHealthTaskDto,
  type AdminHealthTaskQuery,
} from '../api';
import { LoadingView, ErrorView, EmptyView } from '../../shared/StateViews';
import { isProtagonist, personaName } from '../../shared/personaDict';

const TASK_TYPE_OPTIONS = ['MONITORING', 'ASSESSMENT', 'SCREENING', 'LAB', 'FOLLOWUP', 'EDUCATION', 'EXERCISE'];
const SOURCE_TYPE_OPTIONS = ['PATHWAY', 'CARE_GAP', 'RULE_ENGINE', 'MANUAL', 'SCHEDULER'];
const DISPLAY_STATUS_OPTIONS = ['VISIBLE', 'MERGED_CHILD', 'SUPPRESSED'];

const TASK_TYPE_LABEL: Record<string, string> = {
  MONITORING: '监测',
  ASSESSMENT: '评估',
  SCREENING: '筛查',
  LAB: '化验',
  FOLLOWUP: '随访',
  EDUCATION: '宣教',
  EXERCISE: '运动',
};

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const AdminHealthTaskPage: React.FC = () => {
  const [items, setItems] = useState<AdminHealthTaskDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [query, setQuery] = useState<AdminHealthTaskQuery>({ page: 1, size: 20 });

  const load = useCallback(async (q: AdminHealthTaskQuery) => {
    setLoading(true);
    try {
      const pd = await getAdminHealthTasks(q);
      setItems(pd.content ?? []);
      setTotalPages(pd.totalPages ?? 0);
      setTotalElements(pd.totalElements ?? 0);
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? '加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load({ ...query, page });
  }, [load, query, page]);

  const updateQuery = (patch: Partial<AdminHealthTaskQuery>) => {
    setQuery((prev) => ({ ...prev, ...patch }));
    setPage(1);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <ListTodo className="w-5 h-5 text-blue-600" />
            健康任务实例管理
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            profile_tasks 全量横向视图 · 共 {totalElements} 条 · 非模板库(模板在"健康任务库"菜单)
          </p>
        </div>
        <button
          onClick={() => load({ ...query, page })}
          className="flex items-center gap-2 bg-gray-100 hover:bg-gray-200 px-3 py-2 rounded-lg text-sm text-gray-700"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          刷新
        </button>
      </div>

      {/* 筛选栏 */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4">
        <div className="flex items-center gap-2 mb-3">
          <Filter className="w-4 h-4 text-gray-500" />
          <span className="text-xs font-bold text-gray-700">筛选</span>
        </div>
        <div className="grid grid-cols-6 gap-3">
          <input
            type="text"
            placeholder="personaKey"
            value={query.personaKey ?? ''}
            onChange={(e) => updateQuery({ personaKey: e.target.value || undefined })}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="doctorKey"
            value={query.doctorKey ?? ''}
            onChange={(e) => updateQuery({ doctorKey: e.target.value || undefined })}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
          />
          <select
            value={query.taskType ?? ''}
            onChange={(e) => updateQuery({ taskType: e.target.value || undefined })}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
          >
            <option value="">任务类型(全部)</option>
            {TASK_TYPE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t} · {TASK_TYPE_LABEL[t] ?? t}
              </option>
            ))}
          </select>
          <select
            value={query.completed === undefined ? '' : String(query.completed)}
            onChange={(e) =>
              updateQuery({
                completed: e.target.value === '' ? undefined : e.target.value === 'true',
              })
            }
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
          >
            <option value="">完成状态(全部)</option>
            <option value="false">未完成</option>
            <option value="true">已完成</option>
          </select>
          <select
            value={query.displayStatus ?? ''}
            onChange={(e) => updateQuery({ displayStatus: e.target.value || undefined })}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
          >
            <option value="">显示状态(全部)</option>
            {DISPLAY_STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={query.sourceType ?? ''}
            onChange={(e) => updateQuery({ sourceType: e.target.value || undefined })}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
          >
            <option value="">来源类型(全部)</option>
            {SOURCE_TYPE_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 列表 */}
      {loading && items.length === 0 ? (
        <LoadingView text="加载中..." />
      ) : error ? (
        <ErrorView text={error} />
      ) : items.length === 0 ? (
        <EmptyView text="无匹配的任务实例" />
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-3 py-3 text-xs font-bold text-gray-600">任务</th>
                <th className="text-left px-3 py-3 text-xs font-bold text-gray-600">类型</th>
                <th className="text-left px-3 py-3 text-xs font-bold text-gray-600">参保人</th>
                <th className="text-left px-3 py-3 text-xs font-bold text-gray-600">家医</th>
                <th className="text-left px-3 py-3 text-xs font-bold text-gray-600">状态</th>
                <th className="text-left px-3 py-3 text-xs font-bold text-gray-600">来源</th>
                <th className="text-left px-3 py-3 text-xs font-bold text-gray-600">截止</th>
              </tr>
            </thead>
            <tbody>
              {items.map((t) => (
                <tr key={t.id} className="border-b border-gray-100 hover:bg-gray-50/60">
                  <td className="px-3 py-2.5">
                    <div className="text-sm text-gray-900 font-bold truncate max-w-xs">{t.title ?? '—'}</div>
                    <div className="text-[10px] text-gray-400 font-mono">#{t.id}</div>
                  </td>
                  <td className="px-3 py-2.5 text-xs">
                    <span className="bg-blue-50 text-blue-700 border border-blue-100 rounded px-1.5 py-0.5 font-bold">
                      {TASK_TYPE_LABEL[t.taskType ?? ''] ?? t.taskType ?? '—'}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-xs">
                    {isProtagonist(t.personaKey) ? (
                      <>
                        <span className="text-sm text-gray-800 font-bold">{personaName(t.personaKey, t.personaKey)}</span>
                        <div className="text-[10px] text-gray-400 font-mono">{t.personaKey}</div>
                      </>
                    ) : (
                      <>
                        <span className="font-mono text-gray-500">{t.personaKey}</span>
                        <span className="ml-1.5 text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">匿名</span>
                      </>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-xs font-mono text-gray-500">{t.doctorKey ?? '—'}</td>
                  <td className="px-3 py-2.5 text-xs">
                    {t.completed ? (
                      <span className="flex items-center gap-1 text-emerald-600 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> 已完成
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-amber-600 font-bold">
                        <Circle className="w-3.5 h-3.5" /> 未完成
                      </span>
                    )}
                    {t.displayStatus && t.displayStatus !== 'VISIBLE' && (
                      <span className="ml-1 text-[10px] bg-gray-100 text-gray-500 px-1 rounded">
                        {t.displayStatus}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-gray-500">
                    <div>{t.sourceType ?? '—'}</div>
                    {t.generationSource && (
                      <div className="text-[10px] text-gray-400 font-mono">{t.generationSource}</div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-gray-500">{formatDateTime(t.deadlineTime)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-t border-gray-100">
              <span className="text-xs text-gray-500">
                第 {page} / {totalPages} 页 · 共 {totalElements} 条
              </span>
              <div className="flex gap-2">
                <button
                  disabled={page === 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="text-xs px-3 py-1.5 bg-white border border-gray-200 rounded-md disabled:opacity-40 hover:bg-gray-50"
                >
                  上一页
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="text-xs px-3 py-1.5 bg-white border border-gray-200 rounded-md disabled:opacity-40 hover:bg-gray-50"
                >
                  下一页
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminHealthTaskPage;
