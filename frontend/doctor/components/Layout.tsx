import React from 'react';
import { Stethoscope, ClipboardList, BookOpen, LogOut, ChevronRight } from 'lucide-react';
import { DoctorPage } from '../App';

interface LayoutProps {
  children: React.ReactNode;
  currentPage: DoctorPage;
  doctorName: string;
  onNavigate: (page: DoctorPage) => void;
  onLogout: () => void;
}

const NAV_ITEMS: { page: DoctorPage; label: string; icon: React.FC<any> }[] = [
  { page: 'tasks', label: '随访任务', icon: ClipboardList },
];

const Layout: React.FC<LayoutProps> = ({ children, currentPage, doctorName, onNavigate, onLogout }) => {
  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <aside className="w-56 bg-white border-r border-gray-200 flex flex-col shrink-0">
        {/* Logo */}
        <div className="px-5 py-5 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <Stethoscope className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-sm font-black text-gray-900">家庭医生</p>
              <p className="text-[10px] text-gray-400">工作站</p>
            </div>
          </div>
        </div>

        {/* Doctor info */}
        <div className="px-4 py-3 mx-3 my-3 bg-blue-50 rounded-xl">
          <p className="text-xs font-bold text-blue-800">{doctorName || '家庭医生'}</p>
          <p className="text-[10px] text-blue-500 mt-0.5">全科医学科</p>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 space-y-1">
          {NAV_ITEMS.map(item => {
            const Icon = item.icon;
            const active = currentPage === item.page;
            return (
              <button
                key={item.page}
                onClick={() => onNavigate(item.page)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold transition-all ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="p-3 border-t border-gray-100">
          <button
            onClick={onLogout}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-500 hover:text-red-500 hover:bg-red-50 rounded-xl transition-colors"
          >
            <LogOut className="w-4 h-4" />
            退出登录
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
};

export default Layout;
