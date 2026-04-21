import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  QrCode,
  User,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { PageId, OrderDisplay } from '../types';
import { getVisitDetail } from '../api';
import { visitToOrderDisplay } from '../display';
import { EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';

type VerifyMethod = 'qr' | 'family' | 'id';
const VERIFY_METHODS = [
  { id: 'qr' as const, label: '扫描客户码', sublabel: '最快速 · 扫描客户专属二维码', icon: QrCode, prominent: true },
  { id: 'family' as const, label: '家属确认', sublabel: '家属在场时使用', icon: Users },
  { id: 'id' as const, label: '身份信息核对', sublabel: '核对姓名与证件信息', icon: BadgeCheck },
];
const RELATION_OPTIONS = ['儿子', '女儿', '配偶', '其他'];

interface P05Props {
  orderId: number | null;
  onNavigate: (page: PageId, params?: { orderId?: number }) => void;
}

const P05_ClientVerify: React.FC<P05Props> = ({ orderId, onNavigate }) => {
  const [order, setOrder] = useState<OrderDisplay | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<VerifyMethod>('family');
  const [confirmerName, setConfirmerName] = useState('');
  const [relation, setRelation] = useState('儿子');
  const [notes, setNotes] = useState('');
  const [toast, setToast] = useState({ visible: false, message: '' });
  const [showRelationPicker, setShowRelationPicker] = useState(false);
  const [qrScanning, setQrScanning] = useState(false);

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

  if (loading) return <LoadingView text="正在加载服务记录" />;
  if (error) return <ErrorView text="服务记录加载失败，请刷新重试" />;
  if (!order) return <EmptyView text="订单不存在或已失效" />;

  const maskedName = order.clientName.slice(0, 1) + '**';
  const maskedAddress = order.address === '—' ? '—' : `...${order.address.slice(-8)}`;
  const canProceed = selectedMethod === 'qr' || selectedMethod === 'id' || (selectedMethod === 'family' && confirmerName.trim().length > 0);

  const showToast = (message: string) => {
    setToast({ visible: true, message });
    setTimeout(() => setToast((current) => ({ ...current, visible: false })), 2500);
  };

  const handleProceed = () => {
    onNavigate(PageId.SERVICE_CONTROL, { orderId: order.id });
  };

  const handleSkip = () => {
    showToast('已跳过身份核验（紧急情况）');
    setTimeout(() => onNavigate(PageId.SERVICE_CONTROL, { orderId: order.id }), 1000);
  };

  const handleQrScan = () => {
    setQrScanning(true);
    setTimeout(() => {
      setQrScanning(false);
      showToast('扫码核验成功');
      setTimeout(() => onNavigate(PageId.SERVICE_CONTROL, { orderId: order.id }), 800);
    }, 1800);
  };

  const riskDot = useMemo(() => {
    if (order.riskLevel === '红') return 'bg-red-500';
    if (order.riskLevel === '黄') return 'bg-amber-500';
    return 'bg-blue-500';
  }, [order.riskLevel]);

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-4">
      <div className="sticky top-0 z-20 bg-slate-50/95 backdrop-blur-sm flex items-center justify-between px-4 pt-4 pb-3">
        <button
          onClick={() => onNavigate(PageId.CHECK_IN, { orderId: order.id })}
          className="w-9 h-9 bg-white border border-slate-200 rounded-xl flex items-center justify-center shadow-sm"
        >
          <ArrowLeft className="w-4 h-4 text-slate-600" />
        </button>
        <h1 className="text-sm font-black text-slate-900">身份核验</h1>
        <div className="w-9" />
      </div>

      <div className="px-4 mt-1 mb-3">
        <h2 className="text-xl font-black text-slate-900 leading-tight">确认服务对象</h2>
        <p className="text-xs text-slate-500 mt-1">核验身份，防止串户，保障服务安全</p>
      </div>

      <div className="bg-white rounded-2xl mx-4 p-4 shadow-sm border border-slate-100 mb-3">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">待服务客户</p>
        <div className="flex items-center gap-3">
          <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center shrink-0 border-2 border-slate-200">
            <User className="w-7 h-7 text-slate-300" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-lg font-black text-slate-900">{maskedName}</span>
              <span className="text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                {order.clientAge ?? '—'}岁 · {order.clientGender}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <div className={`w-2 h-2 rounded-full shrink-0 ${riskDot}`} />
              <span className="text-[10px] text-slate-500 truncate">{maskedAddress}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl mx-4 p-4 shadow-sm border border-slate-100 mb-3">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">选择核验方式</p>
        <div className="space-y-2">
          {VERIFY_METHODS.map(({ id, label, sublabel, icon: Icon, prominent }) => (
            <button
              key={id}
              onClick={() => {
                setSelectedMethod(id);
                if (id === 'qr') handleQrScan();
              }}
              className={`w-full flex items-center gap-3 p-3 rounded-xl border transition-all text-left ${selectedMethod === id ? prominent ? 'border-emerald-300 bg-emerald-50 ring-2 ring-emerald-200' : 'border-emerald-200 bg-emerald-50 ring-1 ring-emerald-100' : 'border-slate-100 bg-slate-50'}`}
            >
              <div className={`rounded-xl flex items-center justify-center shrink-0 ${prominent ? 'w-11 h-11' : 'w-9 h-9'} ${selectedMethod === id ? 'bg-emerald-600' : 'bg-slate-200'}`}>
                <Icon className={`${prominent ? 'w-5 h-5' : 'w-4 h-4'} ${selectedMethod === id ? 'text-white' : 'text-slate-500'}`} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className={`text-xs font-bold ${selectedMethod === id ? 'text-emerald-700' : 'text-slate-700'}`}>{label}</p>
                  {prominent && <span className="text-[9px] font-bold bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full">推荐</span>}
                </div>
                <p className="text-[10px] text-slate-400">{sublabel}</p>
              </div>
              {id === 'qr' && qrScanning ? (
                <div className="w-4 h-4 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin shrink-0" />
              ) : (
                <ChevronRight className={`w-4 h-4 shrink-0 ${selectedMethod === id ? 'text-emerald-500' : 'text-slate-300'}`} />
              )}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {selectedMethod === 'family' && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="bg-white rounded-2xl mx-4 p-4 shadow-sm border border-emerald-100 mb-3">
              <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-3">家属确认信息</p>
              <div className="mb-3">
                <label className="block text-[10px] font-bold text-slate-500 mb-1.5">确认人姓名 *</label>
                <input
                  type="text"
                  value={confirmerName}
                  onChange={(e) => setConfirmerName(e.target.value)}
                  placeholder="请输入家属姓名"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300 focus:border-emerald-300 bg-slate-50"
                />
              </div>

              <div className="mb-3">
                <label className="block text-[10px] font-bold text-slate-500 mb-1.5">与客户关系 *</label>
                <div className="relative">
                  <button
                    onClick={() => setShowRelationPicker((value) => !value)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-left flex items-center justify-between bg-slate-50 focus:outline-none"
                  >
                    <span className="text-slate-700 font-medium">{relation}</span>
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  </button>
                  <AnimatePresence>
                    {showRelationPicker && (
                      <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        className="absolute top-full mt-1 left-0 right-0 bg-white border border-slate-200 rounded-xl shadow-lg z-10 overflow-hidden"
                      >
                        {RELATION_OPTIONS.map((option) => (
                          <button
                            key={option}
                            onClick={() => {
                              setRelation(option);
                              setShowRelationPicker(false);
                            }}
                            className="w-full text-left px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
                          >
                            {option}
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1.5">备注</label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="可记录确认经过、特殊情况等"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300 focus:border-emerald-300 bg-slate-50 resize-none"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mx-4 mt-4 grid grid-cols-2 gap-2">
        <button
          onClick={handleSkip}
          className="py-3 bg-white border border-slate-200 text-slate-700 rounded-2xl font-bold text-sm"
        >
          紧急跳过
        </button>
        <button
          onClick={handleProceed}
          disabled={!canProceed}
          className="py-3 bg-emerald-600 disabled:bg-slate-300 text-white rounded-2xl font-bold text-sm"
        >
          进入服务
        </button>
      </div>

      <div className={`fixed bottom-8 left-1/2 -translate-x-1/2 bg-slate-900/90 text-white text-xs font-bold px-4 py-2.5 rounded-full z-50 shadow-lg whitespace-nowrap pointer-events-none transition-all duration-300 ${toast.visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}>
        {toast.message}
      </div>
    </div>
  );
};

export default P05_ClientVerify;
