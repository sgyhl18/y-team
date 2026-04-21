import React, { useState, useMemo } from 'react';
import {
  WC_WORKERS, WcInjuryType, WcSeverity, WcStage, WcRiskLevel,
  WC_INJURY_LABELS, WC_SEVERITY_LABELS,
} from '../../wc-api';

interface Props { onSelect: (key: string) => void; }

/* ── Light-theme badge maps (override dark wc-api colors) ── */
const INJURY_BADGE: Record<WcInjuryType, string> = {
  TBI: 'bg-red-100 text-red-700',
  PVS: 'bg-purple-100 text-purple-700',
  SCI: 'bg-violet-100 text-violet-700',
  PNI: 'bg-blue-100 text-blue-700',
  FRACTURE: 'bg-orange-100 text-orange-700',
  AMPUTATION: 'bg-rose-100 text-rose-700',
  HAND: 'bg-sky-100 text-sky-700',
  JOINT_SOFT_TISSUE: 'bg-teal-100 text-teal-700',
  BURN: 'bg-amber-100 text-amber-700',
};

const SEVERITY_BADGE: Record<WcSeverity, string> = {
  HEAVY: 'bg-red-100 text-red-700',
  MIDDLE: 'bg-amber-100 text-amber-700',
  LIGHT: 'bg-green-100 text-green-700',
  PENDING: 'bg-gray-100 text-gray-500',
};

const RISK_DOT: Record<WcRiskLevel, string> = {
  red: 'w-2 h-2 rounded-full bg-red-500',
  yellow: 'w-2 h-2 rounded-full bg-amber-400',
  green: 'w-2 h-2 rounded-full bg-green-500',
  blue: 'w-2 h-2 rounded-full bg-blue-500',
};

const ALL_INJURY_TYPES: WcInjuryType[] = ['TBI','PVS','SCI','PNI','FRACTURE','AMPUTATION','HAND','JOINT_SOFT_TISSUE','BURN'];
const ALL_SEVERITIES: WcSeverity[] = ['HEAVY','MIDDLE','LIGHT','PENDING'];
const ALL_STAGES: WcStage[] = ['申请受理中','评估中','制定服务包','组建团队','上门履约','阶段复评','末期评定','结案','长护候选'];
const DISABILITY_GRADES = ['1级','2级','3级','4级','5级','6级','7级','8级','9级','10级','待鉴定'];

const WcArchivesPage: React.FC<Props> = ({ onSelect }) => {
  const [searchText, setSearchText] = useState('');
  const [injuryFilter, setInjuryFilter] = useState<WcInjuryType | 'all'>('all');
  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [severityFilter, setSeverityFilter] = useState<WcSeverity | 'all'>('all');
  const [stageFilter, setStageFilter] = useState<WcStage | 'all'>('all');

  const filtered = useMemo(() =>
    WC_WORKERS.filter(w =>
      (injuryFilter === 'all' || w.injuryType === injuryFilter) &&
      (gradeFilter === 'all' || w.disabilityGrade === gradeFilter) &&
      (severityFilter === 'all' || w.severity === severityFilter) &&
      (stageFilter === 'all' || w.stage === stageFilter) &&
      (searchText === '' ||
        w.name.includes(searchText) ||
        w.certNo.toLowerCase().includes(searchText.toLowerCase()))
    ), [injuryFilter, gradeFilter, severityFilter, stageFilter, searchText]);

  const selectCls = "text-sm border border-gray-200 rounded-lg px-3 py-2 text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500";

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-black text-gray-900">工伤职工档案</h2>
          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-700">{filtered.length}</span>
        </div>
        <p className="text-sm text-gray-400 mt-0.5">工伤康复服务对象管理</p>
      </div>

      {/* Filter bar */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">🔍</span>
          <input
            type="text"
            placeholder="搜索姓名 / 认定文号"
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            className="pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-lg text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 w-52"
          />
        </div>
        <select className={selectCls} value={injuryFilter} onChange={e => setInjuryFilter(e.target.value as WcInjuryType | 'all')}>
          <option value="all">全部病种</option>
          {ALL_INJURY_TYPES.map(t => <option key={t} value={t}>{WC_INJURY_LABELS[t]}</option>)}
        </select>
        <select className={selectCls} value={gradeFilter} onChange={e => setGradeFilter(e.target.value)}>
          <option value="all">全部伤残等级</option>
          {DISABILITY_GRADES.map(g => <option key={g} value={g}>{g}</option>)}
        </select>
        <select className={selectCls} value={severityFilter} onChange={e => setSeverityFilter(e.target.value as WcSeverity | 'all')}>
          <option value="all">全部分层</option>
          {ALL_SEVERITIES.map(s => <option key={s} value={s}>{WC_SEVERITY_LABELS[s]}</option>)}
        </select>
        <select className={selectCls} value={stageFilter} onChange={e => setStageFilter(e.target.value as WcStage | 'all')}>
          <option value="all">全部阶段</option>
          {ALL_STAGES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              {['姓名','认定文号','主病种','伤残等级','系统分层','用工单位','当前阶段','风险标签','操作'].map(h => (
                <th key={h} className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center">
                  <p className="text-gray-400 text-sm">未找到匹配的职工档案</p>
                  {searchText && (
                    <button onClick={() => setSearchText('')} className="mt-2 text-xs text-blue-600 hover:underline">
                      清除搜索条件
                    </button>
                  )}
                </td>
              </tr>
            ) : filtered.map(w => (
              <tr key={w.key} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                <td className="py-3 px-4 text-sm font-bold text-blue-600 hover:text-blue-800 cursor-pointer" onClick={() => onSelect(w.key)}>
                  {w.name}
                </td>
                <td className="py-3 px-4 text-xs text-gray-500 font-mono">{w.certNo}</td>
                <td className="py-3 px-4 text-sm text-gray-700">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${INJURY_BADGE[w.injuryType]}`}>{WC_INJURY_LABELS[w.injuryType]}</span>
                </td>
                <td className="py-3 px-4 text-sm text-gray-700">{w.disabilityGrade}</td>
                <td className="py-3 px-4 text-sm text-gray-700">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${SEVERITY_BADGE[w.severity]}`}>{WC_SEVERITY_LABELS[w.severity]}</span>
                </td>
                <td className="py-3 px-4 text-sm text-gray-600 max-w-[120px] truncate" title={w.employer}>{w.employer}</td>
                <td className="py-3 px-4 text-sm text-gray-700">
                  {w.stage === '长护候选'
                    ? <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-700">{w.stage}</span>
                    : w.stage
                  }
                </td>
                <td className="py-3 px-4 text-sm">
                  {w.stage === '长护候选'
                    ? <span className="inline-block w-2 h-2 rounded-full bg-blue-500" title="长护候选" />
                    : w.risks.length > 0
                      ? w.risks.map((r, i) => <span key={i} className={`inline-block mr-1.5 ${RISK_DOT[r.level]}`} title={r.label} />)
                      : <span className="text-gray-300">—</span>
                  }
                </td>
                <td className="py-3 px-4">
                  <button className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition-colors" onClick={() => onSelect(w.key)}>查看</button>
                </td>
              </tr>
            ))}
          </tbody>

        </table>
      </div>
    </div>
  );
};

export default WcArchivesPage;
