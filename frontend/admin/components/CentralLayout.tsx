import React from 'react';
import {
  Globe, BarChart2, Activity, Settings, LogOut,
  Building2,
} from 'lucide-react';

export type CentralPage =
  | 'central-overview'
  | 'central-kpi'
  | 'central-operational'
  | 'central-cities'
  | 'central-settings';

interface CentralLayoutProps {
  currentPage: CentralPage;
  onNavigate: (page: CentralPage) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { key: CentralPage; label: string; icon: React.FC<{ className?: string }> }[] = [
  // [PILOT-HIDDEN] 试点隐藏：项目总览仍依赖模拟跨城市聚合
  { key: 'central-kpi',          label: '跨城市 KPI',   icon: BarChart2 },
  // [PILOT-HIDDEN] 试点隐藏：运营摘要仍依赖模拟跨城市聚合
  // [PILOT-HIDDEN] 试点隐藏：城市项目管理仍依赖模拟跨城市聚合
  { key: 'central-settings',     label: '系统设置',     icon: Settings },
];

const CentralLayout: React.FC<CentralLayoutProps> = ({
  currentPage, onNavigate, onLogout, children
}) => {
  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <aside className="w-56 bg-gray-900 flex flex-col shrink-0">
        <div className="px-5 py-5 border-b border-gray-700">
          <p className="text-white font-black text-base">HGI · 总部控制台</p>
          <p className="text-gray-400 text-[10px] mt-0.5">跨城市运营中心</p>
        </div>
        <nav className="flex-1 py-4 px-3 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map(item => {
            const Icon = item.icon;
            const active = currentPage === item.key;
            return (
              <button
                key={item.key}
                onClick={() => onNavigate(item.key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-400 hover:text-white hover:bg-gray-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>
        <div className="p-3 border-t border-gray-700">
          <button
            onClick={onLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 text-sm transition-colors"
          >
            <LogOut className="w-4 h-4" />
            退出登录
          </button>
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
};

export default CentralLayout;
export type { CentralLayoutProps };
