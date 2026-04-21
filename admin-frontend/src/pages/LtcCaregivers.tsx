import React, { useEffect, useState } from 'react';
import { HeartPulse } from 'lucide-react';
import { getLtcCaregivers, LtcCaregiver } from '../api';

type StatusFilter = 'ALL' | LtcCaregiver['status'];

const STATUS_MAP: Record<LtcCaregiver['status'], { label: string; color: string }> = {
  AVAILABLE: { label: '空闲',  color: 'bg-emerald-50 text-emerald-700' },
  BUSY:      { label: '服务中', color: 'bg-blue-50 text-blue-700'      },
  OFF:       { label: '休息',  color: 'bg-gray-100 text-gray-500'      },
};

const CERT_LEVEL_COLOR: Record<string, string> = {
  '高级': 'bg-purple-50 text-purple-600',
  '中级': 'bg-blue-50 text-blue-600',
  '初级': 'bg-gray-100 text-gray-600',
};

const FILTER_TABS: { key: StatusFilter; label: string }[] = [
  { key: 'ALL',       label: '全部照护师' },
  { key: 'BUSY',      label: '服务中'     },
  { key: 'AVAILABLE', label: '空闲'       },
  { key: 'OFF',       label: '休息'       },
];

const LtcCaregivers: React.FC = () => {
  const [caregivers, setCaregivers] = useState<LtcCaregiver[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<StatusFilter>('ALL');

  useEffect(() => {
    getLtcCaregivers().then(setCaregivers).finally(() => setLoading(false));
  }, []);

  const filtered = tab === 'ALL' ? caregivers : caregivers.filter(c => c.status === tab);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
            <HeartPulse className="w-5 h-5 text-rose-500" /> 照护师管理
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">照护师档案、排班与绩效管理</p>
        </div>
        <button className="text-xs font-bold px-3 py-1.5 bg-rose-500 text-white rounded-xl hover:bg-rose-600">
          + 新增照护师
        </button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: '全部照护师', val: caregivers.length,                                                color: 'text-gray-900'    },
          { label: '服务中',     val: caregivers.filter(c => c.status === 'BUSY').length,      color: 'text-blue-600'    },
          { label: '空闲',       val: caregivers.filter(c => c.status === 'AVAILABLE').length, color: 'text-emerald-600' },
          { label: '休息',       val: caregivers.filter(c => c.status === 'OFF').length,       color: 'text-gray-500'    },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
            <p className={`text-2xl font-black ${s.color}`}>{s.val}</p>
            <p className="text-xs text-gray-400 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 flex-wrap">
        {FILTER_TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${
              tab === t.key ? 'bg-rose-500 text-white' : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-40 text-sm text-gray-300">加载中...</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50 text-left">
                {['姓名/性别', '认证级别', '所属团队', '在办工单', '完成率', '评分', '状态', '操作'].map(h => (
                  <th key={h} className="px-4 py-3 text-xs font-black text-gray-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm text-gray-300">
                    暂无符合条件的照护师
                  </td>
                </tr>
              )}
              {filtered.map((c, i) => {
                const barColor =
                  c.completionRate >= 95 ? 'bg-emerald-400' :
                  c.completionRate >= 85 ? 'bg-amber-400'   : 'bg-red-400';

                return (
                  <tr key={c.caregiverId} className={`border-b border-gray-50 hover:bg-gray-50 ${i % 2 ? 'bg-gray-50/30' : ''}`}>
                    <td className="px-4 py-3">
                      <div className="font-bold text-gray-900">{c.name}</div>
                      <div className="text-[11px] text-gray-400">{c.gender}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-bold px-2 py-1 rounded-lg ${CERT_LEVEL_COLOR[c.certLevel] ?? 'bg-gray-100 text-gray-600'}`}>
                        {c.certLevel}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600">{c.teamName}</td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-sm font-black text-gray-800">{c.activeOrders}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <div className="flex-1 bg-gray-100 rounded-full h-1.5 w-20">
                          <div
                            className={`h-1.5 rounded-full ${barColor}`}
                            style={{ width: `${c.completionRate}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-gray-500">{c.completionRate}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs font-bold text-amber-500">★</span>
                      <span className="text-xs font-bold text-gray-700 ml-0.5">{c.avgRating.toFixed(1)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-bold px-2 py-1 rounded-lg ${STATUS_MAP[c.status].color}`}>
                        {STATUS_MAP[c.status].label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button
                          disabled
                          title="功能开发中"
                          className="text-[11px] px-2 py-1 bg-blue-50 text-blue-600 rounded-lg font-bold opacity-50 cursor-not-allowed"
                        >
                          档案
                        </button>
                        <button
                          disabled
                          title="功能开发中"
                          className="text-[11px] px-2 py-1 bg-gray-50 text-gray-500 rounded-lg font-bold opacity-50 cursor-not-allowed"
                        >
                          排班
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default LtcCaregivers;
