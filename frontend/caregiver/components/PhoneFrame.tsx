
import React from 'react';
import { PageId, NavTab } from '../types';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import {
  Home,
  ClipboardList,
  Activity,
  Users,
  User,
  ChevronLeft,
  Battery,
  Wifi,
  Signal,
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
  children,
}) => {
  const isSubPage = [
    PageId.ORDER_DETAIL,
    PageId.CHECK_IN,
    PageId.CLIENT_VERIFY,
    PageId.TRANSFER_REQUEST,
    PageId.SERVICE_CONTROL,
    PageId.SERVICE_ITEM_LIFE,
    PageId.SERVICE_ITEM_CLINICAL,
    PageId.SERVICE_ITEM_BP,
    PageId.SERVICE_ITEM_REHAB,
    PageId.CHECK_OUT,
    PageId.ORDER_COMPLETE,
    PageId.INCIDENT_REPORT,
    PageId.ADD_SERVICE,
    PageId.CLIENT_PROFILE,
    PageId.PERFORMANCE,
    PageId.CERT_CENTER,
  ].includes(currentPage);

  const getPageTitle = (): string => {
    switch (currentPage) {
      case PageId.TODAY:             return '今日服务';
      case PageId.ORDER_LIST:        return '订单管理';
      case PageId.SERVICE:           return '服务中';
      case PageId.CLIENT_LIST:       return '我的客户';
      case PageId.ME_HOME:           return '个人中心';
      case PageId.ORDER_DETAIL:      return '订单详情';
      case PageId.CHECK_IN:          return '到场打卡';
      case PageId.CLIENT_VERIFY:     return '身份核验';
      case PageId.TRANSFER_REQUEST:  return '申请转派';
      case PageId.SERVICE_CONTROL:   return '服务执行';
      case PageId.SERVICE_ITEM_LIFE: return '生活照护';
      case PageId.SERVICE_ITEM_CLINICAL: return '临床护理';
      case PageId.SERVICE_ITEM_BP: return '指标监测';
      case PageId.SERVICE_ITEM_REHAB: return '康复训练';
      case PageId.CHECK_OUT:         return '离场签收';
      case PageId.ORDER_COMPLETE:    return '服务完成';
      case PageId.INCIDENT_REPORT:   return '异常上报';
      case PageId.ADD_SERVICE:       return '加单申请';
      case PageId.CLIENT_PROFILE:    return '客户档案';
      case PageId.PERFORMANCE:       return '收入与绩效';
      case PageId.CERT_CENTER:       return '资质证书';
      default:                       return '照护师';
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
          <Battery size={18} />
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
        <h2 className="text-lg font-bold text-slate-900 ml-2">
          {getPageTitle()}
        </h2>
        <div className="ml-auto">
          <DataLevelBadge level="real" />
        </div>
        {!isSubPage && (
          <div className="flex items-center gap-2">
            <button
              onClick={onAvatarClick}
              className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white text-xs font-bold active:scale-90 transition-transform"
            >
              陈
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
            { id: '今日' as NavTab, icon: Home,          label: '今日' },
            { id: '订单' as NavTab, icon: ClipboardList, label: '订单' },
            { id: '服务' as NavTab, icon: Activity,      label: '服务' },
            { id: '客户' as NavTab, icon: Users,         label: '客户' },
            { id: '我的' as NavTab, icon: User,          label: '我的' },
          ].map((item) => {
            const isActive = activeTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className="flex flex-col items-center justify-center gap-1 group relative"
              >
                <div
                  className={`p-1 rounded-xl transition-all duration-300 ${
                    isActive
                      ? 'text-emerald-600 scale-110'
                      : 'text-slate-400 group-hover:text-slate-600'
                  }`}
                >
                  <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />
                </div>
                <span
                  className={`text-[10px] font-bold transition-colors ${
                    isActive ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                >
                  {item.label}
                </span>
                {isActive && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute bottom-0 w-1 h-1 bg-emerald-600 rounded-full"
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
