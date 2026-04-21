import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  Clipboard,
  Clock,
  FileText,
  MapPin,
  Phone,
  Shield,
  Users,
} from 'lucide-react';
import { PageId, OrderDisplay } from '../types';
import { getVisitDetail, logCallAttempt, rejectOrder } from '../api';
import { visitToOrderDisplay } from '../display';
import { EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';

const RISK_CONFIG = {
  红: { bg: 'bg-red-50', text: 'text-red-600', border: 'border-red-100', avatar: 'from-red-400 to-red-600' },
  黄: { bg: 'bg-amber-50', text: 'text-amber-600', border: 'border-amber-100', avatar: 'from-amber-400 to-amber-600' },
  蓝: { bg: 'bg-blue-50', text: 'text-blue-600', border: 'border-blue-100', avatar: 'from-blue-400 to-blue-600' },
} as const;

const CATEGORY_CONFIG: Record<string, { dot: string; bg: string; text: string }> = {
  生活照护: { dot: 'bg-emerald-500', bg: 'bg-emerald-50', text: 'text-emerald-700' },
  临床护理: { dot: 'bg-blue-500', bg: 'bg-blue-50', text: 'text-blue-700' },
  康复: { dot: 'bg-purple-500', bg: 'bg-purple-50', text: 'text-purple-700' },
  指标监测: { dot: 'bg-orange-500', bg: 'bg-orange-50', text: 'text-orange-700' },
};

const REJECT_REASONS = [
  { value: 'TIME_CONFLICT', label: '时间冲突' },
  { value: 'SKILL_MISMATCH', label: '能力不匹配' },
  { value: 'RESIDENT_REFUSED', label: '参保人拒绝' },
  { value: 'OTHER', label: '其他' },
] as const;

interface P03Props {
  orderId: number | null;
  onNavigate: (page: PageId, params?: { orderId?: number }) => void;
}

const P03_OrderDetail: React.FC<P03Props> = ({ orderId, onNavigate }) => {
  const [order, setOrder] = useState<OrderDisplay | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejecting, setRejecting] = useState(false);

  useEffect(() => {
    if (!orderId) {
      setLoading(false);
      setOrder(null);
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
  }, [orderId]);

  const totalDuration = useMemo(() => order?.items.reduce((sum, item) => sum + item.duration, 0) ?? 0, [order]);

  if (loading) return <LoadingView text="正在加载服务记录" />;
  if (error) return <ErrorView text="服务记录加载失败，请刷新重试" />;
  if (!order) return <EmptyView text="订单不存在或已失效" />;

  const risk = RISK_CONFIG[order.riskLevel];
  const contacts = [...order.emergencyContacts].sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99));
  const primaryContact = contacts[0];

  const handleReject = async (reason: string) => {
    if (!order) return;
    setRejecting(true);
    try {
      await rejectOrder(order.id, { reason });
      setShowRejectModal(false);
      onNavigate(PageId.ORDER_LIST);
    } finally {
      setRejecting(false);
    }
  };

  const handleCall = async () => {
    if (!primaryContact) return;
    try {
      await logCallAttempt(order.id, { phone: primaryContact.phone, relation: primaryContact.relation });
    } catch {
      // keep dialing available even if log write fails
    }
    window.location.href = `tel:${primaryContact.phone}`;
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-4">
      <div className="sticky top-0 z-20 bg-slate-50/95 backdrop-blur-sm flex items-center justify-between px-4 pt-4 pb-3">
        <button
          onClick={() => onNavigate(PageId.ORDER_LIST)}
          className="w-9 h-9 bg-white border border-slate-200 rounded-xl flex items-center justify-center shadow-sm"
        >
          <ArrowLeft className="w-4 h-4 text-slate-600" />
        </button>
        <h1 className="text-sm font-black text-slate-900">服务单详情</h1>
        <button
          onClick={() => onNavigate(PageId.INCIDENT_REPORT)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-red-50 border border-red-100 text-red-600 rounded-xl text-[10px] font-bold"
        >
          <AlertTriangle className="w-3 h-3" />
          上报异常
        </button>
      </div>

      <div className="bg-white rounded-2xl mx-4 mt-1 p-4 shadow-sm border border-slate-100">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">客户信息</p>
        <div className="flex items-start gap-3">
          <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${risk.avatar} flex items-center justify-center shrink-0 shadow-sm`}>
            <span className="text-white font-black text-2xl">{order.clientName.slice(0, 1)}</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-lg font-black text-slate-900">{order.clientName}</span>
              <span className="text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                {order.clientAge ?? '—'}岁 · {order.clientGender}
              </span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${risk.bg} ${risk.text} ${risk.border}`}>
                {order.riskLevel}级风险
              </span>
            </div>
            <div className="flex items-center gap-1 mt-1.5">
              <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="text-[11px] text-slate-500 leading-snug">{order.address}</span>
            </div>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Phone className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-xs text-slate-600 font-medium">
              {primaryContact?.name ?? '—'}（{primaryContact?.relation ?? '家属'}）
            </span>
            <span className="text-xs text-slate-400">{primaryContact?.phone ?? '—'}</span>
          </div>
          <button
            onClick={handleCall}
            className="px-3 py-1.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-bold text-[10px]"
          >
            一键拨号
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl mx-4 mt-3 p-4 shadow-sm border border-slate-100">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">工单概要</p>
          <span className="text-[10px] text-slate-400">计划 {order.planId ?? '—'}</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-slate-50 rounded-xl px-3 py-2">
            <p className="text-[10px] text-slate-400">服务窗口</p>
            <p className="text-sm font-black text-slate-900">{order.serviceWindow.start}–{order.serviceWindow.end}</p>
          </div>
          <div className="bg-slate-50 rounded-xl px-3 py-2">
            <p className="text-[10px] text-slate-400">项目数</p>
            <p className="text-sm font-black text-slate-900">{order.items.length}</p>
          </div>
          <div className="bg-slate-50 rounded-xl px-3 py-2">
            <p className="text-[10px] text-slate-400">预计时长</p>
            <p className="text-sm font-black text-slate-900">{totalDuration}分钟</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl mx-4 mt-3 p-4 shadow-sm border border-slate-100">
        <div className="flex items-center gap-2 mb-3">
          <Clipboard className="w-4 h-4 text-slate-400" />
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">服务项目</p>
        </div>
        {order.items.length === 0 ? (
          <div className="bg-slate-50 rounded-2xl p-6 text-center text-sm text-slate-400">
            本次访问未配置服务项目，请联系调度员
          </div>
        ) : (
          <div className="space-y-3">
            {order.items.map((item) => {
              const category = CATEGORY_CONFIG[item.category] ?? CATEGORY_CONFIG.生活照护;
              return (
                <div key={item.id} className="border border-slate-100 rounded-2xl p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${category.bg} ${category.text}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${category.dot}`} />
                          {item.category}
                        </span>
                        <span className="text-[10px] text-slate-400">{item.requiredRole}</span>
                      </div>
                      <p className="text-sm font-black text-slate-900">{item.name}</p>
                    </div>
                    <div className="text-right text-[10px] text-slate-400">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {item.duration}分钟
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex gap-2 flex-wrap">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      医嘱：{item.doctorOrderStatus}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      同意：{item.consentStatus}
                    </span>
                  </div>
                  {item.sopSteps.length > 0 && (
                    <div className="mt-3 bg-slate-50 rounded-xl p-3">
                      <div className="flex items-center gap-2 mb-2">
                        <Shield className="w-3.5 h-3.5 text-slate-400" />
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">SOP</span>
                      </div>
                      <div className="space-y-1.5">
                        {item.sopSteps.map((step, index) => (
                          <div key={`${item.id}-${index}`} className="flex items-start gap-2">
                            <span className="w-5 h-5 shrink-0 rounded-full bg-white border border-slate-200 text-[10px] text-slate-500 font-bold flex items-center justify-center">
                              {index + 1}
                            </span>
                            <span className="text-[11px] text-slate-600">{step}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl mx-4 mt-3 p-4 shadow-sm border border-slate-100">
        <div className="flex items-center gap-2 mb-3">
          <Users className="w-4 h-4 text-slate-400" />
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">协同团队</p>
        </div>
        <div className="space-y-2">
          {order.teamMembers.map((member) => (
            <div key={`${member.name}-${member.role}`} className="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2">
              <span className="text-sm font-bold text-slate-700">{member.name}</span>
              <span className="text-[10px] text-slate-400">{member.role}{member.isMe ? ' · 我' : ''}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mx-4 mt-4 flex gap-2">
        <button
          onClick={() => setShowRejectModal(true)}
          className="px-4 py-3 bg-white border border-red-200 text-red-600 rounded-2xl font-bold text-sm"
        >
          拒单
        </button>
        <button
          onClick={() => onNavigate(PageId.CHECK_IN, { orderId: order.id })}
          className="flex-1 py-3 bg-white border border-slate-200 text-slate-700 rounded-2xl font-bold text-sm flex items-center justify-center gap-2"
        >
          <FileText className="w-4 h-4" />
          到场打卡
        </button>
        <button
          onClick={() => onNavigate(PageId.CHECK_IN, { orderId: order.id })}
          className="flex-1 py-3 bg-emerald-600 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-sm shadow-emerald-100"
        >
          开始服务
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {showRejectModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end">
          <div className="w-full bg-white rounded-t-3xl p-4 space-y-2">
            <p className="text-sm font-black text-slate-900">请选择拒单原因</p>
            {REJECT_REASONS.map((reason) => (
              <button
                key={reason.value}
                disabled={rejecting}
                onClick={() => handleReject(reason.value)}
                className="w-full text-left px-3 py-3 rounded-xl bg-slate-50 text-sm font-bold text-slate-700"
              >
                {reason.label}
              </button>
            ))}
            <button
              onClick={() => setShowRejectModal(false)}
              className="w-full px-3 py-3 rounded-xl text-sm text-slate-400"
            >
              取消
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default P03_OrderDetail;
