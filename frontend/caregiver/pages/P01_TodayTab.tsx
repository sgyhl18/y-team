import React, { useState, useEffect } from 'react';
import {
  Clock, MapPin, QrCode, AlertTriangle, Phone,
  ChevronRight, Users, Navigation, CheckCircle2,
  Wifi, WifiOff, Sparkles, ChevronDown, ChevronUp,
} from 'lucide-react';
import { PageId } from '../types';
import { getTodayVisits, getWeekVisits, VisitRecord } from '../api';
import { OrderDisplay } from '../types';
import { visitToOrderDisplay } from '../display';
import { EMPTY_MESSAGES, StateContainer } from '../../shared/StateViews';

// ─── Doctor Instruction Type ──────────────────────────────────────────────────
interface DoctorInstruction {
  patientName?: string;
  draftPlan?: string;
  suggestedActions?: string[];
  targetRole?: string;
  timestamp?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const STATUS_CONFIG = {
  ACCEPTED:       { label: '待服务',  bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  PENDING_ACCEPT: { label: '待确认',  bg: 'bg-amber-50',   text: 'text-amber-700',   dot: 'bg-amber-400'  },
  IN_SERVICE:     { label: '服务中',  bg: 'bg-blue-50',    text: 'text-blue-700',    dot: 'bg-blue-500'   },
  COMPLETED:      { label: '已完成',  bg: 'bg-slate-100',  text: 'text-slate-500',   dot: 'bg-slate-400'  },
};

const RISK_CONFIG = {
  红: { bg: 'bg-red-50',   text: 'text-red-600',   border: 'border-red-100'   },
  黄: { bg: 'bg-amber-50', text: 'text-amber-600', border: 'border-amber-100' },
  蓝: { bg: 'bg-blue-50',  text: 'text-blue-600',  border: 'border-blue-100'  },
};

const CATEGORY_DOT: Record<string, string> = {
  '生活照护': 'bg-emerald-500',
  '临床护理': 'bg-blue-500',
  '康复':     'bg-purple-500',
};

function getMemberInitials(name: string) {
  return name.slice(0, 1);
}

// ─── Order Card ───────────────────────────────────────────────────────────────
interface OrderCardProps {
  order: OrderDisplay;
  onNavigate: (page: PageId, params?: any) => void;
  compact?: boolean;
}

const OrderCard: React.FC<OrderCardProps> = ({ order, onNavigate, compact }) => {
  const status = STATUS_CONFIG[order.status as keyof typeof STATUS_CONFIG] ?? STATUS_CONFIG.ACCEPTED;
  const risk   = RISK_CONFIG[order.riskLevel];
  const isCompleted = order.status === 'COMPLETED';

  const totalDuration = order.items.reduce((s, i) => s + i.duration, 0);

  return (
    <div
      className={`bg-white rounded-2xl border border-slate-100 shadow-sm p-4 mx-4 mb-3 ${
        isCompleted ? 'opacity-70' : ''
      }`}
    >
      {/* Top row: status + order type + risk */}
      <div className="flex items-center gap-1.5 mb-3 flex-wrap">
        <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${status.bg} ${status.text}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
          {status.label}
        </span>
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
          order.orderType === 'LTCI'
            ? 'bg-emerald-50 text-emerald-700'
            : order.orderType === 'WC'
            ? 'bg-violet-50 text-violet-700'
            : 'bg-purple-50 text-purple-700'
        }`}>
          {order.orderType === 'LTCI' ? '长护险' : order.orderType === 'WC' ? '工伤康复' : '自费'}
        </span>
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${risk.bg} ${risk.text} ${risk.border}`}>
          {order.riskLevel}级风险
        </span>
        <span className="ml-auto text-[10px] text-slate-400 font-medium">{order.distance}km</span>
      </div>

      {/* Client info */}
      <div className="flex items-start justify-between mb-2">
        <div>
          <span className="text-base font-black text-slate-900">{order.clientName}</span>
          <span className="ml-2 text-xs text-slate-500">{order.clientAge}岁 · {order.clientGender}</span>
        </div>
        <div className="flex items-center gap-1 text-xs text-slate-500">
          <Clock className="w-3.5 h-3.5" />
          <span>{order.serviceWindow.start}–{order.serviceWindow.end}</span>
        </div>
      </div>

      {/* Address */}
      <div className="flex items-center gap-1 mb-3">
        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
        <span className="text-[10px] text-slate-400 truncate">{order.address}</span>
      </div>

      {!compact && (
        <>
          {/* Service items */}
          <div className="flex items-center gap-1.5 mb-3 flex-wrap">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
              {order.items.length}个服务项目 · {totalDuration}分钟
            </span>
            {order.items.slice(0, 2).map(item => (
              <span key={item.id} className="inline-flex items-center gap-1 text-[10px] bg-slate-100 text-slate-600 rounded-full px-2 py-0.5 font-medium">
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${CATEGORY_DOT[item.category] ?? 'bg-slate-400'}`} />
                {item.name}
              </span>
            ))}
            {order.items.length > 2 && (
              <span className="text-[10px] text-slate-400 font-medium">+{order.items.length - 2}</span>
            )}
          </div>

          {/* Team members */}
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-3.5 h-3.5 text-slate-400" />
            <div className="flex items-center gap-1">
              {order.teamMembers.map((m, idx) => (
                <div
                  key={idx}
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-black -ml-1 first:ml-0 ${
                    m.isMe
                      ? 'bg-emerald-600 text-white ring-2 ring-white'
                      : 'bg-slate-200 text-slate-600 ring-2 ring-white'
                  }`}
                  title={`${m.name}（${m.role}）`}
                >
                  {getMemberInitials(m.name)}
                </div>
              ))}
              <span className="text-[10px] text-slate-500 ml-1.5">
                {order.teamMembers.map(m => m.name).join('、')}
              </span>
            </div>
          </div>
        </>
      )}

      {/* Bottom actions */}
      {!isCompleted ? (
        <div className="flex gap-2 mt-1">
          <button className="flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 text-slate-600 rounded-xl font-bold text-[11px]">
            <Navigation className="w-3 h-3" />
            导航
          </button>
          <button
            onClick={() => onNavigate(PageId.ORDER_DETAIL, { orderId: order.id })}
            className="flex-1 py-2 bg-emerald-600 text-white rounded-xl font-bold text-[11px] flex items-center justify-center gap-1 shadow-sm shadow-emerald-100"
          >
            查看详情
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="flex gap-2 mt-1">
          <button
            onClick={() => onNavigate(PageId.ORDER_DETAIL, { orderId: order.id })}
            className="flex-1 py-2 bg-slate-100 text-slate-500 rounded-xl font-bold text-[11px] flex items-center justify-center gap-1"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            已完成 · 查看记录
          </button>
        </div>
      )}
    </div>
  );
};

// ─── P01 Today Tab ────────────────────────────────────────────────────────────
interface P01Props {
  onNavigate: (page: PageId, params?: any) => void;
}

const P01_TodayTab: React.FC<P01Props> = ({ onNavigate }) => {
  const [online, setOnline] = useState(true);
  const [doctorInstruction, setDoctorInstruction] = useState<DoctorInstruction | null>(null);
  const [instructionExpanded, setInstructionExpanded] = useState(false);
  const [orders, setOrders] = useState<OrderDisplay[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    setError(false);
    getTodayVisits()
      .then(async (visits) => {
        if (visits.length > 0) {
          setOrders(visits.map(visitToOrderDisplay));
          return;
        }
        const weekVisits = await getWeekVisits().catch(() => []);
        setOrders(weekVisits.map(visitToOrderDisplay));
      })
      .catch(() => {
        setOrders([]);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const raw = localStorage.getItem('gryby_doctor_instructions');
    if (!raw) return;
    let instruction: DoctorInstruction;
    try {
      instruction = JSON.parse(raw);
    } catch {
      return;
    }
    const myRole = localStorage.getItem('gryby_caregiver_role') || '护理员';
    if (instruction.targetRole === 'all' || instruction.targetRole === myRole) {
      setDoctorInstruction(instruction);
    }
  }, []);

  const todayOrders   = orders.filter(o => o.status !== 'COMPLETED');
  const doneOrders    = orders.filter(o => o.status === 'COMPLETED');
  const pendingCount  = todayOrders.length;

  const quickActions = [
    { icon: QrCode,        label: '扫码核验', color: 'text-emerald-600', bg: 'bg-emerald-50', action: () => {} },
    { icon: AlertTriangle, label: '上报异常', color: 'text-red-600',     bg: 'bg-red-50',     action: () => onNavigate(PageId.INCIDENT_REPORT) },
    { icon: Phone,         label: '联系督导', color: 'text-blue-600',    bg: 'bg-blue-50',    action: () => {} },
  ];

  return (
    <StateContainer
      loading={loading}
      error={error}
      empty={!loading && !error && orders.length === 0}
      loadingText="正在加载服务记录"
      errorText="服务记录加载失败，请刷新重试"
      emptyText={EMPTY_MESSAGES.caregiver.serviceRecords}
    >
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-8">

      {/* 医生指令通知条 */}
      {doctorInstruction && (
        <div className="mx-4 mt-3 mb-1 bg-indigo-50 border border-indigo-200 rounded-2xl overflow-hidden">
          <button
            onClick={() => setInstructionExpanded(p => !p)}
            className="w-full flex items-center gap-2 p-3"
          >
            <Sparkles className="w-4 h-4 text-indigo-500 shrink-0" />
            <div className="flex-1 text-left">
              <span className="text-xs font-black text-indigo-700">医生新指令</span>
              <span className="text-[10px] text-indigo-500 ml-2">{doctorInstruction.patientName}</span>
            </div>
            {instructionExpanded
              ? <ChevronUp className="w-4 h-4 text-indigo-400" />
              : <ChevronDown className="w-4 h-4 text-indigo-400" />
            }
          </button>
          {instructionExpanded && (
            <div className="px-3 pb-3 border-t border-indigo-100">
              <pre className="text-[10px] text-slate-700 whitespace-pre-wrap mt-2 leading-relaxed font-sans">
                {doctorInstruction.draftPlan}
              </pre>
              {Array.isArray(doctorInstruction.suggestedActions) && doctorInstruction.suggestedActions.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {doctorInstruction.suggestedActions.map((action: string) => (
                    <span key={action} className="px-2 py-0.5 bg-indigo-100 text-indigo-700 text-[10px] font-bold rounded-lg">
                      {action}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── Welcome Header Card ─────────────────────────────────── */}
      <div className="bg-gradient-to-br from-emerald-600 to-teal-700 rounded-3xl mx-4 mt-4 p-4 shadow-lg shadow-emerald-200">
        <div className="flex items-start justify-between mb-4">
          {/* Left info */}
          <div>
            <p className="text-white font-black text-lg leading-tight">陈慧敏 照护师</p>
            <p className="text-white/70 text-xs mt-0.5">今天 · 周六 2月28日</p>
            {/* Online toggle */}
            <button
              onClick={() => setOnline(o => !o)}
              className={`mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold transition-all ${
                online
                  ? 'bg-white/20 text-white'
                  : 'bg-white/10 text-white/60'
              }`}
            >
              {online ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {online ? '在线接单' : '暂停接单'}
            </button>
          </div>

          {/* Avatar */}
          <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center shrink-0">
            <span className="text-white font-black text-xl">陈</span>
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: '今日服务', value: '2单' },
            { label: '本月完成', value: '18单' },
            { label: '质控得分', value: '96分' },
          ].map(stat => (
            <div key={stat.label} className="bg-white/10 rounded-xl py-2 text-center">
              <p className="text-white font-black text-base leading-none">{stat.value}</p>
              <p className="text-white/60 text-[10px] mt-0.5">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Quick Actions ──────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm mx-4 mt-3 p-3">
        <div className="grid grid-cols-3 divide-x divide-slate-100">
          {quickActions.map(({ icon: Icon, label, color, bg, action }) => (
            <button
              key={label}
              onClick={action}
              className="flex flex-col items-center gap-2 py-1 active:scale-95 transition-transform"
            >
              <div className={`w-10 h-10 ${bg} rounded-xl flex items-center justify-center`}>
                <Icon className={`w-5 h-5 ${color}`} />
              </div>
              <span className="text-[10px] font-bold text-slate-600">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── Today's Tasks ─────────────────────────────────────── */}
      <div className="px-4 mt-4 mb-2 flex items-center justify-between">
        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">今日任务</span>
        <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
          {pendingCount}个待完成
        </span>
      </div>

      {todayOrders.map(order => (
        <OrderCard key={order.id} order={order} onNavigate={onNavigate} />
      ))}

      {/* ── Completed ─────────────────────────────────────────── */}
      {doneOrders.length > 0 && (
        <>
          <div className="px-4 mt-2 mb-2 flex items-center gap-2">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">已完成</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-slate-400" />
          </div>
          {doneOrders.map(order => (
            <OrderCard key={order.id} order={order} onNavigate={onNavigate} compact />
          ))}
        </>
      )}
    </div>
    </StateContainer>
  );
};

export default P01_TodayTab;
