import React, { useState } from 'react';
import { PageId } from '../types';
import {
  ShieldCheck,
  TrendingUp,
  BookOpen,
  Bell,
  Settings,
  HelpCircle,
  ChevronRight,
  LogOut,
  Star,
  Clock,
  Zap,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { getCaregiverMe, updateCaregiverAvailability, type CaregiverMeResponse } from '../api';

interface P14Props {
  onNavigate: (page: PageId, params?: any) => void;
}

interface MenuItem {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  subtitle: string | null;
  page?: PageId;
  badge?: string;
}

const P14_MeHome: React.FC<P14Props> = ({ onNavigate }) => {
  const [isOnline, setIsOnline] = useState(true);
  const [showPauseForm, setShowPauseForm] = useState(false);
  const [pausedUntil, setPausedUntil] = useState('');
  const [meData, setMeData] = React.useState<CaregiverMeResponse | null>(null);

  React.useEffect(() => {
    getCaregiverMe()
      .then(setMeData)
      .catch(() => {
        console.warn('[HYBRID fallback] P14 MeHome using hardcoded values');
      });
  }, []);

  const caregiverName = meData?.profile.name ?? '陈慧敏';
  const institution = meData?.profile.institution ?? 'XX照护服务机构';
  const certLevel = meData?.profile.certLevel ?? '国家认证照护师三级';
  const tags = meData?.profile.tags ?? ['长护险照护师', '居家照护'];
  const monthlyIncome = meData?.summaryKpi.monthlyIncome ?? 2450;
  const completedOrders = meData?.summaryKpi.completedOrders ?? 18;
  const onTimeRate = meData?.summaryKpi.onTimeRate ?? 94;
  const qcScore = meData?.summaryKpi.qcScore ?? 96;
  const availabilityStatus = meData?.availabilityStatus ?? (isOnline ? 'AVAILABLE' : 'PAUSED');

  const handlePause = async () => {
    const next = await updateCaregiverAvailability({
      status: 'PAUSED',
      pausedUntil: pausedUntil || undefined,
    });
    setMeData(prev => prev ? { ...prev, availabilityStatus: next.availabilityStatus, pausedUntil: next.pausedUntil } : prev);
    setIsOnline(false);
    setShowPauseForm(false);
    setPausedUntil('');
  };

  const handleResume = async () => {
    const next = await updateCaregiverAvailability({ status: 'AVAILABLE' });
    setMeData(prev => prev ? { ...prev, availabilityStatus: next.availabilityStatus, pausedUntil: next.pausedUntil } : prev);
    setIsOnline(true);
  };

  const menuItems: MenuItem[] = [
    {
      icon: <ShieldCheck className="w-5 h-5 text-emerald-600" />,
      iconBg: 'bg-emerald-50',
      label: '资质证书',
      subtitle: `${certLevel}·已认证`,
      page: PageId.CERT_CENTER,
    },
    {
      icon: <TrendingUp className="w-5 h-5 text-blue-600" />,
      iconBg: 'bg-blue-50',
      label: '收入与绩效',
      subtitle: `本月预估¥${monthlyIncome.toLocaleString()}`,
      page: PageId.PERFORMANCE,
    },
    {
      icon: <BookOpen className="w-5 h-5 text-purple-600" />,
      iconBg: 'bg-purple-50',
      label: '培训与考试',
      subtitle: '2门必修课待完成',
      badge: '2',
    },
    {
      icon: <Bell className="w-5 h-5 text-amber-500" />,
      iconBg: 'bg-amber-50',
      label: '消息通知',
      subtitle: '3条未读',
      badge: '3',
    },
    {
      icon: <Settings className="w-5 h-5 text-slate-500" />,
      iconBg: 'bg-slate-100',
      label: '设置',
      subtitle: null,
    },
    {
      icon: <HelpCircle className="w-5 h-5 text-slate-500" />,
      iconBg: 'bg-slate-100',
      label: '帮助与客服',
      subtitle: null,
    },
  ];

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-8">
      {/* Personal Card */}
      <div className="shrink-0 bg-white rounded-b-[3rem] shadow-sm pb-6 pt-12 px-5">
        <div className="flex items-start gap-4">
          {/* Avatar */}
          <div className="w-20 h-20 rounded-3xl bg-emerald-600 flex items-center justify-center text-white text-3xl font-black shadow-lg shadow-emerald-100 shrink-0">
            {caregiverName.charAt(0)}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0 pt-1">
            <h1 className="text-xl font-black text-slate-900">{`${caregiverName} 照护师`}</h1>
            <p className="text-[11px] text-slate-400 mt-0.5">{`${institution}｜${certLevel}`}</p>
            <div className="flex items-center gap-1.5 mt-2 flex-wrap">
              {tags.map(tag => (
                <span
                  key={tag}
                  className="bg-emerald-50 text-emerald-600 text-[10px] font-bold px-2.5 py-1 rounded-full border border-emerald-100"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Online Status Toggle */}
        <div className="mt-5 flex items-center justify-between bg-slate-50 rounded-2xl px-4 py-3 border border-slate-100">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`} />
            <span className={`text-sm font-bold ${availabilityStatus === 'AVAILABLE' ? 'text-emerald-600' : 'text-slate-400'}`}>
              {availabilityStatus === 'AVAILABLE' ? '正常接单' : '暂停接单'}
            </span>
          </div>
          {availabilityStatus === 'AVAILABLE' ? (
            <button
              onClick={() => setShowPauseForm(true)}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-500/20 text-red-500"
            >
              暂停接单
            </button>
          ) : (
            <button
              onClick={handleResume}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/20 text-emerald-600"
            >
              恢复接单
            </button>
          )}
        </div>
        {showPauseForm && (
          <div className="mt-3 rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3">
            <p className="text-[10px] text-slate-500 mb-2">恢复时间可选，留空表示无限期暂停</p>
            <input
              type="datetime-local"
              value={pausedUntil}
              onChange={(e) => setPausedUntil(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
            />
            <div className="mt-3 flex gap-2">
              <button onClick={handlePause} className="flex-1 rounded-xl bg-red-500 py-2 text-xs font-bold text-white">
                确认暂停
              </button>
              <button onClick={() => { setShowPauseForm(false); setPausedUntil(''); }} className="flex-1 rounded-xl bg-white py-2 text-xs font-bold text-slate-500 border border-slate-200">
                取消
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Performance Card */}
      <motion.button
        onClick={() => onNavigate(PageId.PERFORMANCE)}
        whileTap={{ scale: 0.98 }}
        className="mx-4 mt-4 bg-slate-900 rounded-3xl p-5 shadow-xl text-left"
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="text-slate-400 text-xs font-medium">本月预估收益</p>
            <p className="text-white font-black text-3xl mt-1">{`¥${monthlyIncome.toLocaleString()}`}</p>
          </div>
          <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center">
            <TrendingUp className="w-5 h-5 text-white" />
          </div>
        </div>

        <div className="flex gap-4 mt-5">
          {[
            { icon: <Zap className="w-3.5 h-3.5 text-amber-400" />, label: '完成单数', value: String(completedOrders) },
            { icon: <Clock className="w-3.5 h-3.5 text-blue-400" />, label: '准时率', value: `${onTimeRate}%` },
            { icon: <Star className="w-3.5 h-3.5 text-emerald-400" />, label: '质控得分', value: String(qcScore) },
          ].map(stat => (
            <div key={stat.label} className="flex-1">
              <div className="flex items-center gap-1 mb-1">
                {stat.icon}
                <span className="text-slate-400 text-[10px] font-medium">{stat.label}</span>
              </div>
              <p className="text-white font-black text-lg">{stat.value}</p>
            </div>
          ))}
        </div>
      </motion.button>

      {/* Menu List */}
      <div className="mx-4 mt-4 bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {menuItems.map((item, index) => (
          <React.Fragment key={item.label}>
            {index > 0 && <div className="h-px bg-slate-50 mx-4" />}
            <button
              onClick={() => item.page && onNavigate(item.page)}
              className="w-full flex items-center gap-3 px-4 py-3.5 active:bg-slate-50 transition-colors text-left"
            >
              {/* Icon */}
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${item.iconBg} shrink-0`}>
                {item.icon}
              </div>

              {/* Label */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-800">{item.label}</p>
                {item.subtitle && (
                  <p className="text-[11px] text-slate-400 mt-0.5">{item.subtitle}</p>
                )}
              </div>

              {/* Badge or Chevron */}
              {item.badge ? (
                <div className="flex items-center gap-2">
                  <span className="bg-red-500 text-white text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center">
                    {item.badge}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-300" />
                </div>
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-300" />
              )}
            </button>
          </React.Fragment>
        ))}
      </div>

      {/* Logout */}
      <div className="mx-4 mt-4">
        <button
          onClick={() => {
            localStorage.removeItem('hgi_access_token');
            localStorage.removeItem('hgi_access_token_persona');
            window.location.reload();
          }}
          className="w-full py-3.5 bg-white border border-red-200 text-red-500 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
        >
          <LogOut className="w-4 h-4" />
          退出登录
        </button>
      </div>

      {/* Version */}
      <p className="text-center text-[10px] text-slate-300 font-medium mt-4">
        GRYBY HGI 照护师端 v2.4.1
      </p>
    </div>
  );
};

export default P14_MeHome;
