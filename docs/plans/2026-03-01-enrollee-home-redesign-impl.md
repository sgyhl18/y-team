# 参保人首页重设计实现计划

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 重写参保人首页（OverviewTab），构建 HGI 英雄区 + 家庭提醒 + 本周焦点 + AI悬浮球，并通过独立预览页面供用户确认后再替换。

**Architecture:** 创建 `OverviewTabV2.tsx`（不动现有 `OverviewTab.tsx`），配套新建 `frontend/preview.html` + `frontend/preview.tsx` 预览入口，用户访问 `http://localhost:5173/preview.html` 查看效果。确认后替换只需改 `App.tsx` 一行 import。

**Tech Stack:** React 18 + TypeScript + Tailwind CSS + lucide-react，无新依赖

**设计文档：** `docs/plans/2026-03-01-enrollee-home-redesign-design.md`

---

## Task 1：创建预览入口（preview.html + preview.tsx）

**Files:**
- Create: `frontend/preview.html`
- Create: `frontend/preview.tsx`

### Step 1：创建 preview.html

```html
<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>首页重设计预览 · HGI</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/preview.tsx"></script>
  </body>
</html>
```

### Step 2：创建 preview.tsx

```tsx
import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import OverviewTabV2 from './components/OverviewTabV2';
import { PersonaKey } from './types';
import './index.css';

const PERSONAS: { key: PersonaKey; label: string }[] = [
  { key: 'li_main',   label: '李先生（主）' },
  { key: 'li_father', label: '李大爷' },
  { key: 'li_mother', label: '王大妈' },
  { key: 'li_wife',   label: '张女士' },
  { key: 'li_child',  label: '李小朋友' },
];

const PreviewApp: React.FC = () => {
  const [persona, setPersona] = useState<PersonaKey>('li_main');

  return (
    <div className="min-h-screen bg-gray-200 flex flex-col items-center py-8 gap-4">
      {/* Persona switcher */}
      <div className="flex gap-2 flex-wrap justify-center">
        {PERSONAS.map(p => (
          <button
            key={p.key}
            onClick={() => setPersona(p.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
              persona === p.key
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Phone frame */}
      <div className="w-[390px] h-[844px] bg-white rounded-[40px] shadow-2xl overflow-hidden border-4 border-gray-800 relative">
        {/* Status bar */}
        <div className="h-11 bg-gray-900 flex items-center justify-between px-6">
          <span className="text-white text-xs font-bold">9:41</span>
          <div className="flex gap-1.5 items-center">
            <div className="w-4 h-2 border border-white/70 rounded-sm">
              <div className="w-3/4 h-full bg-white/70 rounded-sm" />
            </div>
          </div>
        </div>

        {/* Header */}
        <div className="bg-white px-4 py-3 flex items-center justify-between border-b border-gray-100">
          <span className="text-sm font-black text-gray-900">健康保障总览</span>
          <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
            <span className="text-xs font-bold text-blue-600">李</span>
          </div>
        </div>

        {/* Content */}
        <div className="overflow-y-auto h-[calc(844px-44px-52px-64px)]">
          <OverviewTabV2
            persona={persona}
            onNavigate={(tab, subTab) => console.log('navigate', tab, subTab)}
            onNavigatePage={(page) => console.log('page', page)}
          />
        </div>

        {/* Tab bar */}
        <div className="absolute bottom-0 left-0 right-0 h-16 bg-white border-t border-gray-100 flex items-center justify-around px-2">
          {['总览','健康','保障','档案','我的'].map((t, i) => (
            <div key={t} className={`flex flex-col items-center gap-0.5 ${i === 0 ? 'text-blue-600' : 'text-gray-400'}`}>
              <div className="w-5 h-5 bg-current rounded opacity-40" />
              <span className="text-[10px] font-bold">{t}</span>
            </div>
          ))}
        </div>
      </div>

      <p className="text-xs text-gray-500">预览版 · 确认后替换现有首页</p>
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(<PreviewApp />);
```

### Step 3：在 vite.config.ts 添加 preview 入口

先读取当前 vite.config.ts：

```bash
cat /Users/qq.huang/GRYBY/frontend/vite.config.ts
```

找到 `build.rollupOptions.input`（或没有则添加），确保包含 preview 入口。示例：

```typescript
// vite.config.ts 的 build.rollupOptions.input 部分
input: {
  main:     'index.html',
  admin:    'admin.html',
  doctor:   'doctor.html',
  caregiver:'caregiver.html',
  preview:  'preview.html',   // 新增这行
},
```

### Step 4：验证预览页可访问

```bash
cd /Users/qq.huang/GRYBY/frontend
# 如果 dev server 已运行：
# 浏览器访问 http://localhost:5173/preview.html
# 如果未运行，先启动：
npm run dev
```

预期：访问 `http://localhost:5173/preview.html` 看到 Persona 切换按钮 + 手机框架（目前空白，因为 OverviewTabV2 还不存在）

---

## Task 2：搭建 OverviewTabV2 骨架 + HGI 英雄区

**Files:**
- Create: `frontend/components/OverviewTabV2.tsx`

### Step 1：创建文件骨架

完整文件（含 HGI 英雄区，其他模块先占位）：

```tsx
import React, { useState, useEffect } from 'react';
import {
  ChevronRight, Activity, Calendar, FileText, UserPlus,
  Zap, Bell, Pill, Clock, Flame, Bot, TrendingUp, TrendingDown,
  Minus, Shield, Star
} from 'lucide-react';
import { MainTab, HealthSubTab, Page, PersonaKey } from '../types';
import { getOverview, completeTask, TaskData } from '../api';

interface OverviewTabV2Props {
  persona: PersonaKey;
  onNavigate: (tab: MainTab, subTab?: HealthSubTab) => void;
  onNavigatePage: (page: Page) => void;
}

// ─── Mock 数据：同龄对比 + 月度趋势 ──────────────────────────────────────────

const peerData: Record<PersonaKey, { percentile: number; group: string }> = {
  li_main:   { percentile: 35, group: '同龄男性' },
  li_father: { percentile: 28, group: '同龄男性' },
  li_mother: { percentile: 42, group: '同龄女性' },
  li_wife:   { percentile: 18, group: '同龄女性' },
  li_child:  { percentile: 12, group: '同龄儿童' },
};

const monthDeltaData: Record<PersonaKey, number> = {
  li_main:   3,
  li_father: -1,
  li_mother: 2,
  li_wife:   5,
  li_child:  0,
};

// ─── 家庭高优提醒（仅 li_main 视角冒泡家人） ──────────────────────────────

type ReminderItem = {
  owner: string;
  icon: React.ReactNode;
  label: string;
  urgency: 'high' | 'normal';
  page: Page;
};

const familyHighPriorityReminders: Record<PersonaKey, ReminderItem[]> = {
  li_main: [
    { owner: '您',  icon: <Activity className="w-3.5 h-3.5" />, label: '血压未记录', urgency: 'high', page: 'blood-pressure' },
    { owner: '父亲', icon: <Calendar className="w-3.5 h-3.5" />, label: '长护服务今日截止', urgency: 'high', page: 'care-confirm' },
    { owner: '您',  icon: <FileText className="w-3.5 h-3.5" />, label: '体检报告待上传', urgency: 'normal', page: 'medical-assistant' },
  ],
  li_father: [
    { owner: '您', icon: <Pill className="w-3.5 h-3.5" />, label: '今日用药提醒', urgency: 'high', page: 'care-confirm' },
    { owner: '您', icon: <Calendar className="w-3.5 h-3.5" />, label: '明天长护服务确认', urgency: 'normal', page: 'care-confirm' },
  ],
  li_mother: [
    { owner: '您', icon: <Pill className="w-3.5 h-3.5" />, label: '降糖药 · 今日服', urgency: 'high', page: 'medical-assistant' },
    { owner: '您', icon: <Activity className="w-3.5 h-3.5" />, label: '血糖未记录', urgency: 'normal', page: 'blood-pressure' },
  ],
  li_wife: [
    { owner: '您', icon: <FileText className="w-3.5 h-3.5" />, label: '体检报告待上传', urgency: 'high', page: 'medical-assistant' },
  ],
  li_child: [
    { owner: '您', icon: <Calendar className="w-3.5 h-3.5" />, label: '3月视力复查到期', urgency: 'high', page: 'appointment' },
  ],
};

// ─── 90天挑战进度 ─────────────────────────────────────────────────────────

const challengeProgress: Record<PersonaKey, { day: number; total: number; unlockLabel: string }> = {
  li_main:   { day: 23, total: 90, unlockLabel: '就医绿通 + 专属顾问' },
  li_father: { day: 67, total: 90, unlockLabel: '照护资源优先排期' },
  li_mother: { day: 45, total: 90, unlockLabel: '门诊专家绿通 + 陪诊' },
  li_wife:   { day: 12, total: 90, unlockLabel: '就医绿通 + 专属顾问' },
  li_child:  { day: 38, total: 90, unlockLabel: '活力GO + 专业陪诊' },
};

// ─── 快捷操作配置 ─────────────────────────────────────────────────────────

type ActionId = 'appointment' | 'bp' | 'online-rx' | 'family-doctor' | 'care' | 'upload';

const actionConfig: Record<ActionId, { label: string; icon: React.ReactNode; page: Page }> = {
  appointment:   { label: '预约挂号', icon: <Calendar className="w-5 h-5" />,   page: 'appointment' },
  bp:            { label: '血压记录', icon: <Activity className="w-5 h-5" />,   page: 'blood-pressure' },
  'online-rx':   { label: '线上续方', icon: <Zap className="w-5 h-5" />,        page: 'online-rx' },
  'family-doctor':{ label: '联系家医', icon: <UserPlus className="w-5 h-5" />,  page: 'family-doctor' },
  care:          { label: '长护确认', icon: <Shield className="w-5 h-5" />,     page: 'care-confirm' },
  upload:        { label: '上传报告', icon: <FileText className="w-5 h-5" />,   page: 'medical-assistant' },
};

const personaActions: Record<PersonaKey, ActionId[]> = {
  li_main:   ['appointment', 'bp', 'online-rx', 'family-doctor'],
  li_father: ['care', 'online-rx', 'appointment', 'family-doctor'],
  li_mother: ['online-rx', 'appointment', 'bp', 'family-doctor'],
  li_wife:   ['upload', 'appointment', 'family-doctor'],
  li_child:  ['appointment', 'upload', 'family-doctor'],
};

// ─── 分数数据 ─────────────────────────────────────────────────────────────

const scoreData: Record<PersonaKey, {
  h: number; p: number; total: number; label: string;
  unlocked: string; hDesc: string; pDesc: string;
}> = {
  li_main:   { h: 72, p: 78, total: 76, label: '亚健康',         unlocked: '就医绿通 · 专属顾问',       hDesc: '亚健康状态，血压风险预警',         pDesc: '存在一次性大额住院自付风险' },
  li_father: { h: 55, p: 70, total: 68, label: '门慢特+长护',    unlocked: '长护照护对接 · 复诊绿道',    hDesc: '脑梗康复稳定中，专病持续监测',     pDesc: '长护+门慢特保障，需防范照护外自费' },
  li_mother: { h: 70, p: 72, total: 71, label: '门慢特',         unlocked: '并发症筛查 · 慢病预约',      hDesc: '慢病稳定，需关注并发症定期筛查',   pDesc: '门慢特保障，需防范并发症住院自付' },
  li_wife:   { h: 84, p: 80, total: 82, label: '健康活力',       unlocked: '女性专项筛查 · 运动权益',    hDesc: '健康状态良好，建议补齐女性筛查',   pDesc: '整体保障良好，建议补充预防性筛查' },
  li_child:  { h: 86, p: 84, total: 85, label: '健康活力',       unlocked: '视力口腔提醒 · 体检同步',    hDesc: '发育关键期，关注视力与口腔健康',   pDesc: '门急诊风险高频，预防近视可省开支' },
};

// ─── ISO 周号 ─────────────────────────────────────────────────────────────

function getISOWeekNo(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
  const w1 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d.getTime() - w1.getTime()) / 86400000 - 3 + (w1.getDay() + 6) % 7) / 7);
}

// ─── 主组件 ───────────────────────────────────────────────────────────────

const OverviewTabV2: React.FC<OverviewTabV2Props> = ({ persona, onNavigate, onNavigatePage }) => {
  const [apiScores, setApiScores] = useState<{ h: number; p: number; total: number; label: string } | null>(null);
  const [apiTasks, setApiTasks] = useState<TaskData[] | null>(null);
  const [completedIds, setCompletedIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    setApiScores(null);
    setApiTasks(null);
    setCompletedIds(new Set());
    getOverview(persona)
      .then(data => {
        setApiScores({ h: data.hScore, p: data.pScore, total: data.total, label: data.label });
        setApiTasks(data.tasks ?? null);
      })
      .catch(() => {});
  }, [persona]);

  const sd = scoreData[persona];
  const scores = { ...sd, ...(apiScores ?? {}) };
  const peer = peerData[persona];
  const delta = monthDeltaData[persona];
  const challenge = challengeProgress[persona];
  const challengePct = Math.round((challenge.day / challenge.total) * 100);
  const reminders = familyHighPriorityReminders[persona] ?? [];
  const actions = personaActions[persona];
  const weekNo = String(getISOWeekNo()).padStart(2, '0');

  // Top priority task (first high priority, or first task)
  const allTasks: (TaskData & { deadline?: string | null })[] = apiTasks
    ? apiTasks.filter(t => !completedIds.has(t.id))
    : [];
  const focusTask = allTasks.find(t => t.priority === 'high') ?? allTasks[0] ?? null;

  const handleTaskAction = (task: TaskData) => {
    completeTask(persona, task.id).then(() => setCompletedIds(prev => new Set(prev).add(task.id))).catch(() => {});
    const { actionType } = task;
    if (actionType === 'blood_pressure')         onNavigatePage('blood-pressure');
    else if (actionType === 'upload_report')      onNavigatePage('medical-assistant');
    else if (actionType === 'care_confirm')       onNavigatePage('care-confirm');
    else if (actionType === 'followup_questionnaire') onNavigatePage('followup-task');
    else if (actionType === 'exercise')           onNavigatePage('product-recommendation');
    else                                          onNavigatePage('appointment');
  };

  const deltaIcon = delta > 0
    ? <TrendingUp className="w-3 h-3 text-emerald-400" />
    : delta < 0
    ? <TrendingDown className="w-3 h-3 text-red-400" />
    : <Minus className="w-3 h-3 text-gray-400" />;

  const deltaText = delta > 0 ? `较上月 ↑${delta}分` : delta < 0 ? `较上月 ↓${Math.abs(delta)}分` : '与上月持平';
  const deltaColor = delta > 0 ? 'text-emerald-400' : delta < 0 ? 'text-red-400' : 'text-gray-400';

  return (
    <div className="pb-6 bg-gray-50 min-h-full relative">

      {/* ── Module A: HGI Hero ─────────────────────────────────────────── */}
      <div className="bg-gradient-to-br from-slate-800 via-slate-800 to-slate-900 px-5 pt-5 pb-4 relative overflow-hidden">
        {/* Background decoration */}
        <div className="absolute -right-8 -top-8 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl" />
        <div className="absolute -left-4 bottom-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl" />

        <div className="relative z-10">
          {/* Title */}
          <p className="text-[10px] font-bold tracking-widest text-slate-400 uppercase mb-3">健康保障指数 (HGI)</p>

          {/* Score + label */}
          <div className="flex items-end gap-3 mb-3">
            <span className="text-7xl font-black text-white tracking-tighter leading-none">
              {scores.total}
            </span>
            <div className="pb-2">
              <span className="text-xs font-black bg-white/20 text-white px-2 py-0.5 rounded-full">
                {scores.label}
              </span>
            </div>
          </div>

          {/* Peer comparison + Month delta */}
          <div className="flex items-center gap-0 mb-4">
            <div className="flex-1 bg-white/10 rounded-l-xl px-3 py-2 border border-white/10">
              <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wide mb-0.5">{peer.group}</p>
              <p className="text-sm font-black text-white">前 {peer.percentile}%</p>
            </div>
            <div className="w-px h-10 bg-white/10" />
            <div className="flex-1 bg-white/10 rounded-r-xl px-3 py-2 border border-white/10">
              <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wide mb-0.5">月度趋势</p>
              <p className={`text-sm font-black flex items-center gap-1 ${deltaColor}`}>
                {deltaIcon}{deltaText}
              </p>
            </div>
          </div>

          {/* Score breakdown (clickable) */}
          <div className="flex gap-2 mb-3">
            <button
              onClick={() => onNavigate('health', 'analysis')}
              className="flex-1 bg-white/10 rounded-xl px-3 py-2 border border-white/10 text-left active:bg-white/20"
            >
              <p className="text-[9px] text-blue-300 font-bold">健康分</p>
              <p className="text-lg font-black text-white">{scores.h}</p>
              <p className="text-[9px] text-slate-400 leading-tight mt-0.5">{sd.hDesc}</p>
            </button>
            <button
              onClick={() => onNavigate('guarantee')}
              className="flex-1 bg-white/10 rounded-xl px-3 py-2 border border-white/10 text-left active:bg-white/20"
            >
              <p className="text-[9px] text-indigo-300 font-bold">保障分</p>
              <p className="text-lg font-black text-white">{scores.p}</p>
              <p className="text-[9px] text-slate-400 leading-tight mt-0.5">{sd.pDesc}</p>
            </button>
          </div>

          {/* Unlocked benefits */}
          <button
            onClick={() => onNavigatePage('rights-center')}
            className="w-full bg-white/10 rounded-xl px-3 py-2 flex items-center justify-between border border-white/10 active:bg-white/20 mb-3"
          >
            <div className="flex items-center gap-2 overflow-hidden">
              <span className="text-[9px] font-black bg-orange-500 text-white px-1.5 py-0.5 rounded shrink-0">已解锁权益</span>
              <span className="text-[10px] text-slate-300 truncate font-bold">{sd.unlocked}</span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>

          {/* Weekly report link */}
          <button
            onClick={() => onNavigatePage('weekly-report')}
            className="w-full flex items-center justify-between active:opacity-70"
          >
            <div className="flex items-center gap-1.5">
              <Star className="w-3 h-3 text-amber-400" />
              <span className="text-[10px] text-slate-400 font-bold">第{weekNo}周家庭健康周报已生成</span>
            </div>
            <div className="flex items-center gap-0.5">
              <span className="text-[10px] text-slate-400">查看</span>
              <ChevronRight className="w-3 h-3 text-slate-500" />
            </div>
          </button>
        </div>
      </div>

      <div className="space-y-3 px-4 mt-4">

        {/* ── Module B: Today Reminders + Quick Actions ───────────────── */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {/* Reminders */}
          {reminders.length > 0 && (
            <div>
              <div className="px-4 pt-3 pb-1 flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-gray-400" />
                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">今日提醒</span>
              </div>
              <div className="divide-y divide-gray-50">
                {reminders.slice(0, 4).map((r, i) => (
                  <button
                    key={i}
                    onClick={() => onNavigatePage(r.page)}
                    className="w-full flex items-center gap-3 px-4 py-2.5 active:bg-gray-50 transition-colors"
                  >
                    <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                      r.urgency === 'high' ? 'bg-red-50 text-red-500' : 'bg-blue-50 text-blue-500'
                    }`}>
                      {r.icon}
                    </div>
                    {r.owner !== '您' && (
                      <span className="text-[9px] font-black bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded shrink-0">
                        {r.owner}
                      </span>
                    )}
                    <span className={`text-xs font-bold flex-1 text-left ${
                      r.urgency === 'high' ? 'text-gray-900' : 'text-gray-600'
                    }`}>
                      {r.label}
                    </span>
                    {r.urgency === 'high' && (
                      <span className="text-[9px] font-black bg-red-500 text-white px-1.5 py-0.5 rounded shrink-0">待完成</span>
                    )}
                    <ChevronRight className="w-3.5 h-3.5 text-gray-300 shrink-0" />
                  </button>
                ))}
              </div>
              <div className="h-px bg-gray-100 mx-4 my-1" />
            </div>
          )}

          {/* Quick Actions Grid */}
          <div className={`grid gap-2 p-3 ${actions.length === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
            {actions.map((act) => {
              const cfg = actionConfig[act];
              return (
                <button
                  key={act}
                  onClick={() => onNavigatePage(cfg.page)}
                  className="flex flex-col items-center gap-1.5 py-2.5 active:bg-gray-50 rounded-xl transition-colors"
                >
                  <div className="w-10 h-10 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600 shadow-sm">
                    {cfg.icon}
                  </div>
                  <span className="text-[10px] font-bold text-gray-600">{cfg.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Module C: 本周焦点卡（任务 + 挑战） ────────────────────── */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
          <div className="flex items-center gap-1.5 mb-3">
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">本周焦点</span>
          </div>

          {/* Top priority task */}
          {focusTask ? (
            <div className="bg-red-50 rounded-xl p-3.5 mb-3 border border-red-100">
              <div className="flex items-start gap-2 mb-2.5">
                <div className="w-7 h-7 bg-red-100 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
                  <Activity className="w-4 h-4 text-red-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="text-[8px] font-black bg-red-500 text-white px-1.5 py-0.5 rounded">高优先级</span>
                  </div>
                  <h4 className="text-sm font-black text-gray-900">{focusTask.title}</h4>
                  <p className="text-[10px] text-gray-500 mt-0.5 leading-relaxed">{focusTask.description}</p>
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-red-100">
                <div className="flex items-center gap-2">
                  <span className="text-[9px] text-gray-400">完成 +{focusTask.hgiBoost} HGI</span>
                  {(focusTask as any).deadline && (
                    <span className="text-[9px] font-bold text-orange-600 bg-orange-50 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                      <Clock className="w-2.5 h-2.5" />
                      {(focusTask as any).deadline}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => handleTaskAction(focusTask)}
                  className="px-3 py-1.5 bg-red-500 text-white text-xs font-black rounded-lg active:bg-red-600"
                >
                  {focusTask.actionLabel}
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-green-50 rounded-xl p-3 mb-3 border border-green-100 text-center">
              <p className="text-xs font-bold text-green-600">✓ 本周任务全部完成</p>
            </div>
          )}

          {/* 90-day challenge */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                <span className="text-xs font-black text-gray-700">90天健康达标挑战</span>
                <span className="text-[9px] font-black text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded">
                  第 {challenge.day} 天
                </span>
              </div>
              <span className="text-[10px] font-black text-amber-600">{challengePct}%</span>
            </div>
            <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden mb-1">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all"
                style={{ width: `${challengePct}%` }}
              />
            </div>
            <p className="text-[9px] text-gray-400">
              {challenge.total - challenge.day > 0
                ? `再坚持 ${challenge.total - challenge.day} 天 → 解锁「${challenge.unlockLabel}」`
                : `🎉 已达标，解锁「${challenge.unlockLabel}」`}
            </p>
          </div>
        </div>

      </div>

      {/* ── Module E: AI 悬浮球 ──────────────────────────────────────── */}
      <button
        onClick={() => onNavigatePage('medical-assistant')}
        className="fixed bottom-20 right-4 w-14 h-14 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full shadow-lg flex items-center justify-center active:scale-95 transition-transform z-50"
        style={{ boxShadow: '0 4px 20px rgba(59,130,246,0.5)' }}
      >
        <Bot className="w-6 h-6 text-white" />
      </button>

    </div>
  );
};

export default OverviewTabV2;
```

### Step 2：验证文件存在

```bash
ls /Users/qq.huang/GRYBY/frontend/components/OverviewTabV2.tsx
```

预期：文件存在，无报错。

### Step 3：TypeScript 检查

```bash
cd /Users/qq.huang/GRYBY/frontend
npx tsc --noEmit 2>&1 | grep "OverviewTabV2" | head -10
```

预期：无 OverviewTabV2 相关报错。

---

## Task 3：连接预览入口 + 验证效果

**Files:**
- Modify: `frontend/vite.config.ts`（添加 preview 入口）

### Step 1：读取当前 vite.config.ts

```bash
cat /Users/qq.huang/GRYBY/frontend/vite.config.ts
```

### Step 2：添加 preview 入口

找到 `rollupOptions.input` 对象，添加 `preview: resolve(__dirname, 'preview.html')`。

如果原文件没有 `rollupOptions.input`，在 `build:{}` 里添加：

```typescript
build: {
  rollupOptions: {
    input: {
      main:      resolve(__dirname, 'index.html'),
      admin:     resolve(__dirname, 'admin.html'),
      doctor:    resolve(__dirname, 'doctor.html'),
      caregiver: resolve(__dirname, 'caregiver.html'),
      preview:   resolve(__dirname, 'preview.html'),
    },
  },
},
```

确保顶部有 `import { resolve } from 'path'`。

### Step 3：启动 dev server 并访问预览

```bash
cd /Users/qq.huang/GRYBY/frontend
npm run dev
```

浏览器访问：`http://localhost:5173/preview.html`

预期：
- 顶部显示 5 个 persona 切换按钮
- 手机框架内显示新首页
- 切换 Persona 可看到不同内容
- `李先生` 视角：深色 HGI 英雄区（76分）+ 家庭提醒（血压 + 父亲长护）+ 快捷宫格 + 本周焦点卡 + AI 悬浮球
- AI 悬浮球在右下角固定显示

### Step 4：tsc 全局检查

```bash
cd /Users/qq.huang/GRYBY/frontend
npx tsc --noEmit 2>&1 | grep -v "caregiver\|doctor\|BloodGlucose\|BloodPressure" | head -20
```

预期：admin 和新 preview 相关文件无报错。

---

## Task 4（可选）：将新设计接入主 App

> 仅在用户确认预览满意后执行此 Task。

**Files:**
- Modify: `frontend/App.tsx`（一行 import 替换）

### Step 1：替换 import

在 `App.tsx` 中：
```typescript
// 替换前：
import OverviewTab from './components/OverviewTab';
// 替换后：
import OverviewTabV2 as OverviewTab from './components/OverviewTab';
```

或更简洁：直接改文件名：
```bash
cp /Users/qq.huang/GRYBY/frontend/components/OverviewTab.tsx \
   /Users/qq.huang/GRYBY/frontend/components/OverviewTabV1_backup.tsx
cp /Users/qq.huang/GRYBY/frontend/components/OverviewTabV2.tsx \
   /Users/qq.huang/GRYBY/frontend/components/OverviewTab.tsx
```

### Step 2：验证主 App 正常

```bash
cd /Users/qq.huang/GRYBY/frontend
npx tsc --noEmit 2>&1 | grep -E "ERROR|error" | head -10
```

预期：无报错。

浏览器访问 `http://localhost:5173`，确认主应用首页已更新为新设计。

---

## 验收清单

- [ ] `http://localhost:5173/preview.html` 可正常访问
- [ ] 5个 Persona 均可切换，数据正确显示
- [ ] 李先生视角：HGI 76分 + 同龄前35% + 较上月↑3分
- [ ] 今日提醒包含父亲的「长护服务今日截止」
- [ ] 本周焦点卡：任务卡 + 挑战进度条合并在一张卡
- [ ] AI 悬浮球右下角固定，点击跳转 medical-assistant
- [ ] 原有 OverviewTab.tsx 未被修改（零破坏性）
- [ ] TypeScript 无新增报错
