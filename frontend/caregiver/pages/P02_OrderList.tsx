import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  Filter,
  MapPin,
  Navigation,
  Users,
} from 'lucide-react';
import { PageId, OrderDisplay } from '../types';
import { getWeekVisits } from '../api';
import { visitToOrderDisplay } from '../display';
import { EMPTY_MESSAGES, StateContainer } from '../../shared/StateViews';

const STATUS_CONFIG = {
  ACCEPTED: { label: '待服务', bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  PENDING_ACCEPT: { label: '待确认', bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-400' },
  IN_SERVICE: { label: '服务中', bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
  COMPLETED: { label: '已完成', bg: 'bg-slate-100', text: 'text-slate-500', dot: 'bg-slate-400' },
} as const;

const RISK_CONFIG = {
  红: { bg: 'bg-red-50', text: 'text-red-600', border: 'border-red-100' },
  黄: { bg: 'bg-amber-50', text: 'text-amber-600', border: 'border-amber-100' },
  蓝: { bg: 'bg-blue-50', text: 'text-blue-600', border: 'border-blue-100' },
} as const;

const CATEGORY_DOT: Record<string, string> = {
  生活照护: 'bg-emerald-500',
  临床护理: 'bg-blue-500',
  康复: 'bg-purple-500',
  指标监测: 'bg-orange-500',
};

type FilterTab = '全部' | '待确认' | '今日服务' | '进行中' | '待签收' | '已完成' | '异常';
const FILTER_TABS: FilterTab[] = ['全部', '待确认', '今日服务', '进行中', '待签收', '已完成', '异常'];
const TAB_STATUS_MAP: Record<FilterTab, string[]> = {
  全部: [],
  待确认: ['PENDING_ACCEPT'],
  今日服务: ['ACCEPTED', 'IN_SERVICE', 'PENDING_ACCEPT'],
  进行中: ['IN_SERVICE'],
  待签收: [],
  已完成: ['COMPLETED'],
  异常: [],
};

interface P02Props {
  onNavigate: (page: PageId, params?: { orderId?: number }) => void;
}

interface OrderCardProps {
  order: OrderDisplay;
  onNavigate: (page: PageId, params?: { orderId?: number }) => void;
}

const OrderCard: React.FC<OrderCardProps> = ({ order, onNavigate }) => {
  const status = STATUS_CONFIG[order.status as keyof typeof STATUS_CONFIG] ?? STATUS_CONFIG.ACCEPTED;
  const risk = RISK_CONFIG[order.riskLevel];
  const totalDuration = order.items.reduce((sum, item) => sum + item.duration, 0);

  return (
    <div className={`bg-white rounded-2xl border border-slate-100 shadow-sm p-4 mx-4 mb-3 ${order.status === 'COMPLETED' ? 'opacity-70' : ''}`}>
      <div className="flex items-center gap-1.5 mb-3 flex-wrap">
        <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${status.bg} ${status.text}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
          {status.label}
        </span>
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${order.orderType === 'LTCI' ? 'bg-emerald-50 text-emerald-700' : order.orderType === 'WC' ? 'bg-violet-50 text-violet-700' : 'bg-purple-50 text-purple-700'}`}>
          {order.orderType === 'LTCI' ? '长护险' : order.orderType === 'WC' ? '工伤康复' : '自费'}
        </span>
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${risk.bg} ${risk.text} ${risk.border}`}>
          {order.riskLevel}级风险
        </span>
        <span className="ml-auto text-[10px] text-slate-400 font-medium">{order.distance}km</span>
      </div>

      <div className="flex items-start justify-between mb-2">
        <div>
          <span className="text-base font-black text-slate-900">{order.clientName}</span>
          <span className="ml-2 text-xs text-slate-500">{order.clientAge ?? '—'}岁 · {order.clientGender}</span>
        </div>
        <div className="flex items-center gap-1 text-xs text-slate-500">
          <Clock className="w-3.5 h-3.5" />
          <span>{order.serviceWindow.start}–{order.serviceWindow.end}</span>
        </div>
      </div>

      <div className="flex items-center gap-1 mb-3">
        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
        <span className="text-[10px] text-slate-400 truncate">{order.address}</span>
      </div>

      <div className="flex items-center gap-1.5 mb-3 flex-wrap">
        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
          {order.items.length}个服务项目 · {totalDuration}分钟
        </span>
        {order.items.slice(0, 2).map((item) => (
          <span key={item.id} className="inline-flex items-center gap-1 text-[10px] bg-slate-100 text-slate-600 rounded-full px-2 py-0.5 font-medium">
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${CATEGORY_DOT[item.category] ?? 'bg-slate-400'}`} />
            {item.name}
          </span>
        ))}
        {order.items.length > 2 && <span className="text-[10px] text-slate-400 font-medium">+{order.items.length - 2}</span>}
      </div>

      <div className="flex items-center gap-2 mb-3">
        <Users className="w-3.5 h-3.5 text-slate-400" />
        <span className="text-[10px] text-slate-500">{order.teamMembers.map((m) => m.name).join('、') || '—'}</span>
      </div>

      <div className="flex gap-2 mt-1">
        <button
          onClick={() => window.open(`https://maps.apple.com/?q=${encodeURIComponent(order.address)}`, '_blank')}
          className="flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 text-slate-600 rounded-xl font-bold text-[11px]"
        >
          <Navigation className="w-3 h-3" />
          导航
        </button>
        <button
          onClick={() => onNavigate(PageId.ORDER_DETAIL, { orderId: order.id })}
          className="flex-1 py-2 bg-emerald-600 text-white rounded-xl font-bold text-[11px] flex items-center justify-center gap-1 shadow-sm shadow-emerald-100"
        >
          {order.status === 'COMPLETED' ? '查看记录' : '查看详情'}
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

const P02_OrderList: React.FC<P02Props> = ({ onNavigate }) => {
  const [activeTab, setActiveTab] = useState<FilterTab>('全部');
  const [allOrders, setAllOrders] = useState<OrderDisplay[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    setError(false);
    getWeekVisits()
      .then((visits) => setAllOrders(visits.map(visitToOrderDisplay)))
      .catch(() => {
        setAllOrders([]);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredOrders = useMemo(() => {
    const statusList = TAB_STATUS_MAP[activeTab];
    if (statusList.length === 0) {
      if (activeTab === '待签收' || activeTab === '异常') return [];
      return allOrders;
    }
    return allOrders.filter((order) => statusList.includes(order.status));
  }, [activeTab, allOrders]);

  return (
    <StateContainer
      loading={loading}
      error={error}
      empty={!loading && !error && allOrders.length === 0}
      loadingText="正在加载服务记录"
      errorText="服务记录加载失败，请刷新重试"
      emptyText={EMPTY_MESSAGES.caregiver.serviceRecords}
    >
      <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-8">
        <div className="sticky top-0 z-20 bg-slate-50/95 backdrop-blur-sm pt-4 pb-2">
          <div className="flex overflow-x-auto no-scrollbar gap-1.5 px-4 pb-2">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-[10px] font-bold transition-all ${activeTab === tab ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-200' : 'bg-white text-slate-500 border border-slate-200'}`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between px-4 pt-1 pb-2">
            <button className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-full text-[10px] font-bold text-slate-600">
              <CalendarDays className="w-3 h-3 text-emerald-600" />
              {new Date().getFullYear()}年{new Date().getMonth() + 1}月
            </button>
            <button
              onClick={() => alert('筛选功能即将上线')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 border border-emerald-100 rounded-full text-[10px] font-bold text-emerald-700"
            >
              <Filter className="w-3 h-3" />
              筛选
            </button>
          </div>
        </div>

        {filteredOrders.length > 0 ? (
          <>
            <div className="px-4 mb-2">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">共 {filteredOrders.length} 个服务单</span>
            </div>
            {filteredOrders.map((order) => (
              <OrderCard key={order.id} order={order} onNavigate={onNavigate} />
            ))}
          </>
        ) : (
          <div className="flex flex-col items-center justify-center flex-1 py-20">
            <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mb-3">
              <CalendarDays className="w-8 h-8 text-slate-300" />
            </div>
            <p className="text-sm font-bold text-slate-400">暂无相关服务单</p>
            <p className="text-[10px] text-slate-300 mt-1">切换筛选条件查看其他服务</p>
          </div>
        )}
      </div>
    </StateContainer>
  );
};

export default P02_OrderList;
