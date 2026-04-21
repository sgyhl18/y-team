import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronRight, ClipboardList, MapPin, Search, Users } from 'lucide-react';
import { PageId, CaregiverClientDisplay } from '../types';
import { getCaregiverClients } from '../api';
import { clientToDisplay } from '../display';
import { EMPTY_MESSAGES, StateContainer } from '../../shared/StateViews';

type RiskFilter = '全部' | '红' | '黄' | '蓝';

const riskGradient: Record<string, string> = {
  红: 'from-red-400 to-rose-500',
  黄: 'from-amber-400 to-orange-500',
  蓝: 'from-blue-400 to-indigo-500',
};

const riskBadgeCls: Record<string, string> = {
  红: 'bg-red-50 text-red-600',
  黄: 'bg-amber-50 text-amber-600',
  蓝: 'bg-blue-50 text-blue-600',
};

const planStatusCls: Record<string, string> = {
  有效: 'bg-emerald-50 text-emerald-600',
  待复评: 'bg-amber-50 text-amber-600',
  暂停: 'bg-red-50 text-red-600',
};

const riskLevelCls: Record<string, string> = {
  高: 'bg-red-50 text-red-500',
  中: 'bg-amber-50 text-amber-500',
  低: 'bg-slate-50 text-slate-400',
};

const filterChipCls: Record<RiskFilter, { active: string; inactive: string }> = {
  全部: { active: 'bg-slate-900 text-white', inactive: 'bg-white text-slate-600 border border-slate-200' },
  红: { active: 'bg-red-500 text-white', inactive: 'bg-red-50 text-red-500 border border-red-100' },
  黄: { active: 'bg-amber-400 text-white', inactive: 'bg-amber-50 text-amber-500 border border-amber-100' },
  蓝: { active: 'bg-blue-500 text-white', inactive: 'bg-blue-50 text-blue-500 border border-blue-100' },
};

interface P12Props {
  onNavigate: (page: PageId, params?: { clientId?: string }) => void;
}

const P12_ClientList: React.FC<P12Props> = ({ onNavigate }) => {
  const [search, setSearch] = useState('');
  const [filterRisk, setFilterRisk] = useState<RiskFilter>('全部');
  const [clients, setClients] = useState<CaregiverClientDisplay[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    setError(false);
    getCaregiverClients()
      .then((apiClients) => setClients(apiClients.map(clientToDisplay)))
      .catch(() => {
        setClients([]);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return clients.filter((client) => {
      const matchSearch = search === '' || client.name.includes(search) || client.address.includes(search);
      const matchRisk = filterRisk === '全部' || client.riskLevel === filterRisk;
      return matchSearch && matchRisk;
    });
  }, [clients, filterRisk, search]);

  const stats = useMemo(() => {
    const pendingReview = clients.filter((client) => client.planStatus === '待复评').length;
    const totalVisits = clients.reduce((sum, client) => sum + client.recentRecords.length, 0);
    return { clientCount: clients.length, totalVisits, pendingReview };
  }, [clients]);

  return (
    <StateContainer
      loading={loading}
      error={error}
      empty={!loading && !error && clients.length === 0}
      loadingText="正在加载服务对象"
      errorText="服务对象加载失败，请刷新重试"
      emptyText={EMPTY_MESSAGES.caregiver.carePlans}
    >
      <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-8">
        <div className="shrink-0 bg-white px-4 pt-12 pb-4 shadow-sm">
          <h1 className="font-black text-slate-900 text-xl">我的客户</h1>
          <p className="text-[11px] text-slate-400 mt-0.5">管理您负责的照护对象</p>

          <div className="mt-3 bg-slate-100 rounded-xl px-3 py-2.5 flex items-center gap-2">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索姓名或地址"
              className="flex-1 bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <div className="flex gap-2 mt-3">
            {(['全部', '红', '黄', '蓝'] as RiskFilter[]).map((risk) => {
              const cls = filterChipCls[risk];
              const isActive = filterRisk === risk;
              return (
                <button
                  key={risk}
                  onClick={() => setFilterRisk(risk)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all active:scale-95 ${isActive ? cls.active : cls.inactive}`}
                >
                  {risk === '全部' ? '全部' : `${risk}色`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mx-4 mt-4 grid grid-cols-3 gap-2">
          {[
            { label: '我的客户', value: `${stats.clientCount}人`, icon: <Users className="w-4 h-4 text-emerald-500" /> },
            { label: '本周服务', value: `${stats.totalVisits}次`, icon: <Calendar className="w-4 h-4 text-blue-500" /> },
            { label: '待复评', value: `${stats.pendingReview}人`, icon: <ClipboardList className="w-4 h-4 text-amber-500" /> },
          ].map((stat) => (
            <div key={stat.label} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-3 flex flex-col items-center gap-1.5">
              {stat.icon}
              <p className="font-black text-slate-900 text-base">{stat.value}</p>
              <p className="text-[10px] text-slate-400 font-medium">{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="mx-4 mt-4 space-y-3">
          {filtered.length === 0 && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-8 text-center">
              <p className="text-slate-400 text-sm font-medium">未找到匹配的客户</p>
            </div>
          )}
          {filtered.map((client) => (
            <div key={client.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
              <div className="flex items-start gap-3">
                <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${riskGradient[client.riskLevel]} flex items-center justify-center shrink-0 shadow-sm`}>
                  <span className="text-white font-black text-lg">{client.name[0]}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-black text-slate-900 text-base">{client.name}</span>
                    <span className="text-[11px] text-slate-500">{client.age ?? '—'}岁·{client.gender}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${riskBadgeCls[client.riskLevel]}`}>{client.riskLevel}色风险</span>
                  </div>
                  <div className="flex items-center gap-1 mt-1">
                    <MapPin className="w-3 h-3 text-slate-300 shrink-0" />
                    <span className="text-[10px] text-slate-400 truncate">{client.addressShort}</span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${planStatusCls[client.planStatus]}`}>护理计划·{client.planStatus}</span>
                    {client.chronicTags.slice(0, 2).map((tag) => (
                      <span key={tag} className="text-[10px] text-slate-500 bg-slate-50 border border-slate-100 px-2 py-0.5 rounded-full">{tag}</span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="h-px bg-slate-50 my-3" />

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${riskLevelCls[client.fallRisk]}`}>跌倒·{client.fallRisk}</span>
                  <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${riskLevelCls[client.pressureUlcerRisk]}`}>压疮·{client.pressureUlcerRisk}</span>
                  <span className="text-[9px] text-slate-300 ml-1">末次 {client.lastServiceDate}</span>
                </div>
                <button
                  onClick={() => onNavigate(PageId.CLIENT_PROFILE, { clientId: client.patientKey })}
                  className="flex items-center gap-0.5 text-[11px] font-bold text-emerald-600 active:scale-95 transition-transform"
                >
                  查看档案
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </StateContainer>
  );
};

export default P12_ClientList;
