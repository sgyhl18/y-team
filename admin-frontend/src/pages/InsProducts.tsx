import React, { useEffect, useState } from 'react';
import { Package, Star } from 'lucide-react';
import { getInsuranceProducts, InsuranceProduct } from '../api';

type Category = '全部' | '重疾险' | '医疗险' | '护理险' | '意外险';

const CATEGORIES: Category[] = ['全部', '重疾险', '医疗险', '护理险', '意外险'];

const CATEGORY_BADGE: Record<string, string> = {
  '护理险': 'bg-teal-50 text-teal-600',
  '重疾险': 'bg-red-50 text-red-600',
  '医疗险': 'bg-blue-50 text-blue-600',
  '意外险': 'bg-orange-50 text-orange-600',
};

const InsProducts: React.FC = () => {
  const [products, setProducts] = useState<InsuranceProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Category>('全部');

  useEffect(() => {
    getInsuranceProducts().then(setProducts).finally(() => setLoading(false));
  }, []);

  const filtered = activeTab === '全部'
    ? products
    : products.filter(p => p.category === activeTab);

  const countByCategory = (cat: string) => products.filter(p => p.category === cat).length;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
          <Package className="w-5 h-5 text-blue-500" />
          产品匹配推荐
        </h1>
        <p className="text-xs text-gray-400 mt-0.5">商业健康险产品库</p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
          <p className="text-2xl font-black text-gray-900">{products.length}</p>
          <p className="text-xs text-gray-400 mt-0.5">全部产品数</p>
        </div>
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
          <p className="text-2xl font-black text-red-600">{countByCategory('重疾险')}</p>
          <p className="text-xs text-gray-400 mt-0.5">重疾险</p>
        </div>
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
          <p className="text-2xl font-black text-blue-600">{countByCategory('医疗险')}</p>
          <p className="text-xs text-gray-400 mt-0.5">医疗险</p>
        </div>
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
          <p className="text-2xl font-black text-teal-600">{countByCategory('护理险')}</p>
          <p className="text-xs text-gray-400 mt-0.5">护理险</p>
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex gap-2 flex-wrap">
        {CATEGORIES.map(cat => (
          <button
            key={cat}
            onClick={() => setActiveTab(cat)}
            className={`px-4 py-1.5 text-xs font-bold rounded-xl transition-all ${
              activeTab === cat
                ? 'bg-blue-600 text-white'
                : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Product grid */}
      {loading ? (
        <div className="flex items-center justify-center h-40 text-sm text-gray-300">加载中...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center text-sm text-gray-300">
          暂无该类别产品
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {filtered.map(product => {
            const badgeClass = CATEGORY_BADGE[product.category] ?? 'bg-gray-50 text-gray-600';
            const matchColor = product.matchScore >= 90 ? 'text-emerald-600' : 'text-blue-600';

            return (
              <div
                key={product.productId}
                className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex flex-col gap-3"
              >
                {/* Top row: name + category badge */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-black text-gray-900 text-sm">{product.productName}</div>
                    <div className="text-[11px] text-gray-400 mt-0.5">{product.insurer}</div>
                  </div>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-lg whitespace-nowrap ${badgeClass}`}>
                    {product.category}
                  </span>
                </div>

                {/* Price + age */}
                <div className="flex items-center gap-3 text-xs text-gray-600">
                  <span className="font-black text-gray-900 text-base">¥{product.monthlyPremium}<span className="text-xs font-normal text-gray-400">/月</span></span>
                  <span className="text-gray-400">{product.targetAge}</span>
                </div>

                {/* Coverage */}
                <div className="text-xs text-gray-500 bg-gray-50 rounded-xl px-3 py-2">
                  {product.coverage}
                </div>

                {/* Match score + active users */}
                <div className="flex items-center gap-2">
                  <span className={`flex items-center gap-0.5 text-xs font-black ${matchColor}`}>
                    <Star className="w-3.5 h-3.5 fill-current" />
                    {product.matchScore}分匹配
                  </span>
                  <span className="text-[11px] text-gray-400">{product.activeUsers.toLocaleString()}人在用</span>
                </div>

                {/* Buttons */}
                <div className="flex gap-2 pt-1">
                  <button
                    disabled
                    className="flex-1 text-xs py-1.5 rounded-xl border border-gray-200 text-gray-400 cursor-not-allowed font-bold"
                  >
                    查看详情
                  </button>
                  <button className="flex-1 text-xs py-1.5 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700 transition-colors">
                    推荐给用户
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default InsProducts;
