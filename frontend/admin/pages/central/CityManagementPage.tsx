import React, { useEffect, useState } from 'react';
import { Plus, Key, Edit2, Trash2, Building2, X, Copy } from 'lucide-react';
import { getCityProjects, CityProject } from '../../api';
import { DataLevelBadge, SimulatedDataBanner } from '../../../shared/DataLevelBadge';

const STATUS_CONFIG = {
  online:  { label: '在线',  color: 'bg-green-100 text-green-700' },
  warning: { label: '异常',  color: 'bg-amber-100 text-amber-700' },
  offline: { label: '离线',  color: 'bg-gray-100 text-gray-500' },
};

const generateApiKey = () =>
  `sk-hgi-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36)}`;

const CityManagementPage: React.FC = () => {
  const [cities, setCities] = useState<CityProject[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [generatedKey] = useState(generateApiKey);

  useEffect(() => {
    getCityProjects().then(data => { setCities(data); setLoading(false); });
  }, []);

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-black text-gray-900">城市项目管理</h2>
            <DataLevelBadge level="simulated" />
          </div>
          <p className="text-sm text-gray-400 mt-0.5">注册和管理各城市实例的接入配置</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-1.5 px-4 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" /> 新增城市实例
        </button>
      </div>
      <SimulatedDataBanner text="跨城市数据为演示模式 · 当前仅上海试点有真实数据" />

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              {['城市', '省份', '状态', '最后同步', 'API Endpoint', '操作'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-bold text-gray-400">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">加载中...</td></tr>
            ) : cities.map(city => {
              const s = STATUS_CONFIG[city.status];
              return (
                <tr key={city.cityCode} className="border-t border-gray-50 hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-gray-400" />
                      <span className="font-bold text-gray-800">{city.cityName}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{city.province}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${s.color}`}>{s.label}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 font-mono text-xs">{city.lastSyncAt}</td>
                  <td className="px-4 py-3">
                    <code className="text-[10px] bg-gray-100 px-2 py-0.5 rounded text-gray-600">
                      https://{city.cityCode.toLowerCase()}.hgi.com/api
                    </code>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg" title="编辑">
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button className="p-1.5 text-gray-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg" title="重置 API Key">
                        <Key className="w-3.5 h-3.5" />
                      </button>
                      <button className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg" title="删除">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add city modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-black text-gray-900">新增城市实例</h3>
              <button onClick={() => setShowAddModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              {[
                { label: '城市名称', placeholder: '如：武汉市' },
                { label: '省份', placeholder: '如：湖北' },
                { label: 'API 地址', placeholder: 'https://wh.hgi.com/api' },
              ].map(field => (
                <div key={field.label}>
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-1.5">{field.label}</label>
                  <input
                    type="text"
                    placeholder={field.placeholder}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                </div>
              ))}
              <div>
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-1.5">API Key（自动生成）</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={generatedKey}
                    className="flex-1 border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-gray-50 font-mono text-xs text-gray-600"
                  />
                  <button
                    onClick={() => navigator.clipboard.writeText(generatedKey)}
                    className="px-3 py-2 border border-gray-200 rounded-xl hover:bg-gray-50"
                    title="复制"
                  >
                    <Copy className="w-4 h-4 text-gray-400" />
                  </button>
                </div>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowAddModal(false)} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm font-bold text-gray-500 hover:bg-gray-50">取消</button>
              <button onClick={() => setShowAddModal(false)} className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700">确认新增</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CityManagementPage;
