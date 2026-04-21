import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronRight, ClipboardCheck } from 'lucide-react';
import { getPatientCareGaps, type PatientCareGap } from '../api';
import { EmptyView, ErrorView, LoadingView } from '../shared/StateViews';
import { type PersonaKey } from '../types';

interface CareGapReminderProps {
  persona: PersonaKey;
  onNavigatePage?: (page: import('../types').Page) => void;
}

function sortCareGaps(items: PatientCareGap[]): PatientCareGap[] {
  return [...items].sort((a, b) => {
    const aOverdue = a.status === 'OVERDUE' ? 0 : 1;
    const bOverdue = b.status === 'OVERDUE' ? 0 : 1;
    if (aOverdue !== bOverdue) return aOverdue - bOverdue;
    return (a.dueDate ?? '').localeCompare(b.dueDate ?? '');
  });
}

function buildMessage(item: PatientCareGap): string {
  if (item.status === 'OVERDUE') {
    return '建议尽快完成，当前已超过建议处理时间。';
  }
  return '建议在截止前完成，避免影响后续健康管理。';
}

const CareGapReminder: React.FC<CareGapReminderProps> = ({ persona, onNavigatePage }) => {
  const [items, setItems] = useState<PatientCareGap[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    getPatientCareGaps(persona)
      .then((data) => {
        if (cancelled) return;
        const actionable = (data ?? []).filter((item) => item.status === 'DUE' || item.status === 'OVERDUE');
        setItems(sortCareGaps(actionable));
      })
      .catch(() => {
        if (cancelled) return;
        setItems([]);
        setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [persona]);

  const visibleItems = useMemo(
    () => expanded ? items : items.slice(0, 2),
    [expanded, items],
  );

  if (loading) return <LoadingView text="正在加载健康任务" />;
  if (error) return <ErrorView text="健康任务加载失败，请刷新重试" />;
  if (items.length === 0) return <EmptyView text="暂无健康任务" />;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-1.5">
          <ClipboardCheck className="h-3.5 w-3.5 text-amber-500" />
          <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">健康提醒</span>
        </div>
        {items.length > 2 && (
          <button
            onClick={() => setExpanded((prev) => !prev)}
            className="text-[10px] font-bold text-blue-600"
          >
            {expanded ? '收起' : '查看全部'}
          </button>
        )}
      </div>

      {visibleItems.map((item) => {
        const isOverdue = item.status === 'OVERDUE';
        return (
          <button
            key={item.id}
            onClick={() => onNavigatePage?.('followup-task')}
            className={`w-full rounded-xl border p-3 text-left shadow-sm transition-colors active:scale-[0.99] ${
              isOverdue ? 'border-red-100 bg-red-50/60' : 'border-amber-100 bg-amber-50/60'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                isOverdue ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'
              }`}>
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-xs font-black text-gray-900">您有一项健康任务</p>
                  <span className={`rounded-full px-2 py-0.5 text-[9px] font-black ${
                    isOverdue ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'
                  }`}>
                    {isOverdue ? '优先处理' : '待完成'}
                  </span>
                </div>
                <p className="mt-1 text-xs font-bold text-gray-800">{item.gapName}</p>
                <p className="mt-1 text-[10px] leading-relaxed text-gray-500">{buildMessage(item)}</p>
                {item.dueDate && (
                  <p className="mt-1 text-[10px] font-bold text-gray-400">建议完成时间：{item.dueDate}</p>
                )}
              </div>
              <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-gray-300" />
            </div>
          </button>
        );
      })}
    </div>
  );
};

export default CareGapReminder;
