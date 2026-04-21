import React, { useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import { getLtcSettlements, LtcSettlementBatch } from '../api';

const STATUS_MAP: Record<LtcSettlementBatch['status'], { label: string; color: string }> = {
  DRAFT:     { label: '草稿',  color: 'bg-gray-100 text-gray-500'      },
  REVIEWING: { label: '审核中', color: 'bg-amber-50 text-amber-700'    },
  APPROVED:  { label: '已审批', color: 'bg-blue-50 text-blue-700'      },
  PAID:      { label: '已支付', color: 'bg-emerald-50 text-emerald-700' },
};

function formatAmount(amount: number): string {
  if (amount >= 10000) {
    return '¥' + (amount / 10000).toFixed(1) + '万';
  }
  return '¥' + amount.toLocaleString('zh-CN');
}

const LtcSettlement: React.FC = () => {
  const [settlements, setSettlements] = useState<LtcSettlementBatch[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getLtcSettlements().then(setSettlements).finally(() => setLoading(false));
  }, []);

  const thisMonthTotal   = settlements[0]?.totalAmount ?? 0;
  const pendingBatches   = settlements.filter(s => s.status !== 'PAID').length;
  const paidBatches      = settlements.filter(s => s.status === 'PAID').length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
            <Wallet className="w-5 h-5 text-violet-500" /> 结算与支付
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">长护服务费用结算批次管理</p>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: '本月总金额', val: formatAmount(thisMonthTotal), color: 'text-violet-600' },
          { label: '待结算批次', val: String(pendingBatches),       color: 'text-amber-600'  },
          { label: '已结算批次', val: String(paidBatches),          color: 'text-emerald-600' },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
            <p className={`text-2xl font-black ${s.color}`}>{s.val}</p>
            <p className="text-xs text-gray-400 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Settlement batch cards */}
      {loading ? (
        <div className="flex items-center justify-center h-40 text-sm text-gray-300">加载中...</div>
      ) : (
        <div className="space-y-3">
          {settlements.map(s => {
            const sm = STATUS_MAP[s.status];
            const isDraft = s.status === 'DRAFT';
            return (
              <div key={s.batchId} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-black text-gray-800">{s.batchId}</span>
                      <span className="text-sm text-gray-500">{s.period}</span>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-lg ${sm.color}`}>
                        {sm.label}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400">{s.orderCount} 笔工单</p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[11px] text-gray-400 mb-0.5">总金额</p>
                    <p className="text-lg font-black text-gray-900">{formatAmount(s.totalAmount)}</p>
                  </div>
                  {s.pendingAmount > 0 && (
                    <div>
                      <p className="text-[11px] text-gray-400 mb-0.5">待付金额</p>
                      <p className="text-lg font-black text-amber-600">{formatAmount(s.pendingAmount)}</p>
                    </div>
                  )}
                  {s.paidAmount > 0 && (
                    <div>
                      <p className="text-[11px] text-gray-400 mb-0.5">已付金额</p>
                      <p className="text-lg font-black text-emerald-600">{formatAmount(s.paidAmount)}</p>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex gap-2">
                  {isDraft && (
                    <button
                      disabled
                      title="功能开发中"
                      className="text-xs font-bold px-4 py-2 bg-violet-50 text-violet-600 rounded-xl opacity-50 cursor-not-allowed"
                    >
                      提交审核
                    </button>
                  )}
                  {s.status === 'APPROVED' && (
                    <button
                      disabled
                      title="功能开发中"
                      className="text-xs font-bold px-4 py-2 bg-emerald-50 text-emerald-700 rounded-xl opacity-50 cursor-not-allowed"
                    >
                      确认支付
                    </button>
                  )}
                  <button
                    disabled
                    title="功能开发中"
                    className="text-xs font-bold px-4 py-2 bg-gray-50 text-gray-500 rounded-xl opacity-50 cursor-not-allowed"
                  >
                    查看明细
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default LtcSettlement;
