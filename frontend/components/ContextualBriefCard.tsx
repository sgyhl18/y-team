import React, { useState, useEffect } from 'react';
import {
  Bot, Activity, CheckCircle, Calendar, MessageCircle,
  ChevronDown, ChevronUp, TrendingUp, TrendingDown, Minus,
  AlertCircle, Clock, Loader2, Sparkles
} from 'lucide-react';
import { PersonaKey, Page, MainTab, HealthSubTab } from '../types';
import {
  ContextualSummary, MissedItem, UpcomingItem,
  getContextualSummary
} from '../api';
import { EMPTY_MESSAGES, EmptyView, ErrorView } from '../shared/StateViews';

interface ContextualBriefCardProps {
  persona: PersonaKey;
  sinceTimestamp: number;
  onNavigatePage: (page: Page) => void;
  onNavigate: (tab: MainTab, subTab?: HealthSubTab) => void;
}

const ACTION_ICONS: Record<string, React.ReactNode> = {
  activity: <Activity className="w-4 h-4" />,
  check:    <CheckCircle className="w-4 h-4" />,
  calendar: <Calendar className="w-4 h-4" />,
  chat:     <MessageCircle className="w-4 h-4" />,
};

function getWindowLabel(days: number): string {
  if (days <= 0) return '今日早报';
  if (days === 1) return '昨日以来';
  if (days <= 3) return `近${days}天情况`;
  if (days <= 7) return '本周情况';
  return '近期情况';
}

const MissedItemRow: React.FC<{
  item: MissedItem;
  onNavigatePage: (page: Page) => void;
}> = ({ item, onNavigatePage }) => (
  <div className="flex items-center justify-between gap-3 py-2.5 border-b border-red-50 last:border-0">
    <div className="flex items-center gap-2.5 min-w-0">
      <div className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0 mt-0.5" />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-bold text-red-500 bg-red-50 px-1.5 py-0.5 rounded shrink-0">
            {item.personaName}
          </span>
          <span className="text-xs text-gray-700 truncate">{item.title}</span>
        </div>
        <p className="text-[10px] text-gray-400 mt-0.5">
          {item.daysAgo === 0 ? '今天逾期' : `${item.daysAgo}天前`}
        </p>
      </div>
    </div>
    <button
      onClick={() => onNavigatePage(item.actionPage)}
      className="shrink-0 text-[11px] font-black text-red-600 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-lg transition-colors active:scale-95"
    >
      {item.actionLabel}
    </button>
  </div>
);

const UpcomingItemRow: React.FC<{ item: UpcomingItem }> = ({ item }) => (
  <div className="flex items-center gap-2.5 py-2 border-b border-blue-50 last:border-0">
    <div className="w-1.5 h-1.5 rounded-full bg-blue-400 shrink-0 mt-0.5" />
    <span className={`text-[10px] font-black px-1.5 py-0.5 rounded shrink-0 ${
      item.daysFromNow === 0 ? 'bg-amber-100 text-amber-700'
      : item.daysFromNow === 1 ? 'bg-blue-100 text-blue-700'
      : 'bg-gray-100 text-gray-600'
    }`}>{item.dateLabel}</span>
    <span className="text-[10px] font-bold text-gray-500 shrink-0">{item.personaName}</span>
    <span className="text-xs text-gray-700 truncate">{item.title}</span>
  </div>
);

const ContextualBriefCard: React.FC<ContextualBriefCardProps> = ({
  persona, sinceTimestamp, onNavigatePage, onNavigate
}) => {
  const [summary, setSummary] = useState<ContextualSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [insightExpanded, setInsightExpanded] = useState(false);

  useEffect(() => {
    setLoading(true);
    setSummary(null);
    setError(false);
    getContextualSummary(persona, sinceTimestamp)
      .then(setSummary)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [persona, sinceTimestamp]);

  if (loading) {
    return (
      <div className="mx-4 mt-4 bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex items-center justify-center gap-3">
        <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
        <span className="text-sm text-gray-400">AI 正在整理情况...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-4 mt-4 bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <ErrorView text="健康摘要加载失败，请刷新重试" />
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="mx-4 mt-4 bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <EmptyView text={EMPTY_MESSAGES.patient.health} />
      </div>
    );
  }

  const windowLabel = getWindowLabel(summary.timeWindowDays);
  const hasMissed   = summary.missedItems.length > 0;
  const hasUpcoming = summary.upcomingItems.length > 0;
  const hasScoreDelta = (summary.scoreDelta.hDelta ?? 0) !== 0 || (summary.scoreDelta.pDelta ?? 0) !== 0;

  return (
    <div className="px-4 pt-4 pb-2 space-y-3">
      {/* AI 叙事卡 */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-4 pt-3.5 pb-2 border-b border-gray-50">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-blue-50 flex items-center justify-center">
              <Bot className="w-3.5 h-3.5 text-blue-500" />
            </div>
            <span className="text-[11px] font-black text-gray-700 uppercase tracking-wide">{windowLabel}</span>
          </div>
          {summary.timeWindowDays > 0 && (
            <span className="text-[9px] text-gray-400 bg-gray-50 px-2 py-0.5 rounded-full">
              {summary.timeWindowDays}天未开
            </span>
          )}
        </div>
        <div className="px-4 py-3">
          <p className="text-sm text-gray-700 leading-relaxed">{summary.aiNarrative}</p>
        </div>
      </div>

      {/* 错过的事 */}
      {hasMissed && (
        <div className="bg-white rounded-2xl border border-red-100 shadow-sm overflow-hidden">
          <div className="flex items-center gap-2 px-4 pt-3.5 pb-2 border-b border-red-50">
            <AlertCircle className="w-3.5 h-3.5 text-red-400" />
            <span className="text-[11px] font-black text-red-600 uppercase tracking-wide">需要处理</span>
            <span className="ml-auto text-[10px] font-bold text-red-400 bg-red-50 px-2 py-0.5 rounded-full">
              {summary.missedItems.length}项
            </span>
          </div>
          <div className="px-4 py-1">
            {summary.missedItems.map(item => (
              <MissedItemRow key={item.id} item={item} onNavigatePage={onNavigatePage} />
            ))}
          </div>
        </div>
      )}

      {/* 接下来 */}
      {hasUpcoming && (
        <div className="bg-white rounded-2xl border border-blue-100 shadow-sm overflow-hidden">
          <div className="flex items-center gap-2 px-4 pt-3.5 pb-2 border-b border-blue-50">
            <Clock className="w-3.5 h-3.5 text-blue-400" />
            <span className="text-[11px] font-black text-blue-600 uppercase tracking-wide">接下来</span>
          </div>
          <div className="px-4 py-1">
            {summary.upcomingItems.map(item => (
              <UpcomingItemRow key={item.id} item={item} />
            ))}
          </div>
        </div>
      )}

      {/* AI 健康洞察（折叠）*/}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <button
          onClick={() => setInsightExpanded(v => !v)}
          className="w-full flex items-center justify-between px-4 py-3 active:bg-gray-50 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span className="text-[11px] font-black text-indigo-600 uppercase tracking-wide">健康洞察</span>
          </div>
          {insightExpanded
            ? <ChevronUp className="w-4 h-4 text-gray-400" />
            : <ChevronDown className="w-4 h-4 text-gray-400" />
          }
        </button>
        {insightExpanded && (
          <div className="px-4 pb-3 space-y-2 border-t border-gray-50">
            {summary.trends.map((t) => (
              <div key={t.label} className="flex items-center justify-between py-1.5">
                <span className="text-xs text-gray-600">{t.label}</span>
                <div className="flex items-center gap-1.5">
                  {t.direction === 'up'     && <TrendingUp   className="w-3.5 h-3.5 text-red-400" />}
                  {t.direction === 'down'   && <TrendingDown className="w-3.5 h-3.5 text-emerald-400" />}
                  {t.direction === 'stable' && <Minus        className="w-3.5 h-3.5 text-gray-400" />}
                  <span className={`text-[11px] font-bold ${
                    t.direction === 'up' ? 'text-red-500'
                    : t.direction === 'down' ? 'text-emerald-600'
                    : 'text-gray-500'
                  }`}>{t.value}</span>
                </div>
              </div>
            ))}
            {hasScoreDelta && (
              <div className="flex gap-2 pt-1">
                {summary.scoreDelta.hDelta != null && summary.scoreDelta.hDelta !== 0 && (
                  <span className="text-[10px] font-black bg-blue-50 text-blue-600 px-2 py-1 rounded-lg">
                    H分 {summary.scoreDelta.hDelta > 0 ? '+' : ''}{summary.scoreDelta.hDelta}
                  </span>
                )}
                {summary.scoreDelta.pDelta != null && summary.scoreDelta.pDelta !== 0 && (
                  <span className="text-[10px] font-black bg-indigo-50 text-indigo-600 px-2 py-1 rounded-lg">
                    P分 {summary.scoreDelta.pDelta > 0 ? '+' : ''}{summary.scoreDelta.pDelta}
                  </span>
                )}
              </div>
            )}
            <button
              onClick={() => onNavigate('health', 'analysis')}
              className="w-full mt-1 py-2 text-[11px] font-black text-indigo-500 bg-indigo-50 rounded-xl hover:bg-indigo-100 transition-colors"
            >
              查看健康详情 →
            </button>
          </div>
        )}
      </div>

      {/* 行动按钮：动态×2 + 固定"问AI" */}
      <div className="grid grid-cols-3 gap-2 pb-2">
        {summary.suggestedActions.slice(0, 2).map((action) => (
          <button
            key={action.page}
            onClick={() => action.page === 'home'
              ? onNavigate('overview')
              : onNavigatePage(action.page)
            }
            className="flex flex-col items-center gap-1.5 bg-white border border-gray-100 rounded-2xl py-3.5 shadow-sm active:bg-gray-50 transition-colors"
          >
            <div className="w-8 h-8 rounded-xl bg-blue-50 flex items-center justify-center text-blue-500">
              {ACTION_ICONS[action.iconType] ?? <Activity className="w-4 h-4" />}
            </div>
            <span className="text-[10px] font-black text-gray-700 text-center leading-tight">{action.label}</span>
          </button>
        ))}
        <button
          onClick={() => onNavigatePage('medical-assistant')}
          className="flex flex-col items-center gap-1.5 bg-gradient-to-b from-blue-500 to-indigo-600 rounded-2xl py-3.5 shadow-sm active:opacity-90 transition-opacity"
        >
          <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center">
            <MessageCircle className="w-4 h-4 text-white" />
          </div>
          <span className="text-[10px] font-black text-white text-center leading-tight">问 AI</span>
        </button>
      </div>

    </div>
  );
};

export default ContextualBriefCard;
