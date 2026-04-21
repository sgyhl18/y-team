import React, { useState } from 'react';
import { BarChart2 } from 'lucide-react';

type CostStatus = 'NORMAL' | 'ANOMALY';

interface CostRecord {
  recordId: string;
  category: string;
  subcategory: string;
  teamName: string;
  amount: number;
  date: string;
  status: CostStatus;
}

const MOCK_COSTS: CostRecord[] = [
  { recordId: 'CR2026001', category: '医疗服务', subcategory: '随访费用',   teamName: '和平里家医团队',   amount: 12800,  date: '2026-02-28', status: 'NORMAL'  },
  { recordId: 'CR2026002', category: '长护服务', subcategory: '入户生活照护', teamName: '和平里照护团队',   amount: 45600,  date: '2026-02-28', status: 'NORMAL'  },
  { recordId: 'CR2026003', category: '医疗服务', subcategory: '转诊费用',   teamName: '控江路家医团队',   amount: 98000,  date: '2026-02-27', status: 'ANOMALY' },
  { recordId: 'CR2026004', category: '长护服务', subcategory: '专项护理',   teamName: '控江路照护团队',   amount: 32400,  date: '2026-02-27', status: 'NORMAL'  },
  { recordId: 'CR2026005', category: '绩效',     subcategory: '团队奖励',   teamName: '大桥街道家医团队', amount: 18000,  date: '2026-02-25', status: 'NORMAL'  },
  { recordId: 'CR2026006', category: '医疗服务', subcategory: '门诊统筹',   teamName: '大桥街道家医团队', amount: 156000, date: '2026-02-24', status: 'NORMAL'  },
  { recordId: 'CR2026007', category: '长护服务', subcategory: '康复护理',   teamName: '和平里照护团队',   amount: 28900,  date: '2026-02-23', status: 'ANOMALY' },
  { recordId: 'CR2026008', category: '绩效',     subcategory: '个人奖励',   teamName: '控江路家医团队',   amount: 8500,   date: '2026-02-22', status: 'NORMAL'  },
];

const CATEGORIES = ['全部', '医疗服务', '长护服务', '绩效'] as const;

const FinCosts: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState<string>('全部');

  const filtered = activeCategory === '全部'
    ? MOCK_COSTS
    : MOCK_COSTS.filter((r) => r.category === activeCategory);

  const totalAmount  = MOCK_COSTS.reduce((s, r) => s + r.amount, 0);
  const anomalyCount = MOCK_COSTS.filter((r) => r.status === 'ANOMALY').length;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center">
          <BarChart2 className="w-5 h-5 text-blue-600" />
        </div>
        <div>
          <h1 className="text-lg font-semibold text-gray-800">费用台账</h1>
          <p className="text-xs text-gray-400">费用明细 · 异常预警</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
          <p className="text-xs text-gray-400 mb-1">总费用</p>
          <p className="text-2xl font-bold text-gray-800">
            ¥{(totalAmount / 10000).toFixed(1)}万
          </p>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
          <p className="text-xs text-gray-400 mb-1">异常记录</p>
          <p className="text-2xl font-bold text-red-600">{anomalyCount}</p>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
          <p className="text-xs text-gray-400 mb-1">本月记录数</p>
          <p className="text-2xl font-bold text-gray-800">{MOCK_COSTS.length}</p>
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
              activeCategory === cat
                ? 'bg-blue-600 text-white'
                : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">记录ID</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">类别/子类</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">所属团队</th>
              <th className="text-right px-4 py-3 text-xs font-medium text-gray-500">金额</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500">日期</th>
              <th className="text-center px-4 py-3 text-xs font-medium text-gray-500">状态</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((record) => (
              <tr
                key={record.recordId}
                className={`border-b border-gray-50 last:border-0 ${
                  record.status === 'ANOMALY' ? 'bg-red-50/20' : ''
                }`}
              >
                <td className="px-4 py-3 text-gray-600 font-mono text-xs">{record.recordId}</td>
                <td className="px-4 py-3">
                  <span className="text-gray-800">{record.category}</span>
                  <span className="text-gray-400 mx-1">/</span>
                  <span className="text-gray-500">{record.subcategory}</span>
                </td>
                <td className="px-4 py-3 text-gray-700">{record.teamName}</td>
                <td className="px-4 py-3 text-right font-medium text-gray-800">
                  ¥{record.amount.toLocaleString()}
                </td>
                <td className="px-4 py-3 text-gray-500">{record.date}</td>
                <td className="px-4 py-3 text-center">
                  {record.status === 'ANOMALY' ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">
                      异常预警
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                      正常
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

export default FinCosts;
