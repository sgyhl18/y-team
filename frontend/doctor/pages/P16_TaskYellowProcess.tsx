
import React, { useState } from 'react';
import { PageId } from '../types';
import {
  MessageSquare,
  Activity,
  CheckCircle2,
  ArrowRight,
  ChevronRight,
  ClipboardCheck,
  AlertCircle,
  Send,
  Bell
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { dispatchMetricUpload } from '../api';

interface TaskYellowProcessProps {
  taskId: string | null;
  onNavigate: (page: PageId, params?: any) => void;
}

const TaskYellowProcess: React.FC<TaskYellowProcessProps> = ({ taskId, onNavigate }) => {
  const [step, setStep] = useState(1);
  const [showDispatchSuccess, setShowDispatchSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-hidden">
      {/* 步骤条 */}
      <div className="bg-white px-12 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
        {[1, 2].map(i => (
          <div key={i} className="flex items-center gap-2">
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold transition-colors ${
              step >= i ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-400'
            }`}>
              {i}
            </div>
            {i < 2 && <div className={`w-24 h-0.5 ${step > i ? 'bg-blue-600' : 'bg-slate-100'}`} />}
          </div>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
        {step === 1 && (
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-4"
          >
            <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
              <h4 className="text-xs font-black text-slate-900 mb-4 uppercase tracking-widest">Step 1 沟通评估</h4>
              <div className="space-y-4">
                <button 
                  onClick={() => onNavigate(PageId.CHAT_WINDOW)}
                  className="w-full py-4 bg-blue-50 text-blue-600 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 border border-blue-100"
                >
                  <MessageSquare size={16} /> 去沟通
                </button>
                
                <div className="space-y-2">
                  <label className="text-[10px] text-slate-400 font-bold mb-2 block">评估要点 (勾选已确认项)</label>
                  {['无明显不适症状', '已进行自我监测', '用药基本按时', '生活方式稳定'].map(item => (
                    <label key={item} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100 cursor-pointer">
                      <span className="text-xs font-bold text-slate-700">{item}</span>
                      <input
                        type="checkbox"
                        checked={!!checkedItems[item]}
                        onChange={() => setCheckedItems(prev => ({ ...prev, [item]: !prev[item] }))}
                        className="w-4 h-4 rounded border-slate-300 text-blue-600"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-4"
          >
            <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
              <h4 className="text-xs font-black text-slate-900 mb-4 uppercase tracking-widest">Step 2 下发任务</h4>
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3">
                  <button
                    onClick={() => onNavigate(PageId.FOLLOWUP_CREATE)}
                    className="p-4 bg-blue-50 border border-blue-100 rounded-2xl flex items-center justify-between group active:scale-95 transition-transform"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-blue-600">
                        <Activity size={20} />
                      </div>
                      <div className="text-left">
                        <div className="text-xs font-black text-slate-900">指标上传任务</div>
                        <div className="text-[9px] text-slate-400">要求居民上传血压/血糖数据</div>
                      </div>
                    </div>
                    <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center">
                      <Send size={12} />
                    </div>
                  </button>

                  <button
                    onClick={() => onNavigate(PageId.FOLLOWUP_CREATE)}
                    className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-between group active:scale-95 transition-transform"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-slate-400">
                        <ClipboardCheck size={20} />
                      </div>
                      <div className="text-left">
                        <div className="text-xs font-black text-slate-900">健康评估问卷</div>
                        <div className="text-[9px] text-slate-400">下发慢病管理评估表</div>
                      </div>
                    </div>
                    <ChevronRight size={16} className="text-slate-300" />
                  </button>
                </div>

                <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100">
                  <div className="flex items-center gap-2 text-amber-600 mb-1">
                    <AlertCircle size={14} />
                    <span className="text-[10px] font-bold">逾期自动升级规则</span>
                  </div>
                  <p className="text-[9px] text-amber-500 leading-relaxed">若居民在 48 小时内未完成任务，该工单将自动升级为"红色预警"，并转入电话核实流程。</p>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </div>

      <div className="bg-white border-t border-slate-100 p-4 shrink-0">
        <button
          onClick={() => {
            if (step === 1) {
              setStep(2);
            } else {
              setIsSubmitting(true);
              const deadline = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
              dispatchMetricUpload(taskId ?? 't2', {
                patientKey: '',
                metricType: 'blood_pressure',
                deadline,
                instruction: '请在48小时内上传血压数据',
                autoEscalateHours: 48,
              })
                .catch(() => {})
                .finally(() => {
                  setIsSubmitting(false);
                  setShowDispatchSuccess(true);
                  // 写 localStorage，参保人端注入「血糖上报」今日任务
                  try {
                    const fuRaw = localStorage.getItem('gryby_followup_task');
                    const ft = fuRaw ? JSON.parse(fuRaw) : null;
                    const personaKey = ft?.personaKey || (ft?.residentId === 'RM001' ? 'li_mother' : 'li_mother');
                    const chronicTags: string[] = ft?.chronicTags ?? [];
                    const metricType = chronicTags.includes('DM') ? 'blood_glucose' : 'blood_pressure';
                    const instruction = chronicTags.includes('DM')
                      ? '血糖水平持续偏高，请尽快上报空腹血糖和餐后2小时血糖数值'
                      : '请在48小时内上传血压数据';
                    localStorage.setItem(
                      `gryby_metric_upload_task_${personaKey}`,
                      JSON.stringify({
                        taskId: `MU-${Date.now()}`,
                        metricType,
                        instruction,
                        deadline: new Date(Date.now() + 48 * 3600000).toISOString(),
                        dispatchedBy: ft?.assignedDoctor ?? '张建国',
                        dispatchedAt: new Date().toISOString(),
                      })
                    );
                  } catch {}
                });
            }
          }}
          disabled={isSubmitting}
          className="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold text-sm shadow-lg shadow-slate-200 flex items-center justify-center gap-2"
        >
          {isSubmitting
            ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            : <>{step === 1 ? '下一步' : '下发任务并通知居民'} <ArrowRight size={18} /></>
          }
        </button>
      </div>

      {/* 任务下发成功弹窗 */}
      <AnimatePresence>
        {showDispatchSuccess && (
          <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-6">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-white rounded-[2.5rem] p-8 w-full max-w-xs text-center"
            >
              <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-5">
                <Send size={36} className="text-amber-600" />
              </div>
              <h3 className="text-xl font-black text-slate-900 mb-2">任务已下发</h3>
              <div className="flex items-center gap-1.5 justify-center mt-2 mb-4 px-4 py-2 bg-purple-50 rounded-xl">
                <Bell size={12} className="text-purple-500" />
                <p className="text-[10px] text-purple-600 font-bold">指标上传任务已推送至居民参保人APP</p>
              </div>
              <div className="bg-amber-50 rounded-xl p-3 mb-4 text-left">
                <p className="text-[9px] text-amber-600 font-bold mb-1">自动升级规则</p>
                <p className="text-[9px] text-amber-500">若居民48小时内未完成，自动升级为红级预警</p>
              </div>
              <div className="space-y-2.5">
                <button
                  onClick={() => { setShowDispatchSuccess(false); onNavigate(PageId.RESIDENT_NOTIFY_PREVIEW); }}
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

export default TaskYellowProcess;
