# 情境感知摘要（效率模式首页）实施计划

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 在参保人端首页新增「效率模式」，AI 根据上次打开时间自动生成情境感知摘要卡，包含错过事项、近期计划、健康洞察和行动按钮。

**Architecture:** 前端新增 `ContextualBriefCard` 组件 + `OverviewTabV2` 双模式切换（localStorage 持久化）+ 后端新增 `GET /health/{key}/contextual-summary` 聚合 API（mock 数据 + 预留 Claude 叙事生成接口）。Task1（前端类型+Mock）→ Task2+Task3 并行（组件+首页集成）；Task4（后端）可与前端并行。

**Tech Stack:** React, TypeScript, Tailwind CSS, Spring Boot 3, Java 17

---

## Task 1: api.ts — 新增 ContextualSummary 类型 + Mock 数据 + API 函数

**Files:**
- Modify: `frontend/api.ts`

在 `MOCK_LTC_ASSESSMENT` 块之后，`getInsuranceRecs` 之前，插入：

```typescript
// ─── 情境感知摘要（效率模式首页）───────────────────────────────────────────
// 架构说明：前端传 since 时间戳，后端返回时间窗内的错过事项+近期计划+AI叙事

export interface MissedItem {
  id: string;
  personaKey: string;
  personaName: string;
  type: 'care-confirm' | 'task' | 'vital-missing' | 'followup';
  title: string;
  daysAgo: number;          // 0 = 今天逾期，1 = 昨天，依此类推
  actionLabel: string;
  actionPage: Page;
}

export interface UpcomingItem {
  id: string;
  personaKey: string;
  personaName: string;
  type: 'appointment' | 'care-service' | 'task-due' | 'followup';
  title: string;
  daysFromNow: number;      // 0 = 今天，1 = 明天，2 = 后天
  dateLabel: string;        // '今天' | '明天' | '后天' | '本周五'
}

export interface ContextualTrend {
  label: string;            // '王大妈血压'
  direction: 'up' | 'down' | 'stable';
  value: string;            // '近7天偏高' | '稳定达标'
}

export interface ContextualSummary {
  timeWindowDays: number;           // 距上次打开天数，由前端传 since 算出
  aiNarrative: string;              // AI 生成的 1-2 句引导语
  missedItems: MissedItem[];
  upcomingItems: UpcomingItem[];
  trends: ContextualTrend[];
  scoreDelta: { hDelta: number; pDelta: number };
  suggestedActions: {
    label: string;
    page: Page;
    iconType: 'activity' | 'check' | 'calendar' | 'chat';
  }[];
}

// Mock 数据：每个 persona 对应不同的摘要场景
export const MOCK_CONTEXTUAL_SUMMARY: Record<string, ContextualSummary> = {
  li_main: {
    timeWindowDays: 3,
    aiNarrative: '欢迎回来，李先生。这3天家里有2件事需要关注：王大妈血压连续未记录，父亲的护理服务也快到确认截止了。',
    missedItems: [
      { id: 'm1', personaKey: 'li_mother', personaName: '王大妈', type: 'vital-missing', title: '血压连续2天未记录', daysAgo: 2, actionLabel: '补录', actionPage: 'blood-pressure' },
      { id: 'm2', personaKey: 'li_father', personaName: '李大爷', type: 'care-confirm',  title: '护理服务确认已过期', daysAgo: 1, actionLabel: '立即处理', actionPage: 'care-confirm' },
    ],
    upcomingItems: [
      { id: 'u1', personaKey: 'li_mother', personaName: '王大妈', type: 'appointment',   title: '慢病复诊', daysFromNow: 1, dateLabel: '明天' },
      { id: 'u2', personaKey: 'li_father', personaName: '李大爷', type: 'care-service',  title: '长护服务到期确认', daysFromNow: 2, dateLabel: '后天' },
    ],
    trends: [
      { label: '王大妈血压', direction: 'up',     value: '近7天偏高，需关注' },
      { label: '李大爷护理完成率', direction: 'up', value: '较上周 +20%' },
    ],
    scoreDelta: { hDelta: 2, pDelta: 0 },
    suggestedActions: [
      { label: '记录血压',    page: 'blood-pressure', iconType: 'activity' },
      { label: '确认护理',    page: 'care-confirm',    iconType: 'check' },
    ],
  },
  li_father: {
    timeWindowDays: 1,
    aiNarrative: '早上好，李大爷。今天有1项护理服务需要确认，用药提醒也在等您。',
    missedItems: [],
    upcomingItems: [
      { id: 'u1', personaKey: 'li_father', personaName: '您', type: 'care-service', title: '今日长护服务确认', daysFromNow: 0, dateLabel: '今天' },
    ],
    trends: [
      { label: '血压', direction: 'stable', value: '近7天稳定达标' },
    ],
    scoreDelta: { hDelta: 0, pDelta: 0 },
    suggestedActions: [
      { label: '确认护理',   page: 'care-confirm',  iconType: 'check' },
      { label: '今日用药',   page: 'online-rx',     iconType: 'activity' },
    ],
  },
  li_mother: {
    timeWindowDays: 2,
    aiNarrative: '王大妈，这2天的血糖记录有一天缺失，建议今天补上，明天还有复诊安排。',
    missedItems: [
      { id: 'm1', personaKey: 'li_mother', personaName: '您', type: 'vital-missing', title: '血糖昨日未记录', daysAgo: 1, actionLabel: '补录', actionPage: 'blood-glucose' },
    ],
    upcomingItems: [
      { id: 'u1', personaKey: 'li_mother', personaName: '您', type: 'appointment', title: '糖尿病门慢特复诊', daysFromNow: 1, dateLabel: '明天' },
    ],
    trends: [
      { label: '空腹血糖', direction: 'stable', value: '近14天控制达标' },
    ],
    scoreDelta: { hDelta: 1, pDelta: 0 },
    suggestedActions: [
      { label: '记录血糖',   page: 'blood-glucose', iconType: 'activity' },
      { label: '查看复诊',   page: 'appointment',   iconType: 'calendar' },
    ],
  },
  li_wife: {
    timeWindowDays: 7,
    aiNarrative: '好久不见，张女士！这周健康任务完成情况不错，有一张体检报告还没上传，顺手处理一下吧。',
    missedItems: [
      { id: 'm1', personaKey: 'li_wife', personaName: '您', type: 'task', title: '体检报告待上传', daysAgo: 3, actionLabel: '上传报告', actionPage: 'medical-assistant' },
    ],
    upcomingItems: [
      { id: 'u1', personaKey: 'li_wife', personaName: '您', type: 'task-due', title: '女性专项筛查任务', daysFromNow: 2, dateLabel: '后天' },
    ],
    trends: [
      { label: 'H 健康分', direction: 'up', value: '本周预计 +3' },
    ],
    scoreDelta: { hDelta: 3, pDelta: 1 },
    suggestedActions: [
      { label: '上传报告',   page: 'medical-assistant', iconType: 'activity' },
      { label: '查看任务',   page: 'home',              iconType: 'check' },
    ],
  },
  li_child: {
    timeWindowDays: 1,
    aiNarrative: '今日提示：孩子的视力检查预约还未安排，建议本周内完成。',
    missedItems: [],
    upcomingItems: [
      { id: 'u1', personaKey: 'li_child', personaName: '孩子', type: 'task-due', title: '视力检查待预约', daysFromNow: 0, dateLabel: '今天' },
    ],
    trends: [
      { label: '健康任务', direction: 'stable', value: '本周全部完成' },
    ],
    scoreDelta: { hDelta: 0, pDelta: 0 },
    suggestedActions: [
      { label: '预约检查',  page: 'appointment',      iconType: 'calendar' },
      { label: '健康档案',  page: 'medical-assistant', iconType: 'chat' },
    ],
  },
};

export const getContextualSummary = (key: string, since: number): Promise<ContextualSummary> =>
  request<ContextualSummary>(`/health/${key}/contextual-summary?since=${since}`)
    .catch(() => MOCK_CONTEXTUAL_SUMMARY[key] ?? MOCK_CONTEXTUAL_SUMMARY['li_main']);
```

**Verification:**
```bash
cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit 2>&1 | grep "api.ts"
```
期望：无输出

---

## Task 2: 新建 ContextualBriefCard.tsx — 效率模式主组件

**Files:**
- Create: `frontend/components/ContextualBriefCard.tsx`

```typescript
import React, { useState, useEffect } from 'react';
import {
  Bot, Activity, CheckCircle, Calendar, MessageCircle,
  ChevronDown, ChevronUp, TrendingUp, TrendingDown, Minus,
  AlertCircle, Clock, Loader2
} from 'lucide-react';
import { PersonaKey, Page, MainTab, HealthSubTab } from '../types';
import {
  ContextualSummary, MissedItem, UpcomingItem,
  getContextualSummary, MOCK_CONTEXTUAL_SUMMARY
} from '../api';

interface ContextualBriefCardProps {
  persona: PersonaKey;
  sinceTimestamp: number;           // localStorage に保存した前回打开时间
  onNavigatePage: (page: Page) => void;
  onNavigate: (tab: MainTab, subTab?: HealthSubTab) => void;
}

// ── アイコンマッパー ──────────────────────────────────────────────────────────
const ACTION_ICONS: Record<string, React.ReactNode> = {
  activity: <Activity className="w-4 h-4" />,
  check:    <CheckCircle className="w-4 h-4" />,
  calendar: <Calendar className="w-4 h-4" />,
  chat:     <MessageCircle className="w-4 h-4" />,
};

// ── 時間窗ラベル ─────────────────────────────────────────────────────────────
function getWindowLabel(days: number): string {
  if (days <= 0) return '今日早报';
  if (days === 1) return '昨日以来';
  if (days <= 3) return `近${days}天情况`;
  if (days <= 7) return '本周情况';
  return '近期情况';
}

// ── MissedItemRow ─────────────────────────────────────────────────────────────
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

// ── UpcomingItemRow ───────────────────────────────────────────────────────────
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

// ── 主组件 ────────────────────────────────────────────────────────────────────
const ContextualBriefCard: React.FC<ContextualBriefCardProps> = ({
  persona, sinceTimestamp, onNavigatePage, onNavigate
}) => {
  const [summary, setSummary] = useState<ContextualSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [insightExpanded, setInsightExpanded] = useState(false);

  useEffect(() => {
    setLoading(true);
    setSummary(null);
    getContextualSummary(persona, sinceTimestamp)
      .then(setSummary)
      .catch(() => setSummary(MOCK_CONTEXTUAL_SUMMARY[persona] ?? MOCK_CONTEXTUAL_SUMMARY['li_main']))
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

  if (!summary) return null;

  const windowLabel = getWindowLabel(summary.timeWindowDays);
  const hasMissed   = summary.missedItems.length > 0;
  const hasUpcoming = summary.upcomingItems.length > 0;
  const hasScoreDelta = summary.scoreDelta.hDelta !== 0 || summary.scoreDelta.pDelta !== 0;

  return (
    <div className="px-4 pt-4 pb-2 space-y-3">

      {/* ── AI 叙事卡 ───────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {/* 标题栏 */}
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
        {/* AI 叙事文字 */}
        <div className="px-4 py-3">
          <p className="text-sm text-gray-700 leading-relaxed">{summary.aiNarrative}</p>
        </div>
      </div>

      {/* ── 错过的事 ─────────────────────────────────────────────────────── */}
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

      {/* ── 接下来 ───────────────────────────────────────────────────────── */}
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

      {/* ── AI 健康洞察（折叠）───────────────────────────────────────────── */}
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
            {/* 趋势 */}
            {summary.trends.map((t, i) => (
              <div key={i} className="flex items-center justify-between py-1.5">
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
            {/* 分数变化 */}
            {hasScoreDelta && (
              <div className="flex gap-2 pt-1">
                {summary.scoreDelta.hDelta !== 0 && (
                  <span className="text-[10px] font-black bg-blue-50 text-blue-600 px-2 py-1 rounded-lg">
                    H分 {summary.scoreDelta.hDelta > 0 ? '+' : ''}{summary.scoreDelta.hDelta}
                  </span>
                )}
                {summary.scoreDelta.pDelta !== 0 && (
                  <span className="text-[10px] font-black bg-indigo-50 text-indigo-600 px-2 py-1 rounded-lg">
                    P分 {summary.scoreDelta.pDelta > 0 ? '+' : ''}{summary.scoreDelta.pDelta}
                  </span>
                )}
              </div>
            )}
            {/* 查看详情入口 */}
            <button
              onClick={() => onNavigate('health', 'analysis')}
              className="w-full mt-1 py-2 text-[11px] font-black text-indigo-500 bg-indigo-50 rounded-xl hover:bg-indigo-100 transition-colors"
            >
              查看健康详情 →
            </button>
          </div>
        )}
      </div>

      {/* ── 行动按钮：动态×2 + 固定"问AI" ─────────────────────────────── */}
      <div className="grid grid-cols-3 gap-2 pb-2">
        {summary.suggestedActions.slice(0, 2).map((action, i) => (
          <button
            key={i}
            onClick={() => action.page === 'home'
              ? onNavigate('overview')
              : onNavigatePage(action.page)
            }
            className="flex flex-col items-center gap-1.5 bg-white border border-gray-100 rounded-2xl py-3.5 shadow-sm active:bg-gray-50 transition-colors"
          >
            <div className="w-8 h-8 rounded-xl bg-blue-50 flex items-center justify-center text-blue-500">
              {ACTION_ICONS[action.iconType]}
            </div>
            <span className="text-[10px] font-black text-gray-700 text-center leading-tight">{action.label}</span>
          </button>
        ))}
        {/* 固定：问 AI */}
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

// ── Sparkles を lucide から import するための workaround ─────────────────────
import { Sparkles } from 'lucide-react';

export default ContextualBriefCard;
```

> ⚠️ 注意：`Sparkles` 需要从 lucide-react 导入，将上方 import 块末尾加入 `Sparkles`，并删除文件末尾的重复 import 行。正确的顶部 import 为：
> ```typescript
> import {
>   Bot, Activity, CheckCircle, Calendar, MessageCircle,
>   ChevronDown, ChevronUp, TrendingUp, TrendingDown, Minus,
>   AlertCircle, Clock, Loader2, Sparkles
> } from 'lucide-react';
> ```
> 文件末尾不再有 `import { Sparkles }` 行。

**Verification:**
```bash
cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit 2>&1 | grep "ContextualBriefCard"
```
期望：无输出

---

## Task 3: OverviewTabV2.tsx — 双模式切换集成

**Files:**
- Modify: `frontend/components/OverviewTabV2.tsx`

### Step 1: 更新 import

找到：
```typescript
import { getOverview, completeTask, TaskData, InsuranceRec, MOCK_INS_RECS, getInsuranceRecs } from '../api';
```
替换为：
```typescript
import { getOverview, completeTask, TaskData, InsuranceRec, MOCK_INS_RECS, getInsuranceRecs, getContextualSummary } from '../api';
import ContextualBriefCard from './ContextualBriefCard';
```

### Step 2: 在组件 state 区增加模式管理（在 `const [insRecs, setInsRecs]` 之后插入）

找到：
```typescript
const OverviewTabV2: React.FC<OverviewTabV2Props> = ({ persona, onNavigate, onNavigatePage }) => {
```
在组件函数体内，所有 useState 声明区，找到最后一个 state（例如 `const [insRecs, setInsRecs]`），在它之后插入：

```typescript
  // ── 效率模式 & 时间窗管理 ──────────────────────────────────────────────
  const [viewMode, setViewMode] = useState<'info' | 'efficiency'>(() => {
    return (localStorage.getItem('hgi_view_mode') as 'info' | 'efficiency') ?? 'info';
  });
  const [sinceTimestamp] = useState<number>(() => {
    const last = localStorage.getItem('hgi_last_open');
    const now  = Date.now();
    // 更新本次打开时间
    localStorage.setItem('hgi_last_open', String(now));
    return last ? Number(last) : now - 86400_000; // 无记录则默认1天前
  });
  const [showModePrompt, setShowModePrompt] = useState<boolean>(() => {
    const count     = Number(localStorage.getItem('hgi_open_count') ?? '0') + 1;
    const prompted  = localStorage.getItem('hgi_mode_prompted') === 'true';
    const isMode    = (localStorage.getItem('hgi_view_mode') ?? 'info') !== 'info';
    // 每次 mount 累加计数（session 唯一：用 sessionStorage 防重复）
    if (!sessionStorage.getItem('hgi_session_counted')) {
      localStorage.setItem('hgi_open_count', String(count));
      sessionStorage.setItem('hgi_session_counted', '1');
    }
    return count === 5 && !prompted && !isMode;
  });

  const switchToEfficiency = () => {
    setViewMode('efficiency');
    localStorage.setItem('hgi_view_mode', 'efficiency');
    setShowModePrompt(false);
    localStorage.setItem('hgi_mode_prompted', 'true');
  };

  const switchToInfo = () => {
    setViewMode('info');
    localStorage.setItem('hgi_view_mode', 'info');
  };

  const dismissPrompt = () => {
    setShowModePrompt(false);
    localStorage.setItem('hgi_mode_prompted', 'true');
  };
```

### Step 3: 在 HGI 英雄区右上角加模式切换按钮

找到（英雄区内的标题行）：
```typescript
          <p className="text-[10px] font-bold tracking-widest text-slate-400 uppercase mb-3">
            健康保障指数 (HGI)
          </p>
```
替换为：
```typescript
          <div className="flex items-center justify-between mb-3">
            <p className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">
              健康保障指数 (HGI)
            </p>
            {viewMode === 'info' ? (
              <button
                onClick={switchToEfficiency}
                className="flex items-center gap-1 text-[9px] font-black text-blue-300 bg-blue-500/20 hover:bg-blue-500/30 px-2.5 py-1 rounded-full transition-colors"
              >
                ⚡ 效率模式
              </button>
            ) : (
              <button
                onClick={switchToInfo}
                className="flex items-center gap-1 text-[9px] font-black text-slate-400 bg-slate-700/50 hover:bg-slate-700 px-2.5 py-1 rounded-full transition-colors"
              >
                ↩ 信息模式
              </button>
            )}
          </div>
```

### Step 4: 在 HGI 英雄区之后，效率模式分支渲染 ContextualBriefCard

找到英雄区结束的注释行（在 `{/* ── A: HGI 英雄区 */}` 整块之后，`{/* ── B: 今日提醒 */}` 之前）：

找到：
```typescript
      {/* ── B:
```
（注意：精确匹配，不同文件里 B 区注释可能略有不同，找到英雄区 `</div>` 关闭后紧接的下一个区块注释）

在它之前插入：
```typescript
      {/* ── 效率模式：直接渲染情境摘要，跳过 B/C/D/E 区 ────────────── */}
      {viewMode === 'efficiency' && (
        <ContextualBriefCard
          persona={persona}
          sinceTimestamp={sinceTimestamp}
          onNavigatePage={onNavigatePage}
          onNavigate={onNavigate}
        />
      )}
      {viewMode === 'efficiency' ? null : (
        <>{/* 信息模式：渲染原有 B/C/D/E 区，用 Fragment 包裹 */}
```

然后在文件 `return` 的最后 `</div>` 之前（关闭 `pb-32 bg-gray-50` 外层 div 前），插入：
```typescript
        </>
      )}
```

> ⚠️ 操作说明：这步骤需要找到原来 B/C/D/E 四个区块（今日提醒、健康路径任务、90天挑战、商保推荐）的整体，用 Fragment `<>...</>` 包裹，然后整个放进 `viewMode !== 'efficiency'` 的条件里。最简单的做法是找到原 B 区开始行和最后的 `</div>`（关闭外层 `pb-32` 的那个），在中间加 Fragment 包裹，如上所示。

### Step 5: 在文件末尾（return 的最后 div 关闭之前）添加第5次提示浮层

在最后的 `</div>` 关闭之前插入：
```typescript
      {/* ── 第5次打开引导提示 ─────────────────────────────────────────── */}
      {showModePrompt && viewMode === 'info' && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 w-[calc(100%-32px)] max-w-sm z-40 animate-in slide-in-from-bottom duration-300">
          <div className="bg-gray-900 rounded-2xl p-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-blue-500/20 flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-base">⚡</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-black text-white mb-0.5">试试效率模式？</p>
                <p className="text-[11px] text-gray-400 leading-relaxed">你已经熟悉 HGI 了，AI 可以帮你每次打开直接看到最重要的事。</p>
              </div>
            </div>
            <div className="flex gap-2 mt-3">
              <button
                onClick={dismissPrompt}
                className="flex-1 py-2 text-xs font-bold text-gray-400 bg-gray-800 rounded-xl hover:bg-gray-700 transition-colors"
              >
                稍后再说
              </button>
              <button
                onClick={switchToEfficiency}
                className="flex-1 py-2 text-xs font-black text-white bg-blue-500 rounded-xl hover:bg-blue-600 transition-colors"
              >
                现在试试 →
              </button>
            </div>
          </div>
        </div>
      )}
```

**Verification:**
```bash
cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit 2>&1 | grep -E "OverviewTabV2|ContextualBriefCard"
```
期望：无输出

---

## Task 4: 后端 — ContextualSummary API（Mock 数据 + 预留 Claude 接口）

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/crossend/ContextualSummaryDto.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/crossend/ContextualSummaryService.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/crossend/ContextualSummaryController.java`

### 4a: ContextualSummaryDto.java

```java
package com.hgi.healtharchive.domain.crossend;

import lombok.Data;
import java.util.List;

@Data
public class ContextualSummaryDto {

    private int timeWindowDays;
    private String aiNarrative;
    private List<MissedItemDto> missedItems;
    private List<UpcomingItemDto> upcomingItems;
    private List<TrendDto> trends;
    private ScoreDeltaDto scoreDelta;
    private List<SuggestedActionDto> suggestedActions;

    @Data
    public static class MissedItemDto {
        private String id;
        private String personaKey;
        private String personaName;
        private String type;        // care-confirm | task | vital-missing | followup
        private String title;
        private int daysAgo;
        private String actionLabel;
        private String actionPage;
    }

    @Data
    public static class UpcomingItemDto {
        private String id;
        private String personaKey;
        private String personaName;
        private String type;
        private String title;
        private int daysFromNow;
        private String dateLabel;
    }

    @Data
    public static class TrendDto {
        private String label;
        private String direction;   // up | down | stable
        private String value;
    }

    @Data
    public static class ScoreDeltaDto {
        private int hDelta;
        private int pDelta;
    }

    @Data
    public static class SuggestedActionDto {
        private String label;
        private String page;
        private String iconType;    // activity | check | calendar | chat
    }
}
```

### 4b: ContextualSummaryService.java

```java
package com.hgi.healtharchive.domain.crossend;

import org.springframework.stereotype.Service;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class ContextualSummaryService {

    /**
     * 返回情境感知摘要。
     * 当前为 Mock 实现；TODO: 替换为真实数据聚合 + Claude API 叙事生成。
     *
     * @param personaKey  参保人 key（li_main / li_father / li_mother / li_wife / li_child）
     * @param since       上次打开时间戳（毫秒）
     */
    public ContextualSummaryDto getSummary(String personaKey, long since) {
        long nowMs = Instant.now().toEpochMilli();
        int days   = (int) ChronoUnit.DAYS.between(
            Instant.ofEpochMilli(since), Instant.ofEpochMilli(nowMs)
        );

        // ── 生成 AI 叙事（Mock 模板；TODO: 接 Claude API）────────────────
        String narrative = buildNarrative(personaKey, days);

        // ── Mock 数据：按 persona 返回场景化数据 ─────────────────────────
        ContextualSummaryDto dto = new ContextualSummaryDto();
        dto.setTimeWindowDays(days);
        dto.setAiNarrative(narrative);
        dto.setMissedItems(buildMissedItems(personaKey));
        dto.setUpcomingItems(buildUpcomingItems(personaKey));
        dto.setTrends(buildTrends(personaKey));
        dto.setScoreDelta(buildScoreDelta(personaKey));
        dto.setSuggestedActions(buildActions(personaKey));
        return dto;
    }

    // ── AI 叙事模板（Mock）──────────────────────────────────────────────────
    // TODO: 替换为调用 Claude API：
    //   String prompt = "以下是用户家庭健康摘要，请用1-2句中文温和地概括最需要关注的事，不超过50字：\n" + data;
    //   return claudeApiClient.complete(prompt);
    private String buildNarrative(String key, int days) {
        Map<String, String> narratives = Map.of(
            "li_main",   days <= 1
                ? "今天家里有2件待办：王大妈血压需要关注，李大爷护理服务快到截止了。"
                : "欢迎回来，李先生！这" + days + "天家里有几件事需要处理，请逐一确认。",
            "li_father", "今天有1项护理服务需要确认，用药提醒也在等您。",
            "li_mother", days <= 1
                ? "王大妈，今天的血糖记录完成了吗？明天还有复诊安排。"
                : "欢迎回来！这" + days + "天血糖有一天记录缺失，建议今天补上。",
            "li_wife",   "张女士，体检报告还没上传，顺手处理一下吧，后天还有健康任务。",
            "li_child",  "孩子的视力检查预约还未安排，建议本周内完成。"
        );
        return narratives.getOrDefault(key, "您好！请查看以下待处理事项。");
    }

    private List<ContextualSummaryDto.MissedItemDto> buildMissedItems(String key) {
        List<ContextualSummaryDto.MissedItemDto> items = new ArrayList<>();
        if ("li_main".equals(key)) {
            items.add(missedItem("m1", "li_mother", "王大妈", "vital-missing", "血压连续2天未记录", 2, "补录", "blood-pressure"));
            items.add(missedItem("m2", "li_father", "李大爷", "care-confirm",  "护理服务确认已过期", 1, "立即处理", "care-confirm"));
        } else if ("li_mother".equals(key)) {
            items.add(missedItem("m1", "li_mother", "您", "vital-missing", "血糖昨日未记录", 1, "补录", "blood-glucose"));
        } else if ("li_wife".equals(key)) {
            items.add(missedItem("m1", "li_wife", "您", "task", "体检报告待上传", 3, "上传报告", "medical-assistant"));
        }
        return items;
    }

    private List<ContextualSummaryDto.UpcomingItemDto> buildUpcomingItems(String key) {
        List<ContextualSummaryDto.UpcomingItemDto> items = new ArrayList<>();
        if ("li_main".equals(key)) {
            items.add(upcomingItem("u1", "li_mother", "王大妈", "appointment",  "慢病复诊",          1, "明天"));
            items.add(upcomingItem("u2", "li_father", "李大爷", "care-service", "长护服务到期确认",   2, "后天"));
        } else if ("li_father".equals(key)) {
            items.add(upcomingItem("u1", "li_father", "您", "care-service", "今日长护服务确认", 0, "今天"));
        } else if ("li_mother".equals(key)) {
            items.add(upcomingItem("u1", "li_mother", "您", "appointment", "糖尿病门慢特复诊", 1, "明天"));
        } else if ("li_child".equals(key)) {
            items.add(upcomingItem("u1", "li_child", "孩子", "task-due", "视力检查待预约", 0, "今天"));
        }
        return items;
    }

    private List<ContextualSummaryDto.TrendDto> buildTrends(String key) {
        Map<String, List<ContextualSummaryDto.TrendDto>> map = Map.of(
            "li_main",   List.of(trend("王大妈血压", "up", "近7天偏高，需关注"), trend("李大爷护理完成率", "up", "较上周 +20%")),
            "li_father", List.of(trend("血压", "stable", "近7天稳定达标")),
            "li_mother", List.of(trend("空腹血糖", "stable", "近14天控制达标")),
            "li_wife",   List.of(trend("H 健康分", "up", "本周预计 +3")),
            "li_child",  List.of(trend("健康任务", "stable", "本周全部完成"))
        );
        return map.getOrDefault(key, List.of());
    }

    private ContextualSummaryDto.ScoreDeltaDto buildScoreDelta(String key) {
        ContextualSummaryDto.ScoreDeltaDto d = new ContextualSummaryDto.ScoreDeltaDto();
        if ("li_main".equals(key))  { d.setHDelta(2); d.setPDelta(0); }
        else if ("li_wife".equals(key)) { d.setHDelta(3); d.setPDelta(1); }
        else if ("li_mother".equals(key)) { d.setHDelta(1); d.setPDelta(0); }
        return d;
    }

    private List<ContextualSummaryDto.SuggestedActionDto> buildActions(String key) {
        Map<String, List<ContextualSummaryDto.SuggestedActionDto>> map = Map.of(
            "li_main",   List.of(action("记录血压", "blood-pressure", "activity"), action("确认护理", "care-confirm", "check")),
            "li_father", List.of(action("确认护理",  "care-confirm",  "check"),    action("今日用药",  "online-rx",      "activity")),
            "li_mother", List.of(action("记录血糖",  "blood-glucose", "activity"), action("查看复诊",  "appointment",    "calendar")),
            "li_wife",   List.of(action("上传报告",  "medical-assistant", "activity"), action("查看任务", "home", "check")),
            "li_child",  List.of(action("预约检查",  "appointment",   "calendar"), action("健康档案",  "medical-assistant", "chat"))
        );
        return map.getOrDefault(key, List.of());
    }

    // ── 工具方法 ──────────────────────────────────────────────────────────────
    private ContextualSummaryDto.MissedItemDto missedItem(
        String id, String pKey, String pName, String type, String title,
        int daysAgo, String label, String page) {
        ContextualSummaryDto.MissedItemDto item = new ContextualSummaryDto.MissedItemDto();
        item.setId(id); item.setPersonaKey(pKey); item.setPersonaName(pName);
        item.setType(type); item.setTitle(title); item.setDaysAgo(daysAgo);
        item.setActionLabel(label); item.setActionPage(page);
        return item;
    }

    private ContextualSummaryDto.UpcomingItemDto upcomingItem(
        String id, String pKey, String pName, String type, String title,
        int days, String label) {
        ContextualSummaryDto.UpcomingItemDto item = new ContextualSummaryDto.UpcomingItemDto();
        item.setId(id); item.setPersonaKey(pKey); item.setPersonaName(pName);
        item.setType(type); item.setTitle(title); item.setDaysFromNow(days); item.setDateLabel(label);
        return item;
    }

    private ContextualSummaryDto.TrendDto trend(String label, String dir, String value) {
        ContextualSummaryDto.TrendDto t = new ContextualSummaryDto.TrendDto();
        t.setLabel(label); t.setDirection(dir); t.setValue(value);
        return t;
    }

    private ContextualSummaryDto.SuggestedActionDto action(String label, String page, String icon) {
        ContextualSummaryDto.SuggestedActionDto a = new ContextualSummaryDto.SuggestedActionDto();
        a.setLabel(label); a.setPage(page); a.setIconType(icon);
        return a;
    }
}
```

### 4c: ContextualSummaryController.java

```java
package com.hgi.healtharchive.domain.crossend;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/health")
@RequiredArgsConstructor
public class ContextualSummaryController {

    private final ContextualSummaryService service;

    /**
     * GET /health/{key}/contextual-summary?since={timestamp}
     *
     * 返回参保人的情境感知摘要，时间窗由 since 参数决定。
     * Mock 阶段：忽略 since 具体值，仅用于计算 timeWindowDays。
     * 生产阶段：聚合 care_confirm_records / pathway_health_tasks / appointments / health_metrics
     *          并调用 Claude API 生成 aiNarrative。
     */
    @GetMapping("/{key}/contextual-summary")
    public ResponseEntity<ContextualSummaryDto> getContextualSummary(
        @PathVariable String key,
        @RequestParam(defaultValue = "0") long since
    ) {
        return ResponseEntity.ok(service.getSummary(key, since));
    }
}
```

**Verification:**
```bash
cd /Users/qq.huang/GRYBY/backend && ~/LAB/apache-maven-3.9.9/bin/mvn compile -q 2>&1 | tail -5
```
期望：`BUILD SUCCESS`（无编译错误）

---

## 执行顺序

```
Task 1 (api.ts 类型+Mock)
    ↓
Task 2 (ContextualBriefCard) ──┐
                                ├── 可并行
Task 3 (OverviewTabV2 集成) ───┘

Task 4 (后端 API) ── 与前端完全独立，可单独并行
```

建议分组：
- **前端 Agent A**：Task 1 → Task 2 → Task 3（顺序执行）
- **后端 Agent B**：Task 4（独立执行）
