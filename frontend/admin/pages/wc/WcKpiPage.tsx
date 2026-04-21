import React, { useState } from 'react';
import { WC_KPI_DATA, WcKpiItem } from '../../wc-api';

type Period = '本月' | '上月' | '本季度' | '年度';

const getKpiColor = (current: number, target: number) => {
  if (current >= target) return 'green' as const;
  if (current >= target - 10) return 'yellow' as const;
  return 'red' as const;
};

const BORDER_CLASSES = {
  green:  'border-l-green-500',
  yellow: 'border-l-amber-400',
  red:    'border-l-red-500',
};

const TREND_ICONS: Record<string, JSX.Element> = {
  '↑': <span className="text-green-600 font-bold text-sm">↑</span>,
  '↓': <span className="text-red-500 font-bold text-sm">↓</span>,
  '→': <span className="text-gray-400 text-sm">→</span>,
};

const PERIOD_OFFSETS: Record<Period, Partial<Record<string, number>>> = {
  '本月':   {},
  '上月':   { WCKPI01: -3, WCKPI03: +2, WCKPI06: -5, WCKPI09: -4 },
  '本季度': { WCKPI01: +2, WCKPI04: -1, WCKPI06: +3, WCKPI09: +5 },
  '年度':   { WCKPI01: -1, WCKPI02: +3, WCKPI06: -8, WCKPI09: -6 },
};

const getTrendPoints = (current: number, code: string): number[] => {
  const seed = code.charCodeAt(code.length - 1);
  return [
    Math.max(50, current - 8 + (seed % 5)),
    Math.max(50, current - 5 + (seed % 3)),
    Math.max(50, current - 2 + (seed % 4)),
    current,
  ];
};

const MiniChart: React.FC<{ values: number[]; color: 'green' | 'yellow' | 'red' }> = ({ values, color }) => {
  const min = 60;
  const w = 80, h = 24;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * w;
    const y = h - ((v - min) / (100 - min)) * h;
    return `${x},${y}`;
  }).join(' ');
  const strokeColor = color === 'green' ? '#22c55e' : color === 'yellow' ? '#f59e0b' : '#ef4444';
  return (
    <svg width={w} height={h} className="mt-2">
      <polyline points={pts} fill="none" stroke={strokeColor} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {values.map((v, i) => (
        <circle key={i} cx={(i / (values.length - 1)) * w} cy={h - ((v - min) / (100 - min)) * h} r="2" fill={strokeColor} />
      ))}
    </svg>
  );
};

const KpiCard: React.FC<{ item: WcKpiItem }> = ({ item }) => {
  const color = getKpiColor(item.current, item.target);

  return (
    <div className={`bg-white rounded-xl border-l-4 ${BORDER_CLASSES[color]} border border-gray-100 shadow-sm p-5`}>
      <p className="text-sm text-gray-500 mb-3">{item.name}</p>
      <div className="flex items-center gap-2">
        <p className="text-3xl font-black text-gray-900">
          {item.current}<span className="text-lg text-gray-400">%</span>
        </p>
        {TREND_ICONS[item.trend]}
      </div>
      <p className="text-xs text-gray-400 mt-1">目标 {item.target}%</p>
      <MiniChart values={getTrendPoints(item.current, item.code)} color={color} />
      <p className="text-xs text-gray-300 mt-0.5">近4月趋势</p>
      {item.nodeRate != null && item.orderCount != null && (
        <p className="text-xs text-gray-400 mt-2 pt-2 border-t border-gray-50">
          节点完成率 {item.nodeRate}% / 工单执行 {item.orderCount}单
        </p>
      )}
    </div>
  );
};

const GROUPS = ['入组效率', '随访执行', '上门履约', '风险闭环'];

const WcKpiPage: React.FC = () => {
  const [period, setPeriod] = useState<Period>('本月');

  const displayData = WC_KPI_DATA.map(item => ({
    ...item,
    current: Math.max(0, Math.min(100, item.current + (PERIOD_OFFSETS[period][item.code] ?? 0))),
  }));

  const metCount = displayData.filter(k => k.current >= k.target).length;
  const warnCount = displayData.filter(k => k.current >= k.target - 10 && k.current < k.target).length;
  const failCount = displayData.filter(k => k.current < k.target - 10).length;

  return (
    <div className="p-6 space-y-6">
      <div>
        <h2 className="text-xl font-black text-gray-900">KPI 看板</h2>
        <p className="text-sm text-gray-400 mt-0.5">WCKPI01–WCKPI10 · Phase 1</p>
      </div>

      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 w-fit">
        {(['本月', '上月', '本季度', '年度'] as Period[]).map(p => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            className={period === p
              ? 'bg-white shadow-sm rounded-lg px-4 py-2 text-sm font-bold text-gray-900'
              : 'text-gray-500 px-4 py-2 text-sm font-medium hover:text-gray-700 rounded-lg'
            }
          >{p}</button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center">
            <span className="text-green-600 font-bold text-lg">{metCount}</span>
          </div>
          <div>
            <p className="text-sm font-bold text-gray-900">达标</p>
            <p className="text-xs text-gray-400">≥ 目标值</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center">
            <span className="text-amber-500 font-bold text-lg">{warnCount}</span>
          </div>
          <div>
            <p className="text-sm font-bold text-gray-900">预警</p>
            <p className="text-xs text-gray-400">目标-10% ~ 目标</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
            <span className="text-red-500 font-bold text-lg">{failCount}</span>
          </div>
          <div>
            <p className="text-sm font-bold text-gray-900">不达标</p>
            <p className="text-xs text-gray-400">&lt; 目标-10%</p>
          </div>
        </div>
      </div>

      <div className="space-y-8">
        {GROUPS.map(group => (
          <div key={group}>
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">{group}</h3>
            <div className="grid grid-cols-3 gap-4">
              {displayData.filter(k => k.group === group).map(kpi => (
                <KpiCard key={kpi.code} item={kpi} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default WcKpiPage;
