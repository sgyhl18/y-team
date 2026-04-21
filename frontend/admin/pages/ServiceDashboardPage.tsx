import React, { useState, useEffect } from 'react';
import {
  Activity, CheckCircle, Clock, AlertCircle, ClipboardList,
  Home, Users, RefreshCw, TrendingUp, BarChart2, FileText
} from 'lucide-react';
import {
  BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid, Legend
} from 'recharts';
import {
  getServiceStats, ServiceDashboardStats,
  getServiceMonitoringDetails, ServiceMonitoringDetail,
} from '../api';

// ─── Color palettes ────────────────────────────────────────────────────────────

const DISEASE_COLORS = ['#6366f1', '#3b82f6', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

const WORKORDER_FUNNEL = [
  { key: 'pending',   label: '待受理', color: '#f59e0b' },
  { key: 'reviewing', label: '审核中', color: '#3b82f6' },
  { key: 'approved',  label: '已通过', color: '#10b981' },
  { key: 'rejected',  label: '已驳回', color: '#ef4444' },
  { key: 'notified',  label: '已告知', color: '#6b7280' },
];

// ─── Sub-components ────────────────────────────────────────────────────────────

const KpiCard: React.FC<{
  label: string; value: string | number; sub?: string; rate?: number;
  icon: React.FC<any>; color: string; rateLabel?: string;
}> = ({ label, value, sub, rate, icon: Icon, color, rateLabel }) => (
  <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
    <div className="flex items-start justify-between mb-3">
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${color}`}>
        <Icon className="w-4 h-4 text-white" />
      </div>
      {rate !== undefined && (
        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
          rate >= 0.8 ? 'bg-green-100 text-green-700' : rate >= 0.6 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
        }`}>
          {(rate * 100).toFixed(1)}%
        </span>
      )}
    </div>
    <p className="text-2xl font-black text-gray-900">{value}</p>
    <p className="text-xs font-bold text-gray-400 mt-1">{label}</p>
    {sub && <p className="text-[10px] text-gray-400 mt-0.5">{sub}</p>}
    {rate !== undefined && rateLabel && <p className="text-[10px] text-gray-400 mt-0.5">{rateLabel}</p>}
  </div>
);

const RateBar: React.FC<{ label: string; value: number; total: number; color: string }> = ({ label, value, total, color }) => {
  const pct = total > 0 ? (value / total) * 100 : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center">
        <span className="text-xs text-gray-600 font-bold">{label}</span>
        <span className="text-xs font-black text-gray-900">{value} <span className="font-normal text-gray-400">/ {total}</span></span>
      </div>
      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

// ─── Main Page ─────────────────────────────────────────────────────────────────

const ServiceDashboardPage: React.FC = () => {
  const [data, setData] = useState<ServiceDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [overdueDetails, setOverdueDetails] = useState<ServiceMonitoringDetail[]>([]);
  const [detailsLoading, setDetailsLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'followup' | 'workorder'>('all');

  const load = () => {
    setLoading(true);
    setDetailsLoading(true);
    getServiceStats()
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
    getServiceMonitoringDetails()
      .then(setOverdueDetails)
      .catch(() => setOverdueDetails([]))
      .finally(() => setDetailsLoading(false));
  };

  useEffect(() => { load(); }, []);

  if (loading) return (
    <div className="p-6 space-y-5">
      <div className="grid grid-cols-4 gap-4">
        {[1,2,3,4].map(i => <div key={i} className="h-28 bg-gray-100 rounded-xl animate-pulse" />)}
      </div>
      <div className="grid grid-cols-3 gap-4">
        {[1,2,3].map(i => <div key={i} className="h-64 bg-gray-100 rounded-xl animate-pulse" />)}
      </div>
    </div>
  );

  if (!data) return null;

  const { followup, homeVisit, serviceCompletion, workOrder, chronicDisease } = data;

  // Work order funnel data
  const funnelData = WORKORDER_FUNNEL.map(f => ({
    ...f,
    value: (workOrder as any)[f.key] ?? 0,
  }));

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-gray-900">服务驾驶舱</h2>
          <p className="text-sm text-gray-400 mt-0.5">随访·上门服务·工单·慢病人群 综合履约监测</p>
        </div>
        <button onClick={load} className="p-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
          <RefreshCw className="w-4 h-4 text-gray-500" />
        </button>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-4 gap-4">
        <KpiCard
          label="随访任务完成率"
          value={followup.completed}
          sub={`共 ${followup.total} 个任务，逾期 ${followup.overdue} 个`}
          rate={followup.completionRate}
          rateLabel="完成率"
          icon={CheckCircle}
          color="bg-green-500"
        />
        <KpiCard
          label="上门服务履约率"
          value={homeVisit.completed}
          sub={`共 ${homeVisit.total} 次，进行中 ${homeVisit.inProgress} 次`}
          rate={homeVisit.completionRate}
          rateLabel="完成率"
          icon={Home}
          color="bg-blue-500"
        />
        <KpiCard
          label="服务确认率"
          value={serviceCompletion.confirmed}
          sub={`共 ${serviceCompletion.total} 条，待确认 ${serviceCompletion.pending} 条`}
          rate={serviceCompletion.confirmRate}
          rateLabel="患者确认率"
          icon={Activity}
          color="bg-purple-500"
        />
        <KpiCard
          label="工单总量"
          value={workOrder.total}
          sub={`待受理 ${workOrder.pending} · 审核中 ${workOrder.reviewing}`}
          icon={ClipboardList}
          color="bg-amber-500"
        />
      </div>

      {/* Middle Row: Follow-up breakdown + Work Order Funnel + Disease Distribution */}
      <div className="grid grid-cols-3 gap-4">

        {/* Follow-up status breakdown */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <ClipboardList className="w-4 h-4 text-gray-400" />
            <h3 className="text-sm font-bold text-gray-700">随访任务状态分布</h3>
          </div>
          <div className="space-y-3">
            <RateBar label="已完成" value={followup.completed} total={followup.total} color="bg-green-400" />
            <RateBar label="已拨打" value={followup.called}    total={followup.total} color="bg-blue-400" />
            <RateBar label="待拨打" value={followup.pending}   total={followup.total} color="bg-amber-400" />
            <RateBar label="已跳过" value={followup.skipped}   total={followup.total} color="bg-gray-300" />
          </div>
          <div className="mt-4 pt-4 border-t border-gray-50 grid grid-cols-2 gap-2">
            <div className="bg-red-50 rounded-lg p-2 text-center">
              <p className="text-lg font-black text-red-600">{followup.overdue}</p>
              <p className="text-[10px] text-red-500 font-bold">逾期未处理</p>
            </div>
            <div className="bg-indigo-50 rounded-lg p-2 text-center">
              <p className="text-lg font-black text-indigo-600">{followup.withAnswers}</p>
              <p className="text-[10px] text-indigo-500 font-bold">已回收答卷</p>
            </div>
          </div>
        </div>

        {/* Work Order Funnel */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <BarChart2 className="w-4 h-4 text-gray-400" />
            <h3 className="text-sm font-bold text-gray-700">工单状态漏斗</h3>
          </div>
          <div className="space-y-2 mb-4">
            {funnelData.map((f) => (
              <div key={f.key} className="flex items-center gap-3">
                <span className="text-xs text-gray-500 w-12 shrink-0">{f.label}</span>
                <div className="flex-1 h-6 bg-gray-50 rounded-md overflow-hidden">
                  <div
                    className="h-full rounded-md flex items-center justify-end pr-2 transition-all"
                    style={{
                      width: workOrder.total > 0 ? `${Math.max((f.value / workOrder.total) * 100, f.value > 0 ? 8 : 0)}%` : '0%',
                      backgroundColor: f.color,
                    }}
                  >
                    {f.value > 0 && <span className="text-[10px] text-white font-black">{f.value}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
          {/* By type breakdown */}
          <div className="pt-3 border-t border-gray-50">
            <p className="text-[10px] text-gray-400 font-bold mb-2 uppercase tracking-wider">按类型</p>
            <div className="grid grid-cols-2 gap-1">
              {Object.entries(workOrder.byType || {}).map(([type, cnt]) => {
                const labels: Record<string, string> = {
                  chronic: '门慢特', ltc: '长护险', prescription: '处方续药',
                  report_upload: '报告上传', insurance_consult: '保险咨询',
                };
                return (
                  <div key={type} className="bg-gray-50 rounded px-2 py-1 flex justify-between items-center">
                    <span className="text-[10px] text-gray-600">{labels[type] ?? type}</span>
                    <span className="text-xs font-black text-gray-800">{cnt}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Chronic Disease Distribution */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-1">
            <Users className="w-4 h-4 text-gray-400" />
            <h3 className="text-sm font-bold text-gray-700">慢病人群分布</h3>
          </div>
          <div className="flex gap-1 text-[10px] text-gray-400 mb-3">
            <span>总患者 <strong className="text-gray-700">{chronicDisease.totalPatients}</strong></span>
            <span>·</span>
            <span>慢病患者 <strong className="text-indigo-600">{chronicDisease.chronicCount}</strong></span>
          </div>
          {chronicDisease.byDisease.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={140}>
                <PieChart>
                  <Pie
                    data={chronicDisease.byDisease.slice(0, 8)}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={60}
                    innerRadius={30}
                  >
                    {chronicDisease.byDisease.slice(0, 8).map((_, i) => (
                      <Cell key={i} fill={DISEASE_COLORS[i % DISEASE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => [`${v} 人`, '']} />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-1 mt-1">
                {chronicDisease.byDisease.slice(0, 5).map((d, i) => (
                  <div key={d.name} className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: DISEASE_COLORS[i % DISEASE_COLORS.length] }} />
                    <span className="text-[10px] text-gray-600 flex-1 truncate">{d.name}</span>
                    <span className="text-[10px] font-black text-gray-800">{d.count} 人</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-32 text-gray-300">
              <Users className="w-8 h-8 mb-1" />
              <p className="text-xs">暂无慢病数据</p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Service completion + follow-up overdue list */}
      <div className="grid grid-cols-2 gap-4">

        {/* Service completion detail */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="w-4 h-4 text-gray-400" />
            <h3 className="text-sm font-bold text-gray-700">服务履约闭环</h3>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            {[
              { label: '服务已确认', value: serviceCompletion.confirmed, color: 'text-green-600', bg: 'bg-green-50' },
              { label: '待患者确认', value: serviceCompletion.pending,   color: 'text-amber-600', bg: 'bg-amber-50' },
              { label: '总服务记录', value: serviceCompletion.total,     color: 'text-gray-700',  bg: 'bg-gray-50' },
            ].map(item => (
              <div key={item.label} className={`${item.bg} rounded-xl p-3`}>
                <p className={`text-xl font-black ${item.color}`}>{item.value}</p>
                <p className="text-[10px] text-gray-500 mt-0.5">{item.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 pt-4 border-t border-gray-50">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs text-gray-500 font-bold">患者侧确认率</span>
              <span className={`text-sm font-black ${serviceCompletion.confirmRate >= 0.8 ? 'text-green-600' : 'text-amber-600'}`}>
                {(serviceCompletion.confirmRate * 100).toFixed(1)}%
              </span>
            </div>
            <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${serviceCompletion.confirmRate >= 0.8 ? 'bg-green-400' : 'bg-amber-400'}`}
                style={{ width: `${serviceCompletion.confirmRate * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* Home visit stats */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Home className="w-4 h-4 text-gray-400" />
            <h3 className="text-sm font-bold text-gray-700">上门服务统计</h3>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            {[
              { label: '已完成',  value: homeVisit.completed,  color: 'text-green-600',  bg: 'bg-green-50'  },
              { label: '进行中',  value: homeVisit.inProgress, color: 'text-blue-600',   bg: 'bg-blue-50'   },
              { label: '待上门',  value: homeVisit.scheduled,  color: 'text-amber-600',  bg: 'bg-amber-50'  },
            ].map(item => (
              <div key={item.label} className={`${item.bg} rounded-xl p-3`}>
                <p className={`text-xl font-black ${item.color}`}>{item.value}</p>
                <p className="text-[10px] text-gray-500 mt-0.5">{item.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 pt-4 border-t border-gray-50">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs text-gray-500 font-bold">上门履约率</span>
              <span className={`text-sm font-black ${homeVisit.completionRate >= 0.8 ? 'text-green-600' : 'text-amber-600'}`}>
                {(homeVisit.completionRate * 100).toFixed(1)}%
              </span>
            </div>
            <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${homeVisit.completionRate >= 0.8 ? 'bg-green-400' : 'bg-amber-400'}`}
                style={{ width: `${homeVisit.completionRate * 100}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 未完结监测明细（家医随访 + 工单） */}
      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400" />
            <h3 className="text-sm font-bold text-gray-700">未完结监测明细</h3>
            <span className="text-[10px] text-gray-400">
              随访逾期 + 未完结工单（不含长护/照护师）
            </span>
          </div>
          <div className="flex gap-1">
            {([
              { key: 'all',       label: '全部' },
              { key: 'followup',  label: '随访' },
              { key: 'workorder', label: '工单' },
            ] as const).map(f => (
              <button
                key={f.key}
                onClick={() => setCategoryFilter(f.key)}
                className={`px-3 py-1 text-[11px] font-bold rounded-md transition-colors ${
                  categoryFilter === f.key
                    ? 'bg-indigo-500 text-white'
                    : 'bg-gray-50 text-gray-500 hover:bg-gray-100'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {detailsLoading ? (
          <div className="h-32 bg-gray-50 rounded-lg animate-pulse" />
        ) : overdueDetails.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-gray-300">
            <CheckCircle className="w-8 h-8 mb-1" />
            <p className="text-xs">暂无未完结监测项</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[10px] text-gray-400 font-bold border-b border-gray-100">
                  <th className="text-left py-2 px-2">类型</th>
                  <th className="text-left py-2 px-2">家医</th>
                  <th className="text-left py-2 px-2">患者</th>
                  <th className="text-left py-2 px-2">内容</th>
                  <th className="text-left py-2 px-2">状态</th>
                  <th className="text-right py-2 px-2">时效说明</th>
                </tr>
              </thead>
              <tbody>
                {overdueDetails
                  .filter(d => categoryFilter === 'all' || d.category === categoryFilter)
                  .slice(0, 50)
                  .map(d => {
                    const agingLabel = d.category === 'followup'
                      ? `逾期 ${d.agingDays} 天`
                      : `已等待 ${d.agingDays} 天`;
                    return (
                    <tr key={`${d.category}-${d.id}`} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="py-2 px-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          d.category === 'followup' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'
                        }`}>
                          {d.categoryLabel}
                        </span>
                      </td>
                      <td className="py-2 px-2">
                        <div className="font-bold text-gray-800">{d.doctorName}</div>
                        {d.doctorInstitution && (
                          <div className="text-[10px] text-gray-400">{d.doctorInstitution}</div>
                        )}
                      </td>
                      <td className="py-2 px-2 text-gray-700">{d.patientName || '—'}</td>
                      <td className="py-2 px-2">
                        <div className="text-gray-800 font-medium">{d.title}</div>
                        {d.taskNo && <div className="text-[10px] text-gray-400">{d.taskNo}</div>}
                      </td>
                      <td className="py-2 px-2">
                        <span className="text-[10px] text-gray-500 font-mono">{d.status}</span>
                      </td>
                      <td className="py-2 px-2 text-right">
                        <span className={`font-black ${
                          d.agingDays >= 7 ? 'text-red-600'
                            : d.agingDays >= 3 ? 'text-amber-600'
                            : 'text-gray-600'
                        }`}>
                          {agingLabel}
                        </span>
                      </td>
                    </tr>
                    );
                  })}
              </tbody>
            </table>
            {overdueDetails.filter(d => categoryFilter === 'all' || d.category === categoryFilter).length > 50 && (
              <p className="text-[10px] text-gray-400 text-center mt-2">
                仅展示前 50 条（共
                {overdueDetails.filter(d => categoryFilter === 'all' || d.category === categoryFilter).length}
                条）
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ServiceDashboardPage;
