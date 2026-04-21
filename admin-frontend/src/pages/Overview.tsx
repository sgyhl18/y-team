import React, { useEffect, useState } from 'react';
import {
  LineChart, Line, BarChart, Bar,
  XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import {
  getOverview, getTrend, getDoctorList, getMedKpi,
  getBudgetPools, getMembers, getHgiIndex, getLtcApplications,
  OverviewData, TrendPoint, DoctorStat, KpiTeamStat,
  BudgetPool, Member, HgiIndexRecord, LtcApplication,
} from '../api';

// ── Helpers ───────────────────────────────────────────────────────────────────

type TabId = '综合运营' | '医保监管' | '卫健机构' | '保司视角';
const TABS: TabId[] = ['综合运营', '医保监管', '卫健机构', '保司视角'];

function fmtPct(v: number) {
  return `${v.toFixed(1)}%`;
}

function fmtAmt(v: number) {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(0)}K`;
  return String(v);
}

// ── Sub-components ────────────────────────────────────────────────────────────

interface KpiCardProps {
  label: string;
  value: string;
  sub?: string;
  color?: 'emerald' | 'amber' | 'red' | 'blue' | 'gray';
}

function KpiCard({ label, value, sub, color = 'blue' }: KpiCardProps) {
  const colorMap: Record<string, string> = {
    emerald: 'text-emerald-600',
    amber:   'text-amber-500',
    red:     'text-red-500',
    blue:    'text-blue-600',
    gray:    'text-gray-700',
  };
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 flex flex-col gap-1">
      <span className="text-xs text-gray-400 leading-tight">{label}</span>
      <span className={`text-2xl font-black ${colorMap[color]}`}>{value}</span>
      {sub && <span className="text-xs text-gray-400">{sub}</span>}
    </div>
  );
}

interface ProgressBarProps {
  label: string;
  spent: number;
  total: number;
  color?: string;
}

function ProgressBar({ label, spent, total, color = '#3b82f6' }: ProgressBarProps) {
  const pct = total > 0 ? Math.min((spent / total) * 100, 100) : 0;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-xs text-gray-500">
        <span>{label}</span>
        <span>{fmtAmt(spent)} / {fmtAmt(total)} ({pct.toFixed(1)}%)</span>
      </div>
      <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

const Loading = () => (
  <div className="flex items-center justify-center h-40 text-sm text-gray-300">加载中...</div>
);

// ── Tab: 综合运营 ─────────────────────────────────────────────────────────────

interface OpsTabProps {
  overview: OverviewData | null;
  trend: TrendPoint[];
  doctors: DoctorStat[];
  ltcApps: LtcApplication[];
  loading: boolean;
}

function OpsTab({ overview, trend, doctors, ltcApps, loading }: OpsTabProps) {
  if (loading) return <Loading />;

  const pendingLtc = ltcApps.filter(a => a.status === 'PENDING' || a.status === 'REVIEWING').length;

  const kpis: KpiCardProps[] = [
    {
      label: '今日工单完成率',
      value: overview ? fmtPct(overview.completionRate) : '—',
      sub: overview ? `${overview.completedTasks}/${overview.totalTasks} 完成` : undefined,
      color: overview && overview.completionRate >= 80 ? 'emerald' : 'amber',
    },
    {
      label: '签约人数',
      value: overview ? String(overview.patientsCovered) : '—',
      sub: '累计有效签约',
      color: 'blue',
    },
    {
      label: 'Care Gap关闭率',
      value: '65%',
      sub: '本月整体',
      color: 'emerald',
    },
    {
      label: '长护申请待办',
      value: String(pendingLtc),
      sub: '待审核 / 审核中',
      color: pendingLtc > 3 ? 'red' : 'amber',
    },
    {
      label: '预算执行率',
      value: '80.3%',
      sub: '门诊统筹',
      color: 'amber',
    },
    {
      label: '照护师在岗率',
      value: '91%',
      sub: '今日实时',
      color: 'emerald',
    },
    {
      label: 'HGI平均指数',
      value: '66.4',
      sub: '全员平均',
      color: 'blue',
    },
    {
      label: '满意度',
      value: '4.5',
      sub: '本季综合评分',
      color: 'emerald',
    },
  ];

  const barData = doctors.map(d => ({
    name: d.name,
    completionRate: d.completionRate,
  }));

  return (
    <div className="space-y-5">
      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {kpis.map(k => (
          <KpiCard key={k.label} {...k} />
        ))}
      </div>

      {/* Line Chart — 工单趋势 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">近30天工单趋势</h3>
        {trend.length === 0 ? (
          <div className="flex items-center justify-center h-40 text-xs text-gray-300">暂无数据</div>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={trend}>
              <XAxis
                dataKey="date"
                tick={{ fontSize: 10 }}
                tickFormatter={v => v.slice(5)}
              />
              <YAxis tick={{ fontSize: 10 }} width={28} />
              <Tooltip
                formatter={(val: number, name: string) =>
                  [val, name === 'taskCount' ? '工单数' : '服务数']
                }
                labelFormatter={l => `日期: ${l}`}
              />
              <Line
                type="monotone"
                dataKey="taskCount"
                stroke="#3b82f6"
                strokeWidth={2}
                dot={false}
                name="工单数"
              />
              <Line
                type="monotone"
                dataKey="serviceCount"
                stroke="#10b981"
                strokeWidth={2}
                dot={false}
                name="服务数"
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Bar Chart — 团队完成率 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">各团队完成率分布</h3>
        {barData.length === 0 ? (
          <div className="flex items-center justify-center h-40 text-xs text-gray-300">暂无数据</div>
        ) : (
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={barData} barCategoryGap="35%">
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} width={32} domain={[0, 100]} tickFormatter={v => `${v}%`} />
              <Tooltip formatter={(v: number) => [`${v}%`, '完成率']} />
              <Bar dataKey="completionRate" radius={[4, 4, 0, 0]}>
                {barData.map((entry, idx) => (
                  <Cell
                    key={idx}
                    fill={
                      entry.completionRate >= 80
                        ? '#10b981'
                        : entry.completionRate >= 60
                        ? '#f59e0b'
                        : '#ef4444'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

// ── Tab: 医保监管 ─────────────────────────────────────────────────────────────

interface MedTabProps {
  pools: BudgetPool[];
  loading: boolean;
}

function MedTab({ pools, loading }: MedTabProps) {
  if (loading) return <Loading />;

  const outpatient = pools.find(p => p.poolType === 'OUTPATIENT');
  const capitation = pools.find(p => p.poolType === 'CAPITATION');

  return (
    <div className="space-y-5">
      {/* Budget progress bars */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-5">
        <h3 className="text-sm font-semibold text-gray-700">医保资金执行情况</h3>

        {outpatient && (
          <ProgressBar
            label="门诊统筹执行进度"
            spent={outpatient.spentAmount}
            total={outpatient.totalAmount}
            color="#3b82f6"
          />
        )}
        {capitation && (
          <ProgressBar
            label="人头费执行情况"
            spent={capitation.spentAmount}
            total={capitation.totalAmount}
            color="#8b5cf6"
          />
        )}
        {pools
          .filter(p => p.poolType !== 'OUTPATIENT' && p.poolType !== 'CAPITATION')
          .map(p => (
            <ProgressBar
              key={p.poolId}
              label={p.poolName}
              spent={p.spentAmount}
              total={p.totalAmount}
              color="#10b981"
            />
          ))}
      </div>

      {/* Quality stats */}
      <div className="grid grid-cols-2 gap-3">
        <KpiCard
          label="服务质控通过率"
          value="94%"
          sub="本月质检结果"
          color="emerald"
        />
        <KpiCard
          label="转诊闭环率"
          value="88%"
          sub="本月转诊"
          color="emerald"
        />
      </div>

      {/* Compliance table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">合规监控快览</h3>
        <div className="space-y-2">
          {[
            { label: '异常账单标记', value: '3条', color: 'text-amber-500' },
            { label: '超限服务笔数', value: '1条', color: 'text-red-500' },
            { label: '材料完整率', value: '97.2%', color: 'text-emerald-600' },
            { label: '审核平均时长', value: '1.4天', color: 'text-blue-600' },
          ].map(row => (
            <div key={row.label} className="flex justify-between text-sm">
              <span className="text-gray-500">{row.label}</span>
              <span className={`font-semibold ${row.color}`}>{row.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Tab: 卫健机构 ─────────────────────────────────────────────────────────────

interface JianTabProps {
  kpi: KpiTeamStat[];
  loading: boolean;
}

function JianTab({ kpi, loading }: JianTabProps) {
  if (loading) return <Loading />;

  // Aggregate averages
  const avgFollowup =
    kpi.length > 0
      ? kpi.reduce((s, t) => s + t.followupCoverageRate, 0) / kpi.length
      : 78;
  const avgCareGap =
    kpi.length > 0
      ? kpi.reduce((s, t) => s + t.careGapCloseRate, 0) / kpi.length
      : 65;
  const avgHtn =
    kpi.length > 0
      ? kpi.reduce((s, t) => s + t.htnControlRate, 0) / kpi.length
      : 62;
  const avgDm =
    kpi.length > 0
      ? kpi.reduce((s, t) => s + t.dmControlRate, 0) / kpi.length
      : 54;

  const topStats: KpiCardProps[] = [
    { label: '签约覆盖率', value: '87%', sub: '户籍人口', color: 'emerald' },
    { label: 'Care Gap整体关闭率', value: fmtPct(avgCareGap), sub: '本月', color: avgCareGap >= 70 ? 'emerald' : 'amber' },
    { label: '随访覆盖率', value: fmtPct(avgFollowup), sub: '签约居民', color: avgFollowup >= 75 ? 'emerald' : 'amber' },
    { label: '慢病管理人数', value: '599', sub: '已纳管', color: 'blue' },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        {topStats.map(k => <KpiCard key={k.label} {...k} />)}
      </div>

      {/* Chronic control */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-gray-700">慢病管理达标率</h3>
        <ProgressBar label={`高血压控制率 (HTN) — 目标 70%`} spent={avgHtn} total={100} color="#3b82f6" />
        <ProgressBar label={`糖尿病控制率 (DM) — 目标 65%`} spent={avgDm} total={100} color="#8b5cf6" />
      </div>

      {/* Team KPI table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">各团队 KPI 汇总</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-gray-600">
            <thead>
              <tr className="border-b border-gray-100 text-left text-gray-400">
                <th className="pb-2 font-medium">团队</th>
                <th className="pb-2 font-medium text-right">随访覆盖</th>
                <th className="pb-2 font-medium text-right">Care Gap</th>
                <th className="pb-2 font-medium text-right">HTN达标</th>
                <th className="pb-2 font-medium text-right">DM达标</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {kpi.map(t => (
                <tr key={t.teamId}>
                  <td className="py-2 font-medium text-gray-700">{t.teamName}</td>
                  <td className="py-2 text-right">{t.followupCoverageRate}%</td>
                  <td className="py-2 text-right">{t.careGapCloseRate}%</td>
                  <td className={`py-2 text-right font-medium ${t.htnControlRate >= 65 ? 'text-emerald-600' : 'text-amber-500'}`}>
                    {t.htnControlRate}%
                  </td>
                  <td className={`py-2 text-right font-medium ${t.dmControlRate >= 60 ? 'text-emerald-600' : 'text-amber-500'}`}>
                    {t.dmControlRate}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── Tab: 保司视角 ─────────────────────────────────────────────────────────────

interface InsTabProps {
  hgiRecords: HgiIndexRecord[];
  members: Member[];
  loading: boolean;
}

const HGI_COLORS: Record<string, string> = {
  A: '#10b981',
  B: '#3b82f6',
  C: '#f59e0b',
  D: '#ef4444',
};

function InsTab({ hgiRecords, members, loading }: InsTabProps) {
  if (loading) return <Loading />;

  // HGI level distribution
  const hgiDistMap = { A: 0, B: 0, C: 0, D: 0 };
  hgiRecords.forEach(r => {
    hgiDistMap[r.hgiLevel] = (hgiDistMap[r.hgiLevel] ?? 0) + 1;
  });
  const hgiDistData = (['A', 'B', 'C', 'D'] as const).map(level => ({
    level,
    count: hgiDistMap[level],
  }));

  // High risk from members
  const totalMembers = members.length;
  const redCount = members.filter(m => m.riskColor === 'RED').length;
  const redPct = totalMembers > 0 ? ((redCount / totalMembers) * 100).toFixed(1) : '—';

  return (
    <div className="space-y-5">
      {/* HGI distribution */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">HGI指数分布（A/B/C/D级）</h3>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={hgiDistData} barCategoryGap="35%">
            <XAxis dataKey="level" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 10 }} width={24} allowDecimals={false} />
            <Tooltip formatter={(v: number) => [v, '人数']} />
            <Bar dataKey="count" radius={[4, 4, 0, 0]}>
              {hgiDistData.map((entry, idx) => (
                <Cell key={idx} fill={HGI_COLORS[entry.level]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>

        {/* Legend */}
        <div className="flex gap-4 mt-2 flex-wrap">
          {hgiDistData.map(d => (
            <div key={d.level} className="flex items-center gap-1 text-xs text-gray-500">
              <span
                className="inline-block w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: HGI_COLORS[d.level] }}
              />
              <span>{d.level}级: {d.count}人</span>
            </div>
          ))}
        </div>
      </div>

      {/* Top stats */}
      <div className="grid grid-cols-2 gap-3">
        <KpiCard
          label="高风险人群占比"
          value={`${redPct}%`}
          sub={`RED 风险 ${redCount}/${totalMembers} 人`}
          color="red"
        />
        <KpiCard
          label="商业险覆盖缺口"
          value="234人"
          sub="未配置商业险"
          color="amber"
        />
      </div>

      {/* Health improvement trend */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">参保人健康改善趋势</h3>
        <div className="space-y-3">
          {[
            { label: '健康持续改善（↑）', pct: 47, color: '#10b981', note: '+12% 较上季' },
            { label: '健康状态持平（→）', pct: 45, color: '#3b82f6', note: '稳定' },
            { label: '健康状态下降（↓）', pct: 8, color: '#ef4444', note: '需重点干预' },
          ].map(row => (
            <div key={row.label} className="space-y-1">
              <div className="flex justify-between text-xs text-gray-500">
                <span>{row.label}</span>
                <span className="font-semibold" style={{ color: row.color }}>
                  {row.pct}% <span className="text-gray-400 font-normal">({row.note})</span>
                </span>
              </div>
              <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${row.pct}%`, backgroundColor: row.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* HGI record table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">HGI 明细（近期）</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-gray-600">
            <thead>
              <tr className="border-b border-gray-100 text-left text-gray-400">
                <th className="pb-2 font-medium">姓名</th>
                <th className="pb-2 font-medium text-center">等级</th>
                <th className="pb-2 font-medium text-right">HGI分</th>
                <th className="pb-2 font-medium text-center">趋势</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {hgiRecords.map(r => (
                <tr key={r.memberId}>
                  <td className="py-2 font-medium text-gray-700">{r.memberName}</td>
                  <td className="py-2 text-center">
                    <span
                      className="inline-block px-1.5 py-0.5 rounded text-white text-xs font-bold"
                      style={{ backgroundColor: HGI_COLORS[r.hgiLevel] }}
                    >
                      {r.hgiLevel}
                    </span>
                  </td>
                  <td className="py-2 text-right font-semibold">{r.hgiScore}</td>
                  <td className="py-2 text-center">
                    {r.trend === 'UP' && <span className="text-emerald-600">↑</span>}
                    {r.trend === 'DOWN' && <span className="text-red-500">↓</span>}
                    {r.trend === 'FLAT' && <span className="text-gray-400">→</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

const Overview: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>('综合运营');

  // Data states
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [trend, setTrend] = useState<TrendPoint[]>([]);
  const [doctors, setDoctors] = useState<DoctorStat[]>([]);
  const [kpi, setKpi] = useState<KpiTeamStat[]>([]);
  const [pools, setPools] = useState<BudgetPool[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [hgiRecords, setHgiRecords] = useState<HgiIndexRecord[]>([]);
  const [ltcApps, setLtcApps] = useState<LtcApplication[]>([]);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      getOverview().catch(() => null),
      getTrend(30).catch(() => [] as TrendPoint[]),
      getDoctorList().catch(() => [] as DoctorStat[]),
      getMedKpi().catch(() => [] as KpiTeamStat[]),
      getBudgetPools().catch(() => [] as BudgetPool[]),
      getMembers().catch(() => [] as Member[]),
      getHgiIndex().catch(() => [] as HgiIndexRecord[]),
      getLtcApplications().catch(() => [] as LtcApplication[]),
    ]).then(([ov, tr, doc, k, bp, mem, hgi, ltc]) => {
      setOverview(ov);
      setTrend(tr);
      setDoctors(doc);
      setKpi(k);
      setPools(bp);
      setMembers(mem);
      setHgiRecords(hgi);
      setLtcApps(ltc);
    }).finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-xl font-black text-gray-800">综合驾驶舱</h1>
        <p className="text-xs text-gray-400 mt-0.5">数据实时同步 · 今日 2026-02-28</p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-2 flex-wrap">
        {TABS.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={
              activeTab === tab
                ? 'px-4 py-1.5 rounded-full text-sm font-semibold bg-blue-600 text-white shadow-sm transition-all'
                : 'px-4 py-1.5 rounded-full text-sm font-medium bg-white text-gray-500 border border-gray-200 hover:border-blue-300 transition-all'
            }
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === '综合运营' && (
        <OpsTab
          overview={overview}
          trend={trend}
          doctors={doctors}
          ltcApps={ltcApps}
          loading={loading}
        />
      )}
      {activeTab === '医保监管' && (
        <MedTab pools={pools} loading={loading} />
      )}
      {activeTab === '卫健机构' && (
        <JianTab kpi={kpi} loading={loading} />
      )}
      {activeTab === '保司视角' && (
        <InsTab hgiRecords={hgiRecords} members={members} loading={loading} />
      )}
    </div>
  );
};

export default Overview;
