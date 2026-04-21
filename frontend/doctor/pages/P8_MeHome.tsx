
import React from 'react';
import { PageId } from '../types';
import { getDoctorMe, type DoctorMeProfile } from '../api';
// PageId.TEAM_PANEL used below
import {
  Shield,
  Bell,
  HelpCircle,
  LogOut,
  ChevronRight,
  QrCode,
  Award,
  Wallet,
  Users
} from 'lucide-react';
import { LoadingView, ErrorView } from '../../shared/StateViews';

interface MeHomeProps {
  onNavigate: (page: PageId, params?: any) => void;
}

const MeHome: React.FC<MeHomeProps> = ({ onNavigate }) => {
  const [profile, setProfile] = React.useState<DoctorMeProfile | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(false);

  React.useEffect(() => {
    setLoading(true);
    setError(false);
    getDoctorMe()
      .then(setProfile)
      .catch(() => {
        setProfile(null);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <LoadingView text="正在加载医生主页" />;
  }

  if (error || !profile) {
    return <ErrorView text="医生主页加载失败，请刷新重试" />;
  }

  const doctorName = profile.name;
  const doctorTitle = profile.title;
  const institution = profile.institution;
  const department = profile.department;
  const monthlyIncome = profile.monthlyIncome;
  const incomeGrowth = profile.incomeGrowth;
  const closureRate = profile.closureRate;
  const timelyRate = profile.timelyRate;
  const qcPassRate = profile.qcPassRate;
  const teamSize = profile.teamSize;
  const teamOnlineToday = profile.teamOnlineToday;

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-20">
      {/* 个人信息卡片 */}
      <div className="bg-white p-6 pb-8 rounded-b-[3rem] shadow-sm mb-6">
        <div className="flex items-center gap-4 mb-8">
          <div className="relative">
            <div className="w-20 h-20 rounded-3xl bg-blue-600 flex items-center justify-center text-white text-3xl font-black shadow-lg shadow-blue-100">
              {doctorName[0] ?? '医'}
            </div>
            <div className="absolute -bottom-1 -right-1 w-7 h-7 bg-emerald-500 border-4 border-white rounded-full flex items-center justify-center">
              <Award size={14} className="text-white" />
            </div>
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-900 mb-1">{doctorName} 医生</h2>
            <div className="text-xs text-slate-400 font-medium">{institution}｜{department}</div>
            <div className="mt-2 flex gap-2">
              <span className="px-2 py-0.5 bg-blue-50 text-blue-600 text-[9px] font-bold rounded">{doctorTitle ?? '主治医师'}</span>
              <span className="px-2 py-0.5 bg-emerald-50 text-emerald-600 text-[9px] font-bold rounded">团队长</span>
            </div>
          </div>
        </div>
        
        {/* 效能概览卡片 */}
        <div 
          onClick={() => onNavigate(PageId.PERFORMANCE_STATS)}
          className="bg-slate-900 rounded-3xl p-5 shadow-xl shadow-slate-200 cursor-pointer active:scale-[0.98] transition-transform"
        >
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2 text-slate-400">
              <Wallet size={16} />
              <span className="text-[10px] font-bold uppercase tracking-widest">本月预估收益</span>
            </div>
            <ChevronRight size={16} className="text-slate-600" />
          </div>
          <div className="flex items-end gap-2 mb-4">
            <span className="text-3xl font-black text-white">¥ {monthlyIncome.toFixed(2)}</span>
            <span className="text-[10px] text-emerald-400 font-bold mb-1.5">{incomeGrowth} 同比</span>
          </div>
          <div className="grid grid-cols-3 gap-2 pt-4 border-t border-white/10">
            <div className="text-center">
              <div className="text-[9px] text-slate-500 font-bold mb-1">闭环率</div>
              <div className="text-xs font-black text-white">{closureRate}%</div>
            </div>
            <div className="text-center border-x border-white/10">
              <div className="text-[9px] text-slate-500 font-bold mb-1">及时率</div>
              <div className="text-xs font-black text-white">{timelyRate}%</div>
            </div>
            <div className="text-center">
              <div className="text-[9px] text-slate-500 font-bold mb-1">质控通过</div>
              <div className="text-xs font-black text-white">{qcPassRate}%</div>
            </div>
          </div>
        </div>
      </div>

      {/* 菜单列表 */}
      <div className="px-4 space-y-3">
        {/* 服务团队入口 - 高亮展示 */}
        <div
          onClick={() => onNavigate(PageId.TEAM_PANEL)}
          className="bg-blue-600 p-4 rounded-2xl shadow-lg shadow-blue-100 flex items-center justify-between active:scale-[0.98] transition-transform cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/20 text-white rounded-xl flex items-center justify-center">
              <Users size={20} />
            </div>
            <div>
              <span className="text-sm font-bold text-white block">我的服务团队</span>
              <span className="text-[9px] text-blue-200">{teamSize}名成员 · 今日{teamOnlineToday}名在线</span>
            </div>
          </div>
          <ChevronRight size={18} className="text-white/70" />
        </div>

        {[
          { icon: QrCode, label: '团队名片', sub: '发给患者介绍签约团队', color: 'text-blue-600', bg: 'bg-blue-50', page: PageId.TEAM_CARD },
          { icon: Shield, label: '执业资质认证', sub: null, color: 'text-emerald-600', bg: 'bg-emerald-50', page: null },
          { icon: Bell, label: '消息通知设置', sub: null, color: 'text-purple-600', bg: 'bg-purple-50', page: null },
          { icon: HelpCircle, label: '帮助与反馈', sub: null, color: 'text-amber-600', bg: 'bg-amber-50', page: null },
        ].map((item) => (
          <div key={item.label} onClick={() => item.page && onNavigate(item.page)} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between active:scale-[0.98] transition-transform cursor-pointer">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 ${item.bg} ${item.color} rounded-xl flex items-center justify-center`}>
                <item.icon size={20} />
              </div>
              <div>
                <span className="text-sm font-bold text-slate-800 block">{item.label}</span>
                {item.sub && <span className="text-[9px] text-slate-400">{item.sub}</span>}
              </div>
            </div>
            <ChevronRight size={18} className="text-slate-300" />
          </div>
        ))}
        
        <div className="pt-4">
          <button
            onClick={() => {
              localStorage.removeItem('hgi_access_token');
              localStorage.removeItem('hgi_access_token_persona');
              window.location.reload();
            }}
            className="w-full bg-white p-4 rounded-2xl border border-red-100 shadow-sm flex items-center justify-center gap-2 text-red-500 font-bold text-sm active:scale-[0.98] transition-transform"
          >
            <LogOut size={18} />
            退出登录
          </button>
        </div>
      </div>
    </div>
  );
};

export default MeHome;
