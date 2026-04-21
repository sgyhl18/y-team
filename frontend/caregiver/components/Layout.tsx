import React from 'react';
import { CalendarDays, History, LogOut } from 'lucide-react';
import { CaregiverPage } from '../App';

interface LayoutProps {
  children: React.ReactNode;
  currentPage: CaregiverPage;
  caregiverName: string;
  onNavigate: (page: CaregiverPage) => void;
  onLogout: () => void;
}

const Layout: React.FC<LayoutProps> = ({ children, currentPage, caregiverName, onNavigate, onLogout }) => {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      {/* Top header */}
      <header className="bg-white border-b border-gray-100 px-4 py-3 flex items-center justify-between sticky top-0 z-10">
        <div>
          <p className="text-sm font-black text-gray-900">照护师服务端</p>
          <p className="text-[10px] text-gray-400">{caregiverName || '照护师'}</p>
        </div>
        <button
          onClick={onLogout}
          className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-red-500 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          退出
        </button>
      </header>

      {/* Content */}
      <main className="flex-1 overflow-y-auto pb-20">
        {children}
      </main>

      {/* Bottom nav */}
      <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-gray-100 flex">
        {[
          { page: 'today' as CaregiverPage, label: '今日服务', icon: CalendarDays },
          { page: 'history' as CaregiverPage, label: '历史记录', icon: History },
        ].map(item => {
          const Icon = item.icon;
          const active = currentPage === item.page;
          return (
            <button
              key={item.page}
              onClick={() => onNavigate(item.page)}
              className={`flex-1 flex flex-col items-center py-3 gap-1 transition-colors ${
                active ? 'text-green-600' : 'text-gray-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className={`text-[10px] font-bold ${active ? 'text-green-600' : 'text-gray-400'}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export default Layout;
