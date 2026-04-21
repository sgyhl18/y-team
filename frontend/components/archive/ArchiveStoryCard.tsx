import React from 'react';
import { BookOpenText, ChevronRight } from 'lucide-react';
import { Page } from '../../types';

interface ArchiveStoryCardProps {
  personaName: string;
  summaryText: string;
  costSummary: { pool: number; personal: number; ltcFund: number };
  completedCount: number;
  pendingCount: number;
  onNavigatePage?: (page: Page) => void;
}

const ArchiveStoryCard: React.FC<ArchiveStoryCardProps> = ({
  personaName,
  summaryText,
  costSummary,
  completedCount,
  pendingCount,
  onNavigatePage,
}) => {
  const hasCost = costSummary.pool > 0 || costSummary.personal > 0 || costSummary.ltcFund > 0;

  return (
    <div className="rounded-[20px] bg-gradient-to-br from-slate-900 via-slate-800 to-blue-900 p-4 text-white shadow-xl overflow-hidden relative">
      <div className="absolute -right-4 -top-4 w-20 h-20 rounded-full bg-white/5" />
      <div className="relative z-10">
        {/* 标题行 + 里程碑统计 合到一行 */}
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-1.5 text-blue-200">
              <BookOpenText className="w-3.5 h-3.5" />
              <span className="text-[9px] font-black uppercase tracking-[0.15em]">{personaName}的健康故事</span>
            </div>
            <p className="text-[11px] text-blue-100/80 leading-relaxed mt-1.5">{summaryText}</p>
          </div>
          {/* 里程碑压缩到右侧 */}
          <div className="flex gap-2 shrink-0 ml-3">
            {completedCount > 0 && (
              <div className="rounded-lg bg-emerald-500/20 px-2 py-1 text-center">
                <p className="text-lg font-black leading-none">{completedCount}</p>
                <p className="text-[7px] text-emerald-300 font-bold mt-0.5">完成</p>
              </div>
            )}
            {pendingCount > 0 && (
              <div className="rounded-lg bg-amber-500/20 px-2 py-1 text-center">
                <p className="text-lg font-black leading-none">{pendingCount}</p>
                <p className="text-[7px] text-amber-300 font-bold mt-0.5">待办</p>
              </div>
            )}
          </div>
        </div>

        {/* 费用汇总 — 一行三列紧凑 */}
        {hasCost && (
          <div className="flex gap-2 mt-3">
            <div className="flex-1 rounded-xl bg-white/10 px-2.5 py-2">
              <p className="text-[8px] text-white/50 font-bold">医保</p>
              <p className="text-xs font-black">¥{costSummary.pool.toLocaleString()}</p>
            </div>
            <div className="flex-1 rounded-xl bg-white/10 px-2.5 py-2">
              <p className="text-[8px] text-white/50 font-bold">个人</p>
              <p className="text-xs font-black text-orange-300">¥{costSummary.personal.toLocaleString()}</p>
            </div>
            {costSummary.ltcFund > 0 && (
              <div className="flex-1 rounded-xl bg-white/10 px-2.5 py-2">
                <p className="text-[8px] text-white/50 font-bold">长护</p>
                <p className="text-xs font-black text-purple-300">¥{costSummary.ltcFund.toLocaleString()}</p>
              </div>
            )}
          </div>
        )}

        {/* 年度账单入口 — 更紧凑 */}
        {onNavigatePage && (
          <button
            onClick={() => onNavigatePage('annual-bill')}
            className="mt-2.5 w-full rounded-xl bg-white/10 hover:bg-white/15 transition-colors px-3 py-2 flex items-center justify-between"
          >
            <span className="text-[10px] font-bold text-white/80">查看年度账单详情</span>
            <ChevronRight className="w-3.5 h-3.5 text-white/40" />
          </button>
        )}
      </div>
    </div>
  );
};

export default ArchiveStoryCard;
