
import React, { useState, useRef } from 'react';
import { PageId } from '../types';
import {
  Phone,
  MapPin,
  Camera,
  Mic,
  CheckCircle2,
  AlertTriangle,
  Send,
  ArrowRight,
  Stethoscope,
  HeartPulse,
  Pill,
  MessageSquare,
  Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { completeTaskWithConfirmation } from '../api';
import { DOCTOR_TASK_AI, DOCTOR_TASK_RESIDENT_MAP, TaskAiSummary } from '../../shared/aiPersonaConfig';

const DEFAULT_DRAFT_PLAN = `随访计划草稿：
1. 了解患者近期健康状况及主诉
2. 核实用药依从性及副作用
3. 评估指标控制目标达标情况
4. 制定下一步干预计划
5. 预约下次随访时间`;

const DRAFT_RETEST = `复测计划草稿：
1. 安排24小时内家庭自测血压，早晚各一次
2. 测量前静坐5分钟，两臂各测一次取均值
3. 记录测量结果发送给家医（收缩压>180/舒张压>110立即就医）
4. 复测前避免剧烈运动、浓茶、咖啡
5. 下次随访时带血压记录本`;

const DRAFT_REVISIT = `复诊安排草稿：
1. 建议本周内至社区卫生服务中心完成家医复诊
2. 复诊目的：评估高血压控制状况，调整降压方案
3. 携带材料：近期血压记录、用药清单（氨氯地平等）
4. 家医预约电话：家医团队-张医生（工作日上午）
5. 如症状加重（头痛/头晕/胸痛）可提前就诊`;

const DRAFT_EDUCATION = `健康宣教方案草稿：
1. 饮食管理：低盐饮食（<6g/天），减少腌制食品
2. 运动建议：每日步行30分钟，避免剧烈运动
3. 情绪管理：保持心情平稳，避免情绪激动
4. 戒烟限酒：吸烟者立即戒烟，限制饮酒
5. 定期监测：家庭血压监测，每日早晚各一次
6. 强调：高血压是慢性病，需长期规范用药，不可自行停药`;

const DRAFT_MEDICATION = `用药管理建议草稿：
1. 当前用药：氨氯地平5mg，每日一次（早饭后）
2. 漏服处理：当天记起可补服，次日不可双倍补服
3. 依从性改善建议：设置手机提醒闹钟，与刷牙等晨间习惯绑定
4. 副作用观察：踝部水肿、头痛、面色潮红（如出现请联系家医）
5. 不可自行停药或换药，待复诊时由家医评估是否调整方案
6. 如血压持续>160/100，联系家医讨论是否加药`;

// 建议操作 chip → 结构化内容模块（插入草稿末尾）
const SUGGESTED_ACTION_BLOCKS: Record<string, string> = {
  '核实用药': `\n\n【核实用药】\n- 询问漏服原因（副作用 / 遗忘 / 费用 / 其他）\n- 核查当前用药：氨氯地平5mg 每日一次，确认存量\n- 评估近2周服药依从性（漏服次数、规律性）\n- 记录患者自述，作为方案调整依据`,
  '调整方案': `\n\n【调整用药方案】\n- 评估是否需要增加剂量：氨氯地平5mg→10mg\n- 考虑联合用药：加用ARB类（如缬沙坦80mg）\n- 转诊指征：诊室BP≥180/110 或靶器官损害迹象\n- 调整后1-2周复测血压，评估疗效`,
  '安排家访': `\n\n【安排家访】\n- 家访时间：本周内（3日内优先）\n- 核查家庭用药环境：药盒标签、存放条件、剩余量\n- 评估居住安全：防跌倒措施（浴室扶手、地垫）\n- 指导家属掌握血压测量及紧急联系流程`,
  '转专科会诊': `\n\n【转专科会诊】\n- 目标科室：心内科 / 高血压专病门诊\n- 转诊原因：高血压3级，家医调整方案效果不佳\n- 携带资料：近3个月血压记录、用药清单、心电图\n- 转诊后跟进：获取专科意见后更新社区管理方案`,
  '饮食评估': `\n\n【饮食评估】\n- 回顾近1周饮食日记，标注高碳水摄入时段\n- 询问主食种类及份量（米饭/面条/馒头 g/餐）\n- 评估加餐习惯（水果、零食含糖量）\n- 制定个性化饮食目标：每日碳水<200g`,
  '调整用药': `\n\n【调整用药方案】\n- 评估二甲双胍当前剂量（500mg/1000mg BID）\n- 若HbA1c>8%考虑加用DPP-4抑制剂或GLP-1RA\n- 强调服药时间（餐中/餐后）减少胃肠道不良反应\n- 调整后2周复测空腹血糖`,
  '运动宣教': `\n\n【运动宣教】\n- 目标：餐后步行≥30分钟，每周≥5天\n- 适合运动类型：快走、太极拳（避免空腹运动）\n- 运动前后监测血糖（<5.6运动前需加餐）\n- 记录运动日记，下次随访时评估执行情况`,
  '生活方式评估': `\n\n【生活方式评估】\n- 回顾饮食结构：盐摄入量、油脂、主食比例\n- 评估运动习惯：频率、时长、强度\n- 了解工作压力及睡眠情况（每日睡眠<7小时与高血压相关）\n- 制定个性化生活方式干预计划`,
  '血压监测指导': `\n\n【血压监测指导】\n- 指导正确家庭血压测量方法（早晚各一次，连续2周）\n- 推荐使用经认证的上臂式血压计\n- 讲解记录规范：日期/时间/数值/状态（安静/运动后）\n- 设定随访复评时间：3个月后携带记录本复诊`,
  '安排筛查': `\n\n【安排筛查】\n- 筛查项目：宫颈癌TCT检查（若已逾期6个月以上）\n- 可在社区卫生服务中心妇科门诊完成，无需预约\n- 建议同时完成乳腺B超（年度检查）\n- 结果出来后上传至健康档案，家医跟进解读`,
  '症状评估': `\n\n【症状评估】\n- 详细记录胸闷发生情况：频率（次/天）、持续时间、诱因\n- 评估症状与活动的关系（静息/轻微活动/中等活动时出现）\n- 询问相关伴随症状：出汗、放射痛（左肩/下颌）、呼吸困难\n- 与上次就诊时症状比较，判断是否加重`,
  '心电图复查': `\n\n【心电图复查】\n- 安排12导联心电图复查，与既往结果对比\n- 重点关注：ST段变化、T波改变、QT间期\n- 如结果异常，立即安排心内科会诊\n- 建议同时完成心肌酶谱检查（排除急性心肌损伤）`,
  '风险宣教': `\n\n【风险宣教】\n- 解释患者当前血压水平的含义及长期风险\n- 强调生活方式干预的重要性（比药物更优先）\n- 提供书面教育材料：高血压预防手册\n- 设定3个月内可实现的健康目标`,
  '档案更新': `\n\n【档案更新】\n- 更新家庭成员信息及紧急联系人\n- 记录月经史、生育史、手术史\n- 更新当前用药情况（包括非处方药、营养补充剂）\n- 完善过敏史及不良反应记录`,
};

const PHARMACIST_ACTIONS = ['用药建议', '血压血糖监测', '送药上门'];
const NURSE_ACTIONS = ['核实用药', '安排家访', '指导复测', '建议复诊', '健康宣教'];
const EXCLUDED_ACTIONS = ['调整用药方案', '转专科会诊'];

function resolveTargetRole(actions: string[]): '护理员' | '药师' | 'all' {
  const filtered = actions.filter(a => !EXCLUDED_ACTIONS.includes(a));
  const hasPharmacist = filtered.some(a => PHARMACIST_ACTIONS.includes(a));
  const hasNurse = filtered.some(a => NURSE_ACTIONS.includes(a));
  if (hasPharmacist && !hasNurse) return '药师';
  if (hasNurse && !hasPharmacist) return '护理员';
  return 'all';
}

interface TaskRedProcessProps {
  taskId: string | null;
  onNavigate: (page: PageId, params?: any) => void;
}

const TaskRedProcess: React.FC<TaskRedProcessProps> = ({ taskId, onNavigate }) => {
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // AI draft plan state
  const residentId = DOCTOR_TASK_RESIDENT_MAP[taskId ?? ''] ?? '';
  const aiSummary = DOCTOR_TASK_AI[residentId];
  const initialDraft = aiSummary?.draftPlan ?? DEFAULT_DRAFT_PLAN;
  const [aiDraftOpen, setAiDraftOpen] = useState(false);
  const [draftText, setDraftText] = useState(initialDraft);
  const [appliedActions, setAppliedActions] = useState<Set<string>>(new Set());
  const [showPlanPreview, setShowPlanPreview] = useState(false);
  const [planInstruction, setPlanInstruction] = useState<any>(null);
  const [uploadedFiles, setUploadedFiles] = useState<{ photo?: string; audio?: string }>({});
  const photoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const handleNext = () => {
    if (step < 3) setStep(step + 1);
    else handleSubmit();
  };

  const handleSubmit = () => {
    setIsSubmitting(true);
    completeTaskWithConfirmation(taskId ?? 't1', {
      verificationMethod: 'phone',
      checklistItems: ['已复测指标', '症状核实'],
      interventions: ['指导用药', '健康宣教'],
      serviceNote: '已完成电话核实及干预',
      locationJson: JSON.stringify({ address: '安化县XX村 12组 102号' }),
    })
      .catch(() => {})
      .finally(() => { setIsSubmitting(false); setShowSuccess(true); });
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-hidden">
      {/* 步骤条 */}
      <div className="bg-white px-8 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
        {[1, 2, 3].map(i => (
          <div key={i} className="flex items-center gap-2">
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold transition-colors ${
              step >= i ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-400'
            }`}>
              {i}
            </div>
            {i < 3 && <div className={`w-12 h-0.5 ${step > i ? 'bg-blue-600' : 'bg-slate-100'}`} />}
          </div>
        ))}
      </div>

      {/* 内容区 */}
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
              <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
                <h4 className="text-xs font-black text-slate-900 mb-4 uppercase tracking-widest">Step 1 异常核实</h4>
                <div className="space-y-5">
                  <div>
                    <label className="text-[10px] text-slate-400 font-bold mb-2 block">核实方式</label>
                    <div className="grid grid-cols-2 gap-3">
                      <button className="py-3 bg-blue-50 border border-blue-200 text-blue-600 rounded-2xl text-xs font-bold flex items-center justify-center gap-2">
                        <Phone size={14} /> 电话核实
                      </button>
                      <button className="py-3 bg-slate-50 border border-slate-100 text-slate-600 rounded-2xl text-xs font-bold flex items-center justify-center gap-2">
                        <MapPin size={14} /> 上门核实
                      </button>
                    </div>
                  </div>
                  
                  <div>
                    <label className="text-[10px] text-slate-400 font-bold mb-2 block">核实内容</label>
                    <div className="space-y-2">
                      {['已复测指标', '伴有头晕/胸闷症状', '存在漏服降压药', '饮食不当/情绪波动'].map(item => (
                        <label key={item} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100 cursor-pointer">
                          <span className="text-xs font-bold text-slate-700">{item}</span>
                          <input type="checkbox" className="w-4 h-4 rounded border-slate-300 text-blue-600" />
                        </label>
                      ))}
                    </div>
                  </div>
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
              <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
                <h4 className="text-xs font-black text-slate-900 mb-4 uppercase tracking-widest">Step 2 干预措施</h4>
                <div className="space-y-4">
                  <div className="p-4 bg-red-50 rounded-2xl border border-red-100">
                    <div className="flex items-center gap-2 text-red-600 mb-3">
                      <AlertTriangle size={16} />
                      <span className="text-xs font-bold">紧急处置建议</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => onNavigate(PageId.REFERRAL_CREATE, { mode: 'referral' })}
                        className="py-2 bg-white text-red-600 border border-red-200 rounded-xl text-[10px] font-bold active:scale-95 transition-transform"
                      >
                        建议就医
                      </button>
                      <button
                        onClick={() => onNavigate(PageId.CHAT_WINDOW, { chatId: residentId })}
                        className="py-2 bg-white text-red-600 border border-red-200 rounded-xl text-[10px] font-bold active:scale-95 transition-transform"
                      >
                        联系家属
                      </button>
                    </div>
                  </div>

                  {/* AI 起草随访计划 */}
                  <div>
                    <button
                      onClick={() => setAiDraftOpen(prev => !prev)}
                      className="flex items-center gap-1.5 text-[11px] text-indigo-600 font-bold mb-2"
                    >
                      <Sparkles size={13} className="text-indigo-500" />
                      AI 起草随访计划
                    </button>
                    {aiDraftOpen && (
                      <div className="space-y-2">
                        <div>
                          <span className="text-[9px] text-indigo-400 font-bold block mb-1">AI 草稿（可直接编辑）</span>
                          <textarea
                            value={draftText}
                            onChange={(e) => setDraftText(e.target.value)}
                            className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 text-[11px] w-full min-h-[120px] text-slate-700 resize-none focus:outline-none focus:ring-1 focus:ring-indigo-300"
                          />
                        </div>
                        {(aiSummary?.suggestedActions ?? []).length > 0 && (
                          <div>
                            <span className="text-[9px] text-indigo-400 font-bold block mb-1.5">建议操作</span>
                            <div className="flex flex-wrap gap-1.5">
                              {(aiSummary?.suggestedActions ?? []).map((action) => {
                                const applied = appliedActions.has(action);
                                return (
                                  <button
                                    key={action}
                                    disabled={applied}
                                    onClick={() => {
                                      const block = SUGGESTED_ACTION_BLOCKS[action] ?? `\n- ${action}`;
                                      setDraftText(prev => prev + block);
                                      setAppliedActions(prev => new Set(prev).add(action));
                                    }}
                                    className={`flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold rounded-lg transition-all ${
                                      applied
                                        ? 'bg-emerald-100 text-emerald-700 cursor-default'
                                        : 'bg-indigo-100 text-indigo-700 active:scale-95'
                                    }`}
                                  >
                                    {applied && <CheckCircle2 size={10} />}
                                    {action}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        <div className="flex gap-2 pt-1">
                          <button
                            onClick={() => { setDraftText(''); setAiDraftOpen(false); setAppliedActions(new Set()); }}
                            className="flex-1 py-2 bg-slate-100 text-slate-500 text-[10px] font-bold rounded-xl active:scale-95 transition-transform"
                          >
                            清除草稿
                          </button>
                          <button
                            onClick={() => {
                              setAiDraftOpen(false);
                              // Write instruction to localStorage for caregiver app
                              const allActions = aiSummary?.suggestedActions ?? [];
                              const filteredActions = allActions.filter(a => !EXCLUDED_ACTIONS.includes(a));
                              const patientName = aiSummary?.patientContext
                                ? aiSummary.patientContext.split('，')[0]
                                : '患者';
                              const instruction = {
                                patientName,
                                residentId,
                                draftPlan: draftText,
                                suggestedActions: filteredActions,
                                targetRole: 'all' as const, // 确保照护师端始终可见医生干预方案
                                doctorName: '张医生',
                                timestamp: new Date().toISOString(),
                              };
                              localStorage.setItem('gryby_doctor_instructions', JSON.stringify(instruction));
                              setPlanInstruction(instruction);
                              setShowPlanPreview(true);
                            }}
                            className="flex-1 py-2 bg-indigo-600 text-white text-[10px] font-bold rounded-xl active:scale-95 transition-transform"
                          >
                            使用此方案
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => { setDraftText(DRAFT_RETEST); setAiDraftOpen(true); }}
                      className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col items-center gap-2 active:scale-95 transition-transform"
                    >
                      <HeartPulse size={20} className="text-blue-600" />
                      <span className="text-[10px] font-bold text-slate-700">指导复测</span>
                    </button>
                    <button
                      onClick={() => { setDraftText(DRAFT_REVISIT); setAiDraftOpen(true); }}
                      className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col items-center gap-2 active:scale-95 transition-transform"
                    >
                      <Stethoscope size={20} className="text-blue-600" />
                      <span className="text-[10px] font-bold text-slate-700">建议复诊</span>
                    </button>
                    <button
                      onClick={() => { setDraftText(DRAFT_EDUCATION); setAiDraftOpen(true); }}
                      className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col items-center gap-2 active:scale-95 transition-transform"
                    >
                      <MessageSquare size={20} className="text-blue-600" />
                      <span className="text-[10px] font-bold text-slate-700">健康宣教</span>
                    </button>
                    <button
                      onClick={() => { setDraftText(DRAFT_MEDICATION); setAiDraftOpen(true); }}
                      className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col items-center gap-2 active:scale-95 transition-transform"
                    >
                      <Pill size={20} className="text-blue-600" />
                      <span className="text-[10px] font-bold text-slate-700">用药建议</span>
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div 
              key="step3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
            >
              <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
                <h4 className="text-xs font-black text-slate-900 mb-4 uppercase tracking-widest">Step 3 履约取证</h4>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div
                      onClick={() => photoInputRef.current?.click()}
                      className={`aspect-square border-2 border-dashed rounded-2xl flex flex-col items-center justify-center gap-2 cursor-pointer active:scale-95 transition-transform ${
                        uploadedFiles.photo
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                          : 'bg-slate-50 border-slate-200 text-slate-400'
                      }`}
                    >
                      {uploadedFiles.photo ? <CheckCircle2 size={24} /> : <Camera size={24} />}
                      <span className="text-[10px] font-bold text-center px-2 truncate w-full">
                        {uploadedFiles.photo || '拍摄现场照片'}
                      </span>
                      <input
                        ref={photoInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) setUploadedFiles(prev => ({ ...prev, photo: file.name }));
                        }}
                      />
                    </div>
                    <div
                      onClick={() => audioInputRef.current?.click()}
                      className={`aspect-square border-2 border-dashed rounded-2xl flex flex-col items-center justify-center gap-2 cursor-pointer active:scale-95 transition-transform ${
                        uploadedFiles.audio
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                          : 'bg-slate-50 border-slate-200 text-slate-400'
                      }`}
                    >
                      {uploadedFiles.audio ? <CheckCircle2 size={24} /> : <Mic size={24} />}
                      <span className="text-[10px] font-bold text-center px-2 truncate w-full">
                        {uploadedFiles.audio || '上传通话录音'}
                      </span>
                      <input
                        ref={audioInputRef}
                        type="file"
                        accept="audio/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) setUploadedFiles(prev => ({ ...prev, audio: file.name }));
                        }}
                      />
                    </div>
                  </div>
                  
                  <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 flex items-center gap-3">
                    <MapPin size={18} className="text-emerald-500" />
                    <div>
                      <div className="text-[10px] font-bold text-emerald-600">地理位置已自动校准</div>
                      <div className="text-[9px] text-emerald-400">安化县XX村 12组 102号</div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 底部按钮 */}
      <div className="bg-white border-t border-slate-100 p-4 shrink-0">
        <button 
          onClick={handleNext}
          disabled={isSubmitting}
          className="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold text-sm shadow-lg shadow-slate-200 flex items-center justify-center gap-2"
        >
          {isSubmitting ? (
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              {step < 3 ? '下一步' : '提交质控复核'}
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </div>

      {/* 方案预览 */}
      <AnimatePresence>
        {showPlanPreview && planInstruction && (
          <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-[2rem] p-6 w-full max-w-xs max-h-[80vh] flex flex-col"
            >
              <div className="flex items-center gap-2 mb-4">
                <Sparkles size={16} className="text-indigo-500" />
                <h3 className="text-sm font-black text-slate-900">AI 起草随访计划</h3>
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 custom-scrollbar">
                <div className="bg-indigo-50 rounded-xl p-3">
                  <span className="text-[9px] text-indigo-400 font-bold block mb-1">方案内容</span>
                  <p className="text-[11px] text-slate-700 whitespace-pre-wrap leading-relaxed">{planInstruction.draftPlan}</p>
                </div>

                {planInstruction.suggestedActions.length > 0 && (
                  <div className="bg-slate-50 rounded-xl p-3">
                    <span className="text-[9px] text-slate-400 font-bold block mb-1.5">执行动作</span>
                    <div className="flex flex-wrap gap-1.5">
                      {planInstruction.suggestedActions.map((a: string) => (
                        <span key={a} className="px-2 py-0.5 bg-indigo-100 text-indigo-700 text-[10px] font-bold rounded-lg">{a}</span>
                      ))}
                    </div>
                  </div>
                )}

                {/* D-14 修复:芹芹答案"都是下发给参保人,在健康模块和家医对话框展示;护理员+药师不需要"
                    原代码显示"护理员 + 药师"误导,改为统一"参保人" */}
                <div className="bg-slate-50 rounded-xl p-3 text-[10px] text-slate-500 space-y-1">
                  <div>下发对象：<span className="font-bold text-slate-700">参保人</span></div>
                  <div>患者：<span className="font-bold text-slate-700">{planInstruction.patientName}</span></div>
                </div>
              </div>

              <div className="flex gap-2 mt-4 pt-3 border-t border-slate-100">
                <button
                  onClick={() => { setShowPlanPreview(false); setAiDraftOpen(true); }}
                  className="flex-1 py-2.5 bg-slate-100 text-slate-600 text-[11px] font-bold rounded-xl active:scale-95 transition-transform"
                >
                  返回修改
                </button>
                <button
                  onClick={() => { setShowPlanPreview(false); setStep(3); }}
                  className="flex-1 py-2.5 bg-blue-600 text-white text-[11px] font-bold rounded-xl active:scale-95 transition-transform flex items-center justify-center gap-1"
                >
                  确认并进入下一步 <ArrowRight size={14} />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 成功弹窗 */}
      {showSuccess && (
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-6">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-[2.5rem] p-8 w-full max-w-xs text-center"
          >
            <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle2 size={40} />
            </div>
            <h3 className="text-xl font-black text-slate-900 mb-2">提交成功</h3>
            <p className="text-xs text-slate-400 mb-1 leading-relaxed">任务已进入"待质控复核"状态，系统将自动核算本次履约绩效。</p>
            <div className="flex items-center gap-1.5 justify-center my-4 px-4 py-2 bg-purple-50 rounded-xl">
              <Send size={12} className="text-purple-500" />
              <p className="text-[10px] text-purple-600 font-bold">服务确认通知已推送至居民参保人APP</p>
            </div>
            <div className="space-y-2.5">
              <button
                onClick={() => { setShowSuccess(false); onNavigate(PageId.RESIDENT_NOTIFY_PREVIEW); }}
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
    </div>
  );
};

export default TaskRedProcess;
