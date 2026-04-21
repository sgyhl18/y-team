
import React from 'react';
import { PageId, NavTab } from '../types';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { 
  Home, 
  Users, 
  MessageSquare, 
  ClipboardList, 
  TrendingUp,
  User, 
  ChevronLeft, 
  Battery, 
  Wifi, 
  Signal 
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface PhoneFrameProps {
  currentPage: PageId;
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onBack?: () => void;
  onAvatarClick?: () => void;
  children: React.ReactNode;
}

const PhoneFrame: React.FC<PhoneFrameProps> = ({
  currentPage,
  activeTab,
  onTabChange,
  onBack,
  onAvatarClick,
  children
}) => {
  const isSubPage = [
    PageId.TASK_CENTER,
    PageId.TASK_DETAIL,
    PageId.TASK_RED_PROCESS,
    PageId.TASK_YELLOW_PROCESS,
    PageId.RESIDENT_PROFILE,
    PageId.RESIDENT_TRENDS,
    PageId.RESIDENT_COSTS,
    PageId.RESIDENT_MEDS,
    PageId.CHAT_WINDOW,
    PageId.SETTLEMENT_DETAIL,
    PageId.TASK_TRACKING,
    PageId.BATCH_BLUE,
    PageId.LAB_REPORTS,
    PageId.FOLLOWUP_CREATE,
    PageId.REFERRAL_CREATE,
    PageId.RESIDENT_NOTIFY_PREVIEW,
    PageId.TEAM_PANEL,
    PageId.TEAM_CARD,
  ].includes(currentPage);

  const getPageTitle = () => {
    switch (currentPage) {
      case PageId.WORKBENCH: return '工作台';
      case PageId.TASK_CENTER: return '任务队列';
      case PageId.TASK_DETAIL: return '任务详情';
      case PageId.TASK_RED_PROCESS: return '红级处置';
      case PageId.TASK_YELLOW_PROCESS: return '黄级处置';
      case PageId.RESIDENT_LIST: return '居民队列';
      case PageId.RESIDENT_PROFILE: return '居民档案';
      case PageId.RESIDENT_TRENDS: return '指标趋势';
      case PageId.RESIDENT_COSTS: return '就医看板';
      case PageId.RESIDENT_MEDS: return '用药清单';
      case PageId.MESSAGE_LIST: return '消息中心';
      case PageId.CHAT_WINDOW: return '医患沟通';
      case PageId.TASK_TRACKING: return '任务追踪';
      case PageId.ME_HOME: return '个人中心';
      case PageId.PERFORMANCE_STATS: return '绩效统计';
      case PageId.SETTLEMENT_DETAIL: return '结算详情';
      case PageId.BATCH_BLUE: return '批量处理';
      case PageId.LAB_REPORTS: return '检验检查报告';
      case PageId.FOLLOWUP_CREATE: return '发起随访';
      case PageId.REFERRAL_CREATE: return '发起转诊 / 协同';
      case PageId.RESIDENT_NOTIFY_PREVIEW: return '居民端通知预览';
      case PageId.TEAM_PANEL: return '我的服务团队';
      case PageId.TEAM_CARD: return '团队名片';
      default: return '家医端';
    }
  };

  return (
    <div className="relative w-[390px] h-screen bg-white shadow-[0_0_40px_rgba(0,0,0,0.05)] border-x border-slate-200 overflow-hidden flex flex-col">
      {/* Status Bar */}
      <div className="h-11 bg-white flex justify-between px-6 items-end pb-1 shrink-0 z-50">
        <span className="text-sm font-semibold">9:41</span>
        <div className="flex gap-1.5 items-center">
          <Signal size={14} />
          <Wifi size={14} />
          <Battery size={18} className="rotate-0" />
        </div>
      </div>

      {/* Header */}
      <div className="h-12 bg-white flex items-center px-4 shrink-0 border-b border-slate-100 z-40">
        {isSubPage && (
          <button 
            onClick={onBack}
            className="p-2 -ml-2 hover:bg-slate-100 rounded-full transition-colors"
          >
            <ChevronLeft size={24} className="text-slate-800" />
          </button>
        )}
        <h2 className={`text-lg font-bold text-slate-900 ${isSubPage ? 'ml-2' : 'ml-2'}`}>
          {getPageTitle()}
        </h2>
        <div className="ml-auto">
          <DataLevelBadge level="real" />
        </div>
        {!isSubPage && (
          <div className="flex items-center gap-2">
            <button
              onClick={onAvatarClick}
              className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold active:scale-90 transition-transform"
            >
              张
            </button>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 bg-slate-50 overflow-y-auto relative custom-scrollbar">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentPage}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2 }}
            className="h-full"
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom Tab Bar */}
      {!isSubPage && (
        <div className="h-[72px] bg-white border-t border-slate-100 grid grid-cols-5 shrink-0 px-2 pb-2">
          {[
            { id: '工作台', icon: Home, label: '工作台' },
            { id: '队列', icon: Users, label: '队列' },
            { id: '消息', icon: MessageSquare, label: '消息' },
            { id: '绩效', icon: TrendingUp, label: '绩效' },
            { id: '我的', icon: User, label: '我的' },
          ].map((item) => {
            const isActive = activeTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id as NavTab)}
                className="flex flex-col items-center justify-center gap-1 group relative"
              >
                <div className={`p-1 rounded-xl transition-all duration-300 ${isActive ? 'text-blue-600 scale-110' : 'text-slate-400 group-hover:text-slate-600'}`}>
                  <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />
                </div>
                <span className={`text-[10px] font-bold transition-colors ${isActive ? 'text-blue-600' : 'text-slate-400'}`}>
                  {item.label}
                </span>
                {isActive && (
                  <motion.div 
                    layoutId="activeTab"
                    className="absolute bottom-0 w-1 h-1 bg-blue-600 rounded-full"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default PhoneFrame;
