import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  Pause,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import { PageId, OrderDisplay, OrderItemDisplay } from '../types';
import { ActionExecution, getExecutionViewStatus, getVisitDetail, startExecution, VisitRecord } from '../api';
import { visitToOrderDisplay } from '../display';
import { CAREGIVER_CLIENT_AI } from '../../shared/aiPersonaConfig';
import { EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';

function formatHMS(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatMS(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

type ItemStatus = 'DONE' | 'IN_PROGRESS' | 'NOT_STARTED' | 'BLOCKED';

interface P06Props {
  orderId: number | null;
  visitDetail?: VisitRecord | null;
  visitExecutions?: ActionExecution[];
  refreshExecutions?: () => Promise<void> | void;
  onNavigate: (page: PageId, params?: { orderId?: number; itemId?: number }) => void;
}

const P06_ServiceControl: React.FC<P06Props> = ({
  orderId,
  visitDetail,
  visitExecutions = [],
  refreshExecutions,
  onNavigate,
}) => {
  const [order, setOrder] = useState<OrderDisplay | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [itemTimers, setItemTimers] = useState<Record<number, number>>({});
  const [currentItem, setCurrentItem] = useState<number | null>(null);
  const [itemStatuses, setItemStatuses] = useState<Record<number, ItemStatus>>({});
  const [pausedItems, setPausedItems] = useState<Record<number, boolean>>({});
  const [showBpAlert, setShowBpAlert] = useState(true);
  // C-09 决策: 默认只展示总体计时,分项计时需手动展开下钻(质控/审计时看)
  const [showItemTimers, setShowItemTimers] = useState(false);

  useEffect(() => {
    if (!orderId) {
      setLoading(false);
      setOrder(null);
      return;
    }
    if (visitDetail) {
      setOrder(visitToOrderDisplay(visitDetail));
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(false);
    getVisitDetail(orderId)
      .then((visit) => setOrder(visitToOrderDisplay(visit)))
      .catch(() => {
        setOrder(null);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, [orderId, visitDetail]);

  useEffect(() => {
    if (!order) return;
    const next: Record<number, ItemStatus> = {};
    for (const item of order.items) {
      const executionStatus = getExecutionViewStatus(item.id, visitExecutions);
      if (executionStatus === 'completed') next[item.id] = 'DONE';
      else if (executionStatus === 'started') next[item.id] = 'IN_PROGRESS';
      else if (executionStatus === 'skipped') next[item.id] = 'BLOCKED';
      else if (item.doctorOrderStatus === '需要' || item.consentStatus === '需要') next[item.id] = 'BLOCKED';
      else next[item.id] = 'NOT_STARTED';
    }
    setItemStatuses(next);
    const activeItem = Object.entries(next).find(([, status]) => status === 'IN_PROGRESS');
    setCurrentItem(activeItem ? Number(activeItem[0]) : null);
  }, [order, visitExecutions]);

  useEffect(() => {
    const id = setInterval(() => {
      setTotalSeconds((seconds) => seconds + 1);
      setItemTimers((prev) => {
        if (!currentItem) return prev;
        if (pausedItems[currentItem]) return prev;
        return { ...prev, [currentItem]: (prev[currentItem] ?? 0) + 1 };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [currentItem, pausedItems]);

  const startItem = useCallback(async (itemId: number) => {
    if (!orderId) return;
    try {
      await startExecution(orderId, itemId);
      await refreshExecutions?.();
    } catch {
      setItemStatuses((prev) => ({ ...prev, [itemId]: 'IN_PROGRESS' }));
    }
    setCurrentItem(itemId);
    setItemTimers((prev) => ({ ...prev, [itemId]: prev[itemId] ?? 0 }));
  }, [orderId, refreshExecutions]);

  const togglePause = useCallback((itemId: number) => {
    setPausedItems((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  }, []);

  const toPage = (item: OrderItemDisplay): PageId => {
    if (item.structuredType === 'vitalBP' || item.structuredType === 'vitalGlucose' || item.category === '指标监测') return PageId.SERVICE_ITEM_BP;
    if (item.category === '康复' || item.category === '康复训练') return PageId.SERVICE_ITEM_REHAB;
    if (item.category === '临床护理') return PageId.SERVICE_ITEM_CLINICAL;
    return PageId.SERVICE_ITEM_LIFE;
  };

  const clientAiData = order ? (CAREGIVER_CLIENT_AI[order.clientId] ?? CAREGIVER_CLIENT_AI.c1) : null;
  const getItemExplain = useCallback((item: OrderItemDisplay, index: number) => {
    if (!clientAiData) return null;
    const exact = clientAiData.itemExplain[String(item.id)];
    if (exact) return exact;
    const fallbackKeys =
      item.category === '康复'
        ? ['r1', 'r2']
        : ['i1', 'i2', 'i3'];
    return clientAiData.itemExplain[fallbackKeys[index]] ?? null;
  }, [clientAiData]);

  const doneCount = useMemo(() => order?.items.filter((it) => itemStatuses[it.id] === 'DONE').length ?? 0, [itemStatuses, order]);
  const totalCount = order?.items.length ?? 0;
  const allRequiredDone = totalCount > 0 && doneCount === totalCount;

  if (loading) return <LoadingView text="正在加载服务项目" />;
  if (error) return <ErrorView text="服务项目加载失败，请刷新重试" />;
  if (!order) return <EmptyView text="订单不存在或已失效" />;

  const riskColor = order.riskLevel === '红' ? 'bg-red-50 text-red-600 border-red-100' : order.riskLevel === '黄' ? 'bg-amber-50 text-amber-600 border-amber-100' : 'bg-blue-50 text-blue-600 border-blue-100';

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-hidden">
      <div className="shrink-0 bg-white border-b border-slate-100 px-4 py-3 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="text-base font-black text-slate-900">{order.clientName}</span>
            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${riskColor}`}>{order.riskLevel}级风险</span>
          </div>
          <div className="flex items-center gap-1.5 bg-emerald-50 px-2.5 py-1 rounded-full">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-black text-emerald-600">服务中</span>
          </div>
        </div>

        {order.riskTags.length > 0 && (
          <div className="flex items-center gap-2 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2 mb-3">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="text-[11px] text-amber-700 font-semibold">{order.riskTags.join(' · ')} — 操作时注意安全</span>
          </div>
        )}

        <div className="flex items-end justify-between">
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">总服务时长</p>
            <p className="text-2xl font-black text-emerald-600 tabular-nums leading-none">{formatHMS(totalSeconds)}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{doneCount}/{totalCount} 项目完成</p>
            <div className="w-32 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: `${totalCount === 0 ? 0 : (doneCount / totalCount) * 100}%` }} />
            </div>
          </div>
        </div>

        {/* C-09: 默认只展示总体计时,分项计时需手动展开(质控/审计视图) */}
        <button
          onClick={() => setShowItemTimers(v => !v)}
          className="mt-3 text-[10px] text-slate-400 font-bold active:text-slate-600 flex items-center gap-1"
        >
          {showItemTimers ? '收起分项计时' : '展开分项计时(质控下钻)'}
          <ChevronRight className={`w-3 h-3 transition-transform ${showItemTimers ? 'rotate-90' : ''}`} />
        </button>
      </div>

      {clientAiData?.alert.hasAlert && showBpAlert && (
        <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4 mx-4 mt-4 shrink-0">
          <div className="flex items-start justify-between mb-1">
            <div className="flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-orange-500 shrink-0" />
              <span className="font-black text-orange-700 text-sm">AI 服务提醒</span>
            </div>
            <button onClick={() => setShowBpAlert(false)} className="text-orange-400 active:text-orange-600 transition-colors" aria-label="关闭提醒">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] text-orange-700 mt-1">{clientAiData.alert.message}</p>
          <p className="text-[10px] text-orange-500 font-bold mt-1">{clientAiData.alert.referenceValue}</p>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {order.items.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-8">
            <EmptyView text="本次访问未配置服务项目，请联系调度员" />
          </div>
        ) : (
          order.items.map((item) => {
            const status = itemStatuses[item.id] ?? 'NOT_STARTED';
            const elapsed = itemTimers[item.id] ?? 0;
            const paused = pausedItems[item.id] ?? false;

            return (
              <div key={item.id} className={`bg-white rounded-2xl shadow-sm overflow-hidden border ${status === 'IN_PROGRESS' ? 'border-emerald-300 ring-2 ring-emerald-100' : 'border-slate-100'}`}>
                <div className="px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">{item.category}</span>
                        <span className="text-[10px] text-slate-400">{item.requiredRole}</span>
                      </div>
                      <p className="text-sm font-black text-slate-900">{item.name}</p>
                    </div>
                    <div className="text-right">
                      <p className={`text-[10px] font-black ${status === 'DONE' ? 'text-emerald-600' : status === 'IN_PROGRESS' ? 'text-blue-600' : status === 'BLOCKED' ? 'text-amber-600' : 'text-slate-400'}`}>
                        {status === 'DONE' ? '已完成' : status === 'IN_PROGRESS' ? '执行中' : status === 'BLOCKED' ? '待协同' : '未开始'}
                      </p>
                      {/* C-09: 默认展示计划时长,分项计时仅在 showItemTimers=true 时展开 */}
                      <p className="text-[10px] text-slate-400">
                        {showItemTimers && status === 'IN_PROGRESS' ? formatMS(elapsed) : `${item.duration}分钟`}
                      </p>
                    </div>
                  </div>

                  {item.sopSteps.length > 0 && (
                    <div className="mt-3 bg-slate-50 rounded-xl p-3 space-y-1.5">
                      {item.sopSteps.slice(0, 3).map((step, index) => (
                        <div key={`${item.id}-${index}`} className="text-[11px] text-slate-500 flex items-start gap-2">
                          <span className="w-4 h-4 shrink-0 rounded-full bg-white border border-slate-200 text-[9px] font-bold text-slate-400 flex items-center justify-center">{index + 1}</span>
                          <span>{step}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {getItemExplain(item, order.items.indexOf(item)) && (
                    <div className="mt-3 bg-indigo-50 border border-indigo-100 rounded-xl p-3">
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        <span className="text-[10px] font-black text-indigo-700 uppercase tracking-widest">AI说</span>
                      </div>
                      <p className="text-[11px] text-indigo-700 leading-relaxed">
                        {getItemExplain(item, order.items.indexOf(item))}
                      </p>
                    </div>
                  )}

                  <div className="mt-4 flex gap-2">
                    {status === 'NOT_STARTED' && (
                      <button
                        onClick={async () => {
                          await startItem(item.id);
                          onNavigate(toPage(item), { orderId: order.id, itemId: item.id });
                        }}
                        className="flex-1 py-2.5 bg-emerald-600 text-white rounded-xl font-bold text-[11px] flex items-center justify-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5" />
                        开始并进入
                      </button>
                    )}
                    {status === 'IN_PROGRESS' && (
                      <button
                        onClick={() => togglePause(item.id)}
                        className="px-3 py-2.5 bg-white border border-slate-200 text-slate-700 rounded-xl font-bold text-[11px] flex items-center justify-center gap-1.5"
                      >
                        {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                        {paused ? '继续' : '暂停'}
                      </button>
                    )}
                    {status !== 'NOT_STARTED' && (
                      <button
                        onClick={() => onNavigate(toPage(item), { orderId: order.id, itemId: item.id })}
                        className="flex-1 py-2.5 bg-slate-100 text-slate-700 rounded-xl font-bold text-[11px] flex items-center justify-center gap-1.5"
                      >
                        {status === 'DONE' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                        {status === 'DONE' ? '查看记录' : '进入执行'}
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="shrink-0 bg-white border-t border-slate-100 px-4 py-3">
        <button
          disabled={!allRequiredDone}
          onClick={() => onNavigate(PageId.CHECK_OUT, { orderId: order.id })}
          className="w-full py-3 bg-emerald-600 disabled:bg-slate-300 text-white rounded-2xl font-bold text-sm"
        >
          {allRequiredDone ? '进入签退' : '请先完成全部服务项目'}
        </button>
      </div>
    </div>
  );
};

export default P06_ServiceControl;
