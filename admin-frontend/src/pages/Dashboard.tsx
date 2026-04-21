import React, { useEffect, useState } from 'react';
import {
  CheckSquare, TrendingUp, UserCheck, Clock,
  Users, ArrowRightLeft, AlertTriangle, ShieldCheck,
} from 'lucide-react';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import StatCard from '../components/StatCard';
import { getOverview, getTrend, getDoctorList, OverviewData, TrendPoint, DoctorStat } from '../api';

const Dashboard: React.FC = () => {
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [trend, setTrend] = useState<TrendPoint[]>([]);
  const [doctors, setDoctors] = useState<DoctorStat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getOverview(), getTrend(30), getDoctorList()])
      .then(([ov, tr, dc]) => {
        setOverview(ov);
        setTrend(tr);
        setDoctors(dc);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Format trend dates to MM/DD
  const trendData = trend.map(t => ({
    ...t,
    date: t.date.slice(5), // "YYYY-MM-DD" → "MM-DD"
  }));

  // Bar chart: task breakdown by type across all doctors
  const breakdownData = doctors.map(d => ({
    name: d.name,
    红任务: d.breakdown.red.total,
    黄任务: d.breakdown.yellow.total,
    蓝任务: d.breakdown.blue.total,
  }));

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-sm text-gray-400">加载中...</div>
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-sm text-gray-400">暂无数据（API 未连接，显示演示模式）</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards — 2 rows × 4 cols */}
      <div className="grid grid-cols-4 gap-4">
        <StatCard label="累计服务动作" value={overview.totalTasks}       sub="全部任务总量"         icon={CheckSquare}      color="blue"   />
        <StatCard label="完成率"       value={`${overview.completionRate}%`} sub={`${overview.completedTasks} 已完成`} icon={TrendingUp} color="green" />
        <StatCard label="已患者确认"   value={overview.confirmedSvcs}     sub="服务记录确认数"       icon={UserCheck}        color="indigo" />
        <StatCard label="待审核服务"   value={overview.pendingConfirm}    sub="待医保审核"           icon={Clock}            color="amber"  />
      </div>
      <div className="grid grid-cols-4 gap-4">
        <StatCard label="签约患者数"   value={overview.patientsCovered}   sub="已产生服务记录"       icon={Users}            color="teal"   />
        <StatCard label="转诊次数"     value={overview.totalReferrals}    sub="累计转诊"             icon={ArrowRightLeft}   color="purple" />
        <StatCard label="逾期任务"     value={overview.overdueCount}      sub="已超截止日未完成"     icon={AlertTriangle}    color="red"    />
        <StatCard label="已通过审核"   value={overview.approvedSvcs}      sub="医保支付核验通过"     icon={ShieldCheck}      color="gray"   />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-5 gap-4">
        {/* Trend line chart — 3/5 width */}
        <div className="col-span-3 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
          <h2 className="text-sm font-black text-gray-800 mb-1">服务趋势（近 30 天）</h2>
          <p className="text-[11px] text-gray-400 mb-4">服务动作数 vs 完成服务数</p>
          {trendData.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-sm text-gray-300">暂无趋势数据</div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={trendData} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#9ca3af' }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="taskCount"    name="服务动作数" stroke="#3b82f6" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="serviceCount" name="完成服务数"  stroke="#10b981" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Task breakdown bar chart — 2/5 width */}
        <div className="col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
          <h2 className="text-sm font-black text-gray-800 mb-1">任务类型分布</h2>
          <p className="text-[11px] text-gray-400 mb-4">按医生 · 红/黄/蓝任务</p>
          {breakdownData.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-sm text-gray-300">暂无数据</div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={breakdownData} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#9ca3af' }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="红任务" stackId="a" fill="#ef4444" radius={[0, 0, 0, 0]} />
                <Bar dataKey="黄任务" stackId="a" fill="#f59e0b" radius={[0, 0, 0, 0]} />
                <Bar dataKey="蓝任务" stackId="a" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
