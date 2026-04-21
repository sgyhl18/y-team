import React, { useState } from 'react';
import { CheckSquare } from 'lucide-react';

type GpsStatus = 'OK' | 'ANOMALY';
type SignStatus = 'SIGNED' | 'UNSIGNED';
type ComplianceStatus = 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';

interface ComplianceRecord {
  woId: string;
  caregiverName: string;
  residentName: string;
  serviceType: string;
  gpsStatus: GpsStatus;
  signStatus: SignStatus;
  photoCount: number;
  status: ComplianceStatus;
}

const MOCK_COMPLIANCE: ComplianceRecord[] = [
  { woId: 'LWO2026002', caregiverName: '张照护师', residentName: '钱老太', serviceType: '入户基础护理', gpsStatus: 'OK',     signStatus: 'SIGNED', photoCount: 3, status: 'PENDING_REVIEW' },
  { woId: 'LWO2026005', caregiverName: '陈照护师', residentName: '周阿姨', serviceType: '入户生活照护', gpsStatus: 'ANOMALY', signStatus: 'SIGNED', photoCount: 2, status: 'PENDING_REVIEW' },
  { woId: 'LWO2025099', caregiverName: '林照护师', residentName: '孙大爷', serviceType: '专项护理',     gpsStatus: 'OK',     signStatus: 'SIGNED', photoCount: 4, status: 'APPROVED'       },
];

const STATUS_STYLE: Record<ComplianceStatus, { label: string; color: string }> = {
  PENDING_REVIEW: { label: '待核验', color: 'bg-amber-50 text-amber-700'     },
  APPROVED:       { label: '已通过', color: 'bg-emerald-50 text-emerald-700' },
  REJECTED:       { label: '已驳回', color: 'bg-red-50 text-red-700'         },
};

type FilterTab = 'ALL' | ComplianceStatus;

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: 'ALL',            label: '全部'   },
  { key: 'PENDING_REVIEW', label: '待核验' },
  { key: 'APPROVED',       label: '已通过' },
  { key: 'REJECTED',       label: '已驳回' },
];

const LtcCompliance: React.FC = () => {
  const [tab, setTab] = useState<FilterTab>('ALL');

  const filtered = tab === 'ALL' ? MOCK_COMPLIANCE : MOCK_COMPLIANCE.filter(r => r.status === tab);

  const pendingCount  = MOCK_COMPLIANCE.filter(r => r.status === 'PENDING_REVIEW').length;
  const approvedCount = MOCK_COMPLIANCE.filter(r => r.status === 'APPROVED').length;
  const gpsAnomalyCount = MOCK_COMPLIANCE.filter(r => r.gpsStatus === 'ANOMALY').length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
            <CheckSquare className="w-5 h-5 text-emerald-500" /> 履约核验
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">GPS打卡核验 / 签收确认 / 照片审核</p>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: '待核验',   val: pendingCount,    color: 'text-amber-600'   },
          { label: '已通过',   val: approvedCount,   color: 'text-emerald-600' },
          { label: 'GPS 异常', val: gpsAnomalyCount, color: 'text-red-600'     },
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
              tab === t.key ? 'bg-emerald-600 text-white' : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'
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
              {['工单ID', '照护师', '服务对象', '服务类型', 'GPS状态', '签收状态', '照片数量', '操作'].map(h => (
                <th key={h} className="px-4 py-3 text-xs font-black text-gray-500">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-sm text-gray-300">
                  暂无符合条件的核验记录
                </td>
              </tr>
            )}
            {filtered.map((r, i) => (
              <tr key={r.woId} className={`border-b border-gray-50 hover:bg-gray-50 ${i % 2 ? 'bg-gray-50/30' : ''}`}>
                <td className="px-4 py-3 font-mono text-xs text-gray-500">{r.woId}</td>
                <td className="px-4 py-3 font-bold text-gray-900">{r.caregiverName}</td>
                <td className="px-4 py-3 text-xs text-gray-600">{r.residentName}</td>
                <td className="px-4 py-3 text-xs text-gray-600">{r.serviceType}</td>
                <td className="px-4 py-3">
                  {r.gpsStatus === 'OK' ? (
                    <span className="text-xs font-bold text-emerald-600">✓ 正常</span>
                  ) : (
                    <span className="text-xs font-bold text-red-600">⚠ 异常</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {r.signStatus === 'SIGNED' ? (
                    <span className="text-xs font-bold px-2 py-1 bg-emerald-50 text-emerald-700 rounded-lg">已签收</span>
                  ) : (
                    <span className="text-xs font-bold px-2 py-1 bg-gray-100 text-gray-500 rounded-lg">未签收</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-gray-600 text-center">{r.photoCount} 张</td>
                <td className="px-4 py-3">
                  {r.status === 'PENDING_REVIEW' ? (
                    <div className="flex gap-1">
                      <button
                        disabled
                        title="功能开发中"
                        className="text-[11px] px-2 py-1 bg-emerald-50 text-emerald-600 rounded-lg font-bold opacity-50 cursor-not-allowed"
                      >
                        通过
                      </button>
                      <button
                        disabled
                        title="功能开发中"
                        className="text-[11px] px-2 py-1 bg-red-50 text-red-600 rounded-lg font-bold opacity-50 cursor-not-allowed"
                      >
                        驳回
                      </button>
                    </div>
                  ) : (
                    <span className={`text-xs font-bold px-2 py-1 rounded-lg ${STATUS_STYLE[r.status].color}`}>
                      {STATUS_STYLE[r.status].label}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default LtcCompliance;
