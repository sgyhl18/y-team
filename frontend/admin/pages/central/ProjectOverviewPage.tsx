import React, { useEffect, useState } from 'react';
import { RefreshCw, AlertTriangle, CheckCircle, WifiOff } from 'lucide-react';
import { getCityProjects, CityProject } from '../../api';
import { DataLevelBadge, SimulatedDataBanner } from '../../../shared/DataLevelBadge';

const STATUS_CONFIG = {
  online:  { label: '在线', color: 'bg-green-100 text-green-700',  dot: 'bg-green-500' },
  warning: { label: '异常', color: 'bg-amber-100 text-amber-700',   dot: 'bg-amber-500' },
  offline: { label: '离线', color: 'bg-gray-100 text-gray-500',    dot: 'bg-gray-400'  },
};

const KpiBar: React.FC<{ value: number; label: string }> = ({ value, label }) => (
  <div>
    <div className="flex justify-between text-xs mb-1">
      <span className="text-gray-400">{label}</span>
      <span className="font-bold text-gray-700">{value > 0 ? `${(value * 100).toFixed(1)}%` : '—'}</span>
    </div>
    <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
      <div
        className={`h-full rounded-full ${value >= 0.8 ? 'bg-green-500' : value >= 0.6 ? 'bg-amber-500' : 'bg-red-500'}`}
        style={{ width: `${value * 100}%` }}
      />
    </div>
  </div>
);

const ProjectOverviewPage: React.FC = () => {
  const [cities, setCities] = useState<CityProject[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCityProjects().then(data => { setCities(data); setLoading(false); });
  }, []);

  const onlineCount  = cities.filter(c => c.status === 'online').length;
  const warningCount = cities.filter(c => c.status === 'warning').length;
  const totalEnrollees = cities.reduce((s, c) => s + c.enrolleeCount, 0);

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-black text-gray-900">项目总览</h2>
            <DataLevelBadge level="simulated" />
          </div>
          <p className="text-sm text-gray-400 mt-0.5">各城市实例运行状态与关键指标</p>
        </div>
        <button className="flex items-center gap-1.5 px-4 py-2 border border-gray-200 rounded-xl text-sm text-gray-500 hover:bg-gray-50">
          <RefreshCw className="w-3.5 h-3.5" /> 刷新
        </button>
      </div>
      <SimulatedDataBanner text="跨城市数据为演示模式 · 当前仅上海试点有真实数据" />

      {/* 汇总卡片 */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: '城市实例', value: cities.length, unit: '个', color: 'text-blue-600' },
          { label: '在线实例', value: onlineCount,   unit: '个', color: 'text-green-600' },
          { label: '需关注',   value: warningCount,  unit: '个', color: 'text-amber-600' },
          { label: '总签约人数', value: totalEnrollees.toLocaleString(), unit: '人', color: 'text-gray-800' },
        ].map(card => (
          <div key={card.label} className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-xs text-gray-400 mb-1">{card.label}</p>
            <p className={`text-2xl font-black ${card.color}`}>
              {card.value}<span className="text-sm font-normal text-gray-400 ml-1">{card.unit}</span>
            </p>
          </div>
        ))}
      </div>

      {/* 城市卡片 Grid */}
      {loading ? (
        <div className="text-center py-12 text-gray-400">加载中...</div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {cities.map(city => {
            const s = STATUS_CONFIG[city.status];
            return (
              <div key={city.cityCode} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <p className="font-bold text-gray-900">{city.cityName}</p>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${s.color}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
                        {s.label}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400">{city.province} · 上次同步：{city.lastSyncAt}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-black text-gray-900">{city.enrolleeCount.toLocaleString()}</p>
                    <p className="text-[10px] text-gray-400">签约人数</p>
                  </div>
                </div>

                {city.status !== 'offline' ? (
                  <div className="space-y-2.5">
                    <KpiBar value={city.serviceCompletionRate} label="服务完成率" />
                    <KpiBar value={city.contractValidRate}     label="签约有效率" />
                    <KpiBar value={city.careGapCloseRate}      label="Care Gap 关闭率" />
                  </div>
                ) : (
                  <div className="flex items-center justify-center py-4 text-gray-300 gap-2">
                    <WifiOff className="w-5 h-5" />
                    <span className="text-sm">实例离线，数据暂不可用</span>
                  </div>
                )}

                {city.status !== 'offline' && (
                  <div className="mt-4 pt-3 border-t border-gray-50 flex items-center justify-between text-xs text-gray-400">
                    <span>
                      {city.criticalAlerts > 0
                        ? <span className="text-red-500 font-bold flex items-center gap-1"><AlertTriangle className="w-3 h-3" />{city.criticalAlerts} 条紧急预警</span>
                        : <span className="text-green-600 flex items-center gap-1"><CheckCircle className="w-3 h-3" />无紧急预警</span>
                      }
                    </span>
                    <span>{city.openWorkorders} 条待处理工单</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ProjectOverviewPage;
