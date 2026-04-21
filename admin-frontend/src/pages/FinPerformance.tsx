import React from 'react';
import { Star } from 'lucide-react';

type PerformanceStatus = 'DRAFT' | 'REVIEWING' | 'APPROVED' | 'PAID';

interface PerformanceBatch {
  batchId: string;
  period: string;
  target: string;
  teamName: string;
  baseScore: number;
  deduction: number;
  finalAmount: number;
  status: PerformanceStatus;
}

const MOCK_PERFORMANCE: PerformanceBatch[] = [
  { batchId: 'PB2026-02',  period: '2026年2月', target: '团队', teamName: '和平里家医团队', baseScore: 92, deduction: 3, finalAmount: 148000, status: 'DRAFT' },
  { batchId: 'PB2026-01A', period: '2026年1月', target: '团队', teamName: '和平里家医团队', baseScore: 88, deduction: 0, finalAmount: 142000, status: 'PAID'  },
  { batchId: 'PB2026-01B', period: '2026年1月', target: '团队', teamName: '控江路家医团队', baseScore: 84, deduction: 5, finalAmount: 128000, status: 'PAID'  },
  { batchId: 'PB2026-01C', period: '2026年1月', target: '个人', teamName: '张医生',         baseScore: 95, deduction: 0, finalAmount: 12800,  status: 'PAID'  },
];

const STATUS_MAP: Record<PerformanceStatus, { label: string; bgClass: string; textClass: string }> = {
  DRAFT:     { label: '草稿',   bgClass: 'bg-gray-100',    textClass: 'text-gray-600' },
  REVIEWING: { label: '审核中', bgClass: 'bg-amber-100',   textClass: 'text-amber-700' },
  APPROVED:  { label: '已审批', bgClass: 'bg-blue-100',    textClass: 'text-blue-700' },
  PAID:      { label: '已发放', bgClass: 'bg-emerald-100', textClass: 'text-emerald-700' },
};

const FinPerformance: React.FC = () => {
  const totalPaid = MOCK_PERFORMANCE
    .filter((b) => b.status === 'PAID')
    .reduce((s, b) => s + b.finalAmount, 0);

  const draftCount = MOCK_PERFORMANCE.filter((b) => b.status === 'DRAFT').length;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-amber-50 flex items-center justify-center">
          <Star className="w-5 h-5 text-amber-600" />
        </div>
        <div>
          <h1 className="text-lg font-semibold text-gray-800">绩效发放</h1>
          <p className="text-xs text-gray-400">团队与个人绩效 · 批次发放</p>
        </div>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
          <p className="text-xs text-gray-400 mb-1">批次总数</p>
          <p className="text-2xl font-bold text-gray-800">{MOCK_PERFORMANCE.length}</p>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
          <p className="text-xs text-gray-400 mb-1">待发放批次</p>
          <p className="text-2xl font-bold text-amber-600">{draftCount}</p>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
          <p className="text-xs text-gray-400 mb-1">已发放金额</p>
          <p className="text-2xl font-bold text-emerald-600">
            ¥{(totalPaid / 10000).toFixed(0)}万
          </p>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">批次</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">周期</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">发放对象</th>
              <th className="text-center px-4 py-3 text-xs font-medium text-gray-500">基础得分</th>
              <th className="text-center px-4 py-3 text-xs font-medium text-gray-500">扣分</th>
              <th className="text-right px-4 py-3 text-xs font-medium text-gray-500">最终金额</th>
              <th className="text-center px-4 py-3 text-xs font-medium text-gray-500">状态</th>
              <th className="text-center px-4 py-3 text-xs font-medium text-gray-500">申诉</th>
            </tr>
          </thead>
          <tbody>
            {MOCK_PERFORMANCE.map((batch) => {
              const statusInfo = STATUS_MAP[batch.status];
              return (
                <tr key={batch.batchId} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50">
                  <td className="px-4 py-3 text-gray-600 font-mono text-xs">{batch.batchId}</td>
                  <td className="px-4 py-3 text-gray-700">{batch.period}</td>
                  <td className="px-4 py-3">
                    <div className="text-gray-800">{batch.teamName}</div>
                    <div className="text-xs text-gray-400">{batch.target}</div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className="font-medium text-gray-800">{batch.baseScore}</span>
                    <span className="text-xs text-gray-400 ml-0.5">分</span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {batch.deduction > 0 ? (
                      <span className="font-medium text-red-600">-{batch.deduction}</span>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-gray-800">
                    ¥{batch.finalAmount.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusInfo.bgClass} ${statusInfo.textClass}`}
                    >
                      {statusInfo.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div className="relative group inline-block">
                      <button
                        disabled
                        className="px-3 py-1 rounded-lg text-xs font-medium bg-gray-100 text-gray-400 cursor-not-allowed"
                      >
                        申诉
                      </button>
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 px-2 py-1 bg-gray-800 text-white text-xs rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                        功能开发中
                      </div>
                    </div>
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

export default FinPerformance;
