import React, { useEffect, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Clock3, FileCheck2, Route, ShieldAlert, UserCheck2 } from 'lucide-react';
import { fetchReferralStats, ReferralCenterStats } from '../api';

const ReferralStatsPage: React.FC = () => {
  const [stats, setStats] = useState<ReferralCenterStats | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchReferralStats()
      .then(setStats)
      .catch((err: any) => setError(err?.message ?? '加载失败'));
  }, []);

  return (
    <div className="p-6 space-y-6">
      <div>
        <p className="text-xs font-black uppercase tracking-[0.25em] text-slate-400">Pilot Dashboard</p>
        <h1 className="mt-2 text-2xl font-black text-slate-900">转诊统计</h1>
        <p className="mt-1 text-sm text-slate-500">一期只展示当前后端真实返回指标，不做前端空占位。</p>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-3 gap-4">
        <StatCard icon={<Route className="h-5 w-5 text-sky-500" />} label="总转诊量" value={String(stats?.totalReferrals ?? 0)} hint="进入转诊中心的全部工单" />
        <StatCard icon={<CheckCircle2 className="h-5 w-5 text-emerald-500" />} label="已闭环数" value={String(stats?.closedReferrals ?? 0)} hint="满足回传、接续、通知、确认四条件" />
        <StatCard icon={<ArrowUpRight className="h-5 w-5 text-violet-500" />} label="闭环率" value={`${stats?.closureRate ?? 0}%`} hint="已闭环数 / 总转诊量" />
        <StatCard icon={<Clock3 className="h-5 w-5 text-blue-500" />} label="已预约数" value={String(stats?.scheduledCount ?? 0)} hint="已完成预约协调" />
        <StatCard icon={<FileCheck2 className="h-5 w-5 text-amber-500" />} label="摘要回传数" value={String(stats?.reportReceivedCount ?? 0)} hint="专科诊疗摘要已回传" />
        <StatCard icon={<UserCheck2 className="h-5 w-5 text-rose-500" />} label="回传率" value={`${stats?.reportReceivedRate ?? 0}%`} hint="摘要回传数 / 已预约数" />
      </div>

      <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)] gap-5">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-black text-slate-900">执行面板</h2>
          <div className="mt-5 grid grid-cols-2 gap-4">
            <MiniCard title="红色快通" value={String(stats?.fastTrackCount ?? 0)} />
            <MiniCard title="患者已知悉" value={String(stats?.acknowledgedCount ?? 0)} />
          </div>
          <div className="mt-6 rounded-2xl bg-slate-50 p-5">
            <div className="flex items-center justify-between text-sm font-bold text-slate-600">
              <span>一期真实能力覆盖</span>
              <span>{stats ? '6+2 指标已接通' : '加载中'}</span>
            </div>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-200">
              <div className="h-full rounded-full bg-slate-900" style={{ width: stats ? '62%' : '18%' }} />
            </div>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              当前面板强调转诊是否转得出去、预约是否落实、摘要是否回流、患者是否理解下一步。
            </p>
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-slate-900">
            <ShieldAlert className="h-5 w-5 text-amber-500" />
            <h2 className="text-lg font-black">二期将增加</h2>
          </div>
          <div className="mt-4 space-y-3 text-sm text-slate-600">
            {[
              '首次分流时长、中位预约等待时长、回转接续时长',
              '按车道分层的闭环率、服务线命中率、患者确认率',
              'A&G 非强制使用监测、红旗豁免率',
              '反操纵指标：少转激励、虚假闭环、无摘要关闭、只通知不确认',
              '按家医团队/服务线/协调员的钻取视图',
            ].map(item => (
              <div key={item} className="rounded-2xl bg-slate-50 px-4 py-3">
                {item}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

const StatCard: React.FC<{ icon: React.ReactNode; label: string; value: string; hint: string }> = ({ icon, label, value, hint }) => (
  <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="flex items-center gap-2 text-sm font-black text-slate-700">
      {icon}
      {label}
    </div>
    <p className="mt-4 text-3xl font-black text-slate-900">{value}</p>
    <p className="mt-2 text-sm leading-6 text-slate-500">{hint}</p>
  </section>
);

const MiniCard: React.FC<{ title: string; value: string }> = ({ title, value }) => (
  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
    <p className="text-sm font-bold text-slate-500">{title}</p>
    <p className="mt-2 text-2xl font-black text-slate-900">{value}</p>
  </div>
);

export default ReferralStatsPage;
