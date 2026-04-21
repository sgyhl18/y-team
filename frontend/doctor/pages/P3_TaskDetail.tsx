
import React, { useEffect, useState } from 'react';
import { PageId, RiskLevel } from '../types';
import { ApiTask, dueDateToTime, getDoctorTasks, getPatientVitals, mapTaskStatus, updateDoctorTask } from '../api';
import {
  AlertCircle,
  Clock,
  Play,
  Share2,
  ArrowUpCircle,
  XCircle,
  ChevronRight,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface TaskDetailProps {
  taskId: string | null;
  onNavigate: (page: PageId, params?: any) => void;
}

interface MetricRow { date: string; val: string; status: string }

/** 判断血压是否偏高 */
function bpStatus(systolic: number, diastolic: number): string {
  if (systolic >= 160 || diastolic >= 100) return '高';
  if (systolic >= 140 || diastolic >= 90) return '偏高';
  return '正常';
}

/** 判断空腹血糖是否偏高 */
function bgStatus(glucose: number): string {
  if (glucose >= 9.0) return '高';
  if (glucose >= 7.0) return '偏高';
  return '正常';
}

/** 从 VitalMeasurement 数组映射为前端展示行 */
function vitalsToMetrics(vitals: any[], metricType: string): MetricRow[] {
  return vitals.slice(0, 5).map((v: any) => {
    const dt = v.measuredAt ? new Date(v.measuredAt) : null;
    const dateStr = dt
      ? `${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
      : '--';
    if (metricType === 'blood_pressure') {
      const sys = Number(v.value1 ?? 0);
      const dia = Number(v.value2 ?? 0);
      return { date: dateStr, val: `${sys}/${dia}`, status: bpStatus(sys, dia) };
    } else {
      const gl = Number(v.value1 ?? 0);
      return { date: dateStr, val: `${gl.toFixed(1)} mmol/L`, status: bgStatus(gl) };
    }
  });
}

/** 根据任务疾病名判断应该查哪种 vital */
function guessMetricType(diseaseName: string): string {
  if (/糖尿病|血糖/i.test(diseaseName)) return 'blood_glucose';
  return 'blood_pressure';
}

const TaskDetail: React.FC<TaskDetailProps> = ({ taskId, onNavigate }) => {
  const [showActionDrawer, setShowActionDrawer] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [closingTask, setClosingTask] = useState(false);
  const [task, setTask] = useState<{
    id: string; no: string; risk: RiskLevel; title: string;
    reason: string; triggerSource: string; deadline: string;
    status: string; patientKey: string; diseaseName: string;
    metrics: MetricRow[];
  } | null>(null);

  useEffect(() => {
    setLoading(true);

    getDoctorTasks()
      .then(async (tasks: ApiTask[]) => {
        // 优先按 taskId 精确匹配，找不到则 fallback 到第一条任务
        const found = (taskId
          ? tasks.find(t => String(t.id) === taskId)
          : null) ?? tasks[0];
        if (!found) {
          setLoading(false);
          return;
        }

        const metricType = guessMetricType(found.diseaseName ?? '');
        let metrics: MetricRow[] = [];
        try {
          const vitals = await getPatientVitals(found.patientKey, metricType) as any[];
          if (vitals && vitals.length > 0) {
            metrics = vitalsToMetrics(vitals, metricType);
          }
        } catch { /* vitals API 失败时 metrics 留空 */ }

        setTask({
          id: String(found.id),
          no: found.taskNo ?? `T${String(found.id).padStart(3, '0')}`,
          risk: (found.taskType ?? '红') as RiskLevel,
          title: found.templateName ?? `${found.diseaseName}预警`,
          reason: found.reason ?? found.diseaseName,
          triggerSource: found.triggerSource ?? '系统规则',
          deadline: found.dueDate,
          status: mapTaskStatus(found.status),
          patientKey: found.patientKey,
          diseaseName: found.diseaseName,
          metrics,
        });
        setLoading(false);
      })
      .catch(() => { setLoading(false); });
  }, [taskId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full bg-slate-50">
        <div className="text-sm text-slate-400">加载中...</div>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="flex items-center justify-center h-full bg-slate-50">
        <div className="text-sm text-slate-400">未找到任务</div>
      </div>
    );
  }

  const riskColorMap: Record<string, { bg: string; text: string; label: string }> = {
    '红': { bg: 'bg-red-100', text: 'text-red-600', label: '红级预警' },
    '黄': { bg: 'bg-amber-100', text: 'text-amber-600', label: '黄级任务' },
    '蓝': { bg: 'bg-blue-100', text: 'text-blue-600', label: '蓝级任务' },
  };
  const rc = riskColorMap[task.risk] ?? riskColorMap['红'];
  const handleAbnormalClose = async () => {
    try {
      setClosingTask(true);
      await updateDoctorTask(Number(task.id), { status: 'abnormal_closed' });
      setShowCloseConfirm(false);
      onNavigate(PageId.TASK_CENTER);
    } catch {
      setToastMsg('异常结案失败，请稍后重试');
      setTimeout(() => setToastMsg(null), 2500);
    } finally {
      setClosingTask(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-24">
      {/* 模块 1：任务摘要 */}
      <div className="bg-white p-5 border-b border-slate-100">
        <div className="flex justify-between items-start mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] text-slate-400 font-bold">任务编号: {task.no}</span>
              <span className={`px-1.5 py-0.5 ${rc.bg} ${rc.text} text-[9px] font-black rounded`}>{rc.label}</span>
            </div>
            <h2 className="text-lg font-black text-slate-900">{task.title}</h2>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-red-500 font-bold mb-1 flex items-center justify-end gap-1">
              <Clock size={12} />
              剩余 {dueDateToTime(task.deadline)}
            </div>
            <div className="text-[9px] text-slate-400">时限: {task.deadline}</div>
          </div>
        </div>

        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
          <div className="flex items-center gap-2 mb-3">
            <Info size={14} className="text-blue-600" />
            <span className="text-xs font-bold text-slate-700">触发原因：{task.reason}</span>
          </div>

          {task.metrics.length > 0 ? (
            <div className="space-y-2">
              {task.metrics.map((m, i) => (
                <div key={i} className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-400">{m.date}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-700">{m.val}</span>
                    <span className={m.status === '正常' ? 'text-emerald-500 font-black' : 'text-red-500 font-black'}>
                      {m.status === '正常' ? '✓' : '↑'} {m.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-[10px] text-slate-400 text-center py-2">暂无监测数据</div>
          )}
        </div>
      </div>

      {/* 模块 2：标准流程引导 */}
      <div className="p-5">
        <h3 className="text-sm font-black text-slate-900 mb-4">处置流程引导</h3>
        <div className="relative">
          <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-slate-100" />
          
          <div className="space-y-8 relative">
            <div className="flex gap-4">
              <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold z-10 shadow-lg shadow-blue-100">1</div>
              <div className="flex-1 pt-1">
                <div className="text-xs font-bold text-slate-900">异常核实</div>
                <div className="text-[10px] text-slate-400 mt-1">通过电话或上门确认居民当前状态与异常原因</div>
              </div>
            </div>
            
            <div className="flex gap-4">
              <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center text-xs font-bold z-10">2</div>
              <div className="flex-1 pt-1">
                <div className="text-xs font-bold text-slate-400">干预措施</div>
                <div className="text-[10px] text-slate-300 mt-1">下发健康任务、建议就医或调整管理计划</div>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center text-xs font-bold z-10">3</div>
              <div className="flex-1 pt-1">
                <div className="text-xs font-bold text-slate-400">履约取证</div>
                <div className="text-[10px] text-slate-300 mt-1">上传通话录音、现场照片或结构化随访表</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 模块 3：操作按钮区 */}
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-[390px] bg-white border-t border-slate-100 p-4 flex gap-3 z-50">
        <button 
          onClick={() => setShowActionDrawer(true)}
          className="flex-1 bg-slate-100 text-slate-600 py-3.5 rounded-2xl font-bold text-sm"
        >
          更多操作
        </button>
        <button 
          onClick={() => onNavigate(task.risk === '黄' ? PageId.TASK_YELLOW_PROCESS : PageId.TASK_RED_PROCESS, { taskId: task.id })}
          className="flex-[2] bg-blue-600 text-white py-3.5 rounded-2xl font-bold text-sm shadow-lg shadow-blue-100 flex items-center justify-center gap-2"
        >
          <Play size={18} fill="currentColor" />
          开始处理
        </button>
      </div>

      {/* Toast 提示 */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 30 }}
            className="fixed bottom-28 left-1/2 -translate-x-1/2 z-[80] bg-slate-900 text-white text-xs font-bold px-5 py-3 rounded-2xl shadow-lg max-w-[340px] text-center"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 异常结案确认弹窗 */}
      <AnimatePresence>
        {showCloseConfirm && (
          <div className="fixed inset-0 bg-black/50 z-[80] flex items-center justify-center p-6">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-3xl p-6 w-full max-w-xs text-center"
            >
              <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <XCircle size={28} className="text-red-500" />
              </div>
              <h4 className="text-base font-black text-slate-900 mb-2">确认异常结案？</h4>
              <p className="text-[11px] text-slate-400 mb-5 leading-relaxed">该操作将关闭此任务并标记为异常结案，结案原因将记入质控档案。</p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowCloseConfirm(false)}
                  disabled={closingTask}
                  className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-2xl text-sm font-bold active:scale-95 transition-transform"
                >
                  取消
                </button>
                <button
                  onClick={handleAbnormalClose}
                  disabled={closingTask}
                  className="flex-1 py-3 bg-red-600 text-white rounded-2xl text-sm font-bold active:scale-95 transition-transform"
                >
                  {closingTask ? '结案中…' : '确认结案'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 更多操作抽屉 */}
      {showActionDrawer && (
        <>
          <div className="fixed inset-0 bg-black/40 z-[60]" onClick={() => setShowActionDrawer(false)} />
          <motion.div 
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            className="fixed bottom-0 left-1/2 -translate-x-1/2 w-[390px] bg-white rounded-t-[2.5rem] p-6 z-[70] shadow-2xl"
          >
            <div className="w-12 h-1.5 bg-slate-100 rounded-full mx-auto mb-6" />
            <h4 className="text-sm font-black text-slate-900 mb-6 text-center">任务管理</h4>
            
            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={() => { setShowActionDrawer(false); onNavigate(PageId.REFERRAL_CREATE, { mode: 'delegate' }); }}
                className="flex flex-col items-center gap-2 p-4 bg-blue-50 rounded-2xl border border-blue-100 active:scale-95 transition-transform"
              >
                <Share2 size={20} className="text-blue-500" />
                <span className="text-xs font-bold text-blue-700">转派他人</span>
              </button>
              <button
                onClick={() => { setShowActionDrawer(false); onNavigate(PageId.REFERRAL_CREATE, { mode: 'escalate' }); }}
                className="flex flex-col items-center gap-2 p-4 bg-purple-50 rounded-2xl border border-purple-100 active:scale-95 transition-transform"
              >
                <ArrowUpCircle size={20} className="text-purple-500" />
                <span className="text-xs font-bold text-purple-700">升级协同</span>
              </button>
              <button
                onClick={() => {
                  setShowActionDrawer(false);
                  setShowCloseConfirm(true);
                }}
                className="flex flex-col items-center gap-2 p-4 bg-slate-50 rounded-2xl border border-slate-100 active:scale-95 transition-transform"
              >
                <XCircle size={20} className="text-red-500" />
                <span className="text-xs font-bold text-slate-700">异常结案</span>
              </button>
            </div>
            
            <button 
              onClick={() => setShowActionDrawer(false)}
              className="w-full mt-6 py-4 text-slate-400 font-bold text-sm"
            >
              取消
            </button>
          </motion.div>
        </>
      )}
    </div>
  );
};

export default TaskDetail;
