import React, { useState } from 'react';
import {
  BarChart2, Download, Calendar, TrendingUp, TrendingDown,
  Activity, CheckCircle, ClipboardList, Heart
} from 'lucide-react';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell, Legend
} from 'recharts';

// ─── Mock Data ────────────────────────────────────────────────────────────────

type Period = 'monthly' | 'quarterly';

const MONTHLY_KPI = [
  { month: '9月',  chronicMgmt: 68, exerciseRate: 41, workorderDone: 18, serviceDone: 32 },
  { month: '10月', chronicMgmt: 72, exerciseRate: 45, workorderDone: 22, serviceDone: 38 },
  { month: '11月', chronicMgmt: 75, exerciseRate: 48, workorderDone: 19, serviceDone: 41 },
  { month: '12月', chronicMgmt: 71, exerciseRate: 44, workorderDone: 24, serviceDone: 44 },
  { month: '1月',  chronicMgmt: 78, exerciseRate: 52, workorderDone: 28, serviceDone: 51 },
  { month: '2月',  chronicMgmt: 81, exerciseRate: 55, workorderDone: 31, serviceDone: 57 },
];

const QUARTERLY_KPI = [
  { month: 'Q3 2024', chronicMgmt: 71, exerciseRate: 43, workorderDone: 59, serviceDone: 111 },
  { month: 'Q4 2024', chronicMgmt: 73, exerciseRate: 46, workorderDone: 65, serviceDone: 133 },
  { month: 'Q1 2025', chronicMgmt: 80, exerciseRate: 54, workorderDone: 59, serviceDone: 108 },
];

const METRIC_CFG = [
  { key: 'chronicMgmt',   label: '慢病管理达标率', unit: '%', color: '#3b82f6', icon: Heart,         trend: +3,  note: '目标≥80%' },
  { key: 'exerciseRate',  label: '运动激励完成率', unit: '%', color: '#10b981', icon: Activity,      trend: +3,  note: '目标≥50%' },
  { key: 'workorderDone', label: '工单处理完成数',  unit: '件', color: '#6366f1', icon: ClipboardList, trend: +11, note: '按月统计' },
  { key: 'serviceDone',   label: '服务工单完成数',  unit: '件', color: '#f59e0b', icon: CheckCircle,  trend: +6,  note: '长护+门诊' },
];

const VALUE_PAYMENT_DATA = [
  { month: '10月', inbody: 28, pharmacy: 41, followup: 19 },
  { month: '11月', inbody: 34, pharmacy: 47, followup: 23 },
  { month: '12月', inbody: 31, pharmacy: 52, followup: 27 },
  { month: '1月',  inbody: 39, pharmacy: 58, followup: 31 },
  { month: '2月',  inbody: 44, pharmacy: 63, followup: 35 },
];

// ─── Component ────────────────────────────────────────────────────────────────

const ReportPage: React.FC = () => {
  const [period, setPeriod] = useState<Period>('monthly');
  const [selectedMetric, setSelectedMetric] = useState<string>('chronicMgmt');

  const kpiData = period === 'monthly' ? MONTHLY_KPI : QUARTERLY_KPI;
  const latestKpi = kpiData[kpiData.length - 1] as Record<string, number | string>;
  const prevKpi   = kpiData[kpiData.length - 2] as Record<string, number | string>;

  const handleExport = (fmt: 'csv' | 'xlsx') => {
    alert(`模拟导出：${period === 'monthly' ? '月度' : '季度'}报表 (${fmt.toUpperCase()}) — 实际部署后接入后端导出接口`);
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-gray-900">价值付费数据报表</h2>
          <p className="text-sm text-gray-400 mt-0.5">慢病管理 · 运动激励 · 工单处理 · 服务履约</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex gap-1 bg-white border border-gray-200 rounded-lg p-1">
            {(['monthly', 'quarterly'] as const).map(p => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${period === p ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-100'}`}
              >
                {p === 'monthly' ? '月报' : '季报'}
              </button>
            ))}
          </div>
          <button
            onClick={() => handleExport('csv')}
            className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-bold text-gray-600 hover:bg-gray-50"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            onClick={() => handleExport('xlsx')}
            className="flex items-center gap-1.5 px-3 py-2 bg-green-600 text-white rounded-lg text-xs font-bold hover:bg-green-700"
          >
            <Download className="w-3.5 h-3.5" /> Excel
          </button>
        </div>
      </div>

      {/* KPI Summary cards */}
      <div className="grid grid-cols-4 gap-4">
        {METRIC_CFG.map(m => {
          const val = latestKpi[m.key] as number;
          const prev = prevKpi[m.key] as number;
          const delta = val - prev;
          const Icon = m.icon;
          return (
            <button
              key={m.key}
              onClick={() => setSelectedMetric(m.key)}
              className={`bg-white rounded-xl p-4 shadow-sm border transition-all text-left ${selectedMetric === m.key ? 'border-blue-400 ring-2 ring-blue-100' : 'border-gray-100 hover:border-blue-200'}`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{m.label}</span>
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: m.color + '22' }}>
                  <Icon className="w-4 h-4" style={{ color: m.color }} />
                </div>
              </div>
              <p className="text-2xl font-black text-gray-900">{val}<span className="text-sm font-normal text-gray-400 ml-0.5">{m.unit}</span></p>
              <div className="flex items-center gap-1.5 mt-1">
                {delta >= 0
                  ? <TrendingUp className="w-3 h-3 text-green-500" />
                  : <TrendingDown className="w-3 h-3 text-red-500" />}
                <span className={`text-[10px] font-bold ${delta >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {delta >= 0 ? '+' : ''}{delta}{m.unit} 环比
                </span>
                <span className="text-[10px] text-gray-400">· {m.note}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Trend chart */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="w-4 h-4 text-blue-500" />
          <h3 className="font-bold text-gray-900">
            {METRIC_CFG.find(m => m.key === selectedMetric)?.label} 趋势
          </h3>
          <span className="text-xs text-gray-400">({period === 'monthly' ? '近 6 个月' : '近 3 个季度'})</span>
        </div>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={kpiData} margin={{ top: 5, right: 20, bottom: 0, left: -25 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
            <Tooltip
              formatter={(v: number) => [`${v}${METRIC_CFG.find(m => m.key === selectedMetric)?.unit ?? ''}`, METRIC_CFG.find(m => m.key === selectedMetric)?.label]}
              contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }}
            />
            <Line
              type="monotone"
              dataKey={selectedMetric}
              stroke={METRIC_CFG.find(m => m.key === selectedMetric)?.color ?? '#3b82f6'}
              strokeWidth={2.5}
              dot={{ r: 4, fill: METRIC_CFG.find(m => m.key === selectedMetric)?.color ?? '#3b82f6' }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Value payment channel stacked bar */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
        <div className="flex items-center gap-2 mb-4">
          <BarChart2 className="w-4 h-4 text-blue-500" />
          <h3 className="font-bold text-gray-900">价值触达量（按渠道）</h3>
          <span className="text-xs text-gray-400">近 5 个月</span>
        </div>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={VALUE_PAYMENT_DATA} margin={{ top: 5, right: 20, bottom: 0, left: -25 }} barSize={28}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }} />
            <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="inbody"   name="INBODY 体测"  stackId="a" fill="#3b82f6" radius={[0, 0, 0, 0]} />
            <Bar dataKey="pharmacy" name="华氏药店服务" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} />
            <Bar dataKey="followup" name="慢病随访"      stackId="a" fill="#f59e0b" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Tabular summary */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="font-bold text-gray-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-500" />
            {period === 'monthly' ? '月度' : '季度'}汇总明细
          </h3>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs font-bold text-gray-400 uppercase tracking-wider border-b border-gray-100 bg-gray-50">
              <th className="px-5 py-3">周期</th>
              {METRIC_CFG.map(m => <th key={m.key} className="px-5 py-3">{m.label}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {kpiData.map((row, i) => {
              const prev = i > 0 ? kpiData[i - 1] as Record<string, number | string> : null;
              return (
                <tr key={i} className="hover:bg-gray-50">
                  <td className="px-5 py-3 font-bold text-gray-700">{row.month}</td>
                  {METRIC_CFG.map(m => {
                    const val = (row as Record<string, number | string>)[m.key] as number;
                    const pv = prev ? (prev[m.key] as number) : null;
                    const delta = pv !== null ? val - pv : null;
                    return (
                      <td key={m.key} className="px-5 py-3">
                        <span className="font-bold text-gray-900">{val}{m.unit}</span>
                        {delta !== null && (
                          <span className={`ml-1.5 text-[10px] font-bold ${delta >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {delta >= 0 ? '+' : ''}{delta}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ReportPage;
