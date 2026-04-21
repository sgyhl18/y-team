import React, { useState } from 'react';
import { MapPin, ChevronRight } from 'lucide-react';

interface District {
  id: string;
  name: string;
  projects: number;
  contracted: number;
}

interface City {
  id: string;
  name: string;
  districts: District[];
}

const CITIES: City[] = [
  { id: 'C1', name: '上海市', districts: [
    { id: 'D1', name: '杨浦区', projects: 1, contracted: 3842 },
    { id: 'D2', name: '浦东新区', projects: 1, contracted: 5120 },
    { id: 'D3', name: '徐汇区', projects: 0, contracted: 0 },
  ]},
  { id: 'C2', name: '江苏省', districts: [
    { id: 'D4', name: '苏州工业园区', projects: 1, contracted: 2890 },
    { id: 'D5', name: '南京鼓楼区', projects: 0, contracted: 0 },
  ]},
];

const PlatformCities: React.FC = () => {
  const [selectedCityId, setSelectedCityId] = useState<string>(CITIES[0].id);

  const selectedCity = CITIES.find((c) => c.id === selectedCityId) ?? CITIES[0];

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
          <MapPin className="w-5 h-5 text-blue-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900">多城市配置</h1>
          <p className="text-sm text-gray-500">城市 · 区县 · 项目分布管理</p>
        </div>
      </div>

      {/* Two-column layout */}
      <div className="flex gap-5" style={{ alignItems: 'flex-start' }}>
        {/* Left: City List (40%) */}
        <div className="w-2/5 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
            <h2 className="text-sm font-semibold text-gray-700">城市列表</h2>
          </div>
          <ul>
            {CITIES.map((city) => (
              <li key={city.id}>
                <button
                  onClick={() => setSelectedCityId(city.id)}
                  className={`w-full text-left px-4 py-3.5 flex items-center justify-between transition-colors border-b border-gray-50 last:border-b-0 ${
                    selectedCityId === city.id
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <MapPin className={`w-4 h-4 ${selectedCityId === city.id ? 'text-blue-500' : 'text-gray-400'}`} />
                    <div>
                      <div className="font-medium text-sm">{city.name}</div>
                      <div className="text-xs text-gray-400">{city.districts.length}个区县</div>
                    </div>
                  </div>
                  <ChevronRight className={`w-4 h-4 ${selectedCityId === city.id ? 'text-blue-400' : 'text-gray-300'}`} />
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Right: District Table (60%) */}
        <div className="flex-1 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-700">{selectedCity.name} — 区县详情</h2>
            <button
              disabled
              title="功能开发中"
              className="cursor-not-allowed bg-gray-50 text-gray-300 text-xs px-3 py-1 rounded-lg border border-gray-100"
            >
              新增区县
            </button>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">区县名</th>
                <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">项目数</th>
                <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">签约人数</th>
                <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">状态</th>
                <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">操作</th>
              </tr>
            </thead>
            <tbody>
              {selectedCity.districts.map((district, idx) => (
                <tr key={district.id} className={`border-b border-gray-50 hover:bg-blue-50/30 transition-colors ${idx % 2 === 1 ? 'bg-gray-50/30' : ''}`}>
                  <td className="px-5 py-3.5 font-medium text-gray-900">{district.name}</td>
                  <td className="px-5 py-3.5 text-right text-gray-700">{district.projects}</td>
                  <td className="px-5 py-3.5 text-right font-semibold text-gray-800">
                    {district.contracted > 0 ? district.contracted.toLocaleString() : '—'}
                  </td>
                  <td className="px-5 py-3.5">
                    {district.projects > 0
                      ? <span className="inline-block text-xs font-medium px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700">已启用</span>
                      : <span className="inline-block text-xs font-medium px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-400">未启用</span>
                    }
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      disabled
                      title="功能开发中"
                      className="cursor-not-allowed bg-gray-50 text-gray-300 text-xs px-3 py-1 rounded-lg border border-gray-100"
                    >
                      配置
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default PlatformCities;
