import React, { useState, useEffect } from 'react';
import {
  Calendar, Clock, Activity, AlertTriangle, ChevronRight,
  RefreshCw, X, CheckCircle, XCircle, Users
} from 'lucide-react';
import { getLtcOrdersPage } from '../api';
import Pagination from '../components/Pagination';

// ─── Types ────────────────────────────────────────────────────────────────────

type OrderStatus = '待接受' | '已接受' | '服务中' | '待签收' | 'REVIEW' | '已结算' | '异常';
type RiskLevel = '红' | '黄' | '蓝';
type RoleStatus = '接受' | '待接受' | '完成' | '拒绝接单';

interface RoleTask {
  role: 'CARE' | 'NURSE';
  status: RoleStatus;
}

interface Order {
  id: string;
  client: string;
  risk: RiskLevel;
  window: string;
  services: string;
  team: string;
  roleTasks: RoleTask[];
  status: OrderStatus;
}

// ─── Mock Data ────────────────────────────────────────────────────────────────

const ORDERS: Order[] = [
  { id: 'ORD-20240301-001', client: '王建国', risk: '红', window: '03/04 09:00-11:00', services: '翻身拍背+进食照护+口腔清洁', team: '陈慧敏', roleTasks: [{ role: 'CARE', status: '接受' }, { role: 'NURSE', status: '待接受' }], status: '待接受' },
  { id: 'ORD-20240301-002', client: '李秀英', risk: '红', window: '03/04 14:00-16:00', services: '床上擦浴+皮肤检查', team: '王小燕', roleTasks: [{ role: 'CARE', status: '接受' }], status: '服务中' },
  { id: 'ORD-20240301-003', client: '张德明', risk: '蓝', window: '03/04 10:00-11:00', services: '进食照护+口腔清洁', team: '张晓梅', roleTasks: [{ role: 'CARE', status: '接受' }], status: '已接受' },
  { id: 'ORD-20240301-004', client: '陈大伟', risk: '黄', window: '03/04 15:00-16:00', services: '血糖监测+床上擦浴', team: '刘晓燕+陈慧敏', roleTasks: [{ role: 'NURSE', status: '接受' }, { role: 'CARE', status: '接受' }], status: '服务中' },
  { id: 'ORD-20240228-089', client: '周丽华', risk: '黄', window: '03/03 09:00-11:00', services: '翻身拍背+生命体征', team: '陈慧敏', roleTasks: [{ role: 'CARE', status: '完成' }], status: '待签收' },
  { id: 'ORD-20240228-088', client: '王建国', risk: '红', window: '03/03 14:00-16:00', services: '基础照护全套', team: '陈慧敏+刘晓燕', roleTasks: [{ role: 'CARE', status: '完成' }, { role: 'NURSE', status: '完成' }], status: 'REVIEW' },
  { id: 'ORD-20240228-087', client: '李秀英', risk: '红', window: '03/02 09:00-11:00', services: '基础照护全套', team: '王小燕', roleTasks: [{ role: 'CARE', status: '完成' }], status: '已结算' },
  { id: 'ORD-20240228-086', client: '张德明', risk: '蓝', window: '03/02 10:00-11:00', services: '进食照护', team: '张晓梅', roleTasks: [{ role: 'CARE', status: '完成' }], status: '已结算' },
  { id: 'ORD-20240228-085', client: '陈大伟', risk: '黄', window: '03/01 15:00-17:00', services: '床上擦浴+血糖', team: '陈慧敏+刘晓燕', roleTasks: [{ role: 'CARE', status: '完成' }, { role: 'NURSE', status: '完成' }], status: '已结算' },
  { id: 'ORD-20240228-090', client: '刘明珠', risk: '红', window: '03/03 09:00-11:00', services: '基础照护全套', team: '刘芳', roleTasks: [{ role: 'CARE', status: '拒绝接单' }], status: '异常' },
];

const CANDIDATES = ['陈慧敏', '王小燕', '张晓梅', '刘芳', '刘晓燕'];

const REJECT_REASONS = ['GPS明显异常（非服务地点）', '服务时长严重不足', '照护师请假', '客户取消预约', '其他原因'];

// ─── Config ───────────────────────────────────────────────────────────────────

const STATUS_CFG: Record<OrderStatus, { cls: string }> = {
  '待接受': { cls: 'bg-amber-100 text-amber-700' },
  '已接受': { cls: 'bg-blue-100 text-blue-700' },
  '服务中': { cls: 'bg-green-100 text-green-700' },
  '待签收': { cls: 'bg-indigo-100 text-indigo-700' },
  'REVIEW': { cls: 'bg-orange-100 text-orange-700' },
  '已结算': { cls: 'bg-gray-100 text-gray-500' },
  '异常':   { cls: 'bg-red-100 text-red-700' },
};

const RISK_CFG: Record<RiskLevel, { dot: string; badge: string }> = {
  '红': { dot: 'bg-red-500',    badge: 'bg-red-100 text-red-700' },
  '黄': { dot: 'bg-amber-400',  badge: 'bg-amber-100 text-amber-700' },
  '蓝': { dot: 'bg-blue-400',   badge: 'bg-blue-100 text-blue-700' },
};

const ROLE_STATUS_CFG: Record<RoleStatus, { icon: React.FC<any>; color: string }> = {
  '接受':   { icon: CheckCircle, color: 'text-green-600' },
  '待接受': { icon: Clock,       color: 'text-amber-500' },
  '完成':   { icon: CheckCircle, color: 'text-green-600' },
  '拒绝接单': { icon: XCircle,  color: 'text-red-500' },
};

const STATUS_FILTERS = ['全部', '待接受', '已接受/服务中', '待签收', '已完成', '异常'] as const;
type StatusFilter = typeof STATUS_FILTERS[number];

// ─── Sub-components ───────────────────────────────────────────────────────────

const RoleTaskBadge: React.FC<{ task: RoleTask }> = ({ task }) => {
  const cfg = ROLE_STATUS_CFG[task.status];
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-0.5 text-[10px] font-bold ${cfg.color}`}>
      <span className="text-gray-500">{task.role}</span>
      <Icon className="w-3 h-3" />
    </span>
  );
};

// ─── Modals ───────────────────────────────────────────────────────────────────

const DetailModal: React.FC<{ order: Order; onClose: () => void }> = ({ order, onClose }) => {
  const riskGrad = order.risk === '红' ? 'from-red-500 to-red-600'
    : order.risk === '黄' ? 'from-amber-400 to-amber-500'
    : 'from-blue-400 to-blue-500';

  const serviceItems = (order.services ?? '').split('+').map(s => s.trim()).filter(Boolean);

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden">
        <div className={`bg-gradient-to-r ${riskGrad} p-5 text-white`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold opacity-80 mb-1">{order.id}</p>
              <h3 className="text-xl font-black">{order.client}</h3>
              <p className="text-sm opacity-80 mt-0.5">{order.risk}色风险 · {order.window}</p>
            </div>
            <button onClick={onClose} className="p-2 rounded-full bg-white/20 hover:bg-white/30 transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Service items */}
          <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">服务项目</h4>
            <div className="space-y-2">
              {serviceItems.map((s, i) => (
                <div key={i} className="flex items-center justify-between bg-gray-50 rounded-lg px-4 py-2.5">
                  <span className="text-sm font-bold text-gray-800">{s}</span>
                  <span className="text-xs text-gray-400">约30分钟</span>
                </div>
              ))}
            </div>
          </div>

          {/* Team task assignments */}
          <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">团队任务分配</h4>
            <div className="space-y-2">
              {order.roleTasks.map((t, i) => {
                const cfg = ROLE_STATUS_CFG[t.status];
                const Icon = cfg.icon;
                return (
                  <div key={i} className="flex items-center justify-between border border-gray-100 rounded-lg px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-bold bg-gray-100 text-gray-600 px-2 py-0.5 rounded">{t.role}</span>
                      <span className="text-sm text-gray-700">{order.team.split('+')[i] || order.team}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Icon className={`w-4 h-4 ${cfg.color}`} />
                      <span className={`text-xs font-bold ${cfg.color}`}>{t.status}</span>
                      {t.status === '待接受' && <span className="text-[10px] text-gray-400">截止: 09:00前</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Evidence requirements */}
          <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">证据要求清单</h4>
            <div className="grid grid-cols-2 gap-2">
              {['到场GPS核验', '服务前照片', '服务过程音频', '生命体征记录', 'SOP完成打卡', '离场确认签字'].map((item, i) => (
                <div key={i} className="flex items-center gap-2 text-sm text-gray-700">
                  <div className="w-4 h-4 border-2 border-gray-300 rounded flex-shrink-0" />
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-gray-50 flex justify-end">
          <button onClick={onClose} className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700">
            关闭
          </button>
        </div>
      </div>
    </div>
  );
};

const RedispatchModal: React.FC<{ order: Order; onClose: () => void }> = ({ order, onClose }) => {
  const [reason, setReason] = useState('');
  const [candidate, setCandidate] = useState('');

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
        <div className="p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-black text-gray-900">重新派单 — {order.id}</h3>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-bold text-gray-500 block mb-1.5">重派原因</label>
              <select
                value={reason}
                onChange={e => setReason(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                <option value="">选择原因...</option>
                {REJECT_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-gray-500 block mb-1.5">选择新照护师</label>
              <div className="space-y-2">
                {CANDIDATES.map(c => (
                  <div
                    key={c}
                    onClick={() => setCandidate(c)}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-lg border cursor-pointer transition-colors ${candidate === c ? 'border-blue-400 bg-blue-50' : 'border-gray-100 hover:bg-gray-50'}`}
                  >
                    <span className="text-sm font-bold text-gray-800">{c}</span>
                    {candidate === c && <CheckCircle className="w-4 h-4 text-blue-600" />}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-gray-50 flex gap-3">
          <button onClick={onClose} className="flex-1 py-2 border border-gray-200 rounded-lg text-sm font-bold text-gray-600 hover:bg-gray-50">
            取消
          </button>
          <button
            disabled={!reason || !candidate}
            className="flex-1 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 disabled:opacity-50"
          >
            确认重派
          </button>
        </div>
      </div>
    </div>
  );
};

const BatchGenerateModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [client, setClient] = useState('王建国');
  const [period, setPeriod] = useState<'1' | '2' | '4'>('2');

  const periodLabels = { '1': '下1周', '2': '下2周', '4': '下4周' };
  const orderCount = { '1': 3, '2': 5, '4': 10 };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
        <div className="p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-black text-gray-900">批量生成订单</h3>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-bold text-gray-500 block mb-1.5">选择客户</label>
              <select
                value={client}
                onChange={e => setClient(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                <option>王建国</option>
                <option>李秀英</option>
                <option>张德明</option>
                <option>陈大伟</option>
                <option>周丽华</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-gray-500 block mb-1.5">生成周期</label>
              <div className="flex gap-2">
                {(['1', '2', '4'] as const).map(p => (
                  <button
                    key={p}
                    onClick={() => setPeriod(p)}
                    className={`flex-1 py-2 rounded-lg text-sm font-bold border transition-all ${period === p ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                  >
                    {periodLabels[p]}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
              <p className="text-xs font-bold text-blue-700 mb-1">生成预览</p>
              <p className="text-sm text-blue-800">
                将生成 <strong>{client}</strong> 3月第2周 订单 <strong>{orderCount[period]}单</strong>：
                {period === '1' ? '3次照护师上门' : period === '2' ? '3次照护师上门+1次护士上门+1次月度回顾' : '6次照护师上门+2次护士上门+2次月度回顾'}
              </p>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-gray-50 flex gap-3">
          <button onClick={onClose} className="flex-1 py-2 border border-gray-200 rounded-lg text-sm font-bold text-gray-600 hover:bg-gray-50">
            取消
          </button>
          <button
            onClick={onClose}
            className="flex-1 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700"
          >
            确认生成
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────

const LtcOrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>(ORDERS);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('全部');
  const [dateRange, setDateRange] = useState<'本周' | '本月'>('本月');
  const [detailOrder, setDetailOrder] = useState<Order | null>(null);
  const [redispatchOrder, setRedispatchOrder] = useState<Order | null>(null);
  const [showBatchModal, setShowBatchModal] = useState(false);

  useEffect(() => {
    setLoading(true);
    getLtcOrdersPage({ page, size: 100 }).then(result => {
      const items = result.content ?? [];
      const STATUS_MAP: Record<string, OrderStatus> = {
        'PENDING': '待接受', 'PENDING_ACCEPT': '待接受',
        'ACCEPTED': '已接受', 'DISPATCHED': '已接受',
        'IN_PROGRESS': '服务中',
        'CHECKOUT': '待签收', 'REVIEW': 'REVIEW',
        'SETTLED': '已结算', 'COMPLETED': '已结算', 'DONE': '已结算',
        'ERROR': '异常', 'CANCELLED': '异常', 'CANCEL': '异常', 'REJECTED': '异常',
        // Chinese pass-through
        '待接受': '待接受', '已接受': '已接受', '服务中': '服务中',
        '待签收': '待签收', '已结算': '已结算', '异常': '异常',
      };
      const mapped: Order[] = items.map(it => ({
        id: it.id,
        client: it.patientName,
        risk: '蓝' as RiskLevel,
        window: it.serviceDate,
        services: it.serviceType,
        team: it.caregiverName || '待分配',
        roleTasks: [{ role: 'CARE' as const, status: '接受' as RoleStatus }],
        status: STATUS_MAP[it.status] || '待接受',
      }));
      setOrders(mapped);
      setTotalPages(result.totalPages ?? 0);
      setTotalElements(result.totalElements ?? 0);
    }).catch(() => { /* keep ORDERS */ }).finally(() => setLoading(false));
  }, [page]);

  const filtered = orders.filter(o => {
    if (statusFilter === '全部') return true;
    if (statusFilter === '已接受/服务中') return o.status === '已接受' || o.status === '服务中';
    if (statusFilter === '已完成') return o.status === '已结算';
    return o.status === statusFilter;
  });

  const kpis = [
    { label: '订单总数', value: `${totalElements || orders.length}单`, color: 'text-blue-600', bg: 'bg-blue-50', icon: Calendar },
    { label: '待接受', value: `${orders.filter(o => o.status === '待接受').length}单`, color: 'text-amber-600', bg: 'bg-amber-50', icon: Clock },
    { label: '服务中', value: `${orders.filter(o => o.status === '服务中').length}单`, color: 'text-green-600', bg: 'bg-green-50', icon: Activity },
    { label: '异常待处理', value: `${orders.filter(o => o.status === '异常').length}单`, color: 'text-red-600', bg: 'bg-red-50', icon: AlertTriangle },
  ];

  const getActionButtons = (order: Order) => {
    switch (order.status) {
      case '待接受':
        return (
          <>
            <button onClick={() => setDetailOrder(order)} className="px-2.5 py-1 text-[11px] font-bold text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50">详情</button>
            <button onClick={() => setRedispatchOrder(order)} className="px-2.5 py-1 text-[11px] font-bold text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">重派</button>
          </>
        );
      case '服务中':
        return <button className="px-2.5 py-1 text-[11px] font-bold text-green-600 border border-green-200 rounded-lg hover:bg-green-50">监控</button>;
      case '已接受':
        return <button onClick={() => setDetailOrder(order)} className="px-2.5 py-1 text-[11px] font-bold text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50">详情</button>;
      case '待签收':
        return <button className="px-2.5 py-1 text-[11px] font-bold text-indigo-600 border border-indigo-200 rounded-lg hover:bg-indigo-50">证据审核</button>;
      case 'REVIEW':
        return <button className="px-2.5 py-1 text-[11px] font-bold text-orange-600 border border-orange-200 rounded-lg hover:bg-orange-50">质控审核</button>;
      case '已结算':
        return <button className="px-2.5 py-1 text-[11px] font-bold text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50">查看结算</button>;
      case '异常':
        return <button onClick={() => setRedispatchOrder(order)} className="px-2.5 py-1 text-[11px] font-bold text-red-600 border border-red-200 rounded-lg hover:bg-red-50">重新派单</button>;
      default:
        return null;
    }
  };

  if (loading) return <div className="p-8 text-center text-gray-400">加载中...</div>;

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-gray-900">订单派单管理</h2>
          <p className="text-sm text-gray-400 mt-0.5">计划订单生成、多角色任务分配与接单状态追踪</p>
        </div>
        <button
          onClick={() => setShowBatchModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700"
        >
          <RefreshCw className="w-4 h-4" />
          批量生成订单
        </button>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-4 gap-4">
        {kpis.map(k => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 ${k.bg} rounded-xl flex items-center justify-center`}>
                  <Icon className={`w-5 h-5 ${k.color}`} />
                </div>
                <div>
                  <p className="text-2xl font-black text-gray-900">{k.value}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{k.label}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filter bar */}
      <div className="flex items-center gap-3">
        <div className="flex gap-1 bg-white border border-gray-200 rounded-lg p-1">
          {STATUS_FILTERS.map(f => (
            <button
              key={f}
              onClick={() => setStatusFilter(f)}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${statusFilter === f ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-100'}`}
            >
              {f}
            </button>
          ))}
        </div>
        <div className="ml-auto flex gap-1 bg-white border border-gray-200 rounded-lg p-1">
          {(['本周', '本月'] as const).map(d => (
            <button
              key={d}
              onClick={() => setDateRange(d)}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${dateRange === d ? 'bg-gray-800 text-white' : 'text-gray-500 hover:bg-gray-100'}`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      {/* Orders table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50">
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">订单号</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">客户</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">风险</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">服务窗口</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">服务项目</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">团队成员</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">多角色任务</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">状态</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filtered.map(order => {
              const riskCfg = RISK_CFG[order.risk];
              const statusCfg = STATUS_CFG[order.status];
              return (
                <tr key={order.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-5 py-3">
                    <span className="font-mono text-xs text-blue-600 font-bold">{order.id}</span>
                  </td>
                  <td className="px-5 py-3">
                    <span className="text-sm font-bold text-gray-900">{order.client}</span>
                  </td>
                  <td className="px-5 py-3">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${riskCfg.badge}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${riskCfg.dot}`} />
                      {order.risk}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <span className="text-xs text-gray-600">{order.window}</span>
                  </td>
                  <td className="px-5 py-3">
                    <span className="text-xs text-gray-700 max-w-[160px] block truncate" title={order.services}>{order.services}</span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-1">
                      <Users className="w-3 h-3 text-gray-400 shrink-0" />
                      <span className="text-xs text-gray-700">{order.team}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex flex-col gap-0.5">
                      {order.roleTasks.map((t, i) => (
                        <RoleTaskBadge key={i} task={t} />
                      ))}
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${statusCfg.cls}`}>
                      {order.status}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-1.5">
                      {getActionButtons(order)}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <Pagination
          page={page}
          totalPages={totalPages}
          totalElements={totalElements}
          onPageChange={setPage}
        />
      </div>

      {/* Modals */}
      {detailOrder && <DetailModal order={detailOrder} onClose={() => setDetailOrder(null)} />}
      {redispatchOrder && <RedispatchModal order={redispatchOrder} onClose={() => setRedispatchOrder(null)} />}
      {showBatchModal && <BatchGenerateModal onClose={() => setShowBatchModal(false)} />}
    </div>
  );
};

export default LtcOrdersPage;
