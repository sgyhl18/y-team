import React, { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, Clock, CheckCheck } from 'lucide-react';
import { getServiceList, approveService, rejectService, ServiceRecord } from '../api';

type StatusFilter = '' | 'pending' | 'approved' | 'rejected';

const TABS: { label: string; value: StatusFilter }[] = [
  { label: '全部',   value: '' },
  { label: '待审核', value: 'pending' },
  { label: '已通过', value: 'approved' },
  { label: '已驳回', value: 'rejected' },
];

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  pending:  { label: '待审核', cls: 'bg-amber-50 text-amber-600 border border-amber-200' },
  approved: { label: '已通过', cls: 'bg-green-50 text-green-600 border border-green-200' },
  rejected: { label: '已驳回', cls: 'bg-red-50 text-red-600 border border-red-200' },
};

const ServiceList: React.FC = () => {
  const [filter, setFilter]   = useState<StatusFilter>('');
  const [records, setRecords] = useState<ServiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [acting, setActing]   = useState<number | null>(null);

  const load = (status: StatusFilter) => {
    setLoading(true);
    getServiceList(status)
      .then(setRecords)
      .catch(() => setRecords([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(filter); }, [filter]);

  const handleApprove = async (id: number) => {
    setActing(id);
    try {
      await approveService(id);
      load(filter);
    } catch {
      // ignore
    } finally {
      setActing(null);
    }
  };

  const handleReject = async (id: number) => {
    setActing(id);
    try {
      await rejectService(id);
      load(filter);
    } catch {
      // ignore
    } finally {
      setActing(null);
    }
  };

  const fmtDate = (iso: string) => iso ? iso.slice(0, 10) : '—';

  return (
    <div className="space-y-4">
      {/* Filter tabs */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 px-5 py-3 flex items-center gap-2">
        {TABS.map(tab => (
          <button
            key={tab.value}
            onClick={() => setFilter(tab.value)}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
              filter === tab.value
                ? 'bg-blue-600 text-white'
                : 'text-gray-400 hover:bg-gray-100 hover:text-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
        <span className="ml-auto text-xs text-gray-400">{records.length} 条记录</span>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-gray-100 text-gray-400">
              <th className="text-left px-5 py-3 font-semibold">服务日期</th>
              <th className="text-left px-5 py-3 font-semibold">患者</th>
              <th className="text-left px-5 py-3 font-semibold">医生</th>
              <th className="text-left px-5 py-3 font-semibold w-64">服务内容摘要</th>
              <th className="text-center px-5 py-3 font-semibold">患者确认</th>
              <th className="text-center px-5 py-3 font-semibold">审核状态</th>
              <th className="text-center px-5 py-3 font-semibold">操作</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="text-center py-16 text-gray-300">加载中...</td>
              </tr>
            ) : records.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-16 text-gray-300">暂无记录</td>
              </tr>
            ) : records.map((r, i) => {
              const badge = STATUS_BADGE[r.approvalStatus] ?? STATUS_BADGE.pending;
              const isPending = r.approvalStatus === 'pending';
              const isActing = acting === r.id;
              return (
                <tr key={r.id} className={`border-b border-gray-50 hover:bg-gray-50 transition-colors ${i % 2 === 0 ? '' : 'bg-gray-50/50'}`}>
                  <td className="px-5 py-3.5 text-gray-600 font-medium">{fmtDate(r.createdAt)}</td>
                  <td className="px-5 py-3.5">
                    <span className="font-bold text-gray-800">{r.patientName}</span>
                    <p className="text-gray-400 text-[10px]">{r.patientKey}</p>
                  </td>
                  <td className="px-5 py-3.5 text-gray-600">{r.doctorName}</td>
                  <td className="px-5 py-3.5 text-gray-500 max-w-xs">
                    <span className="line-clamp-2">{r.serviceSummary || '—'}</span>
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    {r.patientConfirmed ? (
                      <span className="inline-flex items-center gap-1 text-green-600 font-bold">
                        <CheckCheck className="w-3.5 h-3.5" /> 已确认
                      </span>
                    ) : (
                      <span className="text-gray-300 font-medium">待确认</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    {isPending ? (
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => handleApprove(r.id)}
                          disabled={isActing}
                          className="flex items-center gap-1 px-3 py-1.5 bg-green-500 hover:bg-green-600 text-white rounded-lg font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          通过
                        </button>
                        <button
                          onClick={() => handleReject(r.id)}
                          disabled={isActing}
                          className="flex items-center gap-1 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-lg font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <XCircle className="w-3 h-3" />
                          驳回
                        </button>
                      </div>
                    ) : (
                      <span className="text-gray-200 font-medium">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ServiceList;
