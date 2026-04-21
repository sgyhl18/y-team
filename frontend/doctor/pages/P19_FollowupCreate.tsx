
import React, { useState } from 'react';
import { PageId } from '../types';
import {
  Phone, MapPin, MessageSquare, Video, ClipboardList,
  ArrowRight, CheckCircle2, Calendar, Clock, Send, Bell, Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { dispatchFollowup } from '../api';

const PATIENT_KEY_MAP: Record<string, string> = { r1: 'li_father', r2: 'li_mother', r3: 'li_main' };

function deadlineToISO(label: string): string {
  const d = new Date();
  if (label.includes('今日')) { d.setHours(17, 0, 0, 0); return d.toISOString(); }
  if (label.includes('明日')) { d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d.toISOString(); }
  if (label.includes('3日')) { d.setDate(d.getDate() + 3); return d.toISOString(); }
  d.setDate(d.getDate() + 7);
  return d.toISOString();
}

interface FollowupCreateProps {
  residentId: string | null;
  onNavigate: (page: PageId, params?: any) => void;
}

const followupTypes = [
  { id: 'phone', icon: Phone, label: '电话随访', desc: '致电居民，完成结构化随访' },
  { id: 'visit', icon: MapPin, label: '上门随访', desc: '前往居民家中进行面对面随访' },
  { id: 'text', icon: MessageSquare, label: '图文随访', desc: '通过图文消息完成随访评估' },
  { id: 'video', icon: Video, label: '视频随访', desc: '视频通话形式，适合行动不便居民' },
];

const templates = [
  { id: 't1', name: '高血压季度随访',   tags: ['血压', '用药'],        pushToResident: true,  desc: '包含血压记录、用药依从性、症状评估' },
  { id: 't2', name: '糖尿病季度随访',   tags: ['血糖', 'HbA1c'],       pushToResident: true,  desc: '包含血糖、糖化血红蛋白、饮食情况' },
  { id: 't3', name: '慢病健康教育',     tags: ['宣教'],                pushToResident: true,  desc: '推送健康知识与自我管理技能教育' },
  { id: 't4', name: '出院后随访（7天）', tags: ['出院'],               pushToResident: true,  desc: '出院后7天内完成，评估康复情况' },
  { id: 't5', name: '用药依从性评估',   tags: ['用药'],                pushToResident: true,  desc: '评估近90天用药依从性与副作用' },
  { id: 't6', name: '运动处方下发',     tags: ['运动', '处方'],        pushToResident: true,  desc: '下发个性化运动处方，推荐场馆及步数目标' },
];

const deadlineOptions = ['今日 17:00', '明日 09:00', '3日内', '7日内', '自定义'];

const FollowupCreate: React.FC<FollowupCreateProps> = ({ residentId, onNavigate }) => {
  const [step, setStep] = useState(1);
  const [selectedType, setSelectedType] = useState('phone');
  // 多选模板：默认选中 t1+t2（高血压+糖尿病双病种）
  const [selectedTemplates, setSelectedTemplates] = useState<Set<string>>(new Set(['t1', 't2']));
  const [selectedDeadline, setSelectedDeadline] = useState('明日 09:00');
  const [pushToResident, setPushToResident] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [generatedTaskNo, setGeneratedTaskNo] = useState('T20240226-F001');

  const toggleTemplate = (id: string) => {
    setSelectedTemplates(prev => {
      const next = new Set(prev);
      if (next.has(id)) { next.delete(id); } else { next.add(id); }
      return next;
    });
  };

  const selectedTemplateList = templates.filter(t => selectedTemplates.has(t.id));
  const hasResidentPush = selectedTemplateList.some(t => t.pushToResident);
  const hasExercise = selectedTemplates.has('t6');

  const handleSubmit = () => {
    setIsSubmitting(true);
    const patientKey = PATIENT_KEY_MAP[residentId ?? ''] ?? (residentId ?? 'li_main');
    const isWangDama = patientKey === 'li_mother';
    const templateNames = selectedTemplateList.map(t => t.name).join('、');

    // 写入 localStorage，供参保人端和照护师端消费
    if (pushToResident && hasResidentPush) {
      try {
        const payload = {
          taskId: `FU-${Date.now()}`,
          fromDoctor: '张建国',
          templateName: templateNames,
          deadline: deadlineToISO(selectedDeadline),
          createdAt: new Date().toISOString(),
        };
        if (isWangDama) {
          // 参保人端：王双控本人
          localStorage.setItem('gryby_followup_reminder_li_mother', JSON.stringify({
            ...payload,
            label: '张建国医生发起：请测量血糖和血压',
            items: ['空腹血糖测量', '血压测量'],
          }));
          // 参保人端：李健（家庭账号管理人）
          localStorage.setItem('gryby_followup_reminder_li_main', JSON.stringify({
            ...payload,
            label: `张建国医生：王双控随访任务已下发（${templateNames}）`,
            items: ['空腹血糖测量', '血压测量'],
          }));
          // 照护师端（药师）
          localStorage.setItem('gryby_followup_caregiver_order', JSON.stringify({
            ...payload,
            clientName: '王双控',
            clientAge: 71,
            role: '药师',
            serviceItems: [
              { name: '空腹血糖测量', category: '指标监测' },
              { name: '血压测量', category: '指标监测' },
            ],
          }));
        } else {
          localStorage.setItem(`gryby_followup_reminder_${patientKey}`, JSON.stringify(payload));
        }
      } catch {}
    }

    // 运动处方下发：选了 t6 模板即触发（不再需要单独 toggle）
    if (isWangDama && hasExercise) {
      try {
        localStorage.setItem('gryby_exercise_prescription_li_mother', JSON.stringify({
          prescribedBy: '张建国',
          targetSteps: 6000,
          durationDays: 30,
          exerciseType: '有氧步行',
          venue: '杨浦区人民广场健身步道',
          prescribedAt: new Date().toISOString(),
        }));
      } catch {}
    }

    // 记录已完成的随访任务，供 TaskCenter 列表更新
    if (isWangDama) {
      try {
        const existing = JSON.parse(localStorage.getItem('gryby_completed_followup_tasks') ?? '[]') as string[];
        const updatedIds = Array.from(new Set([...existing, 'CAREGAP_FOLLOWUP_WANGDAMA']));
        localStorage.setItem('gryby_completed_followup_tasks', JSON.stringify(updatedIds));
      } catch {}
    }

    dispatchFollowup({
      patientKey,
      visitType: selectedType,
      templateName: templateNames,
      deadline: deadlineToISO(selectedDeadline),
      pushToPatient: pushToResident && hasResidentPush,
    })
      .then(res => { if (res.followupTaskId) setGeneratedTaskNo('F' + String(res.followupTaskId).padStart(6, '0')); })
      .catch(() => {})
      .finally(() => { setIsSubmitting(false); setShowSuccess(true); });
  };

  if (!residentId) {
    return (
      <div className="flex flex-col h-full bg-slate-50 items-center justify-center p-6">
        <div className="bg-white rounded-3xl border border-slate-100 p-6 w-full max-w-sm text-center shadow-sm">
          <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-blue-50 flex items-center justify-center">
            <ClipboardList size={28} className="text-blue-600" />
          </div>
          <h3 className="text-base font-black text-slate-900 mb-2">请先选择参保人</h3>
          <p className="text-[11px] text-slate-500 leading-relaxed mb-5">
            新建随访需要绑定具体参保人。请先在队列中选中一位居民，再回到此处发起随访。
          </p>
          <button
            onClick={() => onNavigate(PageId.RESIDENT_LIST)}
            className="w-full py-3 bg-blue-600 text-white rounded-2xl font-bold text-sm"
          >
            去选择参保人
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-hidden">
      {/* 步骤条 */}
      <div className="bg-white px-8 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
        {[1, 2].map(i => (
          <div key={i} className="flex items-center gap-2">
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold transition-colors ${
              step >= i ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-400'
            }`}>
              {step > i ? <CheckCircle2 size={14} /> : i}
            </div>
            <span className={`text-[10px] font-bold ${step >= i ? 'text-slate-700' : 'text-slate-300'}`}>
              {i === 1 ? '配置随访' : '确认下发'}
            </span>
            {i < 2 && <div className={`w-16 h-0.5 ${step > i ? 'bg-blue-600' : 'bg-slate-100'}`} />}
          </div>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
            >
              {/* 随访方式 */}
              <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">随访方式</p>
                <div className="grid grid-cols-2 gap-3">
                  {followupTypes.map(t => {
                    const Icon = t.icon;
                    const active = selectedType === t.id;
                    return (
                      <button
                        key={t.id}
                        onClick={() => setSelectedType(t.id)}
                        className={`p-3 rounded-2xl border text-left transition-all ${
                          active ? 'bg-blue-50 border-blue-200' : 'bg-slate-50 border-slate-100'
                        }`}
                      >
                        <Icon size={18} className={active ? 'text-blue-600' : 'text-slate-400'} />
                        <div className={`text-[10px] font-black mt-1.5 ${active ? 'text-blue-700' : 'text-slate-700'}`}>{t.label}</div>
                        <div className="text-[8px] text-slate-400 mt-0.5 leading-snug">{t.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 随访模板（多选）*/}
              <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">随访模板</p>
                  <span className="text-[9px] text-blue-500 font-bold">可多选 · 已选 {selectedTemplates.size} 项</span>
                </div>
                <div className="space-y-2">
                  {templates.map(t => {
                    const active = selectedTemplates.has(t.id);
                    const isExercise = t.id === 't6';
                    return (
                      <button
                        key={t.id}
                        onClick={() => toggleTemplate(t.id)}
                        className={`w-full p-3 rounded-xl border text-left flex items-center gap-3 transition-all ${
                          active
                            ? isExercise ? 'bg-emerald-50 border-emerald-200' : 'bg-blue-50 border-blue-200'
                            : 'bg-slate-50 border-slate-100'
                        }`}
                      >
                        {/* checkbox 样式 */}
                        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 ${
                          active
                            ? isExercise ? 'border-emerald-500 bg-emerald-500' : 'border-blue-600 bg-blue-600'
                            : 'border-slate-200'
                        }`}>
                          {active && (
                            <svg className="w-3 h-3 text-white" viewBox="0 0 12 12" fill="none">
                              <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`text-[10px] font-black ${
                              active ? (isExercise ? 'text-emerald-700' : 'text-blue-700') : 'text-slate-700'
                            }`}>{t.name}</span>
                            {t.pushToResident && (
                              <span className={`px-1 py-0.5 text-[8px] font-bold rounded ${
                                isExercise ? 'bg-emerald-50 text-emerald-500' : 'bg-purple-50 text-purple-500'
                              }`}>居民端同步</span>
                            )}
                            {t.tags.map(tag => (
                              <span key={tag} className="px-1 py-0.5 bg-slate-100 text-slate-400 text-[8px] rounded">{tag}</span>
                            ))}
                          </div>
                          <div className="text-[9px] text-slate-400 mt-0.5">{t.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 完成期限 */}
              <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">完成期限</p>
                <div className="flex flex-wrap gap-2">
                  {deadlineOptions.map(d => (
                    <button
                      key={d}
                      onClick={() => setSelectedDeadline(d)}
                      className={`px-3 py-1.5 rounded-full text-[10px] font-bold transition-colors ${
                        selectedDeadline === d ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
            >
              {/* 随访摘要预览 */}
              <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">随访任务预览</p>
                <div className="space-y-3">
                  <PreviewRow icon={<Phone size={14} className="text-blue-600" />} label="随访方式"
                    value={followupTypes.find(t => t.id === selectedType)?.label ?? ''} />
                  <PreviewRow icon={<ClipboardList size={14} className="text-purple-600" />} label="已选模板"
                    value={selectedTemplateList.length > 0 ? selectedTemplateList.map(t => t.name).join('、') : '（未选）'} />
                  <PreviewRow icon={<Clock size={14} className="text-amber-600" />} label="完成期限" value={selectedDeadline} />
                  <PreviewRow icon={<Calendar size={14} className="text-emerald-600" />} label="创建时间" value="2024-02-26 今日" />
                </div>
              </div>

              {/* 是否推送居民端 */}
              {hasResidentPush && (
                <div className="bg-purple-50 border border-purple-100 p-4 rounded-2xl">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Bell size={14} className="text-purple-600" />
                      <span className="text-xs font-black text-purple-700">同步推送居民端</span>
                    </div>
                    <button
                      onClick={() => setPushToResident(!pushToResident)}
                      className={`w-10 h-5 rounded-full transition-colors ${pushToResident ? 'bg-purple-500' : 'bg-slate-200'}`}
                    >
                      <div className={`w-4 h-4 bg-white rounded-full shadow transition-transform mx-0.5 ${pushToResident ? 'translate-x-5' : ''}`} />
                    </button>
                  </div>
                  <p className="text-[9px] text-purple-500 leading-relaxed">
                    居民将在参保人APP收到任务（{selectedTemplateList.filter(t => t.pushToResident).map(t => t.name).join('、')}），完成后系统自动汇总
                  </p>
                </div>
              )}

              {/* 运动处方确认提示（选了 t6 时展示，不再需要单独 toggle）*/}
              {hasExercise && (
                <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-2xl">
                  <div className="flex items-center gap-2 mb-1">
                    <Activity size={14} className="text-emerald-600" />
                    <span className="text-xs font-black text-emerald-700">运动处方将随本次随访下发</span>
                  </div>
                  <p className="text-[9px] text-emerald-500 leading-relaxed">
                    推荐场馆：杨浦区人民广场健身步道 · 每日6000步 · 持续30天 · 有氧步行
                  </p>
                </div>
              )}

              {/* 下发对象 */}
              {pushToResident && hasResidentPush && (
                <div className="bg-blue-50 border border-blue-100 p-4 rounded-2xl space-y-2">
                  <p className="text-[10px] font-black text-blue-600 mb-1.5">下发对象</p>
                  {[
                    { label: '患者本人', sub: '参保人APP 今日提醒' },
                    { label: '家庭账号管理人', sub: '参保人APP 今日提醒（家庭视角）' },
                    { label: '药师 / 照护师', sub: '照护师端生成血糖血压监测订单' },
                  ].map((obj, i) => (
                    <div key={i} className="flex items-center gap-2 text-[9px] text-blue-700">
                      <CheckCircle2 size={10} className="text-blue-500 shrink-0" />
                      <span className="font-bold">{obj.label}</span>
                      <span className="text-blue-400">{obj.sub}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* 系统将自动生成 */}
              <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl space-y-2">
                <p className="text-[10px] font-black text-slate-500 mb-1">提交后系统将自动：</p>
                {[
                  '在任务队列创建新随访任务并设置提醒',
                  '记录到该居民的健康档案时间轴',
                  pushToResident ? '向居民推送问卷填写任务（居民端APP）' : null,
                ].filter(Boolean).map((item, i) => (
                  <div key={i} className="flex items-center gap-2 text-[9px] text-slate-500">
                    <CheckCircle2 size={10} className="text-emerald-500 shrink-0" />
                    {item}
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 底部按钮 */}
      <div className="bg-white border-t border-slate-100 p-4 shrink-0">
        <button
          onClick={() => step === 1 ? setStep(2) : handleSubmit()}
          disabled={isSubmitting}
          className="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold text-sm shadow-lg shadow-slate-200 flex items-center justify-center gap-2"
        >
          {isSubmitting
            ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            : <>{step === 1 ? '下一步：确认' : '确认创建随访任务'} <ArrowRight size={18} /></>
          }
        </button>
      </div>

      {/* 成功弹窗 */}
      <AnimatePresence>
        {showSuccess && (
          <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-6">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-white rounded-[2.5rem] p-8 w-full max-w-xs text-center"
            >
              <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-5">
                <CheckCircle2 size={40} className="text-emerald-600" />
              </div>
              <h3 className="text-xl font-black text-slate-900 mb-1">随访任务已创建</h3>
              <p className="text-[9px] text-slate-400 font-mono mb-1">{generatedTaskNo}</p>
              {pushToResident && hasResidentPush && (
                <div className="flex items-center gap-1.5 justify-center mt-2 mb-4 px-4 py-2 bg-purple-50 rounded-xl">
                  <Send size={12} className="text-purple-500" />
                  <p className="text-[10px] text-purple-600 font-bold">任务已推送至居民参保人APP</p>
                </div>
              )}
              {!pushToResident && <p className="text-[10px] text-slate-400 mb-4 mt-2">请在期限内完成本次随访并提交记录</p>}
              <div className="space-y-2.5 mt-4">
                <button
                  onClick={() => onNavigate(PageId.RESIDENT_NOTIFY_PREVIEW)}
                  className="w-full bg-purple-600 text-white py-3.5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2"
                >
                  <Send size={16} /> 查看居民端通知预览
                </button>
                <button
                  onClick={() => onNavigate(PageId.TASK_CENTER)}
                  className="w-full bg-slate-100 text-slate-600 py-3 rounded-2xl font-bold text-sm"
                >
                  返回任务中心
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const PreviewRow = ({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) => (
  <div className="flex items-center gap-3">
    <div className="w-7 h-7 bg-slate-50 rounded-lg flex items-center justify-center shrink-0">{icon}</div>
    <div className="flex-1 flex justify-between">
      <span className="text-[10px] text-slate-400 font-bold">{label}</span>
      <span className="text-[10px] font-black text-slate-700">{value}</span>
    </div>
  </div>
);

export default FollowupCreate;
