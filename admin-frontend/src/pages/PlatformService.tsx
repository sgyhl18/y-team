import React, { useState } from 'react';
import { Package, Search } from 'lucide-react';

type ServiceStatus = 'ACTIVE' | 'INACTIVE';

const SERVICES = [
  { id: 'SV001', name: '家庭医生签约服务（标准版）', category: '医疗服务', price: '免费', unit: '年/人', status: 'ACTIVE' as ServiceStatus, usedIn: ['上海杨浦', '上海浦东', '苏州工业园'] },
  { id: 'SV002', name: '入户生活照护服务', category: '长护服务', price: '¥120', unit: '小时', status: 'ACTIVE' as ServiceStatus, usedIn: ['上海杨浦', '上海浦东'] },
  { id: 'SV003', name: '专科转诊协调服务', category: '转诊服务', price: '免费', unit: '次', status: 'ACTIVE' as ServiceStatus, usedIn: ['上海杨浦'] },
  { id: 'SV004', name: '远程健康问诊（AI辅助）', category: '数字健康', price: '¥30', unit: '次', status: 'INACTIVE' as ServiceStatus, usedIn: [] },
];

const CATEGORIES = ['全部', '医疗服务', '长护服务', '转诊服务', '数字健康'];

const CATEGORY_BADGE_COLORS: Record<string, string> = {
  '医疗服务': 'bg-blue-100 text-blue-700',
  '长护服务': 'bg-purple-100 text-purple-700',
  '转诊服务': 'bg-amber-100 text-amber-700',
  '数字健康': 'bg-teal-100 text-teal-700',
};

const PlatformService: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState('全部');
  const [search, setSearch] = useState('');

  const filtered = SERVICES.filter((s) => {
    const matchCat = activeCategory === '全部' || s.category === activeCategory;
    const matchSearch = search === '' || s.name.includes(search) || s.category.includes(search);
    return matchCat && matchSearch;
  });

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
          <Package className="w-5 h-5 text-blue-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900">服务产品库</h1>
          <p className="text-sm text-gray-500">全平台服务产品定义 · 定价 · 上下架</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex gap-1 bg-gray-100 p-1 rounded-xl">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`text-sm px-3 py-1.5 rounded-lg transition-colors font-medium ${
                activeCategory === cat ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="relative ml-auto">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索服务名称..."
            className="text-sm border border-gray-200 rounded-xl pl-8 pr-3 py-1.5 focus:outline-none focus:border-blue-300 w-52"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">服务名</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">类别</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">价格/单位</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">使用城市</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">状态</th>
              <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">操作</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((service, idx) => (
              <tr key={service.id} className={`border-b border-gray-50 hover:bg-blue-50/30 transition-colors ${idx % 2 === 1 ? 'bg-gray-50/30' : ''}`}>
                <td className="px-5 py-3.5 font-medium text-gray-900">{service.name}</td>
                <td className="px-5 py-3.5">
                  <span className={`inline-block text-xs font-medium px-2.5 py-0.5 rounded-full ${CATEGORY_BADGE_COLORS[service.category] ?? 'bg-gray-100 text-gray-600'}`}>
                    {service.category}
                  </span>
                </td>
                <td className="px-5 py-3.5 text-gray-600">
                  <span className="font-semibold text-gray-800">{service.price}</span>
                  <span className="text-gray-400 text-xs ml-1">/{service.unit}</span>
                </td>
                <td className="px-5 py-3.5">
                  <div className="flex flex-wrap gap-1">
                    {service.usedIn.length > 0 ? service.usedIn.map((city) => (
                      <span key={city} className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">{city}</span>
                    )) : <span className="text-xs text-gray-300">—</span>}
                  </div>
                </td>
                <td className="px-5 py-3.5">
                  {service.status === 'ACTIVE'
                    ? <span className="inline-block text-xs font-medium px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700">上架中</span>
                    : <span className="inline-block text-xs font-medium px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-500">已下架</span>
                  }
                </td>
                <td className="px-5 py-3.5 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      disabled
                      title="功能开发中"
                      className="cursor-not-allowed bg-gray-50 text-gray-300 text-xs px-3 py-1 rounded-lg border border-gray-100"
                    >
                      编辑
                    </button>
                    <button
                      disabled
                      title="功能开发中"
                      className="cursor-not-allowed bg-gray-50 text-gray-300 text-xs px-3 py-1 rounded-lg border border-gray-100"
                    >
                      {service.status === 'ACTIVE' ? '下架' : '上架'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-gray-400 text-sm">暂无匹配服务</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default PlatformService;
