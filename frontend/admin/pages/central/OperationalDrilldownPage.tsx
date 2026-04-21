import React, { useEffect, useState } from 'react';
import { AlertTriangle, FileText, ExternalLink } from 'lucide-react';
import { getCityProjects, getOperationalSnapshot, OperationalSnapshot, CityProject } from '../../api';
import { DataLevelBadge, SimulatedDataBanner } from '../../../shared/DataLevelBadge';

const OperationalDrilldownPage: React.FC = () => {
  const [cities, setCities] = useState<CityProject[]>([]);
  const [selectedCode, setSelectedCode] = useState('');
  const [snapshot, setSnapshot] = useState<OperationalSnapshot | undefined>();
  const [loading, setLoading] = useState(false);

  // Load cities on mount
  useEffect(() => {
    getCityProjects().then(data => {
      const online = data.filter(c => c.status !== 'offline');
      setCities(online);
      if (online.length > 0) setSelectedCode(online[0].cityCode);
    });
  }, []);

  // Load snapshot when selectedCode changes
  useEffect(() => {
    if (!selectedCode) return;
    setLoading(true);
    getOperationalSnapshot(selectedCode).then(data => {
      setSnapshot(data);
      setLoading(false);
    });
  }, [selectedCode]);

  return (
    <div className="p-6 space-y-5">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-xl font-black text-gray-900">运营摘要下钻</h2>
          <DataLevelBadge level="simulated" />
        </div>
        <p className="text-sm text-gray-400 mt-0.5">选择城市查看聚合运营数据（不含个人信息）</p>
      </div>
      <SimulatedDataBanner text="跨城市数据为演示模式 · 当前仅上海试点有真实数据" />

      {/* City selector */}
      <div className="flex gap-2">
        {cities.map(city => (
          <button
            key={city.cityCode}
            onClick={() => setSelectedCode(city.cityCode)}
            className={`px-4 py-2 rounded-xl text-sm font-bold border transition-colors ${
              selectedCode === city.cityCode
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-600 border-gray-200 hover:border-blue-400'
            }`}
          >
            {city.cityName}
          </button>
        ))}
      </div>

      {loading && <div className="text-center py-12 text-gray-400">加载中...</div>}

      {!loading && snapshot && (
        <div className="grid grid-cols-2 gap-4">
          {/* Left: workorders + alerts */}
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-gray-100 p-4">
              <p className="text-sm font-bold text-gray-700 mb-3">工单分布（共 {snapshot.openWorkorders} 条）</p>
              {Object.entries(snapshot.workordersByType).map(([type, count]) => {
                const labels: Record<string, string> = { followup: '随访', referral: '转诊', ltc: '长护', other: '其他' };
                const pct = snapshot.openWorkorders > 0 ? Math.round((count as number) / snapshot.openWorkorders * 100) : 0;
                return (
                  <div key={type} className="mb-2.5">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-gray-500">{labels[type]}</span>
                      <span className="font-bold text-gray-700">{count} 条 ({pct}%)</span>
                    </div>
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-400 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-white rounded-xl border border-gray-100 p-4">
              <p className="text-sm font-bold text-gray-700 mb-3">预警统计</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-red-50 rounded-xl p-3 text-center">
                  <AlertTriangle className="w-5 h-5 text-red-500 mx-auto mb-1" />
                  <p className="text-2xl font-black text-red-600">{snapshot.criticalAlerts}</p>
                  <p className="text-xs text-red-400">紧急预警</p>
                </div>
                <div className="bg-amber-50 rounded-xl p-3 text-center">
                  <AlertTriangle className="w-5 h-5 text-amber-500 mx-auto mb-1" />
                  <p className="text-2xl font-black text-amber-600">{snapshot.warningAlerts}</p>
                  <p className="text-xs text-amber-400">一般预警</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Care Gap */}
          <div className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-sm font-bold text-gray-700 mb-3">Care Gap 关闭率</p>
            <div className="space-y-4">
              {snapshot.careGapByType.map((gap, i) => (
                <div key={i}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-gray-600 font-medium">{gap.gapName}</span>
                    <span className={`font-black ${gap.closeRate >= 0.7 ? 'text-green-600' : gap.closeRate >= 0.5 ? 'text-amber-600' : 'text-red-500'}`}>
                      {(gap.closeRate * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden mb-1">
                    <div
                      className={`h-full rounded-full ${gap.closeRate >= 0.7 ? 'bg-green-500' : gap.closeRate >= 0.5 ? 'bg-amber-500' : 'bg-red-500'}`}
                      style={{ width: `${gap.closeRate * 100}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-gray-400">{gap.overdueCount} 条逾期未关闭</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Drill-down note */}
      <div className="bg-blue-50 rounded-xl border border-blue-100 p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FileText className="w-5 h-5 text-blue-500 shrink-0" />
          <div>
            <p className="text-sm font-bold text-blue-800">需要查看具体工单或参保人详情？</p>
            <p className="text-xs text-blue-500 mt-0.5">具体数据存储在城市实例内，需进入对应城市管理端查看</p>
          </div>
        </div>
        <button className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 shrink-0 ml-4">
          进入城市管理端 <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export default OperationalDrilldownPage;
