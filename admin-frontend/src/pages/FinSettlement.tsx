import React from 'react';
import { ClipboardCheck } from 'lucide-react';

type SettlementStatus = 'DRAFT' | 'REVIEWING' | 'APPROVED' | 'PAID';

interface FinSettlementBatch {
  batchId: string;
  period: string;
  batchType: string;
  totalAmount: number;
  status: SettlementStatus;
  orderCount: number;
  submittedAt: string | null;
}

const MOCK_FIN_SETTLEMENTS: FinSettlementBatch[] = [
  { batchId: 'FS2026-02', period: '2026年2月', batchType: '综合服务结算', totalAmount: 892400, status: 'DRAFT',    orderCount: 1456, submittedAt: null },
  { batchId: 'FS2026-01', period: '2026年1月', batchType: '综合服务结算', totalAmount: 845600, status: 'PAID',     orderCount: 1389, submittedAt: '2026-02-05' },
  { batchId: 'FS2025-12', period: '2025年12月', batchType: '综合服务结算', totalAmount: 823100, status: 'PAID',    orderCount: 1342, submittedAt: '2026-01-06' },
];

const STATUS_MAP: Record<SettlementStatus, { label: string; bgClass: string; textClass: string }> = {
  DRAFT:     { label: '草稿',   bgClass: 'bg-gray-100',   textClass: 'text-gray-600' },
  REVIEWING: { label: '审核中', bgClass: 'bg-amber-100',  textClass: 'text-amber-700' },
  APPROVED:  { label: '已审批', bgClass: 'bg-blue-100',   textClass: 'text-blue-700' },
  PAID:      { label: '已结算', bgClass: 'bg-emerald-100', textClass: 'text-emerald-700' },
};

const ACTION_LABEL: Record<SettlementStatus, string> = {
  DRAFT:     '提交审核',
  REVIEWING: '查看详情',
  APPROVED:  '发起结算',
  PAID:      '查看凭证',
};

const FinSettlement: React.FC = () => {
  const totalPaid = MOCK_FIN_SETTLEMENTS
    .filter((b) => b.status === 'PAID')
    .reduce((s, b) => s + b.totalAmount, 0);

  const pendingCount = MOCK_FIN_SETTLEMENTS.filter(
    (b) => b.status !== 'PAID'
  ).length;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center">
          <ClipboardCheck className="w-5 h-5 text-blue-600" />
        </div>
        <div>
          <h1 className="text-lg font-semibold text-gray-800">结算批次</h1>
          <p className="text-xs text-gray-400">综合服务结算 · 批次管理</p>
        </div>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
          <p className="text-xs text-gray-400 mb-1">批次总数</p>
          <p className="text-2xl font-bold text-gray-800">{MOCK_FIN_SETTLEMENTS.length}</p>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
          <p className="text-xs text-gray-400 mb-1">待处理</p>
          <p className="text-2xl font-bold text-amber-600">{pendingCount}</p>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
          <p className="text-xs text-gray-400 mb-1">已结算金额</p>
          <p className="text-2xl font-bold text-emerald-600">
            ¥{(totalPaid / 10000).toFixed(0)}万
          </p>
        </div>
      </div>

      {/* Settlement batch cards */}
      <div className="space-y-4">
        {MOCK_FIN_SETTLEMENTS.map((batch) => {
          const statusInfo = STATUS_MAP[batch.status];
          return (
            <div key={batch.batchId} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
              <div className="flex items-start justify-between gap-4">
                {/* Left info */}
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-gray-800">{batch.batchId}</span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusInfo.bgClass} ${statusInfo.textClass}`}
                    >
                      {statusInfo.label}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-500">
                    <span>
                      <span className="text-gray-400 mr-1">期间</span>
                      {batch.period}
                    </span>
                    <span>
                      <span className="text-gray-400 mr-1">类型</span>
                      {batch.batchType}
                    </span>
                    <span>
                      <span className="text-gray-400 mr-1">工单数</span>
                      {batch.orderCount.toLocaleString()} 单
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-500">
                    <span>
                      <span className="text-gray-400 mr-1">总金额</span>
                      <span className="text-gray-800 font-medium">
                        ¥{batch.totalAmount.toLocaleString()}
                      </span>
                    </span>
                    <span>
                      <span className="text-gray-400 mr-1">提交时间</span>
                      {batch.submittedAt ?? '未提交'}
                    </span>
                  </div>
                </div>

                {/* Action button */}
                <button
                  className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                    batch.status === 'DRAFT'
                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {ACTION_LABEL[batch.status]}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default FinSettlement;
