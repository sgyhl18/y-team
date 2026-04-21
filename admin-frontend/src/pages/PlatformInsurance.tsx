import React, { useState } from 'react';
import { Shield, Search } from 'lucide-react';

type InsuranceStatus = 'ACTIVE' | 'INACTIVE';

const PRODUCTS = [
  { id: 'PI001', name: '泰康护理宝Pro', supplier: '泰康人寿', category: '护理险', targetAge: '50-75岁', status: 'ACTIVE' as InsuranceStatus, cities: ['上海', '苏州'] },
  { id: 'PI002', name: '平安重疾守护2026', supplier: '平安人寿', category: '重疾险', targetAge: '30-60岁', status: 'ACTIVE' as InsuranceStatus, cities: ['上海'] },
  { id: 'PI003', name: '国寿康惠保Plus', supplier: '中国人寿', category: '医疗险', targetAge: '全年龄', status: 'ACTIVE' as InsuranceStatus, cities: ['上海', '苏州', '南京'] },
  { id: 'PI004', name: '太平洋意外宝', supplier: '太平洋保险', category: '意外险', targetAge: '18-70岁', status: 'INACTIVE' as InsuranceStatus, cities: [] },
];

const CATEGORIES = ['全部', '重疾险', '医疗险', '护理险', '意外险'];

const CATEGORY_BADGE_COLORS: Record<string, string> = {
  '护理险': 'bg-purple-100 text-purple-700',
  '重疾险': 'bg-red-100 text-red-700',
  '医疗险': 'bg-blue-100 text-blue-700',
  '意外险': 'bg-amber-100 text-amber-700',
};

const PlatformInsurance: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState('全部');
  const [search, setSearch] = useState('');

  const filtered = PRODUCTS.filter((p) => {
    const matchCat = activeCategory === '全部' || p.category === activeCategory;
    const matchSearch = search === '' || p.name.includes(search) || p.supplier.includes(search);
    return matchCat && matchSearch;
  });

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
          <Shield className="w-5 h-5 text-blue-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900">保险产品库</h1>
          <p className="text-sm text-gray-500">全平台商业险产品基础信息维护</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        {/* Category Tabs */}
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
        {/* Search */}
        <div className="relative ml-auto">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索产品名或保司..."
            className="text-sm border border-gray-200 rounded-xl pl-8 pr-3 py-1.5 focus:outline-none focus:border-blue-300 w-52"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">产品名</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">保司</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">类别</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">适用年龄</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">已配置城市</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">状态</th>
              <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">操作</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((product, idx) => (
              <tr key={product.id} className={`border-b border-gray-50 hover:bg-blue-50/30 transition-colors ${idx % 2 === 1 ? 'bg-gray-50/30' : ''}`}>
                <td className="px-5 py-3.5 font-medium text-gray-900">{product.name}</td>
                <td className="px-5 py-3.5 text-gray-600">{product.supplier}</td>
                <td className="px-5 py-3.5">
                  <span className={`inline-block text-xs font-medium px-2.5 py-0.5 rounded-full ${CATEGORY_BADGE_COLORS[product.category] ?? 'bg-gray-100 text-gray-600'}`}>
                    {product.category}
                  </span>
                </td>
                <td className="px-5 py-3.5 text-gray-600">{product.targetAge}</td>
                <td className="px-5 py-3.5">
                  <div className="flex flex-wrap gap-1">
                    {product.cities.length > 0 ? product.cities.map((city) => (
                      <span key={city} className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">{city}</span>
                    )) : <span className="text-xs text-gray-300">—</span>}
                  </div>
                </td>
                <td className="px-5 py-3.5">
                  {product.status === 'ACTIVE'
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
                      {product.status === 'ACTIVE' ? '下架' : '上架'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-gray-400 text-sm">暂无匹配产品</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default PlatformInsurance;
