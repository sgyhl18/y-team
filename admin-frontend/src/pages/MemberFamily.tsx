import React, { useEffect, useState } from 'react';
import { getFamilyUnits, FamilyUnit } from '../api';
import { Handshake, ChevronDown, ChevronRight } from 'lucide-react';

function hgiColor(score: number): { text: string; bg: string } {
  if (score >= 80) return { text: 'text-emerald-700', bg: 'bg-emerald-50' };
  if (score >= 60) return { text: 'text-blue-700',    bg: 'bg-blue-50'    };
  if (score >= 40) return { text: 'text-amber-700',   bg: 'bg-amber-50'   };
  return             { text: 'text-red-700',    bg: 'bg-red-50'     };
}

const RELATION_COLORS: Record<string, string> = {
  '本人': 'bg-blue-50 text-blue-700',
  '配偶': 'bg-rose-50 text-rose-700',
  '子女': 'bg-emerald-50 text-emerald-700',
  '父母': 'bg-purple-50 text-purple-700',
  '兄弟': 'bg-amber-50 text-amber-700',
  '姐妹': 'bg-pink-50 text-pink-700',
};

const MemberFamily: React.FC = () => {
  const [units, setUnits] = useState<FamilyUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  useEffect(() => {
    getFamilyUnits().then(setUnits).finally(() => setLoading(false));
  }, []);

  const totalMembers = units.reduce((s, u) => s + u.memberCount, 0);
  const avgHgi = units.length > 0
    ? Math.round(units.reduce((s, u) => s + u.hgiAvg, 0) / units.length)
    : 0;

  const toggleExpand = (id: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
          <Handshake className="w-5 h-5 text-indigo-500" /> 家庭单元管理
        </h1>
        <p className="text-xs text-gray-400 mt-0.5">家庭成员关系 · HGI均值 · 保障覆盖</p>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
          <p className="text-2xl font-black text-gray-900">{units.length}</p>
          <p className="text-xs text-gray-400 mt-0.5">家庭单元数</p>
        </div>
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
          <p className="text-2xl font-black text-blue-600">{totalMembers}</p>
          <p className="text-xs text-gray-400 mt-0.5">总成员数</p>
        </div>
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
          <p className={`text-2xl font-black ${hgiColor(avgHgi).text}`}>{avgHgi}</p>
          <p className="text-xs text-gray-400 mt-0.5">HGI均值</p>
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
                {['家庭ID', '主要成员', '成员数', '成员详情', 'HGI均值', '保障覆盖', '操作'].map(h => (
                  <th key={h} className="px-4 py-3 text-xs font-black text-gray-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {units.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-gray-300">
                    暂无家庭单元数据
                  </td>
                </tr>
              )}
              {units.map((unit, i) => {
                const isExpanded = expanded.has(unit.unitId);
                const hgiStyle = hgiColor(unit.hgiAvg);
                return (
                  <React.Fragment key={unit.unitId}>
                    {/* Main row */}
                    <tr className={`border-b border-gray-50 hover:bg-gray-50 transition-colors ${i % 2 === 1 ? 'bg-gray-50/30' : ''}`}>
                      {/* 家庭ID */}
                      <td className="px-4 py-3">
                        <span className="text-xs font-bold text-gray-500">{unit.unitId}</span>
                      </td>
                      {/* 主要成员 */}
                      <td className="px-4 py-3">
                        <span className="font-bold text-gray-900">{unit.primaryMember}</span>
                      </td>
                      {/* 成员数 */}
                      <td className="px-4 py-3">
                        <span className="text-xs font-black text-gray-700">{unit.memberCount} 人</span>
                      </td>
                      {/* 成员详情 */}
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {unit.members.map(m => (
                            <span
                              key={m.memberId}
                              className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md ${RELATION_COLORS[m.relation] ?? 'bg-gray-100 text-gray-600'}`}
                            >
                              {m.name}（{m.relation}）
                            </span>
                          ))}
                        </div>
                      </td>
                      {/* HGI均值 */}
                      <td className="px-4 py-3">
                        <span className={`text-sm font-black px-2.5 py-1 rounded-xl ${hgiStyle.bg} ${hgiStyle.text}`}>
                          {unit.hgiAvg.toFixed(0)}
                        </span>
                      </td>
                      {/* 保障覆盖 */}
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {unit.coverageProducts.map(p => (
                            <span key={p} className="text-[11px] bg-indigo-50 text-indigo-700 font-bold px-1.5 py-0.5 rounded-md">
                              {p}
                            </span>
                          ))}
                        </div>
                      </td>
                      {/* 操作 */}
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <button
                            onClick={() => toggleExpand(unit.unitId)}
                            className="flex items-center gap-1 text-[11px] px-2.5 py-1 bg-indigo-50 text-indigo-600 rounded-lg font-bold hover:bg-indigo-100 whitespace-nowrap"
                          >
                            {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                            {isExpanded ? '收起' : '展开'}
                          </button>
                          <button className="text-[11px] px-2.5 py-1 bg-blue-50 text-blue-600 rounded-lg font-bold hover:bg-blue-100 whitespace-nowrap">
                            查看档案
                          </button>
                        </div>
                      </td>
                    </tr>

                    {/* Expanded sub-rows */}
                    {isExpanded && unit.members.map(m => (
                      <tr key={`${unit.unitId}-${m.memberId}`} className="bg-indigo-50/30 border-b border-indigo-50">
                        <td className="pl-8 pr-4 py-2">
                          <span className="text-[11px] text-gray-400">{m.memberId}</span>
                        </td>
                        <td className="px-4 py-2">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-gradient-to-br from-indigo-300 to-blue-400 flex items-center justify-center text-white text-[10px] font-black">
                              {m.name.slice(0, 1)}
                            </span>
                            <span className="text-xs font-bold text-gray-800">{m.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2">
                          <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md ${RELATION_COLORS[m.relation] ?? 'bg-gray-100 text-gray-600'}`}>
                            {m.relation}
                          </span>
                        </td>
                        <td className="px-4 py-2">
                          <span className="text-xs text-gray-500">{m.age}岁</span>
                        </td>
                        <td colSpan={3} />
                      </tr>
                    ))}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default MemberFamily;
