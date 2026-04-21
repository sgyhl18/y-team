import React, { useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import { getBudgetPools, BudgetPool } from '../api';

const POOL_TYPE_MAP: Record<BudgetPool['poolType'], { label: string; bgClass: string; textClass: string }> = {
  OUTPATIENT:  { label: '门诊统筹', bgClass: 'bg-blue-50',   textClass: 'text-blue-600' },
  CAPITATION:  { label: '人头费',   bgClass: 'bg-green-50',  textClass: 'text-green-600' },
  LTC:         { label: '长护基金', bgClass: 'bg-purple-50', textClass: 'text-purple-600' },
  PERFORMANCE: { label: '绩效奖励', bgClass: 'bg-amber-50',  textClass: 'text-amber-600' },
};

function fmtWan(amount: number): string {
  return `¥${(amount / 10000).toFixed(0)}万`;
}

function execRate(pool: BudgetPool): number {
  return pool.totalAmount > 0 ? (pool.spentAmount / pool.totalAmount) * 100 : 0;
}

function barColor(rate: number): string {
  if (rate >= 90) return 'bg-red-500';
  if (rate >= 60) return 'bg-emerald-500';
  return 'bg-amber-400';
}

function rateColor(rate: number): string {
  if (rate >= 90) return 'text-red-600';
  if (rate >= 60) return 'text-emerald-600';
  return 'text-amber-500';
}

const FinBudget: React.FC = () => {
  const [pools, setPools] = useState<BudgetPool[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getBudgetPools()
      .then(setPools)
      .finally(() => setLoading(false));
  }, []);

  const totalBudget = pools.reduce((s, p) => s + p.totalAmount, 0);
  const totalSpent  = pools.reduce((s, p) => s + p.spentAmount, 0);
  const avgExec = pools.length > 0
    ? pools.reduce((s, p) => s + execRate(p), 0) / pools.length
    : 0;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-emerald-50 flex items-center justify-center">
          <Wallet className="w-5 h-5 text-emerald-600" />
        </div>
        <div>
          <h1 className="text-lg font-semibold text-gray-800">预算管理</h1>
          <p className="text-xs text-gray-400">预算分配 · 执行监控</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40 text-sm text-gray-300">加载中...</div>
      ) : (
        <>
          {/* Summary stats */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
              <p className="text-xs text-gray-400 mb-1">总预算</p>
              <p className="text-2xl font-bold text-gray-800">{fmtWan(totalBudget)}</p>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
              <p className="text-xs text-gray-400 mb-1">总支出</p>
              <p className="text-2xl font-bold text-amber-600">{fmtWan(totalSpent)}</p>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
              <p className="text-xs text-gray-400 mb-1">平均执行率</p>
              <p className={`text-2xl font-bold ${rateColor(avgExec)}`}>{avgExec.toFixed(0)}%</p>
            </div>
          </div>

          {/* Pool cards grid */}
          <div className="grid grid-cols-2 gap-4">
            {pools.map((pool) => {
              const rate = execRate(pool);
              const typeInfo = POOL_TYPE_MAP[pool.poolType];
              const isOverBudget = rate >= 90;

              return (
                <div key={pool.poolId} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-3">
                  {/* Card header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-gray-800">{pool.poolName}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${typeInfo.bgClass} ${typeInfo.textClass}`}>
                        {typeInfo.label}
                      </span>
                      <span className="text-xs text-gray-400">{pool.period}</span>
                    </div>
                    {isOverBudget && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-red-50 text-red-600 font-medium whitespace-nowrap">
                        ⚠ 执行率过高
                      </span>
                    )}
                  </div>

                  {/* Amounts */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">总预算</span>
                      <span className="font-medium text-gray-800">{fmtWan(pool.totalAmount)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">已分配</span>
                      <span className="text-gray-700">{fmtWan(pool.allocatedAmount)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">已支出</span>
                      <span className="text-gray-700">{fmtWan(pool.spentAmount)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">冻结</span>
                      <span className="text-gray-700">{fmtWan(pool.frozenAmount)}</span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-xs text-gray-400">执行进度</span>
                      <span className={`text-xs font-semibold ${rateColor(rate)}`}>{rate.toFixed(0)}%</span>
                    </div>
                    <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor(rate)}`}
                        style={{ width: `${Math.min(rate, 100)}%` }}
                      />
                    </div>
                    <p className="text-xs text-gray-400">目标: 合理区间 60-90%</p>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

export default FinBudget;
