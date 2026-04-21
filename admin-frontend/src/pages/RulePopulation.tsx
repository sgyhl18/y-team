import React, { useState, useEffect } from 'react';
import { Tags } from 'lucide-react';
import { getPopulationTags, PopulationTag } from '../api';

const CATEGORY_FILTERS = ['全部', '慢病', '风险', '行为', '人口学'] as const;
type CategoryFilter = (typeof CATEGORY_FILTERS)[number];

const CATEGORY_BADGE: Record<string, { label: string; color: string }> = {
  '慢病':  { label: '慢病',  color: 'bg-blue-50 text-blue-600' },
  '风险':  { label: '风险',  color: 'bg-red-50 text-red-600' },
  '行为':  { label: '行为',  color: 'bg-amber-50 text-amber-600' },
  '人口学': { label: '人口学', color: 'bg-purple-50 text-purple-600' },
};

const RulePopulation: React.FC = () => {
  const [tags, setTags] = useState<PopulationTag[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<CategoryFilter>('全部');

  useEffect(() => {
    getPopulationTags().then(data => {
      setTags(data);
      setLoading(false);
    });
  }, []);

  const filtered = activeFilter === '全部'
    ? tags
    : tags.filter(t => t.tagCategory === activeFilter);

  // Stats
  const countAll = tags.length;
  const countChronic = tags.filter(t => t.tagCategory === '慢病').length;
  const countRisk = tags.filter(t => t.tagCategory === '风险').length;
  const countOther = tags.filter(t => t.tagCategory === '行为' || t.tagCategory === '人口学').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
          <Tags className="w-5 h-5 text-blue-500" />
        </div>
        <div>
          <h1 className="text-xl font-black text-gray-900">人群标签库</h1>
          <p className="text-sm text-gray-500 mt-0.5">管理参保人群分类标签及判定规则</p>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: '全部标签', value: countAll, color: 'text-gray-800' },
          { label: '慢病类', value: countChronic, color: 'text-blue-600' },
          { label: '风险类', value: countRisk, color: 'text-red-600' },
          { label: '行为+人口类', value: countOther, color: 'text-amber-600' },
        ].map(stat => (
          <div key={stat.label} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
            <p className="text-xs text-gray-500 mb-1">{stat.label}</p>
            <p className={`text-2xl font-black ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Category filter tabs */}
      <div className="flex items-center gap-2">
        {CATEGORY_FILTERS.map(f => (
          <button
            key={f}
            onClick={() => setActiveFilter(f)}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors ${
              activeFilter === f
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Tag cards grid */}
      {loading ? (
        <div className="flex justify-center py-20 text-gray-400">
          <div className="animate-spin w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <p className="text-sm">该分类暂无标签</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {filtered.map(tag => {
            const badge = CATEGORY_BADGE[tag.tagCategory] ?? { label: tag.tagCategory, color: 'bg-gray-50 text-gray-600' };
            return (
              <div
                key={tag.tagId}
                className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-black text-gray-900">{tag.tagName}</span>
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${badge.color}`}>
                      {badge.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0 ml-2">
                    <div className={`w-2 h-2 rounded-full ${tag.active ? 'bg-emerald-500' : 'bg-gray-300'}`} />
                    <span className={`text-[11px] font-bold ${tag.active ? 'text-emerald-600' : 'text-gray-400'}`}>
                      {tag.active ? '启用' : '停用'}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 mb-4">
                  <div className="flex items-start gap-2">
                    <span className="text-[11px] text-gray-400 w-14 flex-shrink-0">判定条件</span>
                    <span className="text-[11px] text-gray-600">{tag.criteria}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-gray-400 w-14 flex-shrink-0">覆盖人数</span>
                    <span className="text-[11px] font-bold text-gray-700">{tag.memberCount.toLocaleString()}人</span>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    disabled
                    title="功能开发中"
                    className="px-3 py-1.5 rounded-lg border border-gray-200 text-[11px] font-bold text-gray-300 cursor-not-allowed"
                  >
                    {tag.active ? '停用' : '启用'}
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

export default RulePopulation;
