import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronDown, ChevronRight, CheckCircle2, Clock, Activity } from 'lucide-react';
import { getDiseasePathway, DiseasePathwayData } from '../../api';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { EMPTY_MESSAGES, EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';

interface Props {
  onBack: () => void;
  personaKey?: string;
}

const statusIcon = (status: 'COMPLETED' | 'IN_PROGRESS' | 'UPCOMING') => {
  if (status === 'COMPLETED') return <CheckCircle2 className="w-4 h-4 text-green-500" />;
  if (status === 'IN_PROGRESS') return <Clock className="w-4 h-4 text-blue-500" />;
  return <div className="w-4 h-4 rounded-full border-2 border-gray-300" />;
};

const tierLabel = (tier: string) => tier === 'HIGH_RISK' ? '高危重点管理' : '标准管理';

const DiseasePathwayPage: React.FC<Props> = ({ onBack, personaKey = 'li_father' }) => {
  const [pathways, setPathways] = useState<DiseasePathwayData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setLoading(true);
    setError(false);
    getDiseasePathway(personaKey)
      .then((data) => {
        setPathways(data);
        const nextExpanded: Record<string, boolean> = {};
        data.forEach((pathway) => {
          const current = pathway.milestones.find(m => m.name === pathway.currentMilestoneName) ?? pathway.milestones[0];
          if (current) nextExpanded[`${pathway.diseaseCode}:${current.id}`] = true;
        });
        setExpanded(nextExpanded);
      })
      .catch(() => {
        setPathways([]);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, [personaKey]);

  const toggleMilestone = (key: string) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="h-full bg-gray-50 flex flex-col">
      <div className="bg-white px-4 py-3 flex items-center border-b border-gray-100 h-[64px] shrink-0">
        <button onClick={onBack} className="p-1 -ml-2">
          <ChevronLeft className="w-6 h-6 text-gray-700" />
        </button>
        <h1 className="text-base font-bold text-gray-900 flex-1 text-center">专病管理路径</h1>
        <DataLevelBadge level="real" />
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar px-4 py-4 space-y-4">
        {loading ? (
          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <LoadingView text="正在加载专病管理路径" />
          </div>
        ) : error ? (
          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <ErrorView text="专病路径加载失败，请刷新重试" />
          </div>
        ) : pathways.length === 0 ? (
          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <EmptyView text={EMPTY_MESSAGES.patient.milestones || '暂无专病管理计划'} />
          </div>
        ) : (
          pathways.map((pathway) => (
            <div key={`${pathway.diseaseCode}-${pathway.enrolledDate ?? 'na'}`} className="space-y-3">
              <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl p-5 text-white shadow-lg relative overflow-hidden">
                <div className="absolute top-0 right-0 w-28 h-28 bg-white/5 rounded-full -translate-y-6 translate-x-8" />
                <div className="relative">
                  <div className="flex items-center gap-2 mb-3 flex-wrap">
                    <h2 className="text-lg font-black">{pathway.diseaseName}</h2>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${pathway.tier === 'HIGH_RISK' ? 'bg-red-500/80' : 'bg-white/20'}`}>
                      {tierLabel(pathway.tier)}
                    </span>
                  </div>
                  <div className="mb-4">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11px] font-bold text-white/70">管理进度</span>
                      <span className="text-[11px] font-black">{pathway.progressPercent}%</span>
                    </div>
                    <div className="w-full h-2.5 bg-white/20 rounded-full overflow-hidden">
                      <div className="h-full bg-white rounded-full transition-all duration-500" style={{ width: `${pathway.progressPercent}%` }} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-[11px]">
                    <div className="bg-white/10 rounded-xl p-3">
                      <p className="text-white/60 font-bold mb-1">当前里程碑</p>
                      <p className="font-black">{pathway.currentMilestoneName ?? '待开始'}</p>
                    </div>
                    <div className="bg-white/10 rounded-xl p-3">
                      <p className="text-white/60 font-bold mb-1">入组时间</p>
                      <p className="font-black">{pathway.enrolledDate ?? '—'}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
                <div className="flex items-center gap-1.5 mb-3">
                  <Activity className="w-4 h-4 text-blue-500" />
                  <span className="text-[11px] font-black text-gray-600 uppercase tracking-widest">里程碑进度</span>
                </div>
                <div className="space-y-3">
                  {pathway.milestones.map((milestone) => {
                    const expKey = `${pathway.diseaseCode}:${milestone.id}`;
                    const isExpanded = !!expanded[expKey];
                    return (
                      <div key={milestone.id} className="border border-gray-100 rounded-xl overflow-hidden">
                        <button
                          onClick={() => toggleMilestone(expKey)}
                          className="w-full px-4 py-3 bg-gray-50 flex items-center justify-between gap-3 active:bg-gray-100 transition-colors"
                        >
                          <div className="flex items-center gap-3 text-left min-w-0">
                            {statusIcon(milestone.status)}
                            <div className="min-w-0">
                              <p className="text-sm font-black text-gray-900 truncate">{milestone.name}</p>
                              <p className="text-[10px] text-gray-400 mt-0.5">{milestone.status === 'COMPLETED' ? '已完成' : milestone.status === 'IN_PROGRESS' ? '进行中' : '待开始'}</p>
                            </div>
                          </div>
                          {isExpanded ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
                        </button>
                        {isExpanded && (
                          <div className="p-4 space-y-2">
                            {milestone.steps.map((step) => (
                              <div key={step.id} className="flex items-center gap-3 p-3 rounded-xl bg-gray-50">
                                {statusIcon(step.status)}
                                <div className="flex-1 min-w-0">
                                  <p className="text-[12px] font-bold text-gray-800">{step.name}</p>
                                  <p className="text-[10px] text-gray-400 mt-0.5">
                                    {step.status === 'COMPLETED'
                                      ? `已完成${step.completedDate ? ` · ${step.completedDate}` : ''}`
                                      : step.status === 'IN_PROGRESS'
                                      ? '进行中'
                                      : '待开始'}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default DiseasePathwayPage;
