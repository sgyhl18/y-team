import React, { useState, useEffect } from 'react';
import {
  Heart, UserCheck, MapPin, Clock, CheckCircle, ChevronDown, ChevronUp,
  Phone, Star, Plus, Calendar, ClipboardList, AlertCircle
} from 'lucide-react';
import { getLtcCaregivers, getLtcOrders, LtcDispatchOrderItem } from '../api';
import { EMPTY_MESSAGES, ErrorView, LoadingView, EmptyView } from '../../shared/StateViews';

// ─── Types ────────────────────────────────────────────────────────────────────

type DispatchStatus = 'assigned' | 'accepted' | 'on_site' | 'completed' | 'cancelled';

interface Caregiver {
  id: string;
  name: string;
  phone: string;
  org: string;
  rating: number;
  activeOrders: number;
  specialties: string[];
  available: boolean;
}

interface LtcOrder {
  id: string;
  patientName: string;
  address: string;
  serviceType: string;
  ltcLevel: string;
  scheduledAt: string;
  status: DispatchStatus;
  caregiverId: string | null;
  caregiverName: string;
  notes: string;
  records: { time: string; action: string; note: string }[];
}

// ─── Status Config ─────────────────────────────────────────────────────────────

const STATUS_CFG: Record<DispatchStatus, { label: string; cls: string; dot: string }> = {
  assigned:  { label: '已派单', cls: 'bg-amber-100 text-amber-700',  dot: 'bg-amber-500' },
  accepted:  { label: '已接单', cls: 'bg-blue-100 text-blue-700',    dot: 'bg-blue-500' },
  on_site:   { label: '上门中', cls: 'bg-indigo-100 text-indigo-700', dot: 'bg-indigo-500 animate-pulse' },
  completed: { label: '已完成', cls: 'bg-green-100 text-green-700',  dot: 'bg-green-500' },
  cancelled: { label: '已取消', cls: 'bg-gray-100 text-gray-500',    dot: 'bg-gray-400' },
};

// ─── Component ────────────────────────────────────────────────────────────────

type ViewMode = 'orders' | 'caregivers';

const LtcDispatchPage: React.FC = () => {
  const [view, setView] = useState<ViewMode>('orders');
  const [orders, setOrders] = useState<LtcOrder[]>([]);
  const [caregivers, setCaregivers] = useState<Caregiver[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [dispatchModal, setDispatchModal] = useState<{ orderId: string } | null>(null);
  const [selectedCgId, setSelectedCgId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<DispatchStatus | 'all'>('all');

  useEffect(() => {
    setError(false);
    Promise.all([getLtcOrders(), getLtcCaregivers()]).then(([items, caregiverItems]) => {
      const STATUS_MAP: Record<string, DispatchStatus> = {
        'PENDING': 'assigned', 'ACCEPTED': 'accepted', 'IN_PROGRESS': 'on_site',
        'COMPLETED': 'completed', 'CANCELLED': 'cancelled',
        'assigned': 'assigned', 'accepted': 'accepted', 'on_site': 'on_site',
        'completed': 'completed', 'cancelled': 'cancelled',
      };
      const mapped: LtcOrder[] = items.map(it => ({
        id: it.id,
        patientName: it.patientName,
        address: '—',
        serviceType: it.serviceType,
        ltcLevel: '—',
        scheduledAt: it.serviceDate,
        status: STATUS_MAP[it.status] || 'assigned',
        caregiverId: it.caregiverName ? 'api' : null,
        caregiverName: it.caregiverName || '',
        notes: it.notes || '',
        records: [],
      }));
      setOrders(mapped);
      setCaregivers(caregiverItems.map(it => ({
        id: String(it.id),
        name: it.name,
        phone: it.phone,
        org: it.org,
        rating: it.rating,
        activeOrders: it.activeOrders,
        specialties: it.specialties ?? [],
        available: it.available,
      })));
    }).catch(() => {
      setOrders([]);
      setCaregivers([]);
      setError(true);
    }).finally(() => setLoading(false));
  }, []);

  const filteredOrders = statusFilter === 'all' ? orders : orders.filter(o => o.status === statusFilter);

  const doDispatch = (orderId: string, cgId: string) => {
    const cg = caregivers.find(c => c.id === cgId);
    if (!cg) return;
    setOrders(prev => prev.map(o =>
      o.id !== orderId ? o : {
        ...o,
        status: 'assigned' as DispatchStatus,
        caregiverId: cgId,
        caregiverName: cg.name,
        records: [...o.records, {
          time: new Date().toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '-').substring(0, 16),
          action: '派单',
          note: `指派${cg.name}（${cg.org}）`,
        }],
      }
    ));
    setDispatchModal(null);
    setSelectedCgId('');
  };

  const markNextStatus = (orderId: string) => {
    const next: Partial<Record<DispatchStatus, DispatchStatus>> = {
      assigned: 'accepted', accepted: 'on_site', on_site: 'completed',
    };
    setOrders(prev => prev.map(o => {
      if (o.id !== orderId) return o;
      const ns = next[o.status];
      if (!ns) return o;
      const actionLabel = ns === 'accepted' ? '接单' : ns === 'on_site' ? '上门打卡' : '完成确认';
      return { ...o, status: ns, records: [...o.records, {
        time: new Date().toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '-').substring(0, 16),
        action: actionLabel, note: '',
      }]};
    }));
  };

  if (loading) return <LoadingView text="正在加载照护计划" />;
  if (error) return <ErrorView text="照护计划加载失败，请刷新重试" />;
  if (orders.length === 0 && caregivers.length === 0) return <EmptyView text={EMPTY_MESSAGES.admin.lists} />;

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-gray-900">长护工单派发</h2>
          <p className="text-sm text-gray-400 mt-0.5">派单 → 接单 → 上门 → 确认完成 全流程追踪</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setView('orders')}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${view === 'orders' ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
          >
            工单列表
          </button>
          <button
            onClick={() => setView('caregivers')}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${view === 'caregivers' ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
          >
            护工管理
          </button>
        </div>
      </div>

      {view === 'orders' && (
        <>
          {/* Status filter */}
          <div className="flex items-center gap-2">
            {(['all', 'assigned', 'accepted', 'on_site', 'completed'] as const).map(s => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                  statusFilter === s ? 'bg-blue-600 text-white border-blue-600' : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
                }`}
              >
                {s === 'all' ? '全部' : STATUS_CFG[s as DispatchStatus].label}
              </button>
            ))}
          </div>

          {/* Order cards */}
          <div className="space-y-3">
            {filteredOrders.length === 0 && <EmptyView text={EMPTY_MESSAGES.admin.lists} />}
            {filteredOrders.map(order => {
              const sc = STATUS_CFG[order.status];
              const isOpen = expandedId === order.id;
              const canAdvance = ['assigned', 'accepted', 'on_site'].includes(order.status);
              return (
                <div key={order.id} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                  <div
                    className="px-5 py-4 flex items-center gap-4 cursor-pointer hover:bg-gray-50"
                    onClick={() => setExpandedId(isOpen ? null : order.id)}
                  >
                    <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${sc.dot}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="font-mono text-xs text-blue-600 font-bold">{order.id}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${sc.cls}`}>{sc.label}</span>
                        <span className="text-[10px] text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full font-bold">{order.ltcLevel}</span>
                      </div>
                      <p className="text-sm font-bold text-gray-900">{order.patientName} · {order.serviceType}</p>
                      <div className="flex items-center gap-3 mt-0.5">
                        <span className="flex items-center gap-1 text-[10px] text-gray-400">
                          <Clock className="w-3 h-3" /> {order.scheduledAt}
                        </span>
                        <span className="flex items-center gap-1 text-[10px] text-gray-400">
                          <MapPin className="w-3 h-3" /> {order.address}
                        </span>
                        {order.caregiverName && (
                          <span className="flex items-center gap-1 text-[10px] text-indigo-600 font-bold">
                            <UserCheck className="w-3 h-3" /> {order.caregiverName}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {!order.caregiverId && (
                        <button
                          onClick={e => { e.stopPropagation(); setDispatchModal({ orderId: order.id }); }}
                          className="px-3 py-1.5 bg-blue-600 text-white text-xs font-bold rounded-lg hover:bg-blue-700"
                        >
                          <Plus className="w-3 h-3 inline mr-0.5" /> 派单
                        </button>
                      )}
                      {canAdvance && (
                        <button
                          onClick={e => { e.stopPropagation(); markNextStatus(order.id); }}
                          className="px-3 py-1.5 bg-green-600 text-white text-xs font-bold rounded-lg hover:bg-green-700"
                        >
                          → 推进
                        </button>
                      )}
                      {isOpen ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                    </div>
                  </div>

                  {isOpen && (
                    <div className="border-t border-gray-100 px-5 py-4 bg-gray-50 space-y-3">
                      {order.notes && (
                        <div className="bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 flex items-start gap-2">
                          <AlertCircle className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
                          <p className="text-xs text-amber-700">{order.notes}</p>
                        </div>
                      )}
                      <div>
                        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                          <ClipboardList className="w-3.5 h-3.5" /> 执行记录
                        </h4>
                        <div className="space-y-2">
                          {order.records.map((r, i) => (
                            <div key={i} className="flex items-start gap-3">
                              <div className="flex flex-col items-center">
                                <div className={`w-2 h-2 rounded-full mt-1 ${i === order.records.length - 1 ? 'bg-blue-500' : 'bg-gray-300'}`} />
                                {i < order.records.length - 1 && <div className="w-0.5 h-6 bg-gray-200" />}
                              </div>
                              <div className="pb-1">
                                <p className="text-xs text-gray-500">{r.time} <span className="font-bold text-gray-800 ml-1">{r.action}</span></p>
                                {r.note && <p className="text-[10px] text-gray-400">{r.note}</p>}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {view === 'caregivers' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4">
            {caregivers.length === 0 && <EmptyView text={EMPTY_MESSAGES.admin.lists} />}
            {caregivers.map(cg => (
              <div key={cg.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center">
                      <Heart className="w-6 h-6 text-indigo-500" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-0.5">
                        <p className="font-bold text-gray-900">{cg.name}</p>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${cg.available ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                          {cg.available ? '可派单' : '忙碌中'}
                        </span>
                      </div>
                      <p className="text-xs text-gray-400">{cg.org}</p>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="flex items-center gap-1 text-xs text-gray-500"><Phone className="w-3 h-3" /> {cg.phone}</span>
                        <span className="flex items-center gap-1 text-xs text-amber-600 font-bold"><Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {cg.rating}</span>
                        <span className="text-xs text-gray-500">当前 {cg.activeOrders} 单</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-w-xs justify-end">
                    {cg.specialties.map(s => (
                      <span key={s} className="text-[10px] bg-blue-50 text-blue-700 border border-blue-100 px-2 py-0.5 rounded-full">{s}</span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Dispatch modal */}
      {dispatchModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <h3 className="font-bold text-gray-900">选择护工 — {dispatchModal.orderId}</h3>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {caregivers.filter(c => c.available).map(cg => (
                <div
                  key={cg.id}
                  onClick={() => setSelectedCgId(cg.id)}
                  className={`p-3 rounded-xl border cursor-pointer transition-colors ${selectedCgId === cg.id ? 'border-blue-400 bg-blue-50' : 'border-gray-100 hover:bg-gray-50'}`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-bold text-sm text-gray-900">{cg.name} · {cg.org}</p>
                      <p className="text-xs text-gray-400 mt-0.5">当前 {cg.activeOrders} 单 · 评分 {cg.rating}</p>
                    </div>
                    {selectedCgId === cg.id && <CheckCircle className="w-5 h-5 text-blue-600" />}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-3">
              <button onClick={() => setDispatchModal(null)} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50">取消</button>
              <button
                disabled={!selectedCgId}
                onClick={() => doDispatch(dispatchModal.orderId, selectedCgId)}
                className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 disabled:opacity-50"
              >
                确认派单
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LtcDispatchPage;
