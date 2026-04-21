import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  BarChart2, CheckCircle2, Clock, XCircle, Zap, Users,
  RefreshCw, ChevronDown, Bell, Activity, Shield,
  Sun, Sunset, Moon, Filter, CheckCircle, Loader, RotateCcw,
} from 'lucide-react';
import { getMedWorkOrders, MedWorkOrder } from '../api';

// ── Agentic Demo Types ─────────────────────────────────────────────────────────

type AgenticDemoState = 'idle' | 'running' | 'step1' | 'step2' | 'done';

type DemoStep = {
  label: string;
  detail: string;
};

const DEMO_STEPS: DemoStep[] = [
  { label: '检测到异常', detail: '血压 5 天连续 >160mmHg' },
  { label: 'AI 分析中', detail: '患者风险评估 + 行动推荐' },
  { label: '工单已创建', detail: 'AGT-001 分配至张医生' },
];

// ── Agentic Demo Panel ─────────────────────────────────────────────────────────

function AgenticDemoPanel() {
  const [demoState, setDemoState] = useState<AgenticDemoState>('idle');
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  };

  const startDemo = () => {
    if (demoState === 'running' || demoState === 'step1' || demoState === 'step2') return;
    clearTimers();
    setDemoState('running');

    const t1 = setTimeout(() => setDemoState('step1'), 0);
    const t2 = setTimeout(() => setDemoState('step2'), 1200);
    const t3 = setTimeout(() => setDemoState('done'), 2400);

    timersRef.current = [t1, t2, t3];
  };

  const resetDemo = () => {
    clearTimers();
    setDemoState('idle');
  };

  useEffect(() => () => clearTimers(), []);

  // Determine which steps are complete / active
  const stepDone = (idx: number): boolean => {
    if (demoState === 'done') return true;
    if (demoState === 'step2') return idx <= 1;
    if (demoState === 'step1') return idx <= 0;
    return false;
  };

  const stepActive = (idx: number): boolean => {
    if (demoState === 'running' && idx === 0) return true;
    if (demoState === 'step1' && idx === 1) return true;
    if (demoState === 'step2' && idx === 2) return true;
    return false;
  };

  const isRunning = demoState !== 'idle' && demoState !== 'done';

  return (
    <div className="bg-slate-800 text-white rounded-2xl p-5">
      {/* Header */}
      <div className="flex items-center gap-2 mb-1">
        <Zap className="w-5 h-5 text-yellow-400" />
        <span className="text-base font-black">Agentic 自动化演示</span>
      </div>
      <p className="text-slate-400 text-xs mb-4">模拟血压异常触发 → 自动工单生成全流程</p>

      {/* Trigger button */}
      <div className="flex gap-3 mb-5">
        <button
          onClick={startDemo}
          disabled={isRunning}
          className="bg-red-500 hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold px-4 py-2 rounded-xl text-sm flex items-center gap-2 transition-colors"
        >
          <span className="text-base leading-none">🔴</span>
          模拟血压异常触发
        </button>
        {demoState !== 'idle' && (
          <button
            onClick={resetDemo}
            className="flex items-center gap-1.5 text-slate-400 hover:text-white text-xs font-bold px-3 py-2 border border-slate-600 rounded-xl hover:border-slate-400 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            重置演示
          </button>
        )}
      </div>

      {/* Steps */}
      {demoState !== 'idle' && (
        <div className="flex items-center gap-2 mb-4">
          {DEMO_STEPS.map((step, idx) => {
            const done = stepDone(idx);
            const active = stepActive(idx);
            return (
              <React.Fragment key={idx}>
                {/* Step item */}
                <div className="flex flex-col items-center gap-1.5 min-w-[80px]">
                  {/* Icon */}
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center transition-all
                    ${done ? 'bg-emerald-500' : active ? 'bg-blue-500' : 'bg-slate-600'}`}>
                    {done ? (
                      <CheckCircle className="w-4 h-4 text-white" />
                    ) : active ? (
                      <Loader className="w-4 h-4 text-white animate-spin" />
                    ) : (
                      <span className="w-2 h-2 rounded-full bg-slate-400" />
                    )}
                  </div>
                  {/* Label */}
                  <div className="text-center">
                    <p className={`text-[11px] font-bold leading-tight
                      ${done ? 'text-emerald-400' : active ? 'text-blue-300' : 'text-slate-500'}`}>
                      {step.label}
                    </p>
                    {(done || active) && (
                      <p className="text-[10px] text-slate-400 mt-0.5 leading-tight max-w-[80px]">{step.detail}</p>
                    )}
                  </div>
                </div>

                {/* Connector line */}
                {idx < DEMO_STEPS.length - 1 && (
                  <div className={`flex-1 h-0.5 mb-6 transition-colors
                    ${stepDone(idx) && (stepDone(idx + 1) || stepActive(idx + 1)) ? 'bg-emerald-500' : 'bg-slate-600'}`} />
                )}
              </React.Fragment>
            );
          })}
        </div>
      )}

      {/* Result card */}
      {demoState === 'done' && (
        <div className="bg-slate-700 border border-emerald-500/30 rounded-xl p-3 flex items-start gap-3">
          <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-black text-emerald-300">自动化流程完成</p>
            <p className="text-xs text-slate-300 mt-0.5">
              已为<span className="text-white font-bold mx-1">王大爷</span>自动创建红色工单
              <span className="font-mono text-yellow-300 mx-1">#AGT-001</span>，已分配至
              <span className="text-white font-bold ml-1">张医生</span>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Constants ─────────────────────────────────────────────────────────────────

const DOCTORS = ['张医生', '李医生', '王医生'];
const NOW = new Date('2026-03-01T10:00:00');

type Period = '今日' | '本周' | '本月';

// ── Toast System ──────────────────────────────────────────────────────────────

interface ToastItem {
  id: number;
  msg: string;
  type: 'success' | 'warning' | 'error';
}

let toastCounter = 0;

function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const push = useCallback((msg: string, type: ToastItem['type'] = 'success') => {
    const id = ++toastCounter;
    setToasts(prev => [...prev, { id, msg, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  }, []);

  return { toasts, push };
}

function ToastContainer({ toasts }: { toasts: ToastItem[] }) {
  const colors: Record<ToastItem['type'], string> = {
    success: 'bg-emerald-600',
    warning: 'bg-amber-500',
    error: 'bg-red-600',
  };
  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map(t => (
        <div
          key={t.id}
          className={`${colors[t.type]} text-white text-sm px-4 py-2 rounded-lg shadow-lg
                      animate-fade-in`}
        >
          {t.msg}
        </div>
      ))}
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const TERMINAL = new Set<MedWorkOrder['status']>(['DONE', 'REJECTED', 'CLOSED']);

function isSlaOverdue(wo: MedWorkOrder): boolean {
  return !TERMINAL.has(wo.status) && new Date(wo.windowTo) < NOW;
}

function isAnomaly(wo: MedWorkOrder): boolean {
  return (
    (wo.priority === 'URGENT' && wo.status === 'PENDING_ACCEPT') ||
    (wo.status === 'IN_PROGRESS' && wo.evidenceComplete < 50) ||
    isSlaOverdue(wo)
  );
}

type AnomalyRow = {
  wo: MedWorkOrder;
  label: string;
  severity: 'urgent' | 'warning' | 'info';
};

function classifyAnomaly(wo: MedWorkOrder): AnomalyRow | null {
  const sla = isSlaOverdue(wo);
  if (wo.priority === 'URGENT' && sla) {
    return { wo, label: '加急SLA超时', severity: 'urgent' };
  }
  if (sla) {
    return { wo, label: 'SLA 超时', severity: 'urgent' };
  }
  if (wo.priority === 'URGENT' && wo.status === 'PENDING_ACCEPT') {
    return { wo, label: '加急未接单', severity: 'urgent' };
  }
  if (wo.status === 'IN_PROGRESS' && wo.evidenceComplete < 50) {
    return { wo, label: '证据不足50%', severity: 'warning' };
  }
  // 待接单超30min — modeled by PENDING_ACCEPT non-urgent, windowFrom past by >30min
  if (wo.status === 'PENDING_ACCEPT') {
    const from = new Date(wo.windowFrom);
    if (NOW.getTime() - from.getTime() > 30 * 60 * 1000) {
      return { wo, label: '待接单超30分钟', severity: 'info' };
    }
  }
  return null;
}

function getTimeSlot(wo: MedWorkOrder): 'morning' | 'afternoon' | 'evening' {
  const h = new Date(wo.windowFrom).getHours();
  if (h < 12) return 'morning';
  if (h < 18) return 'afternoon';
  return 'evening';
}

const WO_TYPE_LABEL: Record<MedWorkOrder['woType'], string> = {
  ARCHIVE: '建档',
  FOLLOWUP: '随访',
  EDU: '宣教',
  REFERRAL: '转诊',
  RETURN: '回访',
  CAREGAP: 'Care Gap',
};

const STATUS_LABEL: Record<MedWorkOrder['status'], string> = {
  PENDING_ACCEPT: '待接单',
  IN_PROGRESS: '进行中',
  PENDING_QC: '待质检',
  DONE: '已完成',
  REJECTED: '已驳回',
  CLOSED: '已关闭',
};

// ── Stat Card ─────────────────────────────────────────────────────────────────

function StatCard({
  label, value, sub, color, icon: Icon,
}: {
  label: string;
  value: number | string;
  sub?: string;
  color: string;
  icon: React.ElementType;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-start gap-3">
      <div className={`p-2 rounded-lg ${color}`}>
        <Icon size={18} className="text-white" />
      </div>
      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="text-2xl font-bold text-gray-800 leading-tight">{value}</p>
        {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

// ── Completion Rate Gauge ──────────────────────────────────────────────────────

function CompletionGauge({
  orders,
}: {
  orders: MedWorkOrder[];
}) {
  const total = orders.length;
  const done = orders.filter(w => w.status === 'DONE').length;
  const inProgress = orders.filter(w => w.status === 'IN_PROGRESS').length;
  const pending = orders.filter(w => w.status === 'PENDING_ACCEPT').length;
  const urgent = orders.filter(w => w.priority === 'URGENT').length;
  const slaOver = orders.filter(isSlaOverdue).length;
  const rate = total ? Math.round((done / total) * 100) : 0;

  const barColor =
    rate >= 80 ? 'bg-emerald-500' : rate >= 60 ? 'bg-amber-400' : 'bg-red-500';
  const textColor =
    rate >= 80 ? 'text-emerald-600' : rate >= 60 ? 'text-amber-600' : 'text-red-600';

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-gray-700 flex items-center gap-1.5">
          <BarChart2 size={16} className="text-indigo-500" />
          工单完成率
        </h3>
        <span className={`text-2xl font-bold ${textColor}`}>{rate}%</span>
      </div>

      {/* Bar with target line */}
      <div className="relative h-4 bg-gray-100 rounded-full overflow-visible mb-1">
        <div
          className={`h-full rounded-full transition-all ${barColor}`}
          style={{ width: `${rate}%` }}
        />
        {/* 80% target line */}
        <div
          className="absolute top-0 h-full w-0.5 bg-gray-400"
          style={{ left: '80%' }}
        />
        <div
          className="absolute -top-5 text-xs text-gray-400 font-medium"
          style={{ left: 'calc(80% - 8px)' }}
        >
          目标80%
        </div>
      </div>

      <div className="flex gap-3 mt-4 flex-wrap text-xs text-gray-500">
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
          完成 {done}
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-blue-400 inline-block" />
          进行中 {inProgress}
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-gray-300 inline-block" />
          待接单 {pending}
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-orange-400 inline-block" />
          加急 {urgent}
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-red-500 inline-block" />
          SLA超时 {slaOver}
        </span>
      </div>
    </div>
  );
}

// ── Timeline Section ──────────────────────────────────────────────────────────

const TIME_SLOTS: { key: 'morning' | 'afternoon' | 'evening'; label: string; range: string; Icon: React.ElementType; color: string }[] = [
  { key: 'morning',   label: '上午',  range: '06:00–12:00', Icon: Sun,    color: 'text-amber-500' },
  { key: 'afternoon', label: '下午',  range: '12:00–18:00', Icon: Sunset, color: 'text-orange-500' },
  { key: 'evening',   label: '晚间',  range: '18:00–24:00', Icon: Moon,   color: 'text-indigo-500' },
];

function TimelineView({ orders }: { orders: MedWorkOrder[] }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
      <h3 className="font-semibold text-gray-700 flex items-center gap-1.5 mb-4">
        <Clock size={16} className="text-sky-500" />
        时段工单分布
      </h3>
      <div className="grid grid-cols-3 gap-3">
        {TIME_SLOTS.map(({ key, label, range, Icon, color }) => {
          const group = orders.filter(w => getTimeSlot(w) === key);
          const done = group.filter(w => w.status === 'DONE').length;
          const rate = group.length ? Math.round((done / group.length) * 100) : 0;
          const barColor = rate >= 80 ? 'bg-emerald-400' : rate >= 60 ? 'bg-amber-400' : 'bg-red-400';
          return (
            <div key={key} className="rounded-lg border border-gray-100 p-3 flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5">
                <Icon size={14} className={color} />
                <span className="text-sm font-medium text-gray-700">{label}</span>
              </div>
              <p className="text-xs text-gray-400">{range}</p>
              <p className="text-lg font-bold text-gray-800">{group.length} 单</p>
              <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div className={`h-full ${barColor} rounded-full`} style={{ width: `${rate}%` }} />
              </div>
              <p className="text-xs text-gray-500">完成率 {rate}%</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Reassign Dropdown ─────────────────────────────────────────────────────────

function ReassignDropdown({
  onConfirm,
  onClose,
}: {
  onConfirm: (doc: string) => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="absolute right-0 top-full mt-1 z-30 bg-white border border-gray-200 rounded-lg shadow-lg p-3 w-44"
    >
      <p className="text-xs text-gray-500 mb-2">选择改派医生</p>
      <div className="flex flex-col gap-1 mb-2">
        {DOCTORS.map(d => (
          <label key={d} className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 px-2 py-1 rounded">
            <input
              type="radio"
              name="reassign"
              value={d}
              checked={selected === d}
              onChange={() => setSelected(d)}
              className="accent-indigo-600"
            />
            <span className="text-sm text-gray-700">{d}</span>
          </label>
        ))}
      </div>
      <button
        disabled={!selected}
        onClick={() => selected && onConfirm(selected)}
        className="w-full text-sm bg-indigo-600 text-white rounded-md py-1 disabled:opacity-40 hover:bg-indigo-700 transition-colors"
      >
        确认改派
      </button>
    </div>
  );
}

// ── Anomaly Row ───────────────────────────────────────────────────────────────

const SEVERITY_CONFIG = {
  urgent: {
    dot: 'bg-red-500',
    badge: 'bg-red-50 text-red-700 border-red-200',
    row: 'border-l-2 border-red-400',
    label: '紧急',
    labelColor: 'text-red-500',
  },
  warning: {
    dot: 'bg-amber-400',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    row: 'border-l-2 border-amber-400',
    label: '警告',
    labelColor: 'text-amber-500',
  },
  info: {
    dot: 'bg-blue-400',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    row: 'border-l-2 border-blue-400',
    label: '关注',
    labelColor: 'text-blue-500',
  },
};

interface AnomalyRowItemProps {
  row: AnomalyRow;
  onUrge: (woId: string) => void;
  onReassign: (woId: string, doctor: string) => void;
  onEscalate: (woId: string) => void;
  onFreeze: (woId: string) => void;
}

function AnomalyRowItem({ row, onUrge, onReassign, onEscalate, onFreeze }: AnomalyRowItemProps) {
  const { wo, label, severity } = row;
  const cfg = SEVERITY_CONFIG[severity];
  const [showReassign, setShowReassign] = useState(false);
  const [freezeConfirm, setFreezeConfirm] = useState(false);
  const [escalateConfirm, setEscalateConfirm] = useState(false);

  return (
    <div className={`bg-white px-4 py-3 rounded-lg ${cfg.row} relative`}>
      <div className="flex items-start justify-between gap-3">
        {/* Left info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className={`inline-block w-2 h-2 rounded-full ${cfg.dot} shrink-0`} />
            <span className={`text-xs font-semibold ${cfg.labelColor}`}>{cfg.label}</span>
            <span className={`text-xs border px-1.5 py-0.5 rounded-full ${cfg.badge}`}>{label}</span>
            <span className="text-xs text-gray-400">{wo.woId}</span>
            <span className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
              {WO_TYPE_LABEL[wo.woType]}
            </span>
            {wo.priority === 'URGENT' && (
              <span className="text-xs bg-red-100 text-red-600 px-1.5 py-0.5 rounded font-medium">加急</span>
            )}
          </div>
          <p className="text-sm font-medium text-gray-800 truncate">{wo.residentName}</p>
          <p className="text-xs text-gray-400 mt-0.5">
            {wo.doctorName} · {wo.teamName} · 窗口至 {wo.windowTo} · 证据 {wo.evidenceComplete}%
          </p>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
          {/* 催办 */}
          <button
            onClick={() => onUrge(wo.woId)}
            className="text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-1 rounded hover:bg-indigo-100 transition-colors"
          >
            催办
          </button>

          {/* 改派 */}
          <div className="relative">
            <button
              onClick={() => setShowReassign(v => !v)}
              className="text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2 py-1 rounded hover:bg-amber-100 transition-colors flex items-center gap-0.5"
            >
              改派 <ChevronDown size={10} />
            </button>
            {showReassign && (
              <ReassignDropdown
                onConfirm={doc => {
                  onReassign(wo.woId, doc);
                  setShowReassign(false);
                }}
                onClose={() => setShowReassign(false)}
              />
            )}
          </div>

          {/* 升级督导 */}
          {escalateConfirm ? (
            <span className="flex items-center gap-1">
              <span className="text-xs text-gray-500">确认升级？</span>
              <button
                onClick={() => { onEscalate(wo.woId); setEscalateConfirm(false); }}
                className="text-xs bg-orange-500 text-white px-2 py-1 rounded hover:bg-orange-600"
              >确定</button>
              <button
                onClick={() => setEscalateConfirm(false)}
                className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded hover:bg-gray-200"
              >取消</button>
            </span>
          ) : (
            <button
              onClick={() => setEscalateConfirm(true)}
              className="text-xs bg-orange-50 text-orange-700 border border-orange-200 px-2 py-1 rounded hover:bg-orange-100 transition-colors"
            >
              升级督导
            </button>
          )}

          {/* 冻结工单 */}
          {freezeConfirm ? (
            <span className="flex items-center gap-1">
              <span className="text-xs text-gray-500">确认冻结？</span>
              <button
                onClick={() => { onFreeze(wo.woId); setFreezeConfirm(false); }}
                className="text-xs bg-red-500 text-white px-2 py-1 rounded hover:bg-red-600"
              >确定</button>
              <button
                onClick={() => setFreezeConfirm(false)}
                className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded hover:bg-gray-200"
              >取消</button>
            </span>
          ) : (
            <button
              onClick={() => setFreezeConfirm(true)}
              className="text-xs bg-red-50 text-red-700 border border-red-200 px-2 py-1 rounded hover:bg-red-100 transition-colors"
            >
              冻结工单
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────────

export default function MedMonitoring() {
  const [orders, setOrders] = useState<MedWorkOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<Period>('今日');
  const [filterSeverity, setFilterSeverity] = useState<'all' | 'urgent' | 'warning' | 'info'>('all');
  const { toasts, push: pushToast } = useToast();

  const load = useCallback(() => {
    setLoading(true);
    getMedWorkOrders()
      .then(data => setOrders(data))
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  // Derived stats
  const total = orders.length;
  const done = orders.filter(w => w.status === 'DONE').length;
  const inProgress = orders.filter(w => w.status === 'IN_PROGRESS').length;
  const pending = orders.filter(w => w.status === 'PENDING_ACCEPT').length;
  const urgent = orders.filter(w => w.priority === 'URGENT').length;
  const slaOverdue = orders.filter(isSlaOverdue).length;
  const anomalyCount = orders.filter(isAnomaly).length;

  // Anomaly rows
  const allAnomalyRows: AnomalyRow[] = orders
    .map(classifyAnomaly)
    .filter((r): r is AnomalyRow => r !== null);

  const filteredAnomalyRows = filterSeverity === 'all'
    ? allAnomalyRows
    : allAnomalyRows.filter(r => r.severity === filterSeverity);

  // Severity counts
  const urgentCount = allAnomalyRows.filter(r => r.severity === 'urgent').length;
  const warningCount = allAnomalyRows.filter(r => r.severity === 'warning').length;
  const infoCount = allAnomalyRows.filter(r => r.severity === 'info').length;

  // Actions
  const handleUrge = useCallback((woId: string) => {
    pushToast(`已发送催办通知（${woId}）`, 'success');
  }, [pushToast]);

  const handleReassign = useCallback((woId: string, doctor: string) => {
    setOrders(prev => prev.map(w => w.woId === woId ? { ...w, doctorName: doctor } : w));
    pushToast(`已改派至${doctor}`, 'success');
  }, [pushToast]);

  const handleEscalate = useCallback((woId: string) => {
    pushToast(`已升级督导（${woId}）`, 'warning');
  }, [pushToast]);

  const handleFreeze = useCallback((woId: string) => {
    setOrders(prev => prev.map(w => w.woId === woId ? { ...w, status: 'CLOSED' as const } : w));
    pushToast(`工单已冻结（${woId}）`, 'error');
  }, [pushToast]);

  const PERIODS: Period[] = ['今日', '本周', '本月'];

  return (
    <div className="min-h-screen bg-gray-50 p-6 relative">
      <ToastContainer toasts={toasts} />

      {/* Header */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Activity size={22} className="text-indigo-600" />
            履约监控中心
          </h1>
          <p className="text-sm text-gray-400 mt-0.5">
            实时工单状态 · SLA追踪 · 异常处置
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Period filter */}
          <div className="flex bg-white border border-gray-200 rounded-lg overflow-hidden text-sm">
            {PERIODS.map(p => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 transition-colors ${
                  period === p
                    ? 'bg-indigo-600 text-white'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          <button
            onClick={load}
            disabled={loading}
            className="flex items-center gap-1.5 text-sm bg-white border border-gray-200 text-gray-600 px-3 py-1.5 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            刷新
          </button>
        </div>
      </div>

      {/* Period label banner */}
      <div className="mb-4 text-xs text-gray-400 flex items-center gap-1.5">
        <Filter size={12} />
        当前视图：<span className="font-medium text-gray-600">{period}</span> 数据（2026-03-01）
      </div>

      {loading ? (
        <div className="text-center py-20 text-gray-400">
          <RefreshCw size={32} className="animate-spin mx-auto mb-3 text-indigo-400" />
          加载中...
        </div>
      ) : (
        <>
          {/* Stat Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
            <StatCard label="工单总数"  value={total}       color="bg-indigo-500"  icon={BarChart2} />
            <StatCard label="已完成"    value={done}        color="bg-emerald-500" icon={CheckCircle2} />
            <StatCard label="进行中"    value={inProgress}  color="bg-sky-500"     icon={Activity} />
            <StatCard label="待接单"    value={pending}     color="bg-gray-400"    icon={Clock} />
            <StatCard label="加急工单"  value={urgent}      color="bg-orange-500"  icon={Zap} />
            <StatCard
              label="SLA 超时"
              value={slaOverdue}
              color="bg-red-500"
              icon={XCircle}
              sub={slaOverdue > 0 ? '需立即处理' : '无超时'}
            />
          </div>

          {/* Agentic Demo Panel */}
          <div className="mb-6">
            <AgenticDemoPanel />
          </div>

          {/* Gauge + Timeline row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
            <CompletionGauge orders={orders} />
            <TimelineView orders={orders} />
          </div>

          {/* Anomaly Center */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <h3 className="font-semibold text-gray-700 flex items-center gap-1.5">
                <Bell size={16} className="text-red-500" />
                异常告警中心
                {anomalyCount > 0 && (
                  <span className="ml-1 bg-red-500 text-white text-xs rounded-full px-2 py-0.5">
                    {anomalyCount}
                  </span>
                )}
              </h3>

              {/* Severity filter */}
              <div className="flex items-center gap-2 text-xs">
                {(
                  [
                    { key: 'all',     label: `全部 ${allAnomalyRows.length}`,   cls: 'bg-gray-100 text-gray-700' },
                    { key: 'urgent',  label: `🔴 紧急 ${urgentCount}`,          cls: 'bg-red-50 text-red-700 border border-red-200' },
                    { key: 'warning', label: `🟡 警告 ${warningCount}`,         cls: 'bg-amber-50 text-amber-700 border border-amber-200' },
                    { key: 'info',    label: `🔵 关注 ${infoCount}`,            cls: 'bg-blue-50 text-blue-700 border border-blue-200' },
                  ] as const
                ).map(({ key, label, cls }) => (
                  <button
                    key={key}
                    onClick={() => setFilterSeverity(key)}
                    className={`px-2 py-1 rounded-full transition-opacity ${cls} ${
                      filterSeverity === key ? 'opacity-100 font-semibold' : 'opacity-60 hover:opacity-90'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredAnomalyRows.length === 0 ? (
              <div className="text-center py-10 text-gray-400">
                <Shield size={32} className="mx-auto mb-2 text-emerald-400" />
                <p className="text-sm">当前无告警，履约状态良好</p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {filteredAnomalyRows.map((row, idx) => (
                  <AnomalyRowItem
                    key={`${row.wo.woId}-${idx}`}
                    row={row}
                    onUrge={handleUrge}
                    onReassign={handleReassign}
                    onEscalate={handleEscalate}
                    onFreeze={handleFreeze}
                  />
                ))}
              </div>
            )}
          </div>

          {/* All Orders Summary Table */}
          <div className="mt-4 bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <h3 className="font-semibold text-gray-700 flex items-center gap-1.5 mb-3">
              <Users size={16} className="text-gray-500" />
              全部工单一览
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-gray-400 border-b border-gray-100">
                    <th className="pb-2 font-medium pr-4">工单号</th>
                    <th className="pb-2 font-medium pr-4">居民</th>
                    <th className="pb-2 font-medium pr-4">类型</th>
                    <th className="pb-2 font-medium pr-4">医生</th>
                    <th className="pb-2 font-medium pr-4">优先级</th>
                    <th className="pb-2 font-medium pr-4">状态</th>
                    <th className="pb-2 font-medium pr-4">证据%</th>
                    <th className="pb-2 font-medium">窗口至</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {orders.map(w => {
                    const overdue = isSlaOverdue(w);
                    return (
                      <tr key={w.woId} className={overdue ? 'bg-red-50/50' : ''}>
                        <td className="py-2 pr-4 text-xs text-gray-500 font-mono">{w.woId}</td>
                        <td className="py-2 pr-4 font-medium text-gray-800">{w.residentName}</td>
                        <td className="py-2 pr-4">
                          <span className="bg-gray-100 text-gray-600 text-xs px-1.5 py-0.5 rounded">
                            {WO_TYPE_LABEL[w.woType]}
                          </span>
                        </td>
                        <td className="py-2 pr-4 text-gray-700">{w.doctorName}</td>
                        <td className="py-2 pr-4">
                          {w.priority === 'URGENT' ? (
                            <span className="bg-red-100 text-red-600 text-xs px-1.5 py-0.5 rounded font-medium">加急</span>
                          ) : (
                            <span className="text-gray-400 text-xs">普通</span>
                          )}
                        </td>
                        <td className="py-2 pr-4">
                          <span className={`text-xs px-1.5 py-0.5 rounded ${
                            w.status === 'DONE'    ? 'bg-emerald-100 text-emerald-700' :
                            w.status === 'CLOSED'  ? 'bg-gray-100 text-gray-500' :
                            w.status === 'REJECTED'? 'bg-red-100 text-red-600' :
                            w.status === 'IN_PROGRESS' ? 'bg-sky-100 text-sky-700' :
                            'bg-gray-100 text-gray-600'
                          }`}>
                            {STATUS_LABEL[w.status]}
                          </span>
                        </td>
                        <td className="py-2 pr-4">
                          <div className="flex items-center gap-1.5">
                            <div className="w-12 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  w.evidenceComplete >= 80 ? 'bg-emerald-400' :
                                  w.evidenceComplete >= 50 ? 'bg-amber-400' : 'bg-red-400'
                                }`}
                                style={{ width: `${w.evidenceComplete}%` }}
                              />
                            </div>
                            <span className="text-xs text-gray-500">{w.evidenceComplete}%</span>
                          </div>
                        </td>
                        <td className="py-2 text-xs">
                          <span className={overdue ? 'text-red-600 font-medium' : 'text-gray-500'}>
                            {w.windowTo}
                            {overdue && ' ⚠'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
