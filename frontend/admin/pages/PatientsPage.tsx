import React, { useEffect, useState } from 'react';
import { Users, ShieldCheck, AlertTriangle, Heart, RefreshCw, ChevronDown, ChevronUp, RotateCcw, ChevronRight, Zap } from 'lucide-react';
import { getPatients, PatientItem, recalculateScore, recalculateAll, getScoreHistory, HgiScoreItem, getScoreExplainAdmin, ScoreExplainResult, DimExplain } from '../api';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { EMPTY_MESSAGES, EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';

const riskBadge = (level: string) => {
  switch (level) {
    case 'high':   return <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-600">高风险</span>;
    case 'medium': return <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-700">中风险</span>;
    default:       return <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-700">低风险</span>;
  }
};

const scoreBar = (score: number, color: string) => (
  <div className="flex items-center gap-2">
    <div className="flex-1 bg-gray-100 rounded-full h-1.5 overflow-hidden">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min(score, 100)}%` }} />
    </div>
    <span className="text-sm font-bold text-gray-700 w-8 text-right">{score}</span>
  </div>
);

const dimBar = (label: string, score: number, explain?: DimExplain) => (
  <div className="space-y-1">
    <div className="flex items-center gap-3 text-xs">
      <span className="text-gray-500 w-28 shrink-0">{label}{explain ? ` (${explain.weight}%)` : ''}</span>
      <div className="flex-1 bg-gray-100 rounded-full h-1.5 overflow-hidden">
        <div
          className={`h-full rounded-full ${score >= 75 ? 'bg-blue-400' : score >= 55 ? 'bg-amber-400' : 'bg-red-400'}`}
          style={{ width: `${score}%` }}
        />
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {explain && (
          <span className={`text-[9px] font-bold ${explain.hasData ? 'text-emerald-500' : 'text-amber-500'}`}>
            {explain.hasData ? '✓' : '⚠'}
          </span>
        )}
        <span className="font-bold text-gray-700 w-6 text-right">{score}</span>
      </div>
    </div>
    {explain?.dataDesc && (
      <p className="text-[10px] text-gray-400 leading-relaxed pl-1">{explain.dataDesc}</p>
    )}
    {explain?.actionHint && (
      <div className="flex items-start gap-1.5 bg-amber-50 rounded px-2 py-1.5">
        <Zap className="w-3 h-3 text-amber-500 mt-0.5 shrink-0" />
        <p className="text-[10px] text-amber-700 leading-relaxed">{explain.actionHint}</p>
      </div>
    )}
  </div>
);

const calcAge = (birthDate: string) => {
  if (!birthDate) return '-';
  const born = new Date(birthDate);
  return `${new Date().getFullYear() - born.getFullYear()}岁`;
};

const fmt = (dt: string) => {
  if (!dt) return '';
  return dt.replace('T', ' ').substring(0, 16);
};

interface Props { onSelectPatient: (key: string) => void; }

const PatientsPage: React.FC<Props> = ({ onSelectPatient }) => {
  const [patients, setPatients]         = useState<PatientItem[]>([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState('');
  const [recalcAll, setRecalcAll]       = useState(false);
  const [recalcKey, setRecalcKey]       = useState<string | null>(null);
  const [expanded, setExpanded]         = useState<string | null>(null);
  const [history, setHistory]           = useState<Record<string, HgiScoreItem[]>>({});
  const [histLoading, setHistLoading]   = useState<string | null>(null);
  // latest computed scores per persona_key (override hScore/pScore from patients list after recalc)
  const [latestScores, setLatestScores] = useState<Record<string, HgiScoreItem>>({});
  // score explain data per persona_key
  const [explains, setExplains]         = useState<Record<string, ScoreExplainResult>>({});

  const load = () => {
    setLoading(true);
    setError('');
    getPatients()
      .then(setPatients)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleRecalcOne = async (key: string) => {
    setRecalcKey(key);
    try {
      const result = await recalculateScore(key);
      setLatestScores(prev => ({ ...prev, [key]: result }));
      // refresh history and score-explain if expanded
      if (expanded === key) {
        await loadHistory(key);
        getScoreExplainAdmin(key)
          .then(data => setExplains(prev => ({ ...prev, [key]: data })))
          .catch(() => {});
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setRecalcKey(null);
    }
  };

  const handleRecalcAll = async () => {
    setRecalcAll(true);
    setError('');
    try {
      const results = await recalculateAll();
      const map: Record<string, HgiScoreItem> = {};
      results.forEach(r => { map[r.personaKey] = r; });
      setLatestScores(map);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setRecalcAll(false);
    }
  };

  const loadHistory = async (key: string) => {
    setHistLoading(key);
    try {
      const data = await getScoreHistory(key);
      setHistory(prev => ({ ...prev, [key]: data }));
      // pre-populate dimension details from latest history entry
      if (data.length > 0 && !latestScores[key]) {
        setLatestScores(prev => ({ ...prev, [key]: data[0] }));
      }
    } catch {
      // ignore
    } finally {
      setHistLoading(null);
    }
  };

  const toggleExpand = (key: string) => {
    if (expanded === key) {
      setExpanded(null);
    } else {
      setExpanded(key);
      if (!history[key]) loadHistory(key);
      // fetch score-explain for this persona if not cached
      if (!explains[key]) {
        getScoreExplainAdmin(key)
          .then(data => setExplains(prev => ({ ...prev, [key]: data })))
          .catch(() => {});
      }
    }
  };

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-black text-gray-900">患者管理</h2>
            <DataLevelBadge level="real" />
          </div>
          <p className="text-sm text-gray-400 mt-0.5">查看并重算成员的健康保障指数</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-gray-500 bg-white px-3 py-2 rounded-lg border border-gray-100 shadow-sm">
            <Users className="w-4 h-4 text-blue-500" />
            共 {patients.length} 名成员
          </div>
          <button
            onClick={handleRecalcAll}
            disabled={recalcAll}
            className="flex items-center gap-2 text-xs font-bold bg-blue-600 text-white px-3 py-2 rounded-lg shadow-sm hover:bg-blue-700 transition-colors disabled:opacity-60"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${recalcAll ? 'animate-spin' : ''}`} />
            全部重算
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingView text="正在加载患者数据" />
      ) : error ? (
        <ErrorView text="患者数据加载失败，请刷新重试" />
      ) : patients.length === 0 ? (
        <EmptyView text={EMPTY_MESSAGES.admin.lists} />
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs font-bold text-gray-400 uppercase tracking-wider bg-gray-50 border-b border-gray-100">
                <th className="px-5 py-3">成员信息</th>
                <th className="px-5 py-3">保险类型</th>
                <th className="px-5 py-3">健康标签</th>
                <th className="px-5 py-3 w-40">H 分 (健康)</th>
                <th className="px-5 py-3 w-40">P 分 (保障)</th>
                <th className="px-5 py-3">风险等级</th>
                <th className="px-5 py-3">操作</th>
              </tr>
            </thead>
            <tbody>
              {patients.map(({ profile, hScore: origH, pScore: origP, riskLevel: origRisk }) => {
                const latest   = latestScores[profile.personaKey];
                const hScore   = latest?.hScore   ?? origH;
                const pScore   = latest?.pScore   ?? origP;
                const riskLevel = latest?.riskLevel ?? origRisk;
                const isExpanded = expanded === profile.personaKey;
                const hist = history[profile.personaKey] ?? [];

                return (
                  <React.Fragment key={profile.id}>
                    <tr className={`hover:bg-gray-50 transition-colors border-b border-gray-50 ${isExpanded ? 'bg-blue-50/30' : ''}`}>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 bg-blue-100 rounded-full flex items-center justify-center shrink-0">
                            <span className="text-blue-600 font-bold text-sm">{profile.name.charAt(0)}</span>
                          </div>
                          <div>
                            <p className="font-bold text-gray-900">{profile.name}</p>
                            <p className="text-xs text-gray-400">{calcAge(profile.birthDate)} · {profile.gender === 'M' ? '男' : '女'} · {profile.relation}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="text-xs text-gray-600 bg-gray-100 px-2 py-0.5 rounded font-medium">{profile.insuranceType}</span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-1">
                          {profile.isLtcEligible && (
                            <span className="text-[10px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded font-bold">长护 {profile.ltcLevel}</span>
                          )}
                          {profile.isChronicDisease && (
                            <span className="text-[10px] bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded font-bold flex items-center gap-0.5">
                              <Heart className="w-2.5 h-2.5" /> 门慢特
                            </span>
                          )}
                          {!profile.isLtcEligible && !profile.isChronicDisease && (
                            <span className="text-[10px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded font-bold flex items-center gap-0.5">
                              <ShieldCheck className="w-2.5 h-2.5" /> 普通
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4">{scoreBar(hScore, 'bg-blue-500')}</td>
                      <td className="px-5 py-4">{scoreBar(pScore, 'bg-indigo-500')}</td>
                      <td className="px-5 py-4">{riskBadge(riskLevel)}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => onSelectPatient(profile.personaKey)}
                            className="px-2.5 py-1 text-xs font-bold text-violet-700 bg-violet-50 hover:bg-violet-100 rounded-lg transition-colors flex items-center gap-1"
                          >
                            <ChevronRight className="w-3 h-3" /> 编辑数据
                          </button>
                          <button
                            onClick={() => handleRecalcOne(profile.personaKey)}
                            disabled={recalcKey === profile.personaKey || recalcAll}
                            className="px-2.5 py-1 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors disabled:opacity-50 flex items-center gap-1"
                          >
                            <RefreshCw className={`w-3 h-3 ${recalcKey === profile.personaKey ? 'animate-spin' : ''}`} />
                            重算
                          </button>
                          <button
                            onClick={() => toggleExpand(profile.personaKey)}
                            className="px-2.5 py-1 text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors flex items-center gap-1"
                          >
                            {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            详情
                          </button>
                        </div>
                      </td>
                    </tr>

                    {/* Expanded detail panel */}
                    {isExpanded && (
                      <tr className="bg-blue-50/20">
                        <td colSpan={7} className="px-6 py-4 border-b border-gray-100">
                          <div className="grid grid-cols-3 gap-6">
                            {/* H-score dimension breakdown with explanations */}
                            <div className="col-span-2">
                              <div className="flex items-center justify-between mb-3">
                                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">H 分五维解析</p>
                                {explains[profile.personaKey] && (
                                  <span className="text-[10px] text-gray-400">{explains[profile.personaKey].formulaDesc}</span>
                                )}
                              </div>
                              {latest ? (
                                <div className="space-y-3">
                                  {(() => {
                                    const ex = explains[profile.personaKey];
                                    const dims = ex?.hDimensions;
                                    const findDim = (key: string) => dims?.find(d => d.key === key);
                                    return (
                                      <>
                                        {dimBar('疾病负担可控度', latest.dimDiseaseBurden,   findDim('diseaseBurden'))}
                                        {dimBar('近期状态稳定度', latest.dimRecentStability, findDim('recentStability'))}
                                        {dimBar('用药依从达标度', latest.dimMedicationAdherence, findDim('medicationAdherence'))}
                                        {dimBar('随访检查完成度', latest.dimFollowupCompletion,  findDim('followupCompletion'))}
                                        {dimBar('主动管理完成度', latest.dimActiveManagement,    findDim('activeManagement'))}
                                      </>
                                    );
                                  })()}
                                  {latest.riskDesc && (
                                    <p className="text-xs text-gray-500 mt-2 leading-relaxed bg-gray-50 px-3 py-2 rounded-lg border border-gray-100">
                                      财务风险：{latest.riskDesc}
                                    </p>
                                  )}
                                  {/* P-score 3-indicator breakdown */}
                                  {explains[profile.personaKey]?.pBreakdown && (() => {
                                    const pb = explains[profile.personaKey].pBreakdown;
                                    const indicators = [
                                      pb.catastrophicRisk,
                                      pb.burdenLevel,
                                      pb.coverageRealization,
                                    ];
                                    return (
                                      <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
                                        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">P 分三项指标</p>
                                        {indicators.map((ind, i) => (
                                          <div key={i} className="space-y-0.5">
                                            <div className="flex items-start justify-between text-xs gap-2">
                                              <span className="text-gray-500 shrink-0">{ind.label}</span>
                                              <span className="font-bold text-gray-700 text-right text-[10px]">{ind.value}</span>
                                            </div>
                                            {ind.desc && <p className="text-[9px] text-gray-400 leading-relaxed">{ind.desc}</p>}
                                          </div>
                                        ))}
                                      </div>
                                    );
                                  })()}
                                </div>
                              ) : (
                                <p className="text-xs text-gray-400">点击"重算"生成最新维度分析</p>
                              )}
                            </div>

                            {/* Score history */}
                            <div>
                              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">计算历史</p>
                              {histLoading === profile.personaKey ? (
                                <div className="flex items-center gap-2 text-xs text-gray-400">
                                  <RefreshCw className="w-3 h-3 animate-spin" /> 加载中...
                                </div>
                              ) : hist.length === 0 ? (
                                <p className="text-xs text-gray-400">暂无历史记录</p>
                              ) : (
                                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                                  {hist.map((h, i) => (
                                    <div key={h.id} className={`flex items-center justify-between text-xs rounded-lg px-2.5 py-1.5 ${i === 0 ? 'bg-blue-50 font-bold' : 'bg-white border border-gray-100'}`}>
                                      <span className="text-gray-400 font-normal">{fmt(h.calculatedAt)}</span>
                                      <div className="flex items-center gap-2">
                                        <span className="text-blue-600">H{h.hScore}</span>
                                        <span className="text-indigo-600">P{h.pScore}</span>
                                        <span className={`font-bold ${h.totalScore >= 70 ? 'text-green-600' : h.totalScore >= 60 ? 'text-amber-600' : 'text-red-600'}`}>
                                          {h.totalScore} {h.scoreLabel}
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default PatientsPage;
