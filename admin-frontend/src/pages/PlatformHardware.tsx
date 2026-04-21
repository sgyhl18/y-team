import React from 'react';
import { Cpu } from 'lucide-react';

const DEVICES = [
  { id: 'HW001', model: '鱼跃血压计YE690A', category: '血压计', firmware: 'v2.3.1', totalUnits: 280, bound: 245, unbound: 35 },
  { id: 'HW002', model: '乐普血糖仪AiCare', category: '血糖仪', firmware: 'v1.8.0', totalUnits: 190, bound: 178, unbound: 12 },
  { id: 'HW003', model: '怡和嘉业睡眠监测仪', category: '睡眠监测', firmware: 'v3.1.2', totalUnits: 80, bound: 72, unbound: 8 },
  { id: 'HW004', model: '数字峰流速仪PF100', category: '肺功能', firmware: 'v1.2.0', totalUnits: 50, bound: 38, unbound: 12 },
];

const PlatformHardware: React.FC = () => {
  const totalUnits = DEVICES.reduce((s, d) => s + d.totalUnits, 0);
  const totalBound = DEVICES.reduce((s, d) => s + d.bound, 0);
  const totalUnbound = DEVICES.reduce((s, d) => s + d.unbound, 0);
  const typeCount = DEVICES.length;

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
          <Cpu className="w-5 h-5 text-blue-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900">硬件设备管理</h1>
          <p className="text-sm text-gray-500">智能设备型号 · 绑定状态 · 固件版本</p>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: '设备总数', value: totalUnits, color: 'text-gray-900' },
          { label: '已绑定', value: totalBound, color: 'text-emerald-600' },
          { label: '未绑定', value: totalUnbound, color: 'text-amber-600' },
          { label: '设备类型数', value: typeCount, color: 'text-blue-600' },
        ].map((stat) => (
          <div key={stat.label} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 text-center">
            <div className={`text-2xl font-bold ${stat.color}`}>{stat.value}</div>
            <div className="text-xs text-gray-500 mt-1">{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">设备型号</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">类别</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">固件版本</th>
              <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">总数量</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3 w-40">已绑定</th>
              <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">未绑定</th>
              <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">操作</th>
            </tr>
          </thead>
          <tbody>
            {DEVICES.map((device, idx) => {
              const bindRate = Math.round((device.bound / device.totalUnits) * 100);
              return (
                <tr key={device.id} className={`border-b border-gray-50 hover:bg-blue-50/30 transition-colors ${idx % 2 === 1 ? 'bg-gray-50/30' : ''}`}>
                  <td className="px-5 py-3.5 font-medium text-gray-900">{device.model}</td>
                  <td className="px-5 py-3.5">
                    <span className="text-xs bg-gray-100 text-gray-600 px-2.5 py-0.5 rounded-full">{device.category}</span>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-gray-600">{device.firmware}</td>
                  <td className="px-5 py-3.5 text-right text-gray-800 font-semibold">{device.totalUnits}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-gray-100 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full"
                          style={{ width: `${bindRate}%` }}
                        />
                      </div>
                      <span className="text-xs text-gray-600 w-16 text-right">{device.bound} ({bindRate}%)</span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-right text-amber-600 font-semibold">{device.unbound}</td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      disabled
                      title="功能开发中"
                      className="cursor-not-allowed bg-gray-50 text-gray-300 text-xs px-3 py-1 rounded-lg border border-gray-100"
                    >
                      管理
                    </button>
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

export default PlatformHardware;
