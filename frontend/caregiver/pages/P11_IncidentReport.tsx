import React, { useState, useEffect } from 'react';
import { PageId } from '../types';
import {
  AlertTriangle,
  Droplets,
  Thermometer,
  Activity,
  Eye,
  Wind,
  Frown,
  MapPin,
  Wrench,
  XCircle,
  MoreHorizontal,
  Phone,
  ChevronLeft,
  Camera,
  Mic,
  Paperclip,
  CheckCircle2,
  Clock,
  Users,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cityConfig } from '../../shared/city-configs';
import { requestSupport, submitIncidentReport } from '../api';

interface P11Props {
  onNavigate: (page: PageId, params?: any) => void;
  orderId?: number | null;
}

type IncidentType =
  | '跌倒'
  | '误吸'
  | '高热'
  | '血压异常'
  | '出血'
  | '意识障碍'
  | '呼吸困难'
  | '情绪失控'
  | '走失风险'
  | '设备故障'
  | '拒绝服务'
  | '其他';

type Severity = '一般' | '严重' | '危急';

const INCIDENT_TYPES: { label: IncidentType; icon: React.ReactNode; color: string }[] = [
  { label: '跌倒', icon: <AlertTriangle className="w-5 h-5" />, color: 'text-red-500' },
  { label: '误吸', icon: <Droplets className="w-5 h-5" />, color: 'text-blue-500' },
  { label: '高热', icon: <Thermometer className="w-5 h-5" />, color: 'text-amber-500' },
  { label: '血压异常', icon: <Activity className="w-5 h-5" />, color: 'text-purple-500' },
  { label: '出血', icon: <Droplets className="w-5 h-5" />, color: 'text-red-600' },
  { label: '意识障碍', icon: <Eye className="w-5 h-5" />, color: 'text-slate-500' },
  { label: '呼吸困难', icon: <Wind className="w-5 h-5" />, color: 'text-teal-500' },
  { label: '情绪失控', icon: <Frown className="w-5 h-5" />, color: 'text-amber-600' },
  { label: '走失风险', icon: <MapPin className="w-5 h-5" />, color: 'text-red-500' },
  { label: '设备故障', icon: <Wrench className="w-5 h-5" />, color: 'text-slate-500' },
  { label: '拒绝服务', icon: <XCircle className="w-5 h-5" />, color: 'text-orange-500' },
  { label: '其他', icon: <MoreHorizontal className="w-5 h-5" />, color: 'text-slate-400' },
];

const ACTIONS_OPTIONS = [
  '呼叫120',
  '通知家属',
  '现场处理',
  '呼叫护士',
  '等待医生',
  '制止出血',
  '清除气道异物',
];

const SUPPORT_SCENARIOS = [
  { id: 'FALL', label: '跌倒现场' },
  { id: 'TRANSFER_RISK', label: '翻身/移位存在安全风险' },
  { id: 'CONSCIOUSNESS_DISORDER', label: '意识障碍' },
  { id: 'AGITATION', label: '攻击/躁动行为' },
] as const;

const P11_IncidentReport: React.FC<P11Props> = ({ onNavigate, orderId }) => {
  const [incidentType, setIncidentType] = useState<IncidentType | ''>('');
  const [severity, setSeverity] = useState<Severity>('一般');
  const [description, setDescription] = useState('');
  const [actionsTaken, setActionsTaken] = useState<string[]>([]);
  const [selectedScenarios, setSelectedScenarios] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [incidentTime, setIncidentTime] = useState('');

  useEffect(() => {
    const now = new Date();
    const h = now.getHours().toString().padStart(2, '0');
    const m = now.getMinutes().toString().padStart(2, '0');
    setIncidentTime(`${h}:${m}`);
  }, []);

  const toggleAction = (action: string) => {
    setActionsTaken(prev =>
      prev.includes(action) ? prev.filter(a => a !== action) : [...prev, action]
    );
  };

  const toggleScenario = (scenarioId: string) => {
    setSelectedScenarios((prev) =>
      prev.includes(scenarioId) ? prev.filter((item) => item !== scenarioId) : [...prev, scenarioId]
    );
  };

  const writeIncidentFallback = () => {
    let pendingIncidents: any[] = [];
    try {
      pendingIncidents = JSON.parse(
        localStorage.getItem('gryby_pending_incidents') || '[]'
      );
      if (!Array.isArray(pendingIncidents)) pendingIncidents = [];
    } catch {
      pendingIncidents = [];
    }
    pendingIncidents.push({
      id: `inc_${Date.now()}`,
      clientName: '王奶奶',
      clientId: 'c1',
      orderId: 'o1',
      symptom: description || (incidentType as string) || '异常事件',
      severity: severity === '危急' ? 'urgent' : 'warning',
      timestamp: new Date().toISOString(),
      reportedBy: '陈照护师',
    });
    localStorage.setItem('gryby_pending_incidents', JSON.stringify(pendingIncidents));
  };

  const handleSubmit = async () => {
    try {
      await submitIncidentReport({
        clientName: '王奶奶',
        incidentType: incidentType || '其他',
        severity,
        incidentTime,
        description,
        actionsTaken: actionsTaken.join('、'),
        needSupport: selectedScenarios.length > 0,
      });
      if (selectedScenarios.length > 0) {
        await requestSupport(orderId ?? 1, selectedScenarios);
      }
    } catch {
      console.warn('[HYBRID fallback] P11 IncidentReport using localStorage');
      writeIncidentFallback();
    }

    setSubmitted(true);
    setShowToast(true);
    setTimeout(() => {
      setShowToast(false);
      onNavigate(PageId.TODAY);
    }, 2000);
  };

  const handleNotify = () => {
    setShowToast(true);
    setTimeout(() => setShowToast(false), 2000);
  };

  const severityConfig: Record<Severity, { label: string; bg: string; text: string }> = {
    '一般': { label: '一般', bg: 'bg-blue-50', text: 'text-blue-600' },
    '严重': { label: '严重', bg: 'bg-amber-50', text: 'text-amber-600' },
    '危急': { label: '危急', bg: 'bg-red-50', text: 'text-red-600' },
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-8">
      {/* Header */}
      <div className="shrink-0 bg-white border-b border-slate-100 px-4 pt-12 pb-4 flex items-center gap-3">
        <button
          onClick={() => onNavigate(PageId.TODAY)}
          className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-100 active:scale-95 transition-transform"
        >
          <ChevronLeft className="w-5 h-5 text-slate-600" />
        </button>
        <div className="flex-1">
          <h1 className="font-black text-slate-900 text-lg">事件上报</h1>
          <p className="text-[11px] text-slate-400">记录并上报安全事件或紧急情况</p>
        </div>
        {severity === '危急' && (
          <div className="flex items-center gap-1.5 bg-red-50 px-3 py-1.5 rounded-full animate-pulse">
            <div className="w-2 h-2 rounded-full bg-red-500" />
            <span className="text-[11px] font-black text-red-600">危急</span>
          </div>
        )}
      </div>

      <div className="flex-1 px-4 pt-4 space-y-4">
        {/* Emergency Banner — only when 危急 */}
        <AnimatePresence>
          {severity === '危急' && !submitted && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-red-600 rounded-2xl p-4 flex items-center justify-between shadow-lg shadow-red-200"
            >
              <div>
                <p className="text-white font-black text-base animate-pulse">危急！立即拨打120</p>
                <p className="text-red-100 text-[11px] mt-0.5">情况紧急，请优先保障患者安全</p>
              </div>
              <a
                href="tel:120"
                className="flex items-center gap-1.5 bg-white px-4 py-2.5 rounded-xl shadow"
              >
                <Phone className="w-4 h-4 text-red-600" />
                <span className="text-red-600 font-black text-sm">拨打120</span>
              </a>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Incident Type Selection */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">
            事件类型
          </p>
          <div className="grid grid-cols-3 gap-2">
            {INCIDENT_TYPES.map(({ label, icon, color }) => {
              const isSelected = incidentType === label;
              return (
                <button
                  key={label}
                  onClick={() => setIncidentType(label)}
                  className={`flex flex-col items-center gap-1.5 p-2.5 rounded-xl border transition-all active:scale-95 ${
                    isSelected
                      ? 'bg-red-50 border-red-300 text-red-600'
                      : 'bg-slate-50 border-slate-100 text-slate-500'
                  }`}
                >
                  <span className={isSelected ? 'text-red-500' : color}>{icon}</span>
                  <span className={`text-[11px] font-bold ${isSelected ? 'text-red-600' : 'text-slate-600'}`}>
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Severity */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">
            严重程度
          </p>
          <div className="flex gap-2">
            {(['一般', '严重', '危急'] as Severity[]).map(level => {
              const cfg = severityConfig[level];
              const isSelected = severity === level;
              return (
                <button
                  key={level}
                  onClick={() => setSeverity(level)}
                  className={`flex-1 py-2.5 rounded-xl border font-bold text-sm transition-all active:scale-95 ${
                    isSelected
                      ? `${cfg.bg} border-current ${cfg.text} ${level === '危急' ? 'animate-pulse' : ''}`
                      : 'bg-slate-50 border-slate-100 text-slate-400'
                  }`}
                >
                  {level}
                </button>
              );
            })}
          </div>

          {/* Emergency call for 危急 */}
          <AnimatePresence>
            {severity === '危急' && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden mt-3"
              >
                <div className="bg-red-50 rounded-xl p-3 border border-red-100">
                  <p className="text-[11px] text-red-500 font-bold mb-2">紧急操作</p>
                  <a
                    href="tel:120"
                    className="flex items-center justify-center gap-2 w-full py-3 bg-red-600 text-white rounded-xl font-black text-sm shadow-lg shadow-red-200 active:scale-[0.98] transition-transform"
                  >
                    <Phone className="w-4 h-4" />
                    立即呼叫120
                  </a>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Event Description */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">
            事件描述
          </p>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-400" />
                <span className="text-xs text-slate-500 font-medium">发生时间</span>
              </div>
              <input
                type="time"
                value={incidentTime}
                onChange={e => setIncidentTime(e.target.value)}
                className="text-xs font-bold text-slate-700 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-400"
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-slate-400" />
                <span className="text-xs text-slate-500 font-medium">发生地点</span>
              </div>
              <span className="text-xs font-bold text-slate-700 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100">
                {cityConfig.caregiverAddresses[0].short}
              </span>
            </div>
            <div className="h-px bg-slate-100" />
            <div>
              <p className="text-xs text-slate-500 font-medium mb-1.5">
                描述事件经过 <span className="text-red-400">*</span>
              </p>
              <textarea
                value={description}
                onChange={e => {
                  if (e.target.value.length <= 500) setDescription(e.target.value);
                }}
                placeholder="请详细描述事件发生的经过、当时状况、已观察到的体征变化等..."
                rows={4}
                className="w-full text-sm text-slate-700 bg-slate-50 rounded-xl p-3 border border-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-400 resize-none placeholder:text-slate-300"
              />
              <p className="text-right text-[10px] text-slate-300 mt-1">{description.length}/500</p>
            </div>
          </div>
        </div>

        {/* Actions Taken */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">
            已采取措施
          </p>
          <div className="flex flex-wrap gap-2">
            {ACTIONS_OPTIONS.map(action => {
              const isSelected = actionsTaken.includes(action);
              return (
                <button
                  key={action}
                  onClick={() => toggleAction(action)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all active:scale-95 ${
                    isSelected
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-500 border-slate-200'
                  }`}
                >
                  {action}
                </button>
              );
            })}
          </div>
        </div>

        {/* Need Support Scenarios */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 bg-amber-50 rounded-xl flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-amber-500" />
            </div>
            <div className="flex-1">
              <div>
                <p className="text-sm font-bold text-slate-700">需要同伴到场支援</p>
                <p className="text-[11px] text-slate-400">按场景勾选，删除体重阈值判断</p>
              </div>
              <div className="mt-3 space-y-2">
                {SUPPORT_SCENARIOS.map((scenario) => (
                  <label key={scenario.id} className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={selectedScenarios.includes(scenario.id)}
                      onChange={() => toggleScenario(scenario.id)}
                      className="accent-emerald-500"
                    />
                    {scenario.label}
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Attachments */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">
            附件与记录
          </p>
          <div className="flex gap-3">
            <button className="flex-1 flex flex-col items-center gap-1.5 py-4 bg-slate-50 rounded-xl border border-dashed border-slate-200 active:scale-95 transition-transform">
              <Camera className="w-5 h-5 text-slate-400" />
              <span className="text-[11px] text-slate-400 font-medium">拍照</span>
            </button>
            <button className="flex-1 flex flex-col items-center gap-1.5 py-4 bg-slate-50 rounded-xl border border-dashed border-slate-200 active:scale-95 transition-transform">
              <Mic className="w-5 h-5 text-slate-400" />
              <span className="text-[11px] text-slate-400 font-medium">语音</span>
            </button>
            <button className="flex-1 flex flex-col items-center gap-1.5 py-4 bg-slate-50 rounded-xl border border-dashed border-slate-200 active:scale-95 transition-transform">
              <Paperclip className="w-5 h-5 text-slate-400" />
              <span className="text-[11px] text-slate-400 font-medium">添加附件</span>
            </button>
          </div>
        </div>

        {/* Related Order */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
            关联订单
          </p>
          <div className="flex items-center gap-3 bg-emerald-50 rounded-xl p-3 border border-emerald-100">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            <div>
              <p className="text-xs font-bold text-emerald-700">关联至当前服务</p>
              <p className="text-[11px] text-emerald-600 mt-0.5">王奶奶 09:00–11:00</p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Buttons */}
      <div className="shrink-0 bg-white border-t border-slate-100 px-4 pb-4 pt-3 space-y-2 mt-4">
        <button
          onClick={handleNotify}
          className="w-full py-3.5 bg-blue-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-blue-100 active:scale-[0.98] transition-transform"
        >
          通知家属
        </button>
        <button
          onClick={handleSubmit}
          className="w-full py-3.5 bg-emerald-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-emerald-100 active:scale-[0.98] transition-transform"
        >
          提交上报
        </button>
      </div>

      {/* Toast */}
      <AnimatePresence>
        {showToast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-slate-900/90 text-white text-xs font-bold px-4 py-2.5 rounded-full z-50 whitespace-nowrap"
          >
            事件已上报，家属已收到通知
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default P11_IncidentReport;
