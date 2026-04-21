import React from 'react';
import { Home, Activity, ShieldCheck, FileClock, User } from 'lucide-react';
import { MainTab } from '../types';

interface TabBarProps {
  activeTab: MainTab;
  onTabChange: (tab: MainTab) => void;
}

const TabBar: React.FC<TabBarProps> = ({ activeTab, onTabChange }) => {
  const getTabClass = (tab: MainTab) => 
    `flex flex-col items-center gap-1 w-14 transition-colors ${activeTab === tab ? 'text-blue-600' : 'text-gray-400'}`;
  
  const getIconClass = (tab: MainTab) =>
    `w-6 h-6 ${activeTab === tab ? 'stroke-[2.5px]' : 'stroke-2'}`;

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 pb-safe pt-2 px-2 h-[80px] shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] z-40 max-w-md mx-auto">
      <div className="flex justify-between items-center h-full pb-4">
        
        <button onClick={() => onTabChange('overview')} className={getTabClass('overview')}>
          <Home className={getIconClass('overview')} />
          <span className="text-[10px] font-bold">首页</span>
        </button>

        <button onClick={() => onTabChange('health')} className={getTabClass('health')}>
          <Activity className={getIconClass('health')} />
          <span className="text-[10px] font-bold">健康</span>
        </button>

        <button onClick={() => onTabChange('guarantee')} className={getTabClass('guarantee')}>
          <ShieldCheck className={getIconClass('guarantee')} />
          <span className="text-[10px] font-bold">保障</span>
        </button>

        <button onClick={() => onTabChange('archive')} className={getTabClass('archive')}>
          <FileClock className={getIconClass('archive')} />
          <span className="text-[10px] font-bold">档案</span>
        </button>

        <button onClick={() => onTabChange('mine')} className={getTabClass('mine')}>
          <User className={getIconClass('mine')} />
          <span className="text-[10px] font-bold">我的</span>
        </button>

      </div>
    </div>
  );
};

export default TabBar;
