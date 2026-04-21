import React, { useState, useEffect } from 'react';
import {
  ChevronRight, Activity, Calendar, FileText, UserPlus,
  Zap, Bell, Pill, Flame, Bot, TrendingUp, TrendingDown,
  Minus, Shield, Star, Sparkles
} from 'lucide-react';
import { MainTab, HealthSubTab, Page, PersonaKey } from '../types';
import { getOverview, completeTask, TaskData, TaskCompletionResponse, InsuranceRecsData, getInsuranceRecs, getPeerRank, PEER_RANK_SAMPLE_INSUFFICIENT_THRESHOLD, PeerRankData, OverviewData, RecentIncident } from '../api';
import ContextualBriefCard from './ContextualBriefCard';
import { PATIENT_BP_AI, BpAiInsight } from '../shared/aiPersonaConfig';
import { EmptyView } from '../shared/StateViews';
import { formatAsMonthDay, formatAsMonthDayTime } from '../shared/dateUtils';
import messagingConfig from '../config/healthcare-messaging.json';

interface OverviewTabV2Props {
  persona: PersonaKey;
  onNavigate: (tab: MainTab, subTab?: HealthSubTab) => void;
  onNavigatePage: (page: Page) => void;
}


// ── taskType 中文映射（枚举值禁止修改，只做 UI 层显示转换）────────────────
// 规则依据：frontend/rules/07-pathway-tasks.md 第三节
const TASK_TYPE_LABEL: Record<string, string> = {
  MONITORING: '指标监测',
  ASSESSMENT: '健康评估',
  SCREENING:  '筛查',
  LAB:        '检验检查',
  FOLLOWUP:   '随访复诊',
  EDUCATION:  '健康宣教',
  EXERCISE:   '运动打卡',
};

const TASK_CHEER: Record<string, string> = {
  MONITORING: '打卡成功，数据已记录 💪',
  ASSESSMENT: '评估完成，健康画像更精准 ✓',
  SCREENING:  '筛查已完成，预防做得好 ✓',
  LAB:        '检查完成，结果正在更新 ✓',
  FOLLOWUP:   '随访完成，医生已收到 ✓',
  EDUCATION:  '知识学习完成，健康意识+1 ✓',
  EXERCISE:   '运动达标！继续保持 🏃',
};

const TASK_TYPE_COLOR: Record<string, { border: string; bg: string; btn: string; text: string }> = {
  MONITORING: { border: 'border-l-red-400',    bg: 'bg-red-50',    btn: 'bg-red-500 active:bg-red-600',       text: 'text-red-700'    },
  LAB:        { border: 'border-l-blue-400',   bg: 'bg-blue-50',   btn: 'bg-blue-500 active:bg-blue-600',     text: 'text-blue-700'   },
  FOLLOWUP:   { border: 'border-l-violet-400', bg: 'bg-violet-50', btn: 'bg-violet-500 active:bg-violet-600', text: 'text-violet-700' },
  SCREENING:  { border: 'border-l-teal-400',   bg: 'bg-teal-50',   btn: 'bg-teal-500 active:bg-teal-600',     text: 'text-teal-700'   },
  ASSESSMENT: { border: 'border-l-amber-400',  bg: 'bg-amber-50',  btn: 'bg-amber-500 active:bg-amber-600',   text: 'text-amber-700'  },
  EDUCATION:  { border: 'border-l-indigo-400', bg: 'bg-indigo-50', btn: 'bg-indigo-500 active:bg-indigo-600', text: 'text-indigo-700' },
  EXERCISE:   { border: 'border-l-emerald-400',bg: 'bg-emerald-50',btn: 'bg-emerald-500 active:bg-emerald-600',text: 'text-emerald-700'},
};

const DEFAULT_TASK_COLOR = { border: 'border-l-gray-300', bg: 'bg-gray-50', btn: 'bg-gray-500 active:bg-gray-600', text: 'text-gray-600' };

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

// ─── 家庭高优提醒（li_main 视角冒泡家人高优项） ───────────────────────────

type ReminderItem = {
  owner: string;
  icon: React.ReactNode;
  label: string;
  urgency: 'high' | 'normal';
  page: Page;
};

const familyReminders: Record<PersonaKey, ReminderItem[]> = {
  li_main: [
    { owner: '您',   icon: <Activity className="w-3.5 h-3.5" />, label: '血压未记录',       urgency: 'high',   page: 'blood-pressure' },
    { owner: '父亲', icon: <Calendar className="w-3.5 h-3.5" />, label: '长护服务今日截止', urgency: 'high',   page: 'care-confirm' },
    { owner: '您',   icon: <FileText className="w-3.5 h-3.5" />, label: '体检报告待上传',   urgency: 'normal', page: 'medical-assistant' },
  ],
  li_father: [
    { owner: '您', icon: <Pill className="w-3.5 h-3.5" />,     label: '今日用药提醒',     urgency: 'high',   page: 'online-rx' },
    { owner: '您', icon: <Calendar className="w-3.5 h-3.5" />, label: '明天长护服务确认', urgency: 'normal', page: 'care-confirm' },
  ],
  li_mother: [
    { owner: '您', icon: <Pill className="w-3.5 h-3.5" />,     label: '降糖药 · 今日服', urgency: 'high',   page: 'online-rx' },
    { owner: '您', icon: <Activity className="w-3.5 h-3.5" />, label: '血糖未记录',       urgency: 'normal', page: 'blood-glucose' },
  ],
  li_wife: [
    { owner: '您', icon: <FileText className="w-3.5 h-3.5" />, label: '体检报告待上传', urgency: 'high', page: 'medical-assistant' },
  ],
  li_child: [
    { owner: '您', icon: <Calendar className="w-3.5 h-3.5" />, label: '3月视力复查到期', urgency: 'high', page: 'appointment' },
  ],
};

// ─── 90天挑战 ─────────────────────────────────────────────────────────────

const challengeData: Record<PersonaKey, { day: number; total: number; unlockLabel: string }> = {
  li_main:   { day: 23, total: 90, unlockLabel: '就医绿通 + 专属顾问' },
  li_father: { day: 67, total: 90, unlockLabel: '照护资源优先排期' },
  li_mother: { day: 45, total: 90, unlockLabel: '门诊专家绿通 + 陪诊' },
  li_wife:   { day: 12, total: 90, unlockLabel: '就医绿通 + 专属顾问' },
  li_child:  { day: 38, total: 90, unlockLabel: '活力GO + 专业陪诊' },
};

// ─── 快捷操作配置 ─────────────────────────────────────────────────────────

type ActionId = 'appointment' | 'bp' | 'online-rx' | 'family-doctor' | 'care' | 'upload';

const actionConfig: Record<ActionId, { label: string; icon: React.ReactNode; page: Page }> = {
  'appointment':    { label: '预约挂号', icon: <Calendar className="w-5 h-5" />,  page: 'appointment' },
  'bp':             { label: '血压记录', icon: <Activity className="w-5 h-5" />,  page: 'blood-pressure' },
  'online-rx':      { label: '线上续方', icon: <Zap className="w-5 h-5" />,       page: 'online-rx' },
  'family-doctor':  { label: '联系家医', icon: <UserPlus className="w-5 h-5" />,  page: 'family-doctor' },
  'care':           { label: '长护确认', icon: <Shield className="w-5 h-5" />,    page: 'care-confirm' },
  'upload':         { label: '上传报告', icon: <FileText className="w-5 h-5" />,  page: 'medical-assistant' },
};

const personaActions: Record<PersonaKey, ActionId[]> = {
  li_main:   ['appointment', 'bp', 'online-rx', 'family-doctor'],
  li_father: ['care', 'online-rx', 'appointment', 'family-doctor'],
  li_mother: ['online-rx', 'appointment', 'bp', 'family-doctor'],
  li_wife:   ['upload', 'appointment', 'family-doctor'],
  li_child:  ['appointment', 'upload', 'family-doctor'],
};

// ─── 分数静态数据 ─────────────────────────────────────────────────────────

const scoreData: Record<PersonaKey, {
  h: number; p: number; total: number; label: string;
  unlocked: string; hDesc: string; pDesc: string;
}> = {
  li_main:   { h: 72, p: 78, total: 76, label: '亚健康',      unlocked: '就医绿通 · 专属顾问',    hDesc: '亚健康状态，血压风险预警',       pDesc: '存在一次性大额住院自付风险' },
  li_father: { h: 55, p: 70, total: 68, label: '门慢特+长护', unlocked: '长护照护对接 · 复诊绿道', hDesc: '脑梗康复稳定中，专病持续监测',   pDesc: '长护+门慢特保障，需防范照护外自费' },
  li_mother: { h: 70, p: 72, total: 71, label: '门慢特',      unlocked: '并发症筛查 · 慢病预约',   hDesc: '慢病稳定，需关注并发症定期筛查', pDesc: '门慢特保障，需防范并发症住院自付' },
  li_wife:   { h: 84, p: 80, total: 82, label: '健康活力',    unlocked: '女性专项筛查 · 运动权益', hDesc: '健康状态良好，建议补齐女性筛查', pDesc: '整体保障良好，建议补充预防性筛查' },
  li_child:  { h: 86, p: 84, total: 85, label: '健康活力',    unlocked: '视力口腔提醒 · 体检同步', hDesc: '发育关键期，关注视力与口腔健康', pDesc: '门急诊风险高频，预防近视可省开支' },
};

// ── P-08 文案守势原则(brainstorm-decisions.md P4 守势文案) ─────────────────
const PERSONA_R_TIER: Record<PersonaKey, 'R0' | 'R1' | 'R2' | 'R3'> = {
  li_main: 'R1',
  li_wife: 'R0',
  li_father: 'R3',  // 脑卒中后遗症 + 高血压 → R3 强制守势
  li_mother: 'R2',  // 糖尿病 + 高血压 → R2
  li_child: 'R0',
};

const POPULATION_LAYER_LABEL: Record<string, string> = {
  L0: '健康活跃',
  L1: '风险潜伏',
  L2: '慢病管理',
  L3: '功能受限',
  L4: '失能风险',
  L5: '重度失能',
};

const hasRecentCriticalIncident = (incidents?: RecentIncident[]): boolean =>
  (incidents ?? []).length > 0;

const getHBucket = (h: number): 'H0' | 'H1' | 'H2' | 'H3' => {
  if (h >= 85) return 'H3';
  if (h >= 75) return 'H2';
  if (h >= 60) return 'H1';
  return 'H0';
};

const getPBucket = (p: number): 'P0' | 'P1' | 'P2' => {
  if (p >= 80) return 'P2';
  if (p >= 60) return 'P1';
  return 'P0';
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
  const [apiScores, setApiScores] = useState<OverviewData | null>(null);
  const [apiTasks, setApiTasks] = useState<TaskData[] | null>(null);
  const [completedIds, setCompletedIds] = useState<Set<number>>(new Set());
  const [newlyCompletedId, setNewlyCompletedId] = useState<number | null>(null);
  const [completionResult, setCompletionResult] = useState<TaskCompletionResponse | null>(null);
  const [insRecsData, setInsRecsData] = useState<InsuranceRecsData>({ recs: [], uncoveredGaps: [], uncoveredGapCount: 0 });
  const [insRecError, setInsRecError] = useState(false);
  const [extraReminders, setExtraReminders] = useState<ReminderItem[]>([]);
  // P-05: 同龄占比接口,样本不足时展示标注
  const [peerRank, setPeerRank] = useState<PeerRankData | null>(null);

  // ── 效率模式 & 时间窗管理 ──────────────────────────────────────────────
  const [viewMode, setViewMode] = useState<'info' | 'efficiency'>(
    () => (localStorage.getItem('hgi_view_mode') as 'info' | 'efficiency') ?? 'info'
  );
  // sinceTimestamp: read previous open time now (pure read), then persist new open time via useEffect
  const [sinceTimestamp] = useState<number>(() => {
    const last = localStorage.getItem('hgi_last_open');
    return last ? Number(last) : Date.now() - 86400_000;
  });
  // showModePrompt: compute purely from stored values; count increment is a side effect moved to useEffect
  const [showModePrompt, setShowModePrompt] = useState<boolean>(() => {
    const stored    = Number(localStorage.getItem('hgi_open_count') ?? '0');
    const count     = sessionStorage.getItem('hgi_session_counted') ? stored : stored + 1;
    const prompted  = localStorage.getItem('hgi_mode_prompted') === 'true';
    const isMode    = (localStorage.getItem('hgi_view_mode') ?? 'info') !== 'info';
    return count === 5 && !prompted && !isMode;
  });

  // Side effect: persist open timestamp + increment session count — runs once on mount
  useEffect(() => {
    localStorage.setItem('hgi_last_open', String(Date.now()));
    if (!sessionStorage.getItem('hgi_session_counted')) {
      const count = Number(localStorage.getItem('hgi_open_count') ?? '0') + 1;
      localStorage.setItem('hgi_open_count', String(count));
      sessionStorage.setItem('hgi_session_counted', '1');
    }
  }, []);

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

  useEffect(() => {
    setApiScores(null);
    setApiTasks(null);
    setCompletedIds(new Set());
    setInsRecsData({ recs: [], uncoveredGaps: [], uncoveredGapCount: 0 });
    setInsRecError(false);
    setPeerRank(null);
    // P-05: 异步加载同龄占比(fallback mock)
    getPeerRank(persona).then(setPeerRank).catch(() => setPeerRank(null));
    getOverview(persona)
      .then(data => {
        setApiScores(data);
        setApiTasks(data.tasks ?? null);
      })
      .catch(() => {})
      .finally(() => {
        // 注入长护险照护计划书待确认任务（管理端发送后，参保人端需签署）
        try {
          const ltcSent = localStorage.getItem(`gryby_ltc_plan_sent_${persona}`);
          const ltcConfirmed = localStorage.getItem(`gryby_ltc_plan_confirmed_${persona}`);
          if (ltcSent && !ltcConfirmed) {
            const ltcTask: TaskData = {
              id: 99901,
              personaKey: persona,
              title: '照护计划书待确认',
              description: '您的长护险照护计划书已制定完成，请查看并签署确认。',
              taskType: 'ASSESSMENT',
              priority: 'high',
              completed: false,
              frequency: '待签署',
              unlockPoints: 50,
              unlockBenefit: '签署后开始享受长护险服务',
              actionLabel: '查看并签署',
              actionType: 'care_confirm',
            };
            setApiTasks(prev => prev ? [ltcTask, ...prev] : [ltcTask]);
          }
        } catch {}
        // 注入医生下发的指标上报任务（医生端 P16 下发血糖/血压上报后写入）
        try {
          const muRaw = localStorage.getItem(`gryby_metric_upload_task_${persona}`);
          const muDone = localStorage.getItem(`gryby_metric_upload_done_${persona}`);
          if (muRaw && !muDone) {
            const mu = JSON.parse(muRaw);
            const muTask: TaskData = {
              id: 99902,
              personaKey: persona,
              title: mu.metricType === 'blood_glucose' ? '血糖数据上报（医生要求）' : '指标数据上报',
              description: mu.instruction,
              taskType: 'MONITORING',
              priority: 'high',
              completed: false,
              frequency: '待上报',
              unlockPoints: 20,
              unlockBenefit: mu.dispatchedBy ? `${mu.dispatchedBy}医生要求48小时内完成` : '上报后医生将评估',
              actionLabel: '立即上报',
              actionType: mu.metricType === 'blood_glucose' ? 'blood_glucose' : 'blood_pressure',
            };
            setApiTasks(prev => prev ? [muTask, ...prev.filter(t => t.id !== 99902)] : [muTask]);
          }
        } catch {}
        // 注入家医随访下发的血糖+血压测量任务（医生端 P19 下发后写入，拆成两条独立任务）
        try {
          const fuRaw = localStorage.getItem(`gryby_followup_reminder_${persona}`);
          if (fuRaw) {
            const fu = JSON.parse(fuRaw);
            const doctor = fu.fromDoctor ?? '家医';
            // 血糖测量任务
            const glucoseTask: TaskData = {
              id: 99903,
              personaKey: persona,
              title: `${doctor}发起：空腹血糖测量`,
              description: `${doctor}要求：完成本次空腹血糖检测并上传`,
              taskType: 'MONITORING',
              priority: 'high',
              completed: false,
              frequency: '今日',
              unlockPoints: 10,
              unlockBenefit: `${doctor}将根据结果调整用药方案`,
              actionLabel: '前往测量',
              actionType: 'blood_glucose',
            };
            // 血压测量任务
            const bpTask: TaskData = {
              id: 99905,
              personaKey: persona,
              title: `${doctor}发起：血压测量`,
              description: `${doctor}要求：完成本次血压测量并上传（目标＜140/90）`,
              taskType: 'MONITORING',
              priority: 'high',
              completed: false,
              frequency: '今日',
              unlockPoints: 10,
              unlockBenefit: `${doctor}将根据结果评估降压方案`,
              actionLabel: '前往测量',
              actionType: 'blood_pressure',
            };
            setApiTasks(prev => {
              const base = prev ?? [];
              return [glucoseTask, bpTask, ...base.filter(t => t.id !== 99903 && t.id !== 99905)];
            });
            // 若已录入过指标，自动标记血糖/血压任务为已完成
            try {
              const metricDone = localStorage.getItem('gryby_metric_result_li_mother');
              if (metricDone && persona === 'li_mother') {
                const md = JSON.parse(metricDone);
                setCompletedIds(prev => {
                  const next = new Set(prev);
                  if (md.hba1c !== undefined) next.add(99903);
                  if (md.bp !== undefined) next.add(99905);
                  return next;
                });
              }
            } catch {}
            // 今日提醒：家医随访通知条（高优，点击跳血糖）
            setExtraReminders(prev => {
              if (prev.some(r => r.label.includes(doctor) && r.label.includes('测量'))) return prev;
              return [{
                owner: '您',
                icon: <Activity className="w-3.5 h-3.5" />,
                label: fu.label ?? `${doctor}发起：请测量血糖和血压`,
                urgency: 'high' as const,
                page: 'blood-glucose' as Page,
              }, ...prev];
            });
          }
        } catch {}
        // 注入运动处方任务（医生端 P19 下发运动处方后写入）
        // 注意：P19 写入的是固定 key li_mother，只对 li_mother persona 注入
        try {
          const exRaw = localStorage.getItem('gryby_exercise_prescription_li_mother');
          if (exRaw && persona === 'li_mother') {
            const ex = JSON.parse(exRaw);
            const exTask: TaskData = {
              id: 99904,
              personaKey: persona,
              title: `${ex.prescribedBy ?? '家医'}运动处方：${ex.exerciseType ?? '有氧步行'}`,
              description: `每日${ex.targetSteps ?? 6000}步，推荐场馆：${ex.venue ?? '社区健身步道'}`,
              taskType: 'MONITORING',
              priority: 'normal',
              completed: false,
              frequency: '每日',
              unlockPoints: 10,
              unlockBenefit: `坚持${ex.durationDays ?? 30}天解锁运动积分`,
              actionLabel: '前往运动',
              actionType: 'exercise',
            };
            setApiTasks(prev => prev ? [exTask, ...prev.filter(t => t.id !== 99904)] : [exTask]);
            setExtraReminders(prev => {
              if (prev.some(r => r.label.includes('运动处方'))) return prev;
              return [...prev, {
                owner: '您',
                icon: <Activity className="w-3.5 h-3.5" />,
                label: `${ex.prescribedBy ?? '家医'}运动处方：${ex.exerciseType ?? '有氧步行'}，推荐${ex.venue ?? '社区健身步道'}`,
                urgency: 'normal' as const,
                page: 'steps-detail' as Page,
              }];
            });
          }
        } catch {}
      });
    getInsuranceRecs(persona).then(setInsRecsData).catch(() => setInsRecError(true));
  }, [persona]);

  // 监听血糖/血压测量完成后自动更新任务完成状态（同窗口 CustomEvent）
  useEffect(() => {
    if (persona !== 'li_mother') return;
    const onMetricDone = (e: Event) => {
      const md = (e as CustomEvent).detail;
      if (!md) return;
      setCompletedIds(prev => {
        const next = new Set(prev);
        if (md.hba1c !== undefined) next.add(99903);
        if (md.bp !== undefined) next.add(99905);
        return next;
      });
    };
    window.addEventListener('gryby:metric_done', onMetricDone);
    return () => window.removeEventListener('gryby:metric_done', onMetricDone);
  }, [persona]);

  const sd = scoreData[persona];
  const scores = {
    ...sd,
    h: apiScores?.hScore ?? sd.h,
    p: apiScores?.pScore ?? sd.p,
    total: apiScores?.total ?? sd.total,
    label: apiScores?.label ?? sd.label,
    populationLayer: apiScores?.populationLayer ?? null,
    recentIncidents: apiScores?.recentIncidents ?? [],
    computedAt: apiScores?.computedAt ?? null,
  };
  const peer = peerData[persona];
  const delta = monthDeltaData[persona];
  const challenge = challengeData[persona];
  const challengePct = Math.round((challenge.day / challenge.total) * 100);
  const reminders = [...extraReminders, ...(familyReminders[persona] ?? [])];
  const actions = personaActions[persona];
  const weekNo = String(getISOWeekNo()).padStart(2, '0');

  const activeTasks = (apiTasks ?? []).filter(t => !completedIds.has(t.id) && !t.completed);
  const totalCount = (apiTasks ?? []).length;
  const completedCount = (apiTasks ?? []).filter(t => completedIds.has(t.id) || t.completed).length;

  const handleTaskAction = (task: TaskData) => {
    const { actionType } = task;
    // 血糖/血压需真实完成测量后才算完成，仅导航；其余任务立即标记
    if (actionType !== 'blood_glucose' && actionType !== 'blood_pressure') {
      setCompletedIds(prev => new Set(prev).add(task.id));
      setNewlyCompletedId(task.id);
      setTimeout(() => setNewlyCompletedId(null), 3000);
      completeTask(persona, task.id)
        .then(res => {
          setCompletionResult(res);
          setTimeout(() => setCompletionResult(null), 3000);
        })
        .catch(() => {});
    }
    if (actionType === 'blood_pressure')                                onNavigatePage('blood-pressure');
    else if (actionType === 'blood_glucose')                          onNavigatePage('blood-glucose');
    else if (actionType === 'exercise')                               onNavigatePage('steps-detail');
    else if (actionType === 'upload_report')                          onNavigatePage('medical-assistant');
    else if (actionType === 'care_confirm')                           onNavigatePage('care-confirm');
    else if (actionType === 'followup_questionnaire' ||
             actionType === 'followup')                               onNavigatePage('followup-task');
    else if (actionType === 'education')                              onNavigatePage('medical-assistant');
    else if (actionType === 'referral_update' || actionType === 'referral_status') onNavigatePage('referral-status');
    else                                                              onNavigatePage('appointment'); // screening / lab / assessment
  };

  const deltaIcon = delta > 0
    ? <TrendingUp className="w-3 h-3" />
    : delta < 0
    ? <TrendingDown className="w-3 h-3" />
    : <Minus className="w-3 h-3" />;
  const deltaText  = delta > 0 ? `较上月 ↑${delta}分` : delta < 0 ? `较上月 ↓${Math.abs(delta)}分` : '与上月持平';
  const deltaColor = delta > 0 ? 'text-emerald-400' : delta < 0 ? 'text-red-400' : 'text-gray-400';

  // P-08 文案守势 override: R3 或近 30 天严重事件 → 强制关注性文案,禁用乐观词
  // 依据: brainstorm-decisions.md P4 守势文案原则 + Epic AVS risk-adjusted messaging
  const rTier = PERSONA_R_TIER[persona];
  const isDefensive = rTier === 'R3' || hasRecentCriticalIncident(scores.recentIncidents);
  const matrixKey = `${getHBucket(scores.h)}_${getPBucket(scores.p)}` as keyof typeof messagingConfig.matrix;
  const messaging = isDefensive ? messagingConfig.override : messagingConfig.matrix[matrixKey];
  const hBadgeLabel = messaging.hLabel;
  const pBadgeLabel = messaging.pLabel;
  const hBadgeCls = isDefensive
    ? 'bg-red-500/80 border-red-400/20'
    : scores.h >= 85 ? 'bg-emerald-500/80 border-emerald-400/20'
    : scores.h >= 75 ? 'bg-emerald-500/80 border-emerald-400/20'
    : scores.h >= 60 ? 'bg-amber-500/80 border-amber-400/20'
    : 'bg-red-500/80 border-red-400/20';
  const pBadgeCls = isDefensive
    ? 'bg-red-500/80 border-red-400/20'
    : scores.p >= 80 ? 'bg-indigo-400/80 border-indigo-300/20'
    : scores.p >= 60 ? 'bg-amber-500/80 border-amber-400/20'
    : 'bg-red-500/80 border-red-400/20';

  const layerLabel = scores.populationLayer
    ? POPULATION_LAYER_LABEL[scores.populationLayer] ?? scores.populationLayer
    : scores.label;

  return (
    <div className="pb-32 bg-gray-50 min-h-full relative">

      {/* ── A: HGI 英雄区 ─────────────────────────────────────────────── */}
      <div className="bg-gradient-to-br from-slate-800 via-slate-800 to-slate-900 px-5 pt-5 pb-4 relative overflow-hidden">
        <div className="absolute -right-8 -top-8 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-4 bottom-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10">
          {/* 标题 + 模式切换 */}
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

          {/* 总分 + 右侧概念说明 */}
          <div className="flex items-start gap-4 mb-3">
            <span className="text-7xl font-black text-white tracking-tighter leading-none shrink-0">
              {scores.total}
            </span>
            <div className="pt-1.5 flex flex-col gap-1.5 min-w-0">
              <p className="text-[10px] text-slate-300 leading-snug">
                {messaging.desc}
              </p>
              <div className="flex flex-col gap-0.5">
                <p className="text-[9px] text-slate-400 flex items-baseline gap-1">
                  <span className="text-blue-300 font-black shrink-0">H 健康分</span>
                  <span>健康服务是否落实到位</span>
                </p>
                <p className="text-[9px] text-slate-400 flex items-baseline gap-1">
                  <span className="text-indigo-300 font-black shrink-0">P 保障分</span>
                  <span>财务风险是否防护到位</span>
                </p>
              </div>
            </div>
          </div>

          {scores.computedAt && (
            <div className="flex items-center gap-1.5 mb-3 flex-wrap">
              <span className="text-[8px] text-slate-500 font-bold">
                上次更新: {formatAsMonthDayTime(scores.computedAt)}
              </span>
              <span className="text-[7px] text-slate-600 bg-slate-700/40 px-1.5 py-0.5 rounded-full font-bold">
                每日03:00批量更新，体检/用药/理赔等事件可提前刷新
              </span>
            </div>
          )}

          {/* H/P 两枚徽章 — 直接挂在总分下方，可点击跳转详情 */}
          <div className="flex gap-2 mb-4">
            <button
              onClick={() => onNavigate('health', 'analysis')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black text-white border active:opacity-80 transition-opacity ${hBadgeCls}`}
            >
              <Activity className="w-3 h-3 shrink-0" />
              <span>{hBadgeLabel}</span>
              <span className="opacity-60 font-bold">H{scores.h}</span>
            </button>
            <button
              onClick={() => onNavigate('guarantee')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black text-white border active:opacity-80 transition-opacity ${pBadgeCls}`}
            >
              <Shield className="w-3 h-3 shrink-0" />
              <span>{pBadgeLabel}</span>
              <span className="opacity-60 font-bold">P{scores.p}</span>
            </button>
          </div>

          <div className="mb-3">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 border border-white/10 px-3 py-1 text-[10px] font-black text-white">
              <Sparkles className="w-3 h-3 text-amber-300" />
              {layerLabel}
            </span>
          </div>

          {/* 同龄对比 + 月度趋势(P-05 决策:按 bucketCode + sampleSize 展示,样本<50 标注) */}
          <div className="flex mb-3 rounded-xl overflow-hidden border border-white/10">
            <div className="flex-1 bg-white/10 px-3 py-2">
              <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wide mb-0.5">
                {peerRank ? peerRank.bucketCode.replace('_', ' · ') : peer.group}
              </p>
              {peerRank && peerRank.sampleSize < PEER_RANK_SAMPLE_INSUFFICIENT_THRESHOLD ? (
                <p className="text-[10px] font-black text-amber-300 leading-tight">
                  前 {peerRank.percentile}%<span className="text-[8px] text-amber-200/80 font-bold ml-1">·样本不足</span>
                </p>
              ) : (
                <p className="text-sm font-black text-white">
                  前 {peerRank ? peerRank.percentile : peer.percentile}%
                </p>
              )}
              {formatAsMonthDay(peerRank?.updatedAt) && (
                <p className="text-[8px] text-slate-500 font-bold mt-0.5">
                  截至 {formatAsMonthDay(peerRank?.updatedAt)}
                </p>
              )}
            </div>
            <div className="w-px bg-white/10" />
            <div className={`flex-1 bg-white/10 px-3 py-2 ${deltaColor}`}>
              <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wide mb-0.5">月度趋势</p>
              <p className="text-sm font-black flex items-center gap-1">
                {deltaIcon}{deltaText}
              </p>
            </div>
          </div>

          {/* 已解锁权益 */}
          <button
            onClick={() => onNavigatePage('rights-center')}
            className="w-full bg-white/10 rounded-xl px-3 py-2.5 flex items-center justify-between border border-white/10 active:bg-white/20 transition-colors mb-3"
          >
            <div className="flex items-center gap-2 overflow-hidden">
              <span className="text-[9px] font-black bg-orange-500 text-white px-1.5 py-0.5 rounded shrink-0">
                已解锁权益
              </span>
              <span className="text-[10px] text-slate-300 truncate font-bold">{sd.unlocked}</span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>

          {/* 周报入口 */}
          <button
            onClick={() => onNavigatePage('weekly-report')}
            className="w-full flex items-center justify-between active:opacity-70 transition-opacity"
          >
            <div className="flex items-center gap-1.5">
              <Star className="w-3 h-3 text-amber-400" />
              <span className="text-[10px] text-slate-400 font-bold">
                第{weekNo}周家庭健康周报已生成
              </span>
            </div>
            <div className="flex items-center gap-0.5">
              <span className="text-[10px] text-slate-500">查看</span>
              <ChevronRight className="w-3 h-3 text-slate-500" />
            </div>
          </button>
        </div>
      </div>

      {/* ── 效率模式：情境摘要 ──────────────────────────────────────────── */}
      {viewMode === 'efficiency' && (
        <ContextualBriefCard
          persona={persona}
          sinceTimestamp={sinceTimestamp}
          onNavigatePage={onNavigatePage}
          onNavigate={onNavigate}
        />
      )}
      {viewMode !== 'efficiency' && (
        <>
      <div className="space-y-3 px-4 mt-4">

        {/* ── B: 今日提醒 + 快捷操作 ──────────────────────────────────── */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden border-l-4 border-l-blue-400">
          {reminders.length > 0 && (
            <>
              <div className="px-4 pt-3 pb-1 flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-blue-500" />
                <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest">今日提醒</span>
              </div>
              <div className="divide-y divide-gray-50">
                {/* AI 预警条（alert / warning 时替换第一条提醒） */}
                {(() => {
                  const aiData = PATIENT_BP_AI[persona] ?? PATIENT_BP_AI.li_main;
                  if (aiData.severity === 'alert') {
                    return (
                      <button
                        key="ai-alert"
                        onClick={() => onNavigatePage(aiData.actionPage as Page ?? 'blood-pressure')}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 bg-red-50 active:bg-red-100 transition-colors"
                      >
                        <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 bg-red-100 text-red-500">
                          <Sparkles className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-xs font-bold flex-1 text-left text-red-900 leading-snug">
                          {aiData.message}
                        </span>
                        <span className="text-[9px] font-black bg-red-500 text-white px-1.5 py-0.5 rounded shrink-0 whitespace-nowrap">
                          ⚡ AI预警
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-red-300 shrink-0" />
                      </button>
                    );
                  }
                  if (aiData.severity === 'warning') {
                    return (
                      <button
                        key="ai-warning"
                        onClick={() => onNavigatePage('blood-pressure')}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 bg-amber-50/60 active:bg-amber-100 transition-colors"
                      >
                        <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 bg-amber-100 text-amber-600">
                          <Sparkles className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-xs font-bold flex-1 text-left text-amber-900 leading-snug">
                          {aiData.message}
                        </span>
                        <span className="text-[9px] font-black bg-amber-500 text-white px-1.5 py-0.5 rounded shrink-0 whitespace-nowrap">
                          AI提醒
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      </button>
                    );
                  }
                  return null;
                })()}
                {/* 原有提醒列表：alert/warning 时跳过第一条，normal 时全量展示 */}
                {(() => {
                  const aiData = PATIENT_BP_AI[persona] ?? PATIENT_BP_AI.li_main;
                  const sliceStart = aiData.severity !== 'normal' ? 1 : 0;
                  return reminders.slice(sliceStart, 4).map((r, i) => (
                    <button
                      key={i}
                      onClick={() => onNavigatePage(r.page)}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 active:bg-blue-50 transition-colors"
                    >
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        r.urgency === 'high' ? 'bg-red-100 text-red-500' : 'bg-blue-100 text-blue-500'
                      }`}>
                        {r.icon}
                      </div>
                      {r.owner !== '您' && (
                        <span className="text-[9px] font-black bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded shrink-0">
                          {r.owner}
                        </span>
                      )}
                      <span className={`text-xs font-bold flex-1 text-left ${
                        r.urgency === 'high' ? 'text-gray-900' : 'text-gray-600'
                      }`}>
                        {r.label}
                      </span>
                      {r.urgency === 'high' && (
                        <span className="text-[9px] font-black bg-red-500 text-white px-1.5 py-0.5 rounded shrink-0">
                          待完成
                        </span>
                      )}
                      <ChevronRight className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                    </button>
                  ));
                })()}
              </div>
              <div className="h-px bg-gray-100 mx-4 my-1" />
            </>
          )}

          {/* 快捷操作宫格 */}
          <div className={`grid gap-1 p-3 ${actions.length === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
            {actions.map((act) => {
              const cfg = actionConfig[act];
              return (
                <button
                  key={act}
                  onClick={() => onNavigatePage(cfg.page)}
                  className="flex flex-col items-center gap-1.5 py-2.5 active:bg-gray-50 rounded-xl transition-colors"
                >
                  <div className="w-11 h-11 bg-blue-100 rounded-2xl flex items-center justify-center text-blue-600 shadow-sm">
                    {cfg.icon}
                  </div>
                  <span className="text-[10px] font-bold text-gray-600">{cfg.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── C: 本周健康行动 ─────────────────────────────────────────────── */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-3">
          {/* 标题行 */}
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">本周健康行动</span>
            {activeTasks.length > 0 && (
              <span className="text-[10px] font-bold text-gray-500">
                {completedCount}
                &nbsp;/&nbsp;{totalCount} 已完成
              </span>
            )}
          </div>

          {/* 进度条 */}
          {totalCount > 0 && (
            <div className="flex items-center gap-2 mb-2">
              <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500"
                  style={{
                    width: `${Math.round((completedCount / Math.max(totalCount, 1)) * 100)}%`
                  }}
                />
              </div>
            </div>
          )}

          {activeTasks.length > 0 ? (
            /* ── 有未完成任务 ── */
            <div className="space-y-2">
              {activeTasks.map((task, i) => {
                const color = TASK_TYPE_COLOR[task.taskType] ?? DEFAULT_TASK_COLOR;
                const isTop = i === 0 && task.priority === 'high';
                return (
                  <div
                    key={task.id}
                    className={`rounded-xl border-l-4 ${color.border} bg-gray-50 p-2.5`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        {isTop && (
                          <span className="inline-block text-[8px] font-black bg-orange-500 text-white px-1.5 py-0.5 rounded mb-1">
                            ⚡ 今日优先
                          </span>
                        )}
                        <p className="text-[13px] font-black text-gray-900 leading-snug">{task.title}</p>
                        <p className="text-[10px] text-gray-500 mt-0.5">
                          {TASK_TYPE_LABEL[task.taskType] ?? task.taskType}
                          {task.frequency ? ` · ${task.frequency}` : ''}
                        </p>
                      </div>
                      {/* 激励标签 */}
                      <div className="shrink-0 text-right">
                        {task.unlockPoints > 0 ? (
                          <span className="text-[10px] font-black text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded-full">
                            +{task.unlockPoints} 健康积分
                          </span>
                        ) : task.unlockBenefit ? (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full">
                            健康权益：{task.unlockBenefit}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    {/* 行动按钮 */}
                    <div className="mt-2 flex justify-end">
                      <button
                        onClick={() => handleTaskAction(task)}
                        className={`px-3 py-1.5 text-white text-[11px] font-black rounded-lg ${color.btn} transition-colors`}
                      >
                        {task.actionLabel}
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* 已完成任务（成就卡片） */}
              {(apiTasks ?? []).filter(t => completedIds.has(t.id) || t.completed).map(task => {
                const isNew = newlyCompletedId === task.id;
                const cheer = TASK_CHEER[task.taskType] ?? '很棒！任务完成 ✓';
                return (
                  <div
                    key={task.id}
                    className={`rounded-xl border p-2.5 transition-all duration-500 ${
                      isNew
                        ? 'border-emerald-300 bg-emerald-50 shadow-sm shadow-emerald-100'
                        : 'border-gray-100 bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {/* 勾选圈 */}
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors duration-500 ${
                        isNew ? 'bg-emerald-500' : 'bg-emerald-100'
                      }`}>
                        <span className={`text-[11px] font-black ${isNew ? 'text-white' : 'text-emerald-500'}`}>✓</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[12px] font-bold text-gray-400 line-through leading-snug truncate">{task.title}</p>
                        <p className={`text-[10px] mt-0.5 font-medium transition-colors duration-500 ${isNew ? 'text-emerald-600' : 'text-gray-400'}`}>
                          {cheer}
                        </p>
                      </div>
                      {/* 奖励标签 */}
                      {task.unlockPoints > 0 ? (
                        <span className={`text-[9px] font-black shrink-0 px-1.5 py-0.5 rounded-full transition-colors duration-500 ${
                          isNew ? 'bg-emerald-500 text-white' : 'bg-gray-100 text-gray-400'
                        }`}>
                          +{task.unlockPoints}分
                        </span>
                      ) : task.unlockBenefit ? (
                        <span className="text-[9px] font-bold shrink-0 bg-gray-100 text-gray-400 px-1.5 py-0.5 rounded-full">
                          {task.unlockBenefit}
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (apiTasks ?? []).length > 0 ? (
            /* ── 全部完成状态 ── */
            <div>
              {/* 成就回顾 */}
              <div className="bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl p-3.5 mb-3 border border-emerald-100">
                <div className="flex items-center gap-1.5 mb-2.5">
                  <span className="text-base">🎉</span>
                  <span className="text-xs font-black text-emerald-700">本周任务全部完成！</span>
                </div>
                <div className="space-y-1.5">
                  {(apiTasks ?? []).map(task => (
                    <div key={task.id} className="flex items-center gap-2">
                      <span className="text-[10px] text-emerald-500 font-black shrink-0">✓</span>
                      <span className="text-[11px] text-gray-700 flex-1">{task.title}</span>
                      <span className="text-[10px] font-bold text-emerald-600 shrink-0">
                        {task.unlockPoints > 0
                          ? `+${task.unlockPoints}健康积分`
                          : task.unlockBenefit
                          ? `健康权益：${task.unlockBenefit}`
                          : ''}
                      </span>
                    </div>
                  ))}
                </div>
                {/* 汇总 */}
                {(() => {
                  const totalPts = (apiTasks ?? []).reduce((s, t) => s + (t.unlockPoints ?? 0), 0);
                  const benefits = (apiTasks ?? []).filter(t => !t.unlockPoints && t.unlockBenefit).map(t => t.unlockBenefit);
                  return (
                    <div className="flex items-center gap-2 mt-2.5 pt-2 border-t border-emerald-100">
                      {totalPts > 0 && (
                        <span className="text-[10px] font-black text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full">
                          +{totalPts} 健康积分
                        </span>
                      )}
                      {benefits.length > 0 && (
                        <span className="text-[10px] font-black text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                          {benefits.length} 项健康权益
                        </span>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          ) : (
            /* ── 加载中或无任务 ── */
            <div className="text-center py-4">
              <p className="text-xs text-gray-400">暂无本周任务</p>
            </div>
          )}

          {/* ── 任务完成增强反馈 ──────────────────────────────────────── */}
          {completionResult && (
            <div className="bg-gradient-to-r from-emerald-500 to-teal-500 rounded-xl p-3 text-white animate-pulse">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4" />
                <span className="text-xs font-black">
                  {completionResult.pointsEarned > 0
                    ? `+${completionResult.pointsEarned} 健康积分`
                    : '任务完成'}
                </span>
              </div>
              {(completionResult.gapClosed || completionResult.newHScore != null) && (
                <div className="flex items-center gap-2 mt-1.5 text-[10px] font-bold text-emerald-100">
                  {completionResult.gapClosed && <span>照护缺口已关闭</span>}
                  {completionResult.newHScore != null && <span>健康分更新至 {completionResult.newHScore.toFixed(1)}</span>}
                </div>
              )}
            </div>
          )}

          {/* ── 年度保障行动（P 分提升入口）──────────────────────────── */}
          {(insRecsData.recs.length > 0 || insRecError) && (
            <div className="mt-3">
              <div className="flex items-center gap-2 mb-2.5">
                <div className="flex-1 h-px bg-gray-100" />
                <div className="flex items-center gap-1 shrink-0">
                  <Shield className="w-3 h-3 text-indigo-400" />
                  <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest">年度保障行动</span>
                  {insRecsData.uncoveredGapCount > 0 && (
                    <span className="text-[8px] font-black bg-orange-100 text-orange-600 px-1.5 py-0.5 rounded-full ml-1">
                      尚未覆盖 {insRecsData.uncoveredGapCount} 项
                    </span>
                  )}
                </div>
                <div className="flex-1 h-px bg-gray-100" />
              </div>
              <div className="space-y-2">
                {insRecError ? (
                  <div className="rounded-xl border border-red-100 bg-white p-4">
                    <EmptyView text="推荐服务加载失败，请刷新重试" />
                  </div>
                ) : insRecsData.recs.length === 0 ? (
                  <div className="rounded-xl border border-gray-100 bg-white p-4">
                    <EmptyView text="暂无推荐服务" />
                  </div>
                ) : insRecsData.recs.map(rec => (
                  <div
                    key={rec.productCode}
                    className="rounded-xl border-l-4 border-l-indigo-400 bg-indigo-50/50 p-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="mb-0.5">
                          <span className="inline-block text-[9px] font-black bg-indigo-100 text-indigo-600 px-1.5 py-0.5 rounded">
                            {rec.badge}
                          </span>
                        </div>
                        <p className="text-[13px] font-black text-gray-900 leading-snug">{rec.productName}</p>
                        <p className="text-[10px] text-gray-500 mt-0.5">{rec.gapDesc}</p>
                      </div>
                      <div className="shrink-0">
                        {rec.pScoreAfter != null ? (
                          <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded-full whitespace-nowrap">
                            投保后 P 分达 {rec.pScoreAfter}
                          </span>
                        ) : (
                          <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded-full whitespace-nowrap">
                            P 分 +{rec.pScoreGain}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="mt-2 flex justify-end">
                      <button
                        onClick={() => onNavigate('guarantee')}
                        className="px-3 py-1.5 text-white text-[11px] font-black rounded-lg bg-indigo-500 active:bg-indigo-600 transition-colors"
                      >
                        {rec.actionLabel}
                      </button>
                      </div>
                    </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── D: 90天健康达标挑战（独立卡片）────────────────────────────── */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-amber-500" />
              <span className="text-[10px] font-black text-gray-700 uppercase tracking-widest">90天健康达标挑战</span>
            </div>
            <span className="text-[9px] font-black text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
              第 {challenge.day} 天
            </span>
          </div>

          {/* 说明文字 */}
          <p className="text-[10px] text-gray-400 mb-3">每天完成至少1项健康任务即可达标</p>

          {/* 总进度条 */}
          <div className="flex items-center gap-2 mb-3">
            <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-500"
                style={{ width: `${challengePct}%` }}
              />
            </div>
            <span className="text-[10px] font-black text-amber-600 shrink-0">{challengePct}%</span>
          </div>

          {/* 近14天打卡记录 */}
          {(() => {
            const today = new Date();
            const completedDays = Math.min(challenge.day, today.getDate());
            const days = Array.from({ length: 14 }, (_, i) => {
              const d = new Date(today);
              d.setDate(today.getDate() - 13 + i);
              const isToday  = i === 13;
              // 过去的天（i < 13），判断是否在已打卡天数范围内
              const isDone   = !isToday && (13 - i) <= completedDays;
              return { label: d.getDate(), isToday, isDone };
            });
            return (
              <div className="mt-2 mb-1">
                <p className="text-[9px] text-gray-400 mb-1.5">近14天打卡</p>
                <div className="flex gap-0.5">
                  {days.map((d, i) => (
                    <div
                      key={i}
                      className={`flex-1 h-6 flex items-center justify-center rounded text-[8px] font-bold
                        ${d.isToday ? 'bg-orange-400 text-white ring-1 ring-orange-200' :
                          d.isDone  ? 'bg-emerald-400 text-white' :
                                      'bg-gray-100 text-gray-300'}`}
                    >
                      {d.isDone ? '✓' : d.label}
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* 解锁提示 */}
          <p className="text-[9px] text-gray-400 mt-3">
            {challenge.total - challenge.day > 0
              ? `再坚持 ${challenge.total - challenge.day} 天 → 解锁「${challenge.unlockLabel}」`
              : `🎉 已达标，解锁「${challenge.unlockLabel}」`}
          </p>
        </div>

      </div>

      {/* ── E: AI 医疗助理悬浮入口 ──────────────────────────────────── */}
      <button
        onClick={() => onNavigatePage('medical-assistant')}
        className="fixed bottom-20 right-4 flex items-center gap-2 rounded-full px-4 py-2.5 active:scale-95 transition-transform z-50"
        style={{
          background: 'linear-gradient(135deg, #3b82f6, #6366f1)',
          boxShadow: '0 4px 20px rgba(99,102,241,0.45)',
        }}
        aria-label="AI 医疗助理"
      >
        <Bot className="w-4 h-4 text-white shrink-0" />
        <div className="text-left">
          <p className="text-[11px] font-black text-white leading-none">AI 医疗助理</p>
          <p className="text-[9px] text-blue-200 leading-none mt-0.5">对话办事</p>
        </div>
      </button>
        </>
      )}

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

    </div>
  );
};

export default OverviewTabV2;
