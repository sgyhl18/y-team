import React, { useEffect, useMemo, useState } from 'react';
import { PageId, CaregiverClientDisplay } from '../types';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  History,
  MapPin,
  Phone,
  ShieldAlert,
  Stethoscope,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { getCaregiverClients } from '../api';
import { clientToDisplay } from '../display';
import { EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';

type SectionTab = 'info' | 'risk' | 'plan' | 'history';

const heroGradient: Record<string, string> = {
  红: 'from-red-500 to-rose-600',
  黄: 'from-amber-400 to-orange-500',
  蓝: 'from-blue-500 to-indigo-600',
};

const riskLevelCls: Record<string, { bg: string; text: string }> = {
  高: { bg: 'bg-red-500/20', text: 'text-red-100' },
  中: { bg: 'bg-amber-500/20', text: 'text-amber-100' },
  低: { bg: 'bg-white/10', text: 'text-white/70' },
};

const riskDimensionCls: Record<string, { badge: string }> = {
  高: { badge: 'bg-red-50 text-red-600' },
  中: { badge: 'bg-amber-50 text-amber-600' },
  低: { badge: 'bg-emerald-50 text-emerald-600' },
};

const planStatusCls: Record<string, string> = {
  有效: 'bg-emerald-500/20 text-emerald-100',
  待复评: 'bg-amber-500/20 text-amber-100',
  暂停: 'bg-red-500/20 text-red-100',
};

const SECTION_TABS: { key: SectionTab; label: string }[] = [
  { key: 'info', label: '基础信息' },
  { key: 'risk', label: '风险画像' },
  { key: 'plan', label: '护理计划' },
  { key: 'history', label: '服务历史' },
];

interface P13Props {
  clientId?: string | null;
  onNavigate: (page: PageId, params?: { clientId?: string }) => void;
}

const P13_ClientProfile: React.FC<P13Props> = ({ clientId, onNavigate }) => {
  const [activeSection, setActiveSection] = useState<SectionTab>('info');
  const [client, setClient] = useState<CaregiverClientDisplay | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(false);
    getCaregiverClients()
      .then((clients) => {
        const match = clients.find((item) => item.id === clientId || item.patientKey === clientId);
        setClient(match ? clientToDisplay(match) : null);
      })
      .catch(() => {
        setClient(null);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, [clientId]);

  const riskDimensions = useMemo(() => {
    if (!client) return [];
    return [
      { label: '跌倒风险', level: client.fallRisk, desc: '近期活动能力评估' },
      { label: '压疮风险', level: client.pressureUlcerRisk, desc: 'Braden量表评分' },
      { label: '误吸风险', level: client.aspirationRisk, desc: '吞咽功能筛查' },
      { label: '认知风险', level: client.cognitiveRisk, desc: '认知状态观察' },
    ];
  }, [client]);

  if (loading) return <LoadingView text="正在加载照护档案" />;
  if (error) return <ErrorView text="照护档案加载失败，请刷新重试" />;
  if (!client) return <EmptyView text="暂无照护档案" />;

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-8">
      <div className="shrink-0 px-4 pt-12 pb-3 flex items-center gap-3">
        <button
          onClick={() => onNavigate(PageId.CLIENT_LIST)}
          className="w-9 h-9 flex items-center justify-center rounded-xl bg-white border border-slate-100 shadow-sm active:scale-95 transition-transform"
        >
          <ChevronLeft className="w-5 h-5 text-slate-600" />
        </button>
        <span className="text-[11px] text-slate-400 font-medium">客户档案</span>
      </div>

      <div className={`mx-4 bg-gradient-to-br ${heroGradient[client.riskLevel]} rounded-3xl p-5 shadow-xl`}>
        <div className="flex items-start gap-4">
          <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center shrink-0 shadow-inner">
            <span className="text-white font-black text-2xl">{client.name[0]}</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xl font-black text-white">{client.name}</span>
              <span className="text-white/70 text-xs">{client.age ?? '—'}岁·{client.gender}</span>
            </div>
            <span className={`inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${planStatusCls[client.planStatus]}`}>
              护理计划·{client.planStatus}
            </span>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {[
                { label: '跌倒', val: client.fallRisk },
                { label: '压疮', val: client.pressureUlcerRisk },
                { label: '误吸', val: client.aspirationRisk },
                { label: '认知', val: client.cognitiveRisk },
              ].map((risk) => (
                <span key={risk.label} className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${riskLevelCls[risk.val].bg} ${riskLevelCls[risk.val].text}`}>
                  {risk.label}·{risk.val}
                </span>
              ))}
            </div>
          </div>
        </div>

        {(client.emergencyContacts.length > 0 ? client.emergencyContacts : [{ name: '—', relation: '家属', phone: '—' }]).map((contact) => (
          <div key={`${contact.name}-${contact.phone}`} className="mt-4 flex items-center justify-between bg-white/10 rounded-2xl px-4 py-3">
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-white/70" />
              <div>
                <span className="text-white font-bold text-sm">{contact.name}</span>
                <span className="text-white/60 text-[11px] ml-1.5">{contact.relation}</span>
              </div>
            </div>
            <a href={`tel:${contact.phone}`} className="bg-white/20 px-3 py-1.5 rounded-xl text-white text-xs font-bold active:scale-95 transition-transform">
              一键联系
            </a>
          </div>
        ))}
      </div>

      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-1 flex gap-1">
        {SECTION_TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveSection(tab.key)}
            className={`flex-1 py-2 rounded-xl text-[11px] font-bold transition-all active:scale-95 ${activeSection === tab.key ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mx-4 mt-3 space-y-3">
        <AnimatePresence mode="wait">
          {activeSection === 'info' && (
            <motion.div key="info" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-3">
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">联系与地址</p>
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                  <p className="text-sm text-slate-700 font-medium">{client.address}</p>
                </div>
                <div className="mt-3 bg-amber-50 border border-amber-100 rounded-xl p-3">
                  <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest mb-1">门禁备注</p>
                  <p className="text-xs text-amber-700">{client.doorNote}</p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">基础信息</p>
                <div className="space-y-2 text-xs">
                  {[
                    { label: '过敏史', value: client.allergy },
                    { label: '禁忌提醒', value: client.contraindications },
                    { label: '末次服务', value: client.lastServiceDate },
                  ].map((row) => (
                    <div key={row.label} className="flex items-start justify-between gap-4">
                      <span className="text-slate-400 shrink-0">{row.label}</span>
                      <span className="text-slate-700 text-right">{row.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {activeSection === 'risk' && (
            <motion.div key="risk" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-3">
              {riskDimensions.map((risk) => (
                <div key={risk.label} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 flex items-start gap-3">
                  <ShieldAlert className="w-5 h-5 text-slate-300 mt-0.5 shrink-0" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-black text-slate-900">{risk.label}</p>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${riskDimensionCls[risk.level].badge}`}>{risk.level}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{risk.desc}</p>
                  </div>
                </div>
              ))}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">风险标签</p>
                <div className="flex flex-wrap gap-2">
                  {(client.riskTags.length > 0 ? client.riskTags : ['—']).map((tag) => (
                    <span key={tag} className="text-xs px-3 py-1 rounded-full bg-slate-100 text-slate-600">{tag}</span>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {activeSection === 'plan' && (
            <motion.div key="plan" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-3">
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                <div className="flex items-center gap-2 mb-3">
                  <ClipboardList className="w-4 h-4 text-slate-400" />
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">护理计划项目</p>
                </div>
                {client.planItems.length === 0 ? (
                  <p className="text-sm text-slate-400">暂无护理计划项目</p>
                ) : (
                  <div className="space-y-2">
                    {client.planItems.map((item) => (
                      <div key={item} className="flex items-center gap-2 bg-slate-50 rounded-xl px-3 py-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span className="text-sm text-slate-700">{item}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Stethoscope className="w-4 h-4 text-slate-400" />
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">病种与设备</p>
                </div>
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-4">
                    <span className="text-slate-400 text-xs shrink-0">慢病标签</span>
                    <span className="text-slate-700 text-xs text-right">{client.chronicTags.length > 0 ? client.chronicTags.join('、') : '—'}</span>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <span className="text-slate-400 text-xs shrink-0">居家设备</span>
                    <span className="text-slate-700 text-xs text-right">{client.devices.length > 0 ? client.devices.join('、') : '—'}</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeSection === 'history' && (
            <motion.div key="history" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-3">
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                <div className="flex items-center gap-2 mb-3">
                  <History className="w-4 h-4 text-slate-400" />
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">最近服务</p>
                </div>
                {client.recentRecords.length === 0 ? (
                  <div className="bg-slate-50 rounded-xl p-6 text-center">
                    <AlertCircle className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm text-slate-400">暂无服务历史</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {client.recentRecords.map((record) => (
                      <div key={`${record.date}-${record.items}`} className="border border-slate-100 rounded-xl p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-slate-800">{record.date}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600">{record.status}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">{record.items}</p>
                        <div className="mt-2 flex items-center justify-end text-[10px] text-slate-400">
                          {record.duration}
                          <ChevronRight className="w-3 h-3 ml-1" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default P13_ClientProfile;
