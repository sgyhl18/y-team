import React, { useEffect, useState } from 'react';
import { Shield } from 'lucide-react';
import { getInsuranceAssessments, InsuranceAssessment } from '../api';

const InsAssessment: React.FC = () => {
  const [assessments, setAssessments] = useState<InsuranceAssessment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getInsuranceAssessments().then(setAssessments).finally(() => setLoading(false));
  }, []);

  const withGap = assessments.filter(a => a.coverageGap.length > 0).length;
  const highGap = assessments.filter(a => a.gapScore >= 70).length;

  const getBarColor = (score: number) => {
    if (score >= 70) return 'bg-red-500';
    if (score >= 40) return 'bg-amber-400';
    return 'bg-emerald-500';
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
          <Shield className="w-5 h-5 text-blue-500" />
          参保人保障评估
        </h1>
        <p className="text-xs text-gray-400 mt-0.5">保障缺口分析与个性化推荐</p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
          <p className="text-2xl font-black text-blue-600">{assessments.length}</p>
          <p className="text-xs text-gray-400 mt-0.5">总评估人数</p>
        </div>
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
          <p className="text-2xl font-black text-amber-500">{withGap}</p>
          <p className="text-xs text-gray-400 mt-0.5">有保障缺口</p>
        </div>
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
          <p className="text-2xl font-black text-red-500">{highGap}</p>
          <p className="text-xs text-gray-400 mt-0.5">高缺口(≥70分)</p>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-40 text-sm text-gray-300">加载中...</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50 text-left">
                {['姓名/年龄', '慢病标签', '现有保障', '保障缺口', '缺口评分', '建议行动', '操作'].map(h => (
                  <th key={h} className="px-4 py-3 text-xs font-black text-gray-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {assessments.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-gray-300">
                    暂无评估数据
                  </td>
                </tr>
              )}
              {assessments.map((a, i) => (
                <tr key={a.memberId} className={`border-b border-gray-50 hover:bg-gray-50 ${i % 2 ? 'bg-gray-50/30' : ''}`}>
                  {/* 姓名/年龄 */}
                  <td className="px-4 py-3">
                    <div className="font-bold text-gray-900">{a.memberName}</div>
                    <div className="text-[11px] text-gray-400">{a.age}岁</div>
                  </td>

                  {/* 慢病标签 */}
                  <td className="px-4 py-3">
                    <div className="flex gap-1 flex-wrap">
                      {a.chronicTags.length === 0 && (
                        <span className="text-xs text-gray-300">无</span>
                      )}
                      {a.chronicTags.map(tag => (
                        <span
                          key={tag}
                          className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md ${
                            tag === 'HTN'
                              ? 'bg-blue-50 text-blue-600'
                              : 'bg-purple-50 text-purple-600'
                          }`}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </td>

                  {/* 现有保障 */}
                  <td className="px-4 py-3">
                    <div className="text-xs text-gray-500">
                      {a.currentProducts.length > 0 ? a.currentProducts.join('、') : '无'}
                    </div>
                  </td>

                  {/* 保障缺口 */}
                  <td className="px-4 py-3">
                    <div className="flex gap-1 flex-wrap">
                      {a.coverageGap.length === 0 && (
                        <span className="text-xs text-gray-300">无缺口</span>
                      )}
                      {a.coverageGap.map(gap => (
                        <span
                          key={gap}
                          className="bg-red-50 text-red-600 rounded-lg px-2 py-0.5 text-xs font-bold"
                        >
                          {gap}
                        </span>
                      ))}
                    </div>
                  </td>

                  {/* 缺口评分 */}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 min-w-[100px]">
                      <div className="flex-1 bg-gray-100 rounded-full h-1.5 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${getBarColor(a.gapScore)}`}
                          style={{ width: `${a.gapScore}%` }}
                        />
                      </div>
                      <span className={`text-xs font-black whitespace-nowrap ${
                        a.gapScore >= 70 ? 'text-red-600' : a.gapScore >= 40 ? 'text-amber-500' : 'text-emerald-600'
                      }`}>
                        {a.gapScore}分
                      </span>
                    </div>
                  </td>

                  {/* 建议行动 */}
                  <td className="px-4 py-3">
                    <div className="text-xs text-gray-600 truncate max-w-40">{a.recommendedAction}</div>
                  </td>

                  {/* 操作 */}
                  <td className="px-4 py-3">
                    <button className="text-xs px-2.5 py-1 bg-blue-50 text-blue-600 rounded-lg font-bold hover:bg-blue-100 whitespace-nowrap">
                      推荐产品
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default InsAssessment;
