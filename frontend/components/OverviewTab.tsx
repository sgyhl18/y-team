
import React, { useState, useEffect } from 'react';
import { ChevronRight, Activity, Calendar, FileText, UserPlus, Shield, Zap, History, HelpCircle, TrendingUp, Bell, Pill, Clock, Flame, Star } from 'lucide-react';
import { MainTab, HealthSubTab, Page, PersonaKey } from '../types';
import { getOverview, completeTask, TaskData } from '../api';
import { cityConfig } from '../shared/city-configs';

interface OverviewTabProps {
  persona: PersonaKey;
  onNavigate: (tab: MainTab, subTab?: HealthSubTab) => void;
  onNavigatePage: (page: Page) => void;
}

function getISOWeekNo(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
  const w1 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d.getTime() - w1.getTime()) / 86400000 - 3 + (w1.getDay() + 6) % 7) / 7);
}

// Today's reminder data per persona
const todayReminders: Record<PersonaKey, { icon: React.ReactNode; label: string; urgency: 'high' | 'normal'; page: Page }[]> = {
  li_main: [
    { icon: <Activity className="w-3.5 h-3.5" />, label: '血压未记录', urgency: 'high', page: 'blood-pressure' },
    { icon: <FileText className="w-3.5 h-3.5" />, label: '体检报告待上传', urgency: 'normal', page: 'medical-assistant' },
  ],
  li_father: [
    { icon: <Pill className="w-3.5 h-3.5" />, label: '今日用药提醒', urgency: 'high', page: 'care-confirm' },
    { icon: <Calendar className="w-3.5 h-3.5" />, label: '明天长护服务确认', urgency: 'normal', page: 'care-confirm' },
  ],
  li_mother: [
    { icon: <Pill className="w-3.5 h-3.5" />, label: '降糖药 · 今日服', urgency: 'high', page: 'medical-assistant' },
    { icon: <Activity className="w-3.5 h-3.5" />, label: '血糖未记录', urgency: 'normal', page: 'blood-pressure' },
    { icon: <Calendar className="w-3.5 h-3.5" />, label: '下周复诊预约提醒', urgency: 'normal', page: 'appointment' },
  ],
  li_wife: [
    { icon: <FileText className="w-3.5 h-3.5" />, label: '体检报告待上传', urgency: 'high', page: 'medical-assistant' },
  ],
  li_child: [
    { icon: <Calendar className="w-3.5 h-3.5" />, label: '3月视力复查到期', urgency: 'high', page: 'appointment' },
  ],
};

// 90-day challenge progress per persona (day counts)
const challengeProgress: Record<PersonaKey, { day: number; total: number; unlockLabel: string }> = {
  li_main: { day: 23, total: 90, unlockLabel: '就医绿通 + 专属顾问' },
  li_father: { day: 67, total: 90, unlockLabel: '照护资源优先排期' },
  li_mother: { day: 45, total: 90, unlockLabel: '门诊专家绿通 + 陪诊' },
  li_wife: { day: 12, total: 90, unlockLabel: '就医绿通 + 专属顾问' },
  li_child: { day: 38, total: 90, unlockLabel: '活力GO + 专业陪诊' },
};

const OverviewTab: React.FC<OverviewTabProps> = ({ persona, onNavigate, onNavigatePage }) => {
  const commonReason = "依据医保就医与结算数据、药店购药记录、家庭上传资料及可选的运动步数等信息综合生成。";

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

  const handleTaskAction = (task: TaskData) => {
    const { actionType, id } = task;
    completeTask(persona, id).then(() => setCompletedIds(prev => new Set(prev).add(id))).catch(() => {});
    if (actionType === 'blood_pressure') onNavigatePage('blood-pressure');
    else if (actionType === 'upload_report') onNavigatePage('medical-assistant');
    else if (actionType === 'care_confirm') onNavigatePage('care-confirm');
    else if (actionType === 'followup_questionnaire') onNavigatePage('followup-task');
    else if (actionType === 'exercise') onNavigatePage('product-recommendation');
    else if (actionType === 'referral_update' || actionType === 'referral_status') onNavigatePage('referral-status');
    else onNavigatePage('appointment');
  };

  const dataMap = {
    li_main: {
      scores: { h: 72, p: 78, total: 76, label: '亚健康', hDesc: '亚健康状态，血压风险预警', pDesc: '存在一次性大额住院自付风险' },
      unlocked: '体检解读 · 血压复测 · 家庭代办',
      tasks: [
        { id: 'bp', priority: 'high', title: '7天血压复测', desc: '连续7天晨晚复测并生成报告，确认风险等级', tag: '高优先级', btn: '去记录', deadline: '本周日到期' },
        { id: 'upload', priority: 'normal', title: '上传最近一次体检报告', desc: '用于对比建档，智能分析健康缺口', tag: '常规任务', btn: '去上传', deadline: null }
      ],
      actions: ['appointment', 'bp', 'upload', 'family-doctor']
    },
    li_father: {
      scores: { h: 55, p: 70, total: 68, label: '门慢特+长护照护', hDesc: '脑梗康复稳定中，专病持续监测', pDesc: '长护+门慢特保障，需防范照护外自费' },
      unlocked: '长护照护对接 · 复诊代办绿道',
      tasks: [
        { id: 'care', priority: 'high', title: '长护服务确认', desc: '本周上门服务待核对确认，计入待遇流水', tag: '高优先级', btn: '去确认', deadline: '今日截止' },
        { id: 'appt', priority: 'high', title: '康复评定复诊', desc: '出院30天康复科评估，预约神经内科/康复科', tag: '高优先级', btn: '去挂号', deadline: '3天后到期' }
      ],
      actions: ['care', 'online-rx', 'appointment', 'family-doctor']
    },
    li_mother: {
      scores: { h: 70, p: 72, total: 71, label: '门慢特', hDesc: '慢病稳定，需关注并发症定期筛查', pDesc: '门慢特保障，需防范并发症住院自付' },
      unlocked: '并发症筛查提醒 · 慢病复诊预约',
      tasks: [
        { id: 'hudongbao', priority: 'normal', title: `参与${cityConfig.sampleDistrict}运动处方和健康保障`, desc: '查看全区可开具运动处方的社区医疗机构、运动场馆网络', tag: '推荐项目', btn: `了解${cityConfig.sportsInsuranceName}`, deadline: null },
        { id: 'lab', priority: 'high', title: '补做糖化血红蛋白', desc: '3个月一次，本周预约内分泌随访并开单', tag: '高优先级', btn: '去预约', deadline: '已逾期 2 天' },
        { id: 'eye', priority: 'normal', title: '年度眼底糖网筛查', desc: '预防糖尿病眼部并发症，年度例行项目', tag: '常规任务', btn: '去预约', deadline: '本月底到期' }
      ],
      actions: ['online-rx', 'appointment', 'bp', 'family-doctor']
    },
    li_wife: {
      scores: { h: 84, p: 80, total: 82, label: '健康活力', hDesc: '健康状态良好，建议补齐女性筛查', pDesc: '整体保障良好，建议补充预防性筛查' },
      unlocked: '女性专项筛查预约 · 运动达标权益',
      tasks: [
        { id: 'upload', priority: 'high', title: '上传本年度体检报告', desc: '上传后自动生成异常复查清单与筛查建议', tag: '高优先级', btn: '去上传', deadline: '本月底到期' },
        { id: 'woman', priority: 'normal', title: '宫颈/乳腺专项筛查', desc: 'HPV检测与乳腺超声到期，建议预约', tag: '常规任务', btn: '去预约', deadline: null }
      ],
      actions: ['upload', 'appointment', 'family-doctor']
    },
    li_child: {
      scores: { h: 86, p: 84, total: 85, label: '健康活力', hDesc: '发育关键期，关注视力与口腔健康', pDesc: '门急诊风险高频，预防近视可省开支' },
      unlocked: '视力口腔提醒 · 校园体检同步',
      tasks: [
        { id: 'vision', priority: 'high', title: '青少年视力检查', desc: '预约验光（必要时散瞳），记录屈光度', tag: '高优先级', btn: '去预约', deadline: '本周内' },
        { id: 'upload_c', priority: 'normal', title: '同步学校体检结果', desc: '上传学校发放的体检单或视力筛查卡', tag: '常规任务', btn: '去上传', deadline: null }
      ],
      actions: ['upload', 'appointment', 'family-doctor']
    },
  };

  const currentData = dataMap[persona];
  const scores = { ...currentData.scores, ...(apiScores ?? {}) };
  const reminders = todayReminders[persona] ?? [];
  const challenge = challengeProgress[persona];
  const challengePct = Math.round((challenge.day / challenge.total) * 100);

  const getActionIcon = (id: string) => {
    switch(id) {
      case 'appointment': return <Calendar className="w-5 h-5 text-blue-600" />;
      case 'online-rx': return <Zap className="w-5 h-5 text-green-600" />;
      case 'bp': return <Activity className="w-5 h-5 text-orange-600" />;
      case 'upload': return <FileText className="w-5 h-5 text-purple-600" />;
      case 'family-doctor': return <UserPlus className="w-5 h-5 text-indigo-600" />;
      case 'care': return <History className="w-5 h-5 text-red-600" />;
      case 'hudongbao': return <Activity className="w-5 h-5 text-emerald-600" />;
      default: return <ChevronRight />;
    }
  };

  const getActionLabel = (id: string) => {
    switch(id) {
      case 'appointment': return '预约挂号';
      case 'online-rx': return '线上续方';
      case 'bp': return '监测记录';
      case 'upload': return 'AI健康助手';
      case 'family-doctor': return '联系家医';
      case 'care': return '长护确认';
      default: return '';
    }
  };

  return (
    <div className="pb-24 bg-gray-50 min-h-full">
      <div className="space-y-4 px-4 mt-4">

        {/* Weekly Report Entry Banner */}
        {persona === 'li_main' && (
          <button
            onClick={() => onNavigatePage('weekly-report')}
            className="w-full bg-gradient-to-r from-violet-600 to-indigo-600 rounded-2xl px-4 py-3 flex items-center gap-3 shadow-md active:opacity-90 transition-opacity"
          >
            <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4 text-white" />
            </div>
            <div className="flex-1 text-left min-w-0">
              <p className="text-white font-black text-xs">第{String(getISOWeekNo()).padStart(2,'0')}周家庭健康周报已生成</p>
              <p className="text-white/70 text-[10px] mt-0.5">家庭综合 HGI {apiScores?.total ?? '—'}分 · 查看本周家庭健康详情</p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[10px] text-white/80 font-bold">查看</span>
              <ChevronRight className="w-3.5 h-3.5 text-white/70" />
            </div>
          </button>
        )}

        {/* Today's Reminders mini bar */}
        {reminders.length > 0 && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-4 pt-3 pb-1 flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-gray-400" />
              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">今日提醒</span>
            </div>
            <div className="divide-y divide-gray-50">
              {reminders.map((r, i) => (
                <button
                  key={i}
                  onClick={() => onNavigatePage(r.page)}
                  className="w-full flex items-center gap-3 px-4 py-2.5 active:bg-gray-50 transition-colors"
                >
                  <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${r.urgency === 'high' ? 'bg-red-50 text-red-500' : 'bg-blue-50 text-blue-500'}`}>
                    {r.icon}
                  </div>
                  <span className={`text-xs font-bold flex-1 text-left ${r.urgency === 'high' ? 'text-gray-900' : 'text-gray-600'}`}>
                    {r.label}
                  </span>
                  {r.urgency === 'high' && (
                    <span className="text-[9px] font-black bg-red-500 text-white px-1.5 py-0.5 rounded shrink-0">待完成</span>
                  )}
                  <ChevronRight className="w-3.5 h-3.5 text-gray-300 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Score Card */}
        <div className="bg-gradient-to-br from-slate-100 to-slate-200 rounded-2xl p-5 shadow-lg border border-white relative overflow-hidden">
          <div className="absolute -right-10 -top-10 w-40 h-40 bg-white opacity-20 rounded-full blur-2xl" />
          <div className="relative z-10 flex flex-col items-center text-center py-2">
            <span className="text-[10px] font-bold tracking-widest text-slate-400 mb-1 uppercase">健康保障总分 (HGI)</span>
            <div className="text-6xl font-black mb-1 tracking-tighter text-slate-800">{scores.total}</div>
            <span className="text-[10px] bg-slate-800 text-white px-2 py-0.5 rounded mb-4 font-bold">{scores.label}</span>

            <div onClick={() => onNavigatePage('rights-center')} className="w-full bg-white/60 backdrop-blur-md rounded-xl py-2.5 px-3 border border-white mb-3 flex items-center justify-between cursor-pointer active:bg-white/80 shadow-sm transition-all">
              <div className="flex items-center gap-2 overflow-hidden">
                <span className="text-[10px] font-bold bg-orange-500 text-white px-1.5 py-0.5 rounded shrink-0">已解锁权益</span>
                <span className="text-[10px] text-slate-700 truncate font-bold">{currentData.unlocked}</span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-[9px] text-slate-400 font-medium px-4 leading-relaxed">{commonReason}</p>
          </div>
        </div>

        {/* Score Breakdown */}
        <div className="bg-white rounded-xl p-3 border border-gray-100 flex flex-col gap-1 shadow-sm">
          <div className="flex justify-between items-center py-1 cursor-pointer" onClick={() => onNavigate('health', 'analysis')}>
            <p className="text-xs text-gray-700 flex-1">
              <span className="font-bold text-blue-600">健康分 {scores.h}：</span>
              {currentData.scores.hDesc}
            </p>
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-blue-500 font-bold">详情</span>
              <ChevronRight className="w-3 h-3 text-gray-300" />
            </div>
          </div>
          <div className="h-px bg-gray-50 my-1" />
          <div className="flex justify-between items-center py-1 cursor-pointer" onClick={() => onNavigate('guarantee')}>
            <p className="text-xs text-gray-700 flex-1">
              <span className="font-bold text-indigo-600">保障分 {scores.p}：</span>
              {currentData.scores.pDesc}
            </p>
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-indigo-500 font-bold">详情</span>
              <ChevronRight className="w-3 h-3 text-gray-300" />
            </div>
          </div>
        </div>

        {/* 90-day challenge progress strip */}
        <button
          onClick={() => onNavigatePage('product-recommendation')}
          className="w-full bg-white rounded-xl p-3.5 border border-gray-100 shadow-sm active:scale-[0.99] transition-transform"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 bg-amber-50 rounded-lg flex items-center justify-center">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
              </div>
              <span className="text-xs font-black text-gray-800">90天健康达标挑战</span>
              <span className="text-[9px] font-black text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded">第 {challenge.day} 天</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-amber-600 font-black">{challengePct}%</span>
              <ChevronRight className="w-3 h-3 text-gray-300" />
            </div>
          </div>
          <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden mb-1.5">
            <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all" style={{ width: `${challengePct}%` }} />
          </div>
          <p className="text-[9px] text-gray-400">
            {challenge.total - challenge.day > 0
              ? `再坚持 ${challenge.total - challenge.day} 天 → 解锁「${challenge.unlockLabel}」`
              : `🎉 已达标，解锁「${challenge.unlockLabel}」`}
          </p>
        </button>

        {/* Focus Tasks */}
        <div>
          <div className="flex justify-between items-center mb-3 px-1">
            <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">您现在最需要关注</h3>
            <HelpCircle className="w-3.5 h-3.5 text-gray-300" />
          </div>
          <div className="space-y-3">
            {(apiTasks ?? currentData.tasks.map(t => ({
              id: t.id === 'bp' ? -1 : t.id === 'care' ? -2 : t.id === 'hudongbao' ? -3 : -4,
              personaKey: persona, title: t.title, description: t.desc,
              taskType: '', frequency: '', unlockPoints: 0, unlockBenefit: '',
      priority: t.priority, actionType: t.id, actionLabel: t.btn, completed: false,
              deadline: (t as any).deadline ?? null,
            } as TaskData & { deadline?: string | null }))).filter(t => !completedIds.has(t.id)).map((task) => {
              const taskWithDeadline = task as TaskData & { deadline?: string | null };
              const deadline = taskWithDeadline.deadline ?? (currentData.tasks.find(dt => dt.id === task.actionType) as any)?.deadline;
              const isOverdue = deadline && deadline.includes('逾期');
              const isUrgent = deadline && (deadline.includes('今日') || deadline.includes('本周日'));

              return (
                <div key={task.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 relative overflow-hidden active:scale-[0.99] transition-transform">
                  <div className={`absolute top-0 right-0 ${task.priority === 'high' ? 'bg-red-500' : 'bg-blue-400'} text-white text-[8px] font-bold px-2 py-0.5 rounded-bl-lg`}>
                    {task.priority === 'high' ? '高优先级' : '常规任务'}
                  </div>
                  <div className="flex gap-3 mb-3">
                    <div className={`mt-1 w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${task.priority === 'high' ? 'bg-red-50 text-red-500' : 'bg-blue-50 text-blue-500'}`}>
                      {getActionIcon(task.actionType === 'blood_pressure' ? 'bp' : task.actionType === 'upload_report' ? 'upload' : task.actionType === 'care_confirm' ? 'care' : task.actionType === 'exercise' ? 'hudongbao' : 'appointment')}
                    </div>
                    <div className="pr-12">
                      <h4 className="font-bold text-gray-900 text-sm">{task.title}</h4>
                      <p className="text-[10px] text-gray-500 mt-1 leading-relaxed">{task.description}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-gray-50">
                    <div className="flex items-center gap-2">
                      {task.unlockPoints > 0 && (
                        <span className="text-[9px] text-gray-400 font-medium">+{task.unlockPoints} 健康积分</span>
                      )}
                      {deadline && (
                        <span className={`text-[9px] font-bold flex items-center gap-0.5 px-1.5 py-0.5 rounded ${
                          isOverdue ? 'bg-red-50 text-red-600' : isUrgent ? 'bg-orange-50 text-orange-600' : 'bg-gray-50 text-gray-500'
                        }`}>
                          <Clock className="w-2.5 h-2.5" /> {deadline}
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => handleTaskAction(task)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black ${task.priority === 'high' ? 'bg-red-500 text-white' : 'bg-blue-50 text-blue-600'}`}
                    >
                      {task.actionLabel}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="grid grid-cols-4 gap-2 mt-2">
          {currentData.actions.map((act) => (
            <button
              key={act}
              onClick={() => {
                if (act === 'bp') onNavigatePage('blood-pressure');
                else if (act === 'appointment') onNavigatePage('appointment');
                else if (act === 'online-rx') onNavigatePage('online-rx');
                else if (act === 'upload') onNavigatePage('medical-assistant');
                else if (act === 'family-doctor') onNavigatePage('family-doctor');
                else if (act === 'care') onNavigatePage('care-confirm');
              }}
              className="bg-white p-3 rounded-xl border border-gray-50 flex flex-col items-center gap-1.5 active:bg-gray-50 transition-colors shadow-sm"
            >
              <div className="w-9 h-9 bg-gray-50 rounded-full flex items-center justify-center border border-gray-100 shadow-inner">
                {getActionIcon(act)}
              </div>
              <span className="text-[10px] font-bold text-gray-600">{getActionLabel(act)}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default OverviewTab;
