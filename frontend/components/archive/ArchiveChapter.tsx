import React, { useState } from 'react';
import { Brain, ChevronDown, Clock, ClipboardCheck, Droplets, Heart, Hospital, Pill, Sparkles, Stethoscope, Syringe } from 'lucide-react';
import { Page } from '../../types';
import ArchiveEventCard from './ArchiveEventCard';
import { ArchiveChapterData } from './useArchiveData';

interface ArchiveChapterProps {
  chapter: ArchiveChapterData;
  defaultOpen?: boolean;
  showAssociations: boolean;
  onNavigatePage?: (page: Page) => void;
}

const BADGE_COLOR: Record<string, string> = {
  green: 'bg-emerald-50 text-emerald-700',
  blue: 'bg-blue-50 text-blue-700',
  purple: 'bg-purple-50 text-purple-700',
  red: 'bg-rose-50 text-rose-700',
  slate: 'bg-slate-100 text-slate-600',
};

// 章节图标映射：emoji → Lucide icon + 彩色背景
const CHAPTER_ICON_MAP: Record<string, { Icon: React.FC<{ className?: string }>; bg: string; fg: string }> = {
  '🕒': { Icon: Clock,          bg: 'bg-slate-100',   fg: 'text-slate-600' },
  '🧠': { Icon: Brain,          bg: 'bg-rose-100',    fg: 'text-rose-600' },
  '💊': { Icon: Pill,           bg: 'bg-orange-100',  fg: 'text-orange-600' },
  '💉': { Icon: Syringe,        bg: 'bg-indigo-100',  fg: 'text-indigo-600' },
  '🏥': { Icon: Hospital,       bg: 'bg-purple-100',  fg: 'text-purple-600' },
  '📋': { Icon: ClipboardCheck, bg: 'bg-emerald-100', fg: 'text-emerald-600' },
  '❤️': { Icon: Heart,          bg: 'bg-pink-100',    fg: 'text-pink-600' },
};

function ChapterIcon({ emoji }: { emoji: string }) {
  const mapping = CHAPTER_ICON_MAP[emoji];
  if (!mapping) {
    return (
      <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-base shrink-0">
        {emoji}
      </div>
    );
  }
  const { Icon, bg, fg } = mapping;
  return (
    <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center shrink-0`}>
      <Icon className={`w-5 h-5 ${fg}`} />
    </div>
  );
}

const ArchiveChapter: React.FC<ArchiveChapterProps> = ({
  chapter,
  defaultOpen = false,
  showAssociations,
  onNavigatePage,
}) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-3xl border border-gray-100 bg-white shadow-sm overflow-hidden">
      <button
        onClick={() => setOpen(value => !value)}
        className="w-full px-4 py-4 flex items-center gap-3 text-left"
      >
        <ChapterIcon emoji={chapter.icon} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-black text-gray-900">{chapter.title}</h3>
            {chapter.badge && (
              <span className={`text-[10px] font-black px-2 py-1 rounded-full ${BADGE_COLOR[chapter.badge.color] ?? BADGE_COLOR.slate}`}>
                {chapter.badge.text}
              </span>
            )}
          </div>
          <p className="text-[11px] text-gray-400 mt-1">{chapter.subtitle}</p>
        </div>
        <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="px-4 pb-4">
          {chapter.chapterType === 'ltc' && chapter.ltcCycleSummary && (
            <div className="mb-4 rounded-2xl border border-purple-100 bg-purple-50 p-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-600" />
                <p className="text-xs font-black text-purple-900">本周期长护摘要</p>
              </div>
              <div className="grid grid-cols-2 gap-3 mt-3 text-[11px]">
                <div className="rounded-xl bg-white/80 p-3">
                  <p className="text-purple-400 font-bold">已执行 / 剩余</p>
                  <p className="text-purple-900 font-black mt-1">
                    {chapter.ltcCycleSummary.usedSessions} / {chapter.ltcCycleSummary.remainingSessions} 次
                  </p>
                </div>
                <div className="rounded-xl bg-white/80 p-3">
                  <p className="text-purple-400 font-bold">基金 / 自付</p>
                  <p className="text-purple-900 font-black mt-1">
                    ¥{chapter.ltcCycleSummary.fundTotal.toLocaleString()} / ¥{chapter.ltcCycleSummary.selfTotal.toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-3">
            {chapter.events.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50 px-4 py-6 text-center text-sm text-gray-400">
                暂无记录
              </div>
            ) : (
              chapter.events.map(event => (
                <div key={event.id} className="relative pl-5">
                  <div className="absolute left-[6px] top-0 bottom-0 w-px bg-gray-100" />
                  <div className="absolute left-0 top-5 w-3 h-3 rounded-full border-2 border-white bg-gray-300 shadow-sm" />
                  <ArchiveEventCard event={event} showAssociations={showAssociations} onNavigatePage={onNavigatePage} />
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ArchiveChapter;
