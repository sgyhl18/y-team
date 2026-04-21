import React, { useState } from 'react';
import { ClipboardList } from 'lucide-react';

type WoStatus = 'IN_PROGRESS' | 'DONE' | 'PENDING_ACCEPT';
type WoPriority = 'ROUTINE' | 'URGENT' | 'NORMAL';

interface LtcWorkOrder {
  woId: string;
  woType: string;
  residentName: string;
  caregiverName: string;
  scheduledTime: string;
  status: WoStatus;
  evidenceComplete: number;
  priority: WoPriority;
}

const MOCK_LTC_ORDERS: LtcWorkOrder[] = [
  { woId: 'LWO2026001', woType: '入户生活照护', residentName: '孙大爷', caregiverName: '陈照护师', scheduledTime: '2026-03-01 09:00', status: 'IN_PROGRESS',   evidenceComplete: 60,  priority: 'ROUTINE' },
  { woId: 'LWO2026002', woType: '入户基础护理', residentName: '钱老太', caregiverName: '张照护师', scheduledTime: '2026-02-28 14:00', status: 'DONE',          evidenceComplete: 100, priority: 'URGENT'  },
  { woId: 'LWO2026003', woType: '专项护理',     residentName: '李建国', caregiverName: '林照护师', scheduledTime: '2026-03-02 10:00', status: 'PENDING_ACCEPT', evidenceComplete: 0,   priority: 'NORMAL'  },
  { woId: 'LWO2026004', woType: '康复护理',     residentName: '赵老伯', caregiverName: '王照护师', scheduledTime: '2026-03-03 15:00', status: 'PENDING_ACCEPT', evidenceComplete: 0,   priority: 'ROUTINE' },
  { woId: 'LWO2026005', woType: '入户生活照护', residentName: '周阿姨', caregiverName: '陈照护师', scheduledTime: '2026-03-01 16:00', status: 'DONE',          evidenceComplete: 100, priority: 'ROUTINE' },
];

const STATUS_MAP: Record<WoStatus, { label: string; color: string }> = {
  IN_PROGRESS:   { label: '进行中', color: 'bg-blue-50 text-blue-700'       },
  DONE:          { label: '已完成', color: 'bg-emerald-50 text-emerald-700' },
  PENDING_ACCEPT: { label: '待接单', color: 'bg-amber-50 text-amber-700'   },
};

type FilterTab = 'ALL' | WoStatus;

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: 'ALL',           label: '全部'   },
  { key: 'IN_PROGRESS',   label: '进行中' },
  { key: 'DONE',          label: '已完成' },
  { key: 'PENDING_ACCEPT', label: '待接单' },
];

const LtcWorkOrders: React.FC = () => {
  const [tab, setTab] = useState<FilterTab>('ALL');

  const filtered = tab === 'ALL' ? MOCK_LTC_ORDERS : MOCK_LTC_ORDERS.filter(w => w.status === tab);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-orange-500" /> 服务工单
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">长护服务工单派单与执行管理</p>
        </div>
        <button className="text-xs font-bold px-3 py-1.5 bg-orange-500 text-white rounded-xl hover:bg-orange-600">
          + 新建工单
        </button>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: '全部',   val: MOCK_LTC_ORDERS.length,                                              color: 'text-gray-900'    },
          { label: '进行中', val: MOCK_LTC_ORDERS.filter(w => w.status === 'IN_PROGRESS').length,      color: 'text-blue-600'    },
          { label: '已完成', val: MOCK_LTC_ORDERS.filter(w => w.status === 'DONE').length,             color: 'text-emerald-600' },
          { label: '待接单', val: MOCK_LTC_ORDERS.filter(w => w.status === 'PENDING_ACCEPT').length,   color: 'text-amber-600'   },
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
              tab === t.key ? 'bg-orange-500 text-white' : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50 text-left">
              {['工单ID', '居民', '服务类型', '照护师', '预约时间', '优先级', '状态', '证据完整度'].map(h => (
                <th key={h} className="px-4 py-3 text-xs font-black text-gray-500">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-sm text-gray-300">
                  暂无符合条件的工单
                </td>
              </tr>
            )}
            {filtered.map((w, i) => (
              <tr key={w.woId} className={`border-b border-gray-50 hover:bg-gray-50 ${i % 2 ? 'bg-gray-50/30' : ''}`}>
                <td className="px-4 py-3 font-mono text-xs text-gray-500">{w.woId}</td>
                <td className="px-4 py-3 font-bold text-gray-900">{w.residentName}</td>
                <td className="px-4 py-3 text-xs text-gray-600">{w.woType}</td>
                <td className="px-4 py-3 text-xs text-gray-600">{w.caregiverName}</td>
                <td className="px-4 py-3 text-xs text-gray-500">{w.scheduledTime}</td>
                <td className="px-4 py-3">
                  {w.priority === 'URGENT'
                    ? <span className="text-xs font-bold px-2 py-1 bg-red-50 text-red-600 rounded-lg">加急</span>
                    : <span className="text-xs text-gray-400">常规</span>}
                </td>
                <td className="px-4 py-3">
                  <span className={`text-xs font-bold px-2 py-1 rounded-lg ${STATUS_MAP[w.status].color}`}>
                    {STATUS_MAP[w.status].label}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <div className="flex-1 bg-gray-100 rounded-full h-1.5 w-20">
                      <div
                        className={`h-1.5 rounded-full ${
                          w.evidenceComplete === 100 ? 'bg-emerald-400' :
                          w.evidenceComplete > 0    ? 'bg-amber-400'   : 'bg-gray-300'
                        }`}
                        style={{ width: `${w.evidenceComplete}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-gray-400">{w.evidenceComplete}%</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default LtcWorkOrders;
