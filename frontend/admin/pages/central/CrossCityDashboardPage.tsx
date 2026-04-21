import React, { useEffect, useState } from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { getCrossKpi, CrossCityKpi } from '../../api';

const KPI_TABS = [
  { key: 'serviceCompletionRate' as const, label: '服务完成率', target: 0.85 },
  { key: 'contractValidRate'     as const, label: '签约有效率', target: 0.85 },
  { key: 'careGapCloseRate'      as const, label: 'Care Gap关闭率', target: 0.70 },
  { key: 'followupCoverageRate'  as const, label: '随访覆盖率', target: 0.80 },
  { key: 'activeRate'            as const, label: '活跃参保人', target: 0.60 },
] as const;

type KpiKey = typeof KPI_TABS[number]['key'];

const CrossCityDashboardPage: React.FC = () => {
  const [kpiData, setKpiData] = useState<CrossCityKpi[]>([]);
  const [activeKpi, setActiveKpi] = useState<KpiKey>('serviceCompletionRate');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCrossKpi().then(data => { setKpiData(data); setLoading(false); });
  }, []);

  const currentTab = KPI_TABS.find(t => t.key === activeKpi)!;
  const sorted = [...kpiData].sort((a, b) => b[activeKpi] - a[activeKpi]);
  const avg = kpiData.length ? kpiData.reduce((s, d) => s + d[activeKpi], 0) / kpiData.length : 0;

  return (
    <div className="p-6 space-y-5">
      <div>
        <h2 className="text-xl font-black text-gray-900">跨城市 KPI 看板</h2>
        <p className="text-sm text-gray-400 mt-0.5">城市横向对比 · 当前均值 {(avg * 100).toFixed(1)}%</p>
      </div>

      {/* KPI Tab selector */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
        {KPI_TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveKpi(tab.key)}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-colors ${
              activeKpi === tab.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Comparison table */}
      {loading ? (
        <div className="text-center py-12 text-gray-400">加载中...</div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                {['排名', '城市', currentTab.label, `vs 目标 (${(currentTab.target * 100).toFixed(0)}%)`, '近7天趋势'].map(h => (
                  <th key={h} className="px-5 py-3 text-left text-xs font-bold text-gray-400">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map((city, idx) => {
                const val = city[activeKpi];
                const diff = val - currentTab.target;
                return (
                  <tr key={city.cityCode} className="border-t border-gray-50 hover:bg-gray-50">
                    <td className="px-5 py-3">
                      <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ${
                        idx === 0 ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-500'
                      }`}>{idx + 1}</span>
                    </td>
                    <td className="px-5 py-3 font-bold text-gray-800">{city.cityName}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className={`text-sm font-black ${val >= currentTab.target ? 'text-green-600' : 'text-red-500'}`}>
                          {(val * 100).toFixed(1)}%
                        </span>
                        <div className="w-24 h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${val >= currentTab.target ? 'bg-green-500' : val >= currentTab.target * 0.85 ? 'bg-amber-500' : 'bg-red-500'}`}
                            style={{ width: `${Math.min(val * 100, 100)}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <span className={`flex items-center gap-1 text-xs font-bold ${diff >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                        {diff >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                        {diff >= 0 ? '+' : ''}{(diff * 100).toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-end gap-0.5 h-5">
                        {city.trend.map((t, i) => (
                          <div
                            key={i}
                            className={`w-2 rounded-sm ${t >= currentTab.target ? 'bg-green-400' : 'bg-amber-400'}`}
                            style={{ height: `${Math.max(t * 100 * 0.2, 2)}px` }}
                          />
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="px-5 py-3 bg-gray-50 border-t border-gray-100 flex items-center justify-between text-xs text-gray-400">
            <span>全国均值：<span className="font-bold text-gray-700">{(avg * 100).toFixed(1)}%</span></span>
            <span>目标线：{(currentTab.target * 100).toFixed(0)}%</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default CrossCityDashboardPage;
