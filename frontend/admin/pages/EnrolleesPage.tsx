import React, { useEffect, useState } from 'react';
import { Search, Users, ChevronRight, Shield, Activity, UserCheck } from 'lucide-react';
import { getEnrolleesPage, getEnrolleeSummary, EnrolleeListItem, EnrolleeSummary } from '../api';
import Pagination from '../components/Pagination';

// ── Helpers ────────────────────────────────────────────────────────────────

const riskBadge = (r: string) => {
  const map: Record<string, string> = {
    R1: 'bg-green-100 text-green-700 border border-green-200',
    R2: 'bg-blue-100 text-blue-700 border border-blue-200',
    R3: 'bg-amber-100 text-amber-700 border border-amber-200',
    R4: 'bg-red-100 text-red-700 border border-red-200',
  };
  return map[r] ?? 'bg-gray-100 text-gray-600';
};

const statusBadge = (s: string) => {
  if (s === '在管') return 'bg-green-100 text-green-700';
  if (s === '暂停') return 'bg-amber-100 text-amber-700';
  return 'bg-gray-100 text-gray-500';
};

const hgiColor = (score: number) =>
  score >= 75 ? 'text-green-600' : score >= 55 ? 'text-amber-500' : 'text-red-500';

const ScoreBar = ({ score, color }: { score: number; color: string }) => (
  <div className="flex items-center gap-1.5">
    <div className="w-14 bg-gray-100 rounded-full h-1.5 overflow-hidden">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min(score, 100)}%` }} />
    </div>
    <span className="text-xs font-bold text-gray-600 w-5 text-right">{score}</span>
  </div>
);

// ── Stats cards ────────────────────────────────────────────────────────────

interface StatCardProps { label: string; value: number; color: string; icon: React.ReactNode }
const StatCard: React.FC<StatCardProps> = ({ label, value, color, icon }) => (
  <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border ${color}`}>
    <div className="opacity-70">{icon}</div>
    <div>
      <p className="text-2xl font-black">{value}</p>
      <p className="text-xs opacity-70 font-medium">{label}</p>
    </div>
  </div>
);

// ── Main ───────────────────────────────────────────────────────────────────

interface Props { onSelect: (key: string) => void; }

const EnrolleesPage: React.FC<Props> = ({ onSelect }) => {
  const [list, setList]         = useState<EnrolleeListItem[]>([]);
  const [loading, setLoading]   = useState(true);
  const [page, setPage]         = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [search, setSearch]     = useState('');
  const [filterRisk, setFilterRisk]     = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterTag, setFilterTag]       = useState('');
  const [summary, setSummary]   = useState<EnrolleeSummary>({ total: 0, activeCount: 0, highRiskCount: 0, ltcCount: 0 });

  useEffect(() => {
    setLoading(true);
    Promise.all([
      getEnrolleesPage({ page, size: 100 }),
      getEnrolleeSummary(),
    ])
      .then(([paged, summaryData]) => {
        setList(paged.content ?? []);
        setTotalPages(paged.totalPages ?? 0);
        setTotalElements(paged.totalElements ?? 0);
        setSummary(summaryData);
      })
      .catch(() => { setList([]); })
      .finally(() => setLoading(false));
  }, [page]);

  // 收集所有 tag
  const allTags = Array.from(new Set(list.flatMap(e => e.tags))).sort();

  const filtered = list.filter(e => {
    const q = search.toLowerCase();
    const matchSearch = !q || e.name.toLowerCase().includes(q) || e.insuranceIdMasked.includes(q);
    const matchRisk   = !filterRisk   || e.riskLevel === filterRisk;
    const matchStatus = !filterStatus || e.serviceStatus === filterStatus;
    const matchTag    = !filterTag    || (e.tags ?? []).includes(filterTag);
    return matchSearch && matchRisk && matchStatus && matchTag;
  });

  return (
    <div className="p-6 space-y-5">
      {/* 页头 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" />
            参保人档案
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            以参保人为主索引，查看个人健康保障全档案
          </p>
        </div>
        <div className="text-sm text-gray-400">
          当前页 <span className="font-bold text-gray-700">{filtered.length}</span> 人 / 总计 {totalElements}
        </div>
      </div>

      {/* 统计卡 */}
      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="在管人数" value={summary.activeCount}
          color="bg-blue-50 border-blue-200 text-blue-800"
          icon={<UserCheck className="w-5 h-5 text-blue-500" />}
        />
        <StatCard
          label="高风险（R3/R4）" value={summary.highRiskCount}
          color="bg-red-50 border-red-200 text-red-800"
          icon={<Activity className="w-5 h-5 text-red-500" />}
        />
        <StatCard
          label="长护险在服" value={summary.ltcCount}
          color="bg-purple-50 border-purple-200 text-purple-800"
          icon={<Shield className="w-5 h-5 text-purple-500" />}
        />
        <StatCard
          label="参保人总数" value={summary.total}
          color="bg-gray-50 border-gray-200 text-gray-800"
          icon={<Users className="w-5 h-5 text-gray-500" />}
        />
      </div>

      {/* 搜索+筛选 */}
      <div className="flex gap-3 flex-wrap items-center bg-white border border-gray-200 rounded-xl px-4 py-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            className="w-full pl-9 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
            placeholder="搜索姓名 / 参保号"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select
          className="border border-gray-200 bg-gray-50 rounded-lg px-3 py-1.5 text-sm focus:outline-none"
          value={filterRisk}
          onChange={e => setFilterRisk(e.target.value)}
        >
          <option value="">全部风险等级</option>
          {(['R1', 'R2', 'R3', 'R4'] as const).map(r => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
        <select
          className="border border-gray-200 bg-gray-50 rounded-lg px-3 py-1.5 text-sm focus:outline-none"
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
        >
          <option value="">全部服务状态</option>
          {['在管', '暂停', '已终止'].map(s => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          className="border border-gray-200 bg-gray-50 rounded-lg px-3 py-1.5 text-sm focus:outline-none"
          value={filterTag}
          onChange={e => setFilterTag(e.target.value)}
        >
          <option value="">全部慢病标签</option>
          {allTags.map(t => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
        {(search || filterRisk || filterStatus || filterTag) && (
          <button
            className="text-xs text-gray-400 hover:text-gray-600 underline"
            onClick={() => { setSearch(''); setFilterRisk(''); setFilterStatus(''); setFilterTag(''); }}
          >
            重置
          </button>
        )}
      </div>

      {/* 表格 */}
      {loading ? (
        <div className="text-center py-16 text-gray-400 text-sm">加载中…</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400 text-sm">没有符合条件的参保人</div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                {[
                  '参保人', '险种 · 参保号', '归属团队', '人群分类', '标签',
                  'HGI综合', 'H / P 分', '风险', '服务状态', '最近活动', '',
                ].map(h => (
                  <th
                    key={h}
                    className="text-left px-4 py-3 text-xs font-semibold text-gray-500 whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(e => (
                <tr
                  key={e.personaKey}
                  className="hover:bg-blue-50/60 cursor-pointer transition-colors group"
                  onClick={() => onSelect(e.personaKey)}
                >
                  {/* 参保人 */}
                  <td className="px-4 py-3">
                    <div className="font-semibold text-gray-900">{e.name}</div>
                    <div className="text-xs text-gray-400 mt-0.5">
                      {e.gender}&nbsp;&nbsp;{e.age}岁
                    </div>
                  </td>

                  {/* 险种·参保号 */}
                  <td className="px-4 py-3">
                    <div className="text-gray-700 text-xs">{e.insuranceType}</div>
                    <div className="text-xs text-gray-400 mt-0.5 font-mono">{e.insuranceIdMasked}</div>
                  </td>

                  {/* 归属团队 */}
                  <td className="px-4 py-3">
                    <div className="text-gray-700 text-xs">{e.teamName}</div>
                    <div className="text-xs text-gray-400 mt-0.5">{e.doctorName}</div>
                  </td>

                  {/* 人群分类 */}
                  <td className="px-4 py-3">
                    <span className="text-xs text-gray-600">{e.populationCategory || '-'}</span>
                  </td>

                  {/* 标签 */}
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1 max-w-36">
                      {(e.tags ?? []).map(t => (
                        <span key={t} className="px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded text-[11px]">
                          {t}
                        </span>
                      ))}
                      {e.isLtcEligible && (
                        <span className="px-1.5 py-0.5 bg-purple-100 text-purple-600 rounded text-[11px] font-semibold">
                          长护
                        </span>
                      )}
                    </div>
                  </td>

                  {/* HGI 综合 */}
                  <td className="px-4 py-3">
                    <span className={`text-xl font-black ${hgiColor(e.hgiScore)}`}>
                      {e.hgiScore}
                    </span>
                  </td>

                  {/* H / P 分 */}
                  <td className="px-4 py-3 space-y-1.5">
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-blue-500 font-bold w-3">H</span>
                      <ScoreBar score={e.hScore} color="bg-blue-400" />
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-emerald-500 font-bold w-3">P</span>
                      <ScoreBar score={e.pScore} color="bg-emerald-400" />
                    </div>
                  </td>

                  {/* 风险 */}
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${riskBadge(e.riskLevel)}`}>
                      {e.riskLevel}
                    </span>
                  </td>

                  {/* 服务状态 */}
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${statusBadge(e.serviceStatus)}`}>
                      {e.serviceStatus}
                    </span>
                  </td>

                  {/* 最近活动 */}
                  <td className="px-4 py-3 text-xs text-gray-400 whitespace-nowrap">
                    {e.lastActivityDate}
                  </td>

                  {/* 操作 */}
                  <td className="px-4 py-3">
                    <button className="flex items-center gap-1 text-blue-600 group-hover:text-blue-800 text-xs font-medium whitespace-nowrap transition-colors">
                      查看档案
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination
            page={page}
            totalPages={totalPages}
            totalElements={totalElements}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
};

export default EnrolleesPage;
