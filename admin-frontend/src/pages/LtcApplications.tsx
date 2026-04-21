import React, { useEffect, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { getLtcApplications, LtcApplication } from '../api';

type StatusFilter = 'ALL' | 'PENDING' | 'REVIEWING' | 'APPROVED' | 'REJECTED';

const STATUS_MAP: Record<LtcApplication['status'], { label: string; color: string }> = {
  PENDING:   { label: '待受理', color: 'bg-amber-50 text-amber-700'   },
  REVIEWING: { label: '评估中', color: 'bg-blue-50 text-blue-700'     },
  APPROVED:  { label: '已批准', color: 'bg-emerald-50 text-emerald-700' },
  REJECTED:  { label: '已驳回', color: 'bg-red-50 text-red-700'       },
  CLOSED:    { label: '已关闭', color: 'bg-gray-100 text-gray-500'    },
};

const FILTER_TABS: { key: StatusFilter; label: string }[] = [
  { key: 'ALL',       label: '全部'   },
  { key: 'PENDING',   label: '待受理' },
  { key: 'REVIEWING', label: '评估中' },
  { key: 'APPROVED',  label: '已批准' },
  { key: 'REJECTED',  label: '已驳回' },
];

const LtcApplications: React.FC = () => {
  const [applications, setApplications] = useState<LtcApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<StatusFilter>('ALL');

  useEffect(() => {
    getLtcApplications().then(setApplications).finally(() => setLoading(false));
  }, []);

  const filtered = tab === 'ALL' ? applications : applications.filter(a => a.status === tab);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-teal-500" /> 申请单管理
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">长期护理保险申请受理与评估分派</p>
        </div>
        <button className="text-xs font-bold px-3 py-1.5 bg-teal-600 text-white rounded-xl hover:bg-teal-700">
          + 新建申请
        </button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: '全部申请', val: applications.length, color: 'text-gray-900' },
          { label: '待受理',   val: applications.filter(a => a.status === 'PENDING').length,   color: 'text-amber-600'   },
          { label: '评估中',   val: applications.filter(a => a.status === 'REVIEWING').length, color: 'text-blue-600'    },
          { label: '已批准',   val: applications.filter(a => a.status === 'APPROVED').length,  color: 'text-emerald-600' },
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
              tab === t.key ? 'bg-teal-600 text-white' : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'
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
                {['申请ID', '申请人/年龄', '申请日期', '紧急度', 'SLA剩余', '评估结论', '状态', '操作'].map(h => (
                  <th key={h} className="px-4 py-3 text-xs font-black text-gray-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm text-gray-300">
                    暂无符合条件的申请单
                  </td>
                </tr>
              )}
              {filtered.map((a, i) => (
                <tr key={a.appId} className={`border-b border-gray-50 hover:bg-gray-50 ${i % 2 ? 'bg-gray-50/30' : ''}`}>
                  <td className="px-4 py-3 font-mono text-xs text-gray-500">{a.appId}</td>
                  <td className="px-4 py-3">
                    <div className="font-bold text-gray-900">{a.applicantName}</div>
                    <div className="text-[11px] text-gray-400">{a.age} 岁</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500">{a.applyDate}</td>
                  <td className="px-4 py-3">
                    {a.urgency === 'URGENT'
                      ? <span className="text-xs font-bold px-2 py-1 bg-red-50 text-red-600 rounded-lg">加急</span>
                      : <span className="text-xs text-gray-400">常规</span>}
                  </td>
                  <td className="px-4 py-3">
                    {a.slaRemaining > 0 ? (
                      <span className={`text-xs font-bold ${a.slaRemaining < 12 ? 'text-red-600' : 'text-gray-600'}`}>
                        剩余 {a.slaRemaining}h {a.slaRemaining < 12 ? '⚠' : ''}
                      </span>
                    ) : (
                      <span className="text-xs text-gray-300">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500">
                    {a.assessmentLevel ?? <span className="text-gray-300">待评估</span>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-bold px-2 py-1 rounded-lg ${STATUS_MAP[a.status].color}`}>
                      {STATUS_MAP[a.status].label}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <button
                        disabled
                        title="功能开发中"
                        className="text-[11px] px-2 py-1 bg-teal-50 text-teal-600 rounded-lg font-bold opacity-50 cursor-not-allowed"
                      >
                        受理
                      </button>
                      <button
                        disabled
                        title="功能开发中"
                        className="text-[11px] px-2 py-1 bg-blue-50 text-blue-600 rounded-lg font-bold opacity-50 cursor-not-allowed"
                      >
                        分派
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default LtcApplications;
