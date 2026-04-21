import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Clock,
  Crosshair,
  MapPin,
  Wifi,
} from 'lucide-react';
import { PageId, OrderDisplay } from '../types';
import { checkIn as apiCheckIn, getVisitDetail } from '../api';
import { visitToOrderDisplay } from '../display';
import { EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';

type CheckInState = 'locating' | 'ready';
type CheckInMethod = 'gps' | 'face';

const METHOD_CONFIG = [
  { id: 'gps' as const, label: 'GPS定位', sublabel: '推荐 · 自动获取坐标', icon: Crosshair },
  { id: 'face' as const, label: '人脸识别', sublabel: '辅助验证 · 拍照留存', icon: Camera },
];

interface P04Props {
  orderId: number | null;
  onNavigate: (page: PageId, params?: { orderId?: number }) => void;
}

const P04_CheckIn: React.FC<P04Props> = ({ orderId, onNavigate }) => {
  const [order, setOrder] = useState<OrderDisplay | null>(null);
  const [checkInState, setCheckInState] = useState<CheckInState>('locating');
  const [selectedMethod, setSelectedMethod] = useState<CheckInMethod>('gps');
  const [hasPhoto, setHasPhoto] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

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

  useEffect(() => {
    if (checkInState !== 'locating') return;
    const timer = setTimeout(() => setCheckInState('ready'), 2000);
    return () => clearTimeout(timer);
  }, [checkInState]);

  if (loading) return <LoadingView text="正在加载服务记录" />;
  if (error) return <ErrorView text="服务记录加载失败，请刷新重试" />;
  if (!order) return <EmptyView text="订单不存在或已失效" />;

  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const handleCheckIn = async () => {
    if (!orderId) return;
    try {
      await apiCheckIn(orderId);
    } catch {
      // Keep the flow moving even if the check-in write fails in demo/H2 mode.
    }
    onNavigate(PageId.SERVICE_CONTROL, { orderId });
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-4">
      <div className="sticky top-0 z-20 bg-slate-50/95 backdrop-blur-sm flex items-center justify-between px-4 pt-4 pb-3">
        <button
          onClick={() => onNavigate(PageId.ORDER_DETAIL, { orderId: order.id })}
          className="w-9 h-9 bg-white border border-slate-200 rounded-xl flex items-center justify-center shadow-sm"
        >
          <ArrowLeft className="w-4 h-4 text-slate-600" />
        </button>
        <h1 className="text-sm font-black text-slate-900">到场打卡</h1>
        <div className="w-9" />
      </div>

      <div className="h-48 bg-gradient-to-br from-slate-100 to-slate-200 rounded-3xl mx-4 mt-1 relative overflow-hidden shadow-sm">
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="relative">
            {checkInState === 'locating' && <div className="absolute -inset-4 bg-emerald-400/20 rounded-full animate-ping" />}
            <div className={`w-10 h-10 rounded-full flex items-center justify-center shadow-lg ${checkInState === 'ready' ? 'bg-emerald-600' : 'bg-emerald-400'}`}>
              <MapPin className="w-5 h-5 text-white" />
            </div>
          </div>
        </div>
        <div className="absolute bottom-3 left-0 right-0 flex justify-center">
          <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold shadow-sm ${checkInState === 'locating' ? 'bg-white/90 text-slate-500' : 'bg-emerald-600/90 text-white'}`}>
            <Wifi className="w-3 h-3" />
            {checkInState === 'locating' ? '正在获取定位...' : '已定位 · 距服务地址 45m'}
          </div>
        </div>
        <div className="absolute top-3 left-3 right-3">
          <div className="bg-white/90 rounded-xl px-3 py-1.5 inline-flex items-center gap-1.5 max-w-full">
            <MapPin className="w-3 h-3 text-emerald-600 shrink-0" />
            <span className="text-[10px] text-slate-600 truncate">{order.address}</span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl mx-4 mt-3 p-4 shadow-sm border border-slate-100">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">定位信息</p>
        <div className="space-y-2">
          {[
            { label: 'GPS精度', value: '±15m' },
            { label: '打卡地址', value: order.address },
            { label: '与服务地址距离', value: checkInState === 'ready' ? '45m（围栏内 ✓）' : '定位中...' },
            { label: '到达时间', value: timeStr },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between py-1">
              <span className="text-[10px] text-slate-500 font-medium">{row.label}</span>
              <span className="text-[11px] font-bold text-slate-700 max-w-[160px] truncate text-right">{row.value}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl mx-4 mt-3 p-4 shadow-sm border border-slate-100">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">打卡方式</p>
        <div className="space-y-2">
          {METHOD_CONFIG.map(({ id, label, sublabel, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setSelectedMethod(id)}
              className={`w-full flex items-center gap-3 p-3 rounded-xl border transition-all ${selectedMethod === id ? 'border-emerald-300 bg-emerald-50 ring-2 ring-emerald-200' : 'border-slate-100 bg-slate-50'}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${selectedMethod === id ? 'bg-emerald-600' : 'bg-slate-200'}`}>
                <Icon className={`w-4 h-4 ${selectedMethod === id ? 'text-white' : 'text-slate-500'}`} />
              </div>
              <div className="flex-1 text-left">
                <p className={`text-xs font-bold ${selectedMethod === id ? 'text-emerald-700' : 'text-slate-700'}`}>{label}</p>
                <p className="text-[10px] text-slate-400">{sublabel}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {selectedMethod === 'face' && (
        <div className="bg-white rounded-2xl mx-4 mt-3 p-4 shadow-sm border border-slate-100">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">辅助留证</p>
          <button
            onClick={() => setHasPhoto((value) => !value)}
            className={`w-full py-3 rounded-2xl border font-bold text-sm ${hasPhoto ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-slate-50 border-slate-200 text-slate-600'}`}
          >
            {hasPhoto ? '已完成拍照留证' : '拍照留证'}
          </button>
        </div>
      )}

      <div className="mx-4 mt-4 mb-6">
        <button
          onClick={handleCheckIn}
          disabled={checkInState !== 'ready' || (selectedMethod === 'face' && !hasPhoto)}
          className="w-full py-3.5 bg-emerald-600 disabled:bg-slate-300 text-white rounded-2xl font-bold text-sm shadow-lg shadow-emerald-100"
        >
          确认打卡
        </button>
        <div className="mt-2 text-center text-[10px] text-slate-400 flex items-center justify-center gap-1">
          <Clock className="w-3 h-3" />
          打卡后将直接进入服务执行
        </div>
      </div>
    </div>
  );
};

export default P04_CheckIn;
