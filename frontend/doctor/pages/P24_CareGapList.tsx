import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronRight, Clock, UserRound } from 'lucide-react';
import { getDoctorCareGapsPage, type DoctorCareGapItem } from '../api';
import { EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';
import { PageId } from '../types';

interface CareGapListProps {
  onNavigate: (page: PageId, params?: any) => void;
}

function sortItems(items: DoctorCareGapItem[]): DoctorCareGapItem[] {
  return [...items].sort((a, b) => {
    const aPriority = a.status === 'OVERDUE' ? 0 : 1;
    const bPriority = b.status === 'OVERDUE' ? 0 : 1;
    if (aPriority !== bPriority) return aPriority - bPriority;
    return (a.dueDate ?? '').localeCompare(b.dueDate ?? '');
  });
}

const P24_CareGapList: React.FC<CareGapListProps> = ({ onNavigate }) => {
  const [items, setItems] = useState<DoctorCareGapItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);

  useEffect(() => {
    if (page === 1) {
      setLoading(true);
      setError(false);
    } else {
      setLoadingMore(true);
    }
    getDoctorCareGapsPage(page, 20)
      .then((data) => {
        const nextItems = sortItems((data.content ?? []).filter((item) => item.status === 'DUE' || item.status === 'OVERDUE'));
        setItems((prev) => page === 1 ? nextItems : [...prev, ...nextItems]);
        setTotalPages(data.totalPages ?? 0);
      })
      .catch(() => {
        if (page === 1) setItems([]);
        setError(true);
      })
      .finally(() => {
        setLoading(false);
        setLoadingMore(false);
      });
  }, [page]);

  const grouped = useMemo(() => {
    const map = new Map<string, { patientName: string; personaKey: string; items: DoctorCareGapItem[] }>();
    items.forEach((item) => {
      const existing = map.get(item.personaKey);
      if (existing) {
        existing.items.push(item);
      } else {
        map.set(item.personaKey, {
          patientName: item.patientName || item.personaKey,
          personaKey: item.personaKey,
          items: [item],
        });
      }
    });
    return [...map.values()].map((group) => ({
      ...group,
      items: sortItems(group.items),
    }));
  }, [items]);

  if (loading) return <LoadingView text="正在加载 Care Gap 列表" />;
  if (error) return <ErrorView text="Care Gap 列表加载失败，请刷新重试" />;
  if (grouped.length === 0) return <EmptyView text="暂无待办任务" />;

  return (
    <div className="flex h-full flex-col bg-slate-50 pb-20">
      <div className="border-b border-slate-100 bg-white p-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-black text-slate-900">Care Gap 管理</h2>
            <p className="mt-1 text-xs text-slate-400">按患者分组查看待处理项目，逾期项优先展示</p>
          </div>
          <button
            onClick={() => onNavigate(PageId.TASK_CENTER)}
            className="rounded-xl bg-slate-100 px-3 py-2 text-[10px] font-bold text-slate-600"
          >
            返回任务中心
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4 custom-scrollbar">
        {grouped.map((group) => (
          <div key={group.personaKey} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                <UserRound className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-black text-slate-900">{group.patientName}</p>
                <p className="text-[10px] font-bold text-slate-400">{group.personaKey}</p>
              </div>
            </div>

            <div className="space-y-2">
              {group.items.map((item) => {
                const overdue = item.status === 'OVERDUE';
                return (
                  <button
                    key={item.id}
                    onClick={() => onNavigate(PageId.FOLLOWUP_CREATE, { residentId: item.personaKey })}
                    className={`w-full rounded-xl border p-3 text-left transition-colors active:scale-[0.99] ${
                      overdue ? 'border-red-100 bg-red-50/70' : 'border-blue-100 bg-blue-50/70'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        overdue ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'
                      }`}>
                        <AlertTriangle className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-xs font-black text-slate-900">{item.gapName}</p>
                          <span className={`rounded-full px-2 py-0.5 text-[9px] font-black ${
                            overdue ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'
                          }`}>
                            {overdue ? '已逾期' : '待处理'}
                          </span>
                        </div>
                        <p className="mt-1 text-[10px] font-mono text-slate-400">{item.gapCode}</p>
                        <div className="mt-2 flex items-center gap-3 text-[10px] text-slate-500">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {item.dueDate ? `截止 ${item.dueDate}` : '无截止日期'}
                          </span>
                          {item.teamName && <span>{item.teamName}</span>}
                        </div>
                      </div>
                      <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-300" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        {page < totalPages && (
          <button
            onClick={() => setPage((prev) => prev + 1)}
            disabled={loadingMore}
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-600 shadow-sm disabled:opacity-50"
          >
            {loadingMore ? '加载中...' : '加载更多'}
          </button>
        )}
      </div>
    </div>
  );
};

export default P24_CareGapList;
