
import React from 'react';
import { Resident, PageId } from '../types';
import { ChevronLeft, ChevronRight, UserCircle, Users } from 'lucide-react';

interface ResidentInfoBarProps {
  resident: Resident | null;
  onNavigate: (page: PageId, params?: any) => void;
  onBack?: () => void;
  onSwitchResident?: () => void;
}

const ResidentInfoBar: React.FC<ResidentInfoBarProps> = ({ 
  resident, 
  onNavigate, 
  onBack,
  onSwitchResident 
}) => {
  if (!resident) return null;

  return (
    <div className="bg-white border-b border-slate-100 px-4 py-2.5 flex items-center gap-3 shrink-0 z-30 shadow-sm">
      {onBack && (
        <button onClick={onBack} className="p-1 -ml-1 text-slate-400 hover:text-slate-600">
          <ChevronLeft size={20} />
        </button>
      )}
      
      <div 
        className="flex-1 flex items-center gap-2 overflow-hidden cursor-pointer"
        onClick={() => onNavigate(PageId.RESIDENT_PROFILE, { residentId: resident.id })}
      >
        <div className="relative shrink-0">
          <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
            <UserCircle size={24} />
          </div>
          <div className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${
            resident.riskLevel === '红' ? 'bg-red-500' : 
            resident.riskLevel === '黄' ? 'bg-amber-500' : 'bg-blue-500'
          }`} />
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-slate-900 truncate">{resident.name}</span>
            <span className="text-[10px] text-slate-400 shrink-0">{resident.gender} {resident.age}岁</span>
          </div>
          <div className="flex items-center gap-1 mt-0.5">
            {resident.tags.slice(0, 2).map(tag => (
              <span key={tag} className="px-1 py-0 bg-slate-100 text-slate-500 text-[8px] rounded font-medium">
                {tag}
              </span>
            ))}
            {(resident.careGapOverdueCount ?? 0) > 0 && (
              <span className="px-1 py-0 bg-red-50 text-red-600 text-[8px] rounded font-bold">
                🔴 随访逾期 {resident.careGapOverdueCount}
              </span>
            )}
            {(resident.ltcHardTriggerCount ?? 0) > 0 && (
              <span className="px-1 py-0 bg-amber-50 text-amber-700 text-[8px] rounded font-bold">
                ⚠️ 高护理风险 {resident.ltcHardTriggerCount}
              </span>
            )}
            <span className="text-[9px] text-blue-600 font-bold ml-auto shrink-0">
              {resident.latestMetrics.bp || resident.latestMetrics.bg || '无指标'}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          onClick={(e) => { e.stopPropagation(); onSwitchResident ? onSwitchResident() : onNavigate(PageId.RESIDENT_LIST); }}
          className="p-1.5 bg-slate-50 text-slate-500 rounded-lg hover:bg-slate-100"
          title="切换居民"
        >
          <Users size={16} />
        </button>
        <button 
          onClick={() => onNavigate(PageId.RESIDENT_PROFILE, { residentId: resident.id })}
          className="p-1.5 bg-slate-50 text-slate-500 rounded-lg hover:bg-slate-100"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
};

export default ResidentInfoBar;
