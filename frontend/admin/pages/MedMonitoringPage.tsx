import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  BarChart2, CheckCircle2, Clock, AlertTriangle, XCircle,
  Bell, UserCog, ArrowUpCircle, Lock, ChevronDown,
} from 'lucide-react';
import { getMedWorkOrders, getMedWorkOrdersMock, MedWorkOrderItem } from '../api';

// ─── Constants ────────────────────────────────────────────────────────────────

const TYPE_LABEL: Record<string, string> = {
  ARCHIVE: '建档', FOLLOWUP: '随访', EDU: '健康教育',
  REFERRAL: '转诊', RETURN: '回转', CAREGAP: 'Care Gap',
};

const STATUS_LABEL: Record<string, string> = {
  PENDING_ACCEPT: '待接单', IN_PROGRESS: '进行中', PENDING_QC: '待质控',
  DONE: '已完成', REJECTED: '已驳回', CLOSED: '已关闭',
};

const STATUS_CLS: Record<string, string> = {
  PENDING_ACCEPT: 'bg-amber-100 text-amber-700',
  IN_PROGRESS:    'bg-blue-100 text-blue-700',
  PENDING_QC:     'bg-purple-100 text-purple-700',
  DONE:           'bg-emerald-100 text-emerald-700',
  REJECTED:       'bg-red-100 text-red-700',
  CLOSED:         'bg-gray-100 text-gray-500',
};

const PERIOD_TABS: { key: string; label: string }[] = [
  { key: 'today',  label: '今日' },
  { key: 'week',   label: '本周' },
  { key: 'month',  label: '本月' },
];

const REASSIGN_DOCTORS = ['张医生', '李医生', '王医生'];

type AnomalyType = '加急未接单' | '证据不足' | 'SLA超时';

interface AnomalyRow {
  order: MedWorkOrderItem;
  anomalyType: AnomalyType;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function isSlaBreached(order: MedWorkOrderItem): boolean {
  const terminal = new Set<MedWorkOrderItem['status']>(['DONE', 'CLOSED', 'REJECTED']);
  if (terminal.has(order.status)) return false;
  return !!order.windowTo && new Date(order.windowTo) < new Date();
}

function buildAnomalies(orders: MedWorkOrderItem[]): AnomalyRow[] {
  const rows: AnomalyRow[] = [];
  const seen = new Set<string>();

  for (const o of orders) {
    // URGENT + PENDING_ACCEPT → 加急未接单
    if (o.priority === 'URGENT' && o.status === 'PENDING_ACCEPT') {
      rows.push({ order: o, anomalyType: '加急未接单' });
      seen.add(o.woId);
      continue;
    }
    // SLA超时
    if (isSlaBreached(o)) {
      rows.push({ order: o, anomalyType: 'SLA超时' });
      seen.add(o.woId);
      continue;
    }
    // IN_PROGRESS + evidenceComplete < 50 → 证据不足
    if (o.status === 'IN_PROGRESS' && o.evidenceComplete < 50) {
      rows.push({ order: o, anomalyType: '证据不足' });
      seen.add(o.woId);
    }
  }
  return rows;
}

// ─── Toast ────────────────────────────────────────────────────────────────────

interface ToastItem { id: number; msg: string }

function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const push = (msg: string) => {
    const id = ++counter.current;
    setToasts(prev => [...prev, { id, msg }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  };

  return { toasts, push };
}

const ToastContainer: React.FC<{ toasts: ToastItem[] }> = ({ toasts }) => (
  <div className="fixed top-5 right-5 z-50 flex flex-col gap-2 pointer-events-none">
    {toasts.map(t => (
      <div
        key={t.id}
        className="bg-gray-900 text-white text-sm font-medium px-4 py-2.5 rounded-xl shadow-lg
                   animate-fade-in-down pointer-events-auto"
      >
        {t.msg}
      </div>
    ))}
  </div>
);

// ─── Evidence bar ─────────────────────────────────────────────────────────────

const EvidenceBar: React.FC<{ value: number }> = ({ value }) => {
  const fill =
    value === 100 ? 'bg-emerald-400' :
    value >= 50   ? 'bg-amber-400' :
                    'bg-red-400';
  return (
    <div className="flex items-center gap-2">
      <div className="w-20 h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${fill}`} style={{ width: `${value}%` }} />
      </div>
      <span className="text-xs text-gray-500">{value}%</span>
    </div>
  );
};

// ─── Anomaly action buttons ───────────────────────────────────────────────────

interface AnomalyActionsProps {
  row: AnomalyRow;
  onOrdersChange: (updater: (prev: MedWorkOrderItem[]) => MedWorkOrderItem[]) => void;
  toast: (msg: string) => void;
}

const AnomalyActions: React.FC<AnomalyActionsProps> = ({ row, onOrdersChange, toast }) => {
  const [reassignOpen, setReassignOpen] = useState(false);
  const [escalateStep, setEscalateStep] = useState<0 | 1>(0); // 0=idle, 1=confirm
  const [freezeConfirm, setFreezeConfirm] = useState(false);
  const dropRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    if (!reassignOpen) return;
    const handler = (e: MouseEvent) => {
      if (dropRef.current && !dropRef.current.contains(e.target as Node)) {
        setReassignOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [reassignOpen]);

  const handleRemind = () => toast('已发送催办通知');

  const handleReassign = (doctor: string) => {
    onOrdersChange(prev =>
      prev.map(o => o.woId === row.order.woId ? { ...o, doctorName: doctor } : o)
    );
    setReassignOpen(false);
    toast(`已改派至${doctor}`);
  };

  const handleEscalate = () => {
    if (escalateStep === 0) {
      setEscalateStep(1);
    } else {
      setEscalateStep(0);
      toast('已升级督导');
    }
  };

  const handleFreeze = () => {
    if (!freezeConfirm) {
      setFreezeConfirm(true);
    } else {
      onOrdersChange(prev =>
        prev.map(o => o.woId === row.order.woId ? { ...o, status: 'CLOSED' } : o)
      );
      setFreezeConfirm(false);
      toast('工单已冻结');
    }
  };

  return (
    <div className="flex items-center flex-wrap gap-2">
      {/* 催办 */}
      <button
        onClick={handleRemind}
        className="flex items-center gap-1 px-3 py-1.5 bg-amber-50 text-amber-700 border border-amber-200
                   text-xs font-bold rounded-lg hover:bg-amber-100 transition-colors"
      >
        <Bell className="w-3 h-3" />
        催办
      </button>

      {/* 改派 */}
      <div className="relative" ref={dropRef}>
        <button
          onClick={() => setReassignOpen(v => !v)}
          className="flex items-center gap-1 px-3 py-1.5 bg-blue-50 text-blue-700 border border-blue-200
                     text-xs font-bold rounded-lg hover:bg-blue-100 transition-colors"
        >
          <UserCog className="w-3 h-3" />
          改派
          <ChevronDown className="w-3 h-3" />
        </button>
        {reassignOpen && (
          <div className="absolute left-0 top-full mt-1 z-20 bg-white border border-gray-200
                          rounded-xl shadow-lg min-w-[110px] py-1 overflow-hidden">
            {REASSIGN_DOCTORS.map(doc => (
              <button
                key={doc}
                onClick={() => handleReassign(doc)}
                className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-blue-50
                           hover:text-blue-700 transition-colors"
              >
                {doc}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 升级督导 */}
      {escalateStep === 0 ? (
        <button
          onClick={handleEscalate}
          className="flex items-center gap-1 px-3 py-1.5 bg-purple-50 text-purple-700 border border-purple-200
                     text-xs font-bold rounded-lg hover:bg-purple-100 transition-colors"
        >
          <ArrowUpCircle className="w-3 h-3" />
          升级督导
        </button>
      ) : (
        <div className="flex items-center gap-1">
          <span className="text-xs text-purple-600 font-medium">确认升级督导？</span>
          <button
            onClick={handleEscalate}
            className="px-2 py-1 bg-purple-600 text-white text-xs font-bold rounded-lg hover:bg-purple-700 transition-colors"
          >
            确认
          </button>
          <button
            onClick={() => setEscalateStep(0)}
            className="px-2 py-1 bg-gray-100 text-gray-600 text-xs font-bold rounded-lg hover:bg-gray-200 transition-colors"
          >
            取消
          </button>
        </div>
      )}

      {/* 冻结工单 */}
      {!freezeConfirm ? (
        <button
          onClick={handleFreeze}
          className="flex items-center gap-1 px-3 py-1.5 bg-gray-100 text-gray-600 border border-gray-200
                     text-xs font-bold rounded-lg hover:bg-gray-200 transition-colors"
        >
          <Lock className="w-3 h-3" />
          冻结工单
        </button>
      ) : (
        <div className="flex items-center gap-1">
          <span className="text-xs text-red-600 font-medium">确认冻结？</span>
          <button
            onClick={handleFreeze}
            className="px-2 py-1 bg-red-600 text-white text-xs font-bold rounded-lg hover:bg-red-700 transition-colors"
          >
            确认
          </button>
          <button
            onClick={() => setFreezeConfirm(false)}
            className="px-2 py-1 bg-gray-100 text-gray-600 text-xs font-bold rounded-lg hover:bg-gray-200 transition-colors"
          >
            取消
          </button>
        </div>
      )}
    </div>
  );
};

// ─── Main page ────────────────────────────────────────────────────────────────

const MedMonitoringPage: React.FC = () => {
  const [orders, setOrders] = useState<MedWorkOrderItem[]>(getMedWorkOrdersMock);
  const [loading, setLoading] = useState(false);
  const [period, setPeriod] = useState('today');
  const { toasts, push: toast } = useToast();

  useEffect(() => {
    getMedWorkOrders().then(data => { if (data.length > 0) setOrders(data); }).finally(() => setLoading(false));
  }, []);

  // ── Period-filtered orders for stats ────────────────────────────────────────
  const filteredForStats = useMemo(() => {
    const now = new Date();
    return orders.filter(o => {
      if (!o.windowFrom) return true;
      const d = new Date(o.windowFrom);
      if (period === 'today') {
        return d.toDateString() === now.toDateString();
      } else if (period === 'week') {
        const weekAgo = new Date(now); weekAgo.setDate(now.getDate() - 7);
        return d >= weekAgo;
      } else { // month
        return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
      }
    });
  }, [orders, period]);

  // ── Derived stats ──────────────────────────────────────────────────────────
  const done       = filteredForStats.filter(o => o.status === 'DONE').length;
  const inProg     = filteredForStats.filter(o => o.status === 'IN_PROGRESS').length;
  const pending    = filteredForStats.filter(o => o.status === 'PENDING_ACCEPT').length;
  const urgentIncomplete = filteredForStats.filter(
    o => o.priority === 'URGENT' && o.status !== 'DONE' && o.status !== 'CLOSED' && o.status !== 'REJECTED'
  ).length;
  const slaBreached = filteredForStats.filter(isSlaBreached).length;

  const periodLabel = PERIOD_TABS.find(t => t.key === period)?.label ?? '今日';

  const total = filteredForStats.length;
  const completable = filteredForStats.filter(
    o => o.status !== 'CLOSED' && o.status !== 'REJECTED'
  ).length;
  const completionRate = completable > 0 ? Math.round((done / completable) * 100) : 0;

  const rateColor =
    completionRate >= 80 ? 'text-emerald-600' :
    completionRate >= 60 ? 'text-amber-600' :
    'text-red-600';
  const rateBarCls =
    completionRate >= 80 ? 'bg-emerald-400' :
    completionRate >= 60 ? 'bg-amber-400' :
    'bg-red-400';

  const anomalies = buildAnomalies(orders);

  // ── Stat cards definition ─────────────────────────────────────────────────
  const stats = [
    {
      label: '今日完成',
      value: done,
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />,
      valueCls: 'text-gray-900',
      ringCls: 'ring-emerald-100',
    },
    {
      label: '进行中',
      value: inProg,
      icon: <BarChart2 className="w-4 h-4 text-blue-500" />,
      valueCls: 'text-gray-900',
      ringCls: 'ring-blue-100',
    },
    {
      label: '待接单',
      value: pending,
      icon: <Clock className="w-4 h-4 text-amber-500" />,
      valueCls: 'text-gray-900',
      ringCls: 'ring-amber-100',
    },
    {
      label: '加急未完成',
      value: urgentIncomplete,
      icon: <AlertTriangle className="w-4 h-4 text-red-500" />,
      valueCls: urgentIncomplete > 0 ? 'text-red-600' : 'text-gray-900',
      ringCls: 'ring-red-100',
    },
    {
      label: 'SLA超时',
      value: slaBreached,
      icon: <XCircle className="w-4 h-4 text-red-500" />,
      valueCls: slaBreached > 0 ? 'text-red-600' : 'text-gray-900',
      ringCls: 'ring-red-100',
    },
  ];

  // ── Anomaly row severity ──────────────────────────────────────────────────
  const anomalyRowCls = (row: AnomalyRow) => {
    if (row.anomalyType === '加急未接单' || row.anomalyType === 'SLA超时') {
      return 'bg-red-50 hover:bg-red-100';
    }
    return 'bg-amber-50 hover:bg-amber-100';
  };

  const anomalyBadgeCls = (type: AnomalyType) => {
    if (type === '加急未接单' || type === 'SLA超时') {
      return 'bg-red-100 text-red-700';
    }
    return 'bg-amber-100 text-amber-700';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40 text-sm text-gray-400">
        加载中…
      </div>
    );
  }

  return (
    <>
      <ToastContainer toasts={toasts} />

      <div className="p-6 space-y-6">

        {/* ── Header ── */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-black text-gray-900">履约监控</h1>
            <p className="text-sm text-gray-500 mt-0.5">
              工单完成率 · SLA 预警 · 异常告警中心
            </p>
          </div>
          <BarChart2 className="w-5 h-5 text-gray-400" />
        </div>

        {/* ── Period filter tabs ── */}
        <div className="flex items-center gap-1 bg-gray-100 rounded-xl p-1 self-start w-fit">
          {PERIOD_TABS.map(tab => (
            <button
              key={tab.key}
              onClick={() => setPeriod(tab.key)}
              className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${
                period === tab.key
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* ── Stat cards (5) ── */}
        <div className="grid grid-cols-5 gap-4">
          {stats.map(s => (
            <div
              key={s.label}
              className={`bg-white rounded-xl border border-gray-100 p-5 shadow-sm ring-1 ${s.ringCls}`}
            >
              <div className="mb-2">{s.icon}</div>
              <p className={`text-2xl font-black ${s.valueCls}`}>{s.value}</p>
              <p className="text-xs font-bold text-gray-400 mt-1">{s.label}</p>
            </div>
          ))}
        </div>

        {/* ── Completion rate gauge ── */}
        <div className="bg-white rounded-xl border border-gray-100 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-black text-gray-700">
              {periodLabel}完成率
            </h2>
            <span className="text-xs text-gray-400">目标线 80%</span>
          </div>

          <div className="flex items-baseline gap-2 mb-4">
            <span className={`text-3xl font-black ${rateColor}`}>{completionRate}%</span>
            <span className="text-sm text-gray-400">完成率</span>
          </div>

          {/* Progress bar with target marker */}
          <div className="relative h-3 bg-gray-100 rounded-full overflow-visible mb-2">
            <div
              className={`h-full rounded-full transition-all duration-500 ${rateBarCls}`}
              style={{ width: `${completionRate}%` }}
            />
            {/* 80% target line */}
            <div
              className="absolute top-[-3px] w-0.5 h-5 bg-gray-400 rounded-full"
              style={{ left: '80%' }}
            />
          </div>

          <div className="flex justify-between text-xs text-gray-400 mb-5">
            <span>0%</span>
            <span className="ml-[-8px] relative" style={{ left: '80%' }}>目标 80%</span>
            <span>100%</span>
          </div>

          {/* Breakdown legend */}
          <div className="flex flex-wrap gap-4 pt-4 border-t border-gray-100">
            <span className="flex items-center gap-1.5 text-xs text-gray-600">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
              完成 {done}
            </span>
            <span className="flex items-center gap-1.5 text-xs text-gray-600">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-400 inline-block" />
              进行中 {inProg}
            </span>
            <span className="flex items-center gap-1.5 text-xs text-gray-600">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
              待接单 {pending}
            </span>
            <span className="flex items-center gap-1.5 text-xs text-gray-600">
              <span className="w-2.5 h-2.5 rounded-full bg-red-400 inline-block" />
              加急 {urgentIncomplete}
            </span>
            <span className="flex items-center gap-1.5 text-xs text-gray-600">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" />
              SLA超时 {slaBreached}
            </span>
            <span className="flex items-center gap-1.5 text-xs text-gray-400 ml-auto">
              共 {total} 条工单
            </span>
          </div>
        </div>

        {/* ── Anomaly center ── */}
        <div className="bg-white rounded-xl border border-gray-100 p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-5">
            <AlertTriangle className="w-4 h-4 text-red-500" />
            <h2 className="text-sm font-black text-gray-700">异常告警中心</h2>
            {anomalies.length > 0 && (
              <span className="text-xs font-black px-2 py-0.5 rounded-full bg-red-100 text-red-600">
                {anomalies.length}
              </span>
            )}
          </div>

          {anomalies.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-24 gap-2">
              <CheckCircle2 className="w-6 h-6 text-emerald-400" />
              <p className="text-sm text-gray-400">暂无异常告警</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    {['工单ID', '居民', '团队 / 医生', '异常原因', '时间窗', '操作'].map(h => (
                      <th
                        key={h}
                        className="px-4 py-3 text-left text-xs font-bold text-gray-500 bg-gray-50 whitespace-nowrap"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {anomalies.map((row, idx) => (
                    <tr key={`${row.order.woId}-${idx}`} className={`border-b border-gray-100 ${anomalyRowCls(row)}`}>
                      <td className="px-4 py-3 text-xs text-gray-500 font-mono whitespace-nowrap">
                        {row.order.woId}
                      </td>
                      <td className="px-4 py-3 font-bold text-gray-900 whitespace-nowrap">
                        {row.order.residentName}
                        {row.order.priority === 'URGENT' && (
                          <span className="ml-1.5 text-xs px-1.5 py-0.5 rounded bg-red-100 text-red-600 font-bold">
                            加急
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600 whitespace-nowrap">
                        {row.order.teamName}
                        <span className="mx-1 text-gray-300">/</span>
                        {row.order.doctorName}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${anomalyBadgeCls(row.anomalyType)}`}>
                          {row.anomalyType}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                        {(row.order.windowFrom ?? '').slice(0, 16)}
                        <span className="text-gray-300 mx-1">→</span>
                        {(row.order.windowTo ?? '').slice(0, 16)}
                      </td>
                      <td className="px-4 py-4">
                        <AnomalyActions
                          row={row}
                          onOrdersChange={setOrders}
                          toast={toast}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ── All orders table ── */}
        <div className="bg-white rounded-xl border border-gray-100 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-sm font-black text-gray-700">全部工单</h2>
            <span className="text-xs text-gray-400">共 {orders.length} 条</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  {['工单ID', '居民', '类型', '团队', '负责医生', '优先级', '状态', '时间窗', '证据完整度'].map(h => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-xs font-bold text-gray-500 bg-gray-50 whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={9}>
                      <div className="flex items-center justify-center h-24 text-sm text-gray-400">
                        暂无数据
                      </div>
                    </td>
                  </tr>
                ) : (
                  orders.map(o => {
                    const sla = isSlaBreached(o);
                    return (
                      <tr
                        key={o.woId}
                        className={`border-b border-gray-50 transition-colors ${
                          sla ? 'bg-red-50 hover:bg-red-100' : 'hover:bg-gray-50'
                        }`}
                      >
                        <td className="px-4 py-3 text-xs text-gray-500 font-mono whitespace-nowrap">
                          {o.woId}
                        </td>
                        <td className="px-4 py-3 font-bold text-gray-900 whitespace-nowrap">
                          {o.residentName}
                        </td>
                        <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                          {TYPE_LABEL[o.woType] ?? o.woType}
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-600 whitespace-nowrap">
                          {o.teamName}
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-600 whitespace-nowrap">
                          {o.doctorName}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {o.priority === 'URGENT' ? (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-bold">
                              加急
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400">常规</span>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${STATUS_CLS[o.status] ?? 'bg-gray-100 text-gray-500'}`}>
                            {STATUS_LABEL[o.status] ?? o.status}
                          </span>
                          {sla && (
                            <span className="ml-1 text-xs px-1.5 py-0.5 rounded bg-red-100 text-red-600 font-bold">
                              SLA
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                          {(o.windowFrom ?? '').slice(0, 16)}
                          <br />
                          <span className="text-gray-400">→ {(o.windowTo ?? '').slice(0, 16)}</span>
                        </td>
                        <td className="px-4 py-3">
                          <EvidenceBar value={o.evidenceComplete} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </>
  );
};

export default MedMonitoringPage;
