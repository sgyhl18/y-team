import React, { useEffect, useState } from 'react';
import { getMembers, Member } from '../api';
import { Users } from 'lucide-react';

const HGI_STYLE: Record<Member['hgiLevel'], { bg: string; text: string }> = {
  A: { bg: 'bg-emerald-50', text: 'text-emerald-700' },
  B: { bg: 'bg-blue-50',    text: 'text-blue-700'    },
  C: { bg: 'bg-amber-50',   text: 'text-amber-700'   },
  D: { bg: 'bg-red-50',     text: 'text-red-700'     },
};

const RISK_DOT: Record<Member['riskColor'], string> = {
  RED:    'bg-red-500',
  YELLOW: 'bg-amber-400',
  BLUE:   'bg-blue-400',
};

const RISK_LABEL: Record<Member['riskColor'], string> = {
  RED:    '高风险',
  YELLOW: '中风险',
  BLUE:   '低风险',
};

const TAG_STYLE: Record<string, string> = {
  HTN: 'bg-blue-50 text-blue-600',
  DM:  'bg-purple-50 text-purple-600',
};

const CONTRACT_STYLE: Record<string, { bg: string; text: string; label: string }> = {
  ACTIVE:     { bg: 'bg-emerald-50', text: 'text-emerald-700', label: '有效' },
  PENDING:    { bg: 'bg-amber-50',   text: 'text-amber-700',   label: '待签' },
  SUSPENDED:  { bg: 'bg-gray-100',   text: 'text-gray-600',    label: '暂停' },
  TERMINATED: { bg: 'bg-red-50',     text: 'text-red-600',     label: '终止' },
  EXPIRED:    { bg: 'bg-gray-100',   text: 'text-gray-500',    label: '过期' },
};

type RiskFilter = 'ALL' | 'RED' | 'YELLOW' | 'BLUE';
type LevelFilter = 'ALL' | 'A' | 'B' | 'C' | 'D';

const MemberList: React.FC = () => {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('ALL');
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('ALL');

  useEffect(() => {
    getMembers().then(setMembers).finally(() => setLoading(false));
  }, []);

  const filtered = members.filter(m => {
    if (search && !m.name.includes(search)) return false;
    if (riskFilter !== 'ALL' && m.riskColor !== riskFilter) return false;
    if (levelFilter !== 'ALL' && m.hgiLevel !== levelFilter) return false;
    return true;
  });

  const stats = [
    { label: '总签约人数',      val: members.length,                                               color: 'text-gray-900'   },
    { label: '高风险(RED)',      val: members.filter(m => m.riskColor === 'RED').length,            color: 'text-red-600'    },
    { label: '慢病患者',         val: members.filter(m => m.chronicTags.length > 0).length,         color: 'text-purple-600' },
    { label: 'HGI-D级预警',     val: members.filter(m => m.hgiLevel === 'D').length,               color: 'text-orange-500' },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
          <Users className="w-5 h-5 text-blue-500" /> 参保人列表
        </h1>
        <p className="text-xs text-gray-400 mt-0.5">参保人健康档案 · 风险评级 · 服务状态</p>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-4 gap-3">
        {stats.map(s => (
          <div key={s.label} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
            <p className={`text-2xl font-black ${s.color}`}>{s.val}</p>
            <p className="text-xs text-gray-400 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Search + Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          placeholder="按姓名搜索..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="px-3 py-1.5 text-sm border border-gray-200 rounded-xl bg-white text-gray-700 placeholder-gray-300 focus:outline-none focus:ring-1 focus:ring-blue-300 w-52"
        />

        {/* Risk filter chips */}
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-gray-400 font-bold">风险颜色:</span>
          {(['ALL', 'RED', 'YELLOW', 'BLUE'] as RiskFilter[]).map(r => (
            <button
              key={r}
              onClick={() => setRiskFilter(r)}
              className={`px-3 py-1 text-xs font-bold rounded-xl transition-all ${
                riskFilter === r
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              {r === 'ALL' ? '全部' : r === 'RED' ? '高' : r === 'YELLOW' ? '中' : '低'}
            </button>
          ))}
        </div>

        {/* HGI level chips */}
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-gray-400 font-bold">HGI等级:</span>
          {(['ALL', 'A', 'B', 'C', 'D'] as LevelFilter[]).map(l => (
            <button
              key={l}
              onClick={() => setLevelFilter(l)}
              className={`px-3 py-1 text-xs font-bold rounded-xl transition-all ${
                levelFilter === l
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              {l === 'ALL' ? '全部' : l}
            </button>
          ))}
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
                {['姓名/性别/年龄', '保险类型', 'HGI指数', '风险', '慢病标签', '最近服务', '状态', '操作'].map(h => (
                  <th key={h} className="px-4 py-3 text-xs font-black text-gray-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm text-gray-300">
                    暂无符合条件的参保人
                  </td>
                </tr>
              )}
              {filtered.map((m, i) => {
                const hgiStyle = HGI_STYLE[m.hgiLevel];
                const contractStyle = CONTRACT_STYLE[m.contractStatus] ?? { bg: 'bg-gray-100', text: 'text-gray-500', label: m.contractStatus };
                return (
                  <tr key={m.memberId} className={`border-b border-gray-50 hover:bg-gray-50 transition-colors ${i % 2 === 1 ? 'bg-gray-50/30' : ''}`}>
                    {/* 姓名/性别/年龄 */}
                    <td className="px-4 py-3">
                      <div className="font-bold text-gray-900">{m.name}</div>
                      <div className="text-[11px] text-gray-400">{m.gender} · {m.age}岁</div>
                      <div className="text-[11px] text-gray-300">{m.idMasked}</div>
                    </td>
                    {/* 保险类型 */}
                    <td className="px-4 py-3">
                      <span className="text-xs text-gray-600">{m.insuranceType}</span>
                    </td>
                    {/* HGI指数 */}
                    <td className="px-4 py-3">
                      <span className={`text-xs font-black px-2.5 py-1 rounded-xl ${hgiStyle.bg} ${hgiStyle.text}`}>
                        {m.hgiScore} · {m.hgiLevel}级
                      </span>
                    </td>
                    {/* 风险 */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${RISK_DOT[m.riskColor]}`} />
                        <span className="text-xs text-gray-600">{RISK_LABEL[m.riskColor]}</span>
                      </div>
                    </td>
                    {/* 慢病标签 */}
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {m.chronicTags.length === 0 ? (
                          <span className="text-xs text-gray-300">无</span>
                        ) : m.chronicTags.map(tag => (
                          <span
                            key={tag}
                            className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md ${TAG_STYLE[tag] ?? 'bg-gray-100 text-gray-600'}`}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </td>
                    {/* 最近服务 */}
                    <td className="px-4 py-3">
                      <span className="text-xs text-gray-500">
                        {m.lastServiceDate ?? <span className="text-gray-300">暂无</span>}
                      </span>
                    </td>
                    {/* 状态 */}
                    <td className="px-4 py-3">
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-lg ${contractStyle.bg} ${contractStyle.text}`}>
                        {contractStyle.label}
                      </span>
                    </td>
                    {/* 操作 */}
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1">
                        <button className="text-[11px] px-2.5 py-1 bg-blue-50 text-blue-600 rounded-lg font-bold hover:bg-blue-100 whitespace-nowrap">
                          查看档案
                        </button>
                        <button className="text-[11px] px-2.5 py-1 bg-amber-50 text-amber-600 rounded-lg font-bold hover:bg-amber-100 whitespace-nowrap">
                          生成工单
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default MemberList;
