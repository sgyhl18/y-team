import React, { useState, useEffect } from 'react';
import { Clock, CheckCircle, MapPin, ChevronRight, RefreshCw, CalendarDays } from 'lucide-react';
import { getTodayVisits, getWeekVisits, VisitRecord } from '../api';

interface VisitListPageProps {
  mode: 'today' | 'week';
  onViewDetail: (id: number) => void;
}

const STATUS_CONFIG: Record<string, { label: string; dot: string; text: string }> = {
  scheduled:         { label: '待上门', dot: 'bg-amber-400', text: 'text-amber-700' },
  checked_in:        { label: '已签到', dot: 'bg-blue-400',  text: 'text-blue-700' },
  completed:         { label: '已完成', dot: 'bg-green-400', text: 'text-green-700' },
  patient_confirmed: { label: '已确认', dot: 'bg-emerald-500', text: 'text-emerald-700' },
};

const VisitListPage: React.FC<VisitListPageProps> = ({ mode, onViewDetail }) => {
  const [visits, setVisits] = useState<VisitRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadVisits = () => {
    setLoading(true);
    const fn = mode === 'today' ? getTodayVisits : getWeekVisits;
    fn()
      .then(setVisits)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadVisits(); }, [mode]);

  const todayStr = new Date().toISOString().split('T')[0];

  return (
    <div className="px-4 py-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-black text-gray-900">{mode === 'today' ? '今日服务' : '历史记录'}</h2>
          <p className="text-xs text-gray-400">
            {mode === 'today' ? `${todayStr} · ${visits.length} 位待服务` : '最近7天服务记录'}
          </p>
        </div>
        <button onClick={loadVisits} className="p-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">
          <RefreshCw className="w-4 h-4 text-gray-500" />
        </button>
      </div>

      {loading && [1, 2].map(i => (
        <div key={i} className="bg-white rounded-2xl border border-gray-100 h-24 animate-pulse" />
      ))}

      {!loading && visits.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-400">
          <CalendarDays className="w-12 h-12 opacity-30" />
          <p className="text-sm">{mode === 'today' ? '今日暂无上门服务安排' : '最近无服务记录'}</p>
        </div>
      )}

      <div className="space-y-3">
        {visits.map(visit => {
          const st = STATUS_CONFIG[visit.status] ?? STATUS_CONFIG.scheduled;
          return (
            <div
              key={visit.id}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden active:bg-gray-50 cursor-pointer"
              onClick={() => onViewDetail(visit.id)}
            >
              <div className="px-4 py-4 flex items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <div className={`w-2 h-2 rounded-full ${st.dot}`} />
                    <span className={`text-[10px] font-bold ${st.text}`}>{st.label}</span>
                    {mode === 'week' && visit.visitDate !== todayStr && (
                      <span className="text-[10px] text-gray-400">{visit.visitDate}</span>
                    )}
                  </div>
                  <p className="text-sm font-black text-gray-900">{visit.patientName ?? visit.patientKey}</p>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="flex items-center gap-1 text-xs text-gray-400">
                      <Clock className="w-3 h-3" /> {visit.scheduledTime ?? '--:--'}
                    </span>
                    {visit.ltcLevel && (
                      <span className="text-[10px] bg-purple-100 text-purple-700 font-bold px-2 py-0.5 rounded-full">
                        长护 {visit.ltcLevel}
                      </span>
                    )}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default VisitListPage;
