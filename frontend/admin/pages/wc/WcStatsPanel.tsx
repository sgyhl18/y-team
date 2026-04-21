import React, { useMemo } from 'react';
import {
  WC_WORKERS, WC_KPI_DATA, WC_SERVICE_PACKAGES, WC_RISK_EVENTS,
  WC_AI_CONSULTATIONS, WC_INJURY_LABELS, WcInjuryType,
  WC_SEVERITY_LABELS, WcSeverity,
} from '../../wc-api';

interface WcStatsPanelProps {}

const WcStatsPanel: React.FC<WcStatsPanelProps> = () => {
  const summary = useMemo(() => {
    const total = WC_WORKERS.length;
    const newEnroll = WC_WORKERS.filter(w => w.stage === '申请受理中').length;
    const closed = WC_WORKERS.filter(w => w.stage === '结案').length;
    const activeRisks = WC_RISK_EVENTS.filter(e => e.status !== '已闭环').length;

    // Service package execution rate
    const executing = WC_SERVICE_PACKAGES.filter(p => p.status === '执行中');
    let totalPlanned = 0;
    let totalCompleted = 0;
    executing.forEach(p => {
      p.items.forEach(item => {
        totalPlanned += item.plannedTotal;
        totalCompleted += item.completedCount;
      });
    });
    const execRate = totalPlanned > 0 ? ((totalCompleted / totalPlanned) * 100).toFixed(1) : '0';

    return { total, newEnroll, closed, activeRisks, execRate };
  }, []);

  // KPI data (use first 6 for display)
  const kpiItems = WC_KPI_DATA.slice(0, 6);

  // Injury distribution
  const injuryDist = useMemo(() => {
    const map: Partial<Record<WcInjuryType, number>> = {};
    WC_WORKERS.forEach(w => { map[w.injuryType] = (map[w.injuryType] || 0) + 1; });
    return Object.entries(map)
      .map(([type, count]) => ({ type: type as WcInjuryType, count: count as number }))
      .sort((a, b) => b.count - a.count);
  }, []);

  // Severity distribution
  const severityDist = useMemo(() => {
    const map: Partial<Record<WcSeverity, number>> = {};
    WC_WORKERS.forEach(w => { map[w.severity] = (map[w.severity] || 0) + 1; });
    return Object.entries(map)
      .map(([sev, count]) => ({ severity: sev as WcSeverity, count: count as number }))
      .sort((a, b) => b.count - a.count);
  }, []);

  // Package status distribution
  const packageDist = useMemo(() => {
    const map: Record<string, number> = {};
    WC_SERVICE_PACKAGES.forEach(p => { map[p.status] = (map[p.status] || 0) + 1; });
    return Object.entries(map)
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => b.count - a.count);
  }, []);

  // AI consultation stats
  const aiStats = useMemo(() => {
    const total = WC_AI_CONSULTATIONS.length;
    const aiSolved = WC_AI_CONSULTATIONS.filter(c => c.aiResolved).length;
    const humanIntervene = WC_AI_CONSULTATIONS.filter(c => c.escalatedToHuman).length;
    const aiRate = total > 0 ? ((aiSolved / total) * 100).toFixed(1) : '0';

    // Top questions by frequency (simple heuristic from knowledge gap)
    const topQuestions = [
      { q: '训练后疼痛', count: 45 },
      { q: '复诊时间安排', count: 38 },
      { q: '辅具使用方法', count: 31 },
    ];

    return { total, aiRate, humanIntervene, topQuestions };
  }, []);

  const getKpiColor = (current: number, target: number) => {
    if (current >= target) return 'green';
    if (current >= target - 10) return 'yellow';
    return 'red';
  };

  const KPI_BAR_COLORS = {
    green: 'bg-green-500',
    yellow: 'bg-amber-400',
    red: 'bg-red-500',
  };

  const KPI_TEXT_COLORS = {
    green: 'text-green-700',
    yellow: 'text-amber-700',
    red: 'text-red-700',
  };

  const INJURY_COLORS: string[] = [
    '#3b82f6', '#ef4444', '#8b5cf6', '#f59e0b', '#10b981',
    '#ec4899', '#6366f1', '#14b8a6', '#f97316',
  ];

  const SEVERITY_COLORS: Record<string, string> = {
    HEAVY: '#ef4444', MIDDLE: '#f59e0b', LIGHT: '#22c55e', PENDING: '#9ca3af',
  };

  const PACKAGE_COLORS: Record<string, string> = {
    '执行中': '#3b82f6', '待激活': '#f59e0b', '已结案': '#9ca3af', '已调整': '#8b5cf6',
  };

  const Donut = ({ data, size = 110, stroke = 22 }: {
    data: { label: string; value: number; color: string }[];
    size?: number; stroke?: number;
  }) => {
    const r = (size - stroke) / 2;
    const C = 2 * Math.PI * r;
    const total = data.reduce((s, d) => s + d.value, 0);
    let off = 0;
    return (
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
        {total === 0 ? (
          <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#e5e7eb" strokeWidth={stroke} />
        ) : data.map((d, i) => {
          const seg = (d.value / total) * C;
          const el = (
            <circle key={i} cx={size/2} cy={size/2} r={r} fill="none"
              stroke={d.color} strokeWidth={stroke}
              strokeDasharray={`${seg} ${C - seg}`}
              strokeDashoffset={-off}
              transform={`rotate(-90 ${size/2} ${size/2})`}
            />
          );
          off += seg;
          return el;
        })}
        <text x={size/2} y={size/2} textAnchor="middle" dominantBaseline="central"
          style={{ fontSize: 14, fontWeight: 700, fill: '#374151' }}>{total}</text>
      </svg>
    );
  };

  return (
    <div>
      {/* Top summary - compact single row */}
      <div className="flex items-center gap-4 mb-5 px-1">
        {[
          { label: '管理职工数', value: `${summary.total}`, unit: '人', dot: 'bg-blue-500' },
          { label: '新入组', value: `${summary.newEnroll}`, unit: '人', dot: 'bg-green-500' },
          { label: '结案', value: `${summary.closed}`, unit: '人', dot: 'bg-gray-400' },
          { label: '活跃风险', value: `${summary.activeRisks}`, unit: '个', dot: 'bg-red-500' },
          { label: '服务包执行率', value: `${summary.execRate}`, unit: '%', dot: 'bg-violet-500' },
        ].map((c, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${c.dot}`} />
            <span className="text-xs text-gray-500">{c.label}</span>
            <span className="text-sm font-bold text-gray-800">{c.value}</span>
            <span className="text-xs text-gray-400">{c.unit}</span>
          </div>
        ))}
      </div>

      {/* KPI section */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">KPI 达标情况</h3>
        <div className="grid grid-cols-2 gap-3">
          {kpiItems.map(kpi => {
            const color = getKpiColor(kpi.current, kpi.target);
            return (
              <div key={kpi.code} className="bg-white border rounded-lg p-3">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-sm text-gray-700">{kpi.name}</span>
                  <span className={`text-sm font-semibold ${KPI_TEXT_COLORS[color]}`}>
                    {kpi.current}%
                    <span className="text-xs text-gray-400 ml-1">/ {kpi.target}%</span>
                  </span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full ${KPI_BAR_COLORS[color]} transition-all`}
                    style={{ width: `${Math.min(kpi.current, 100)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Distribution charts — donut */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {/* Injury distribution */}
        <div className="border rounded-lg p-4">
          <h4 className="text-sm font-semibold text-gray-700 mb-3">病种分布</h4>
          <div className="flex items-start gap-4">
            <Donut data={injuryDist.map((d, i) => ({
              label: WC_INJURY_LABELS[d.type], value: d.count, color: INJURY_COLORS[i % INJURY_COLORS.length],
            }))} />
            <div className="flex-1 space-y-1 pt-1">
              {injuryDist.map((d, i) => (
                <div key={d.type} className="flex items-center gap-1.5 text-xs">
                  <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: INJURY_COLORS[i % INJURY_COLORS.length] }} />
                  <span className="text-gray-600 truncate">{WC_INJURY_LABELS[d.type]}</span>
                  <span className="ml-auto text-gray-500 font-medium">{d.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Severity distribution */}
        <div className="border rounded-lg p-4">
          <h4 className="text-sm font-semibold text-gray-700 mb-3">等级分布</h4>
          <div className="flex items-start gap-4">
            <Donut data={severityDist.map(d => ({
              label: WC_SEVERITY_LABELS[d.severity], value: d.count, color: SEVERITY_COLORS[d.severity] || '#9ca3af',
            }))} />
            <div className="flex-1 space-y-1 pt-1">
              {severityDist.map(d => (
                <div key={d.severity} className="flex items-center gap-1.5 text-xs">
                  <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: SEVERITY_COLORS[d.severity] || '#9ca3af' }} />
                  <span className="text-gray-600 truncate">{WC_SEVERITY_LABELS[d.severity]}</span>
                  <span className="ml-auto text-gray-500 font-medium">{d.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Package status distribution */}
        <div className="border rounded-lg p-4">
          <h4 className="text-sm font-semibold text-gray-700 mb-3">服务包状态分布</h4>
          <div className="flex items-start gap-4">
            <Donut data={packageDist.map(d => ({
              label: d.status, value: d.count, color: PACKAGE_COLORS[d.status] || '#9ca3af',
            }))} />
            <div className="flex-1 space-y-1 pt-1">
              {packageDist.map(d => (
                <div key={d.status} className="flex items-center gap-1.5 text-xs">
                  <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: PACKAGE_COLORS[d.status] || '#9ca3af' }} />
                  <span className="text-gray-600 truncate">{d.status}</span>
                  <span className="ml-auto text-gray-500 font-medium">{d.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* AI consultation stats */}
      <div className="border rounded-lg p-4">
        <h4 className="text-sm font-semibold text-gray-700 mb-3">AI 咨询统计</h4>
        <div className="grid grid-cols-4 gap-4">
          <div className="text-center">
            <div className="text-xl font-bold text-blue-700">{aiStats.total}</div>
            <div className="text-xs text-gray-500">本月咨询量</div>
          </div>
          <div className="text-center">
            <div className="text-xl font-bold text-green-700">{aiStats.aiRate}%</div>
            <div className="text-xs text-gray-500">AI解决率</div>
          </div>
          <div className="text-center">
            <div className="text-xl font-bold text-amber-700">{aiStats.humanIntervene}</div>
            <div className="text-xs text-gray-500">人工介入次数</div>
          </div>
          <div>
            <div className="text-xs text-gray-500 mb-1">热门问题 TOP3</div>
            {aiStats.topQuestions.map((q, i) => (
              <div key={i} className="flex items-center justify-between text-xs">
                <span className="text-gray-700">{i + 1}. {q.q}</span>
                <span className="text-gray-400">{q.count}次</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default WcStatsPanel;
