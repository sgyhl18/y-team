import React, { useState, useMemo } from 'react';
import {
  WcWorker,
  WcStage,
  WcInjuryType,
  WcSeverity,
  WcRiskLevel,
  WC_WORKERS,
  WC_INJURY_LABELS,
  WC_INJURY_COLORS,
  WC_SEVERITY_LABELS,
  WC_SEVERITY_COLORS,
  getServicePackage,
  generateTodos,
} from '../../wc-api';

interface WcMyWorkersProps {
  stageFilter?: WcStage;
  onWorkerClick: (workerKey: string) => void;
}

const ALL_STAGES: WcStage[] = [
  '申请受理中', '评估中', '制定服务包', '组建团队', '上门履约', '阶段复评', '末期评定', '结案', '长护候选',
];

const ALL_INJURIES: WcInjuryType[] = [
  'TBI', 'PVS', 'SCI', 'PNI', 'FRACTURE', 'AMPUTATION', 'HAND', 'JOINT_SOFT_TISSUE', 'BURN',
];

const ALL_SEVERITIES: WcSeverity[] = ['HEAVY', 'MIDDLE', 'LIGHT', 'PENDING'];

const RISK_DOT_COLORS: Record<WcRiskLevel, string> = {
  red:    'bg-red-500',
  yellow: 'bg-yellow-400',
  green:  'bg-green-400',
  blue:   'bg-blue-400',
};

const RISK_SORT_ORDER: Record<WcRiskLevel, number> = {
  red: 0, yellow: 1, green: 2, blue: 3,
};

function getWorkerRiskScore(w: WcWorker): number {
  if (w.risks.length === 0) return 999;
  return Math.min(...w.risks.map(r => RISK_SORT_ORDER[r.level]));
}

const WcMyWorkers: React.FC<WcMyWorkersProps> = ({ stageFilter: propStageFilter, onWorkerClick }) => {
  const [stageFilter, setStageFilter] = useState<WcStage | ''>( propStageFilter || '');
  const [injuryFilter, setInjuryFilter] = useState<WcInjuryType | ''>('');
  const [severityFilter, setSeverityFilter] = useState<WcSeverity | ''>('');
  const [riskFilter, setRiskFilter] = useState<WcRiskLevel | ''>('');
  const [search, setSearch] = useState('');

  // Sync prop filter
  useMemo(() => {
    if (propStageFilter) setStageFilter(propStageFilter);
  }, [propStageFilter]);

  const filtered = useMemo(() => {
    let list = [...WC_WORKERS];

    if (stageFilter) list = list.filter(w => w.stage === stageFilter);
    if (injuryFilter) list = list.filter(w => w.injuryType === injuryFilter);
    if (severityFilter) list = list.filter(w => w.severity === severityFilter);
    if (riskFilter) list = list.filter(w => w.risks.some(r => r.level === riskFilter));
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(w =>
        w.name.toLowerCase().includes(q) || w.certNo.toLowerCase().includes(q)
      );
    }

    // Sort by risk level descending (red first)
    list.sort((a, b) => getWorkerRiskScore(a) - getWorkerRiskScore(b));

    return list;
  }, [stageFilter, injuryFilter, severityFilter, riskFilter, search]);

  // Cache todos per worker
  const workerTodos = useMemo(() => {
    const allTodos = generateTodos();
    const map: Record<string, { action: string; date: string }> = {};
    WC_WORKERS.forEach(w => {
      const wTodos = allTodos.filter(t => t.workerKey === w.key);
      map[w.key] = {
        action: wTodos.length > 0 ? wTodos[0].title : '--',
        date: wTodos.length > 0 ? (wTodos[0].createdAt || '--') : '--',
      };
    });
    return map;
  }, []);

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={stageFilter}
          onChange={e => setStageFilter(e.target.value as WcStage | '')}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">全部阶段</option>
          {ALL_STAGES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>

        <select
          value={injuryFilter}
          onChange={e => setInjuryFilter(e.target.value as WcInjuryType | '')}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">全部病种</option>
          {ALL_INJURIES.map(i => <option key={i} value={i}>{WC_INJURY_LABELS[i]}</option>)}
        </select>

        <select
          value={severityFilter}
          onChange={e => setSeverityFilter(e.target.value as WcSeverity | '')}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">全部等级</option>
          {ALL_SEVERITIES.map(s => <option key={s} value={s}>{WC_SEVERITY_LABELS[s]}</option>)}
        </select>

        <select
          value={riskFilter}
          onChange={e => setRiskFilter(e.target.value as WcRiskLevel | '')}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">全部风险</option>
          <option value="red">红色风险</option>
          <option value="yellow">黄色风险</option>
          <option value="green">绿色风险</option>
        </select>

        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="搜索姓名/工伤认定号"
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 w-56"
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead>
            <tr>
              {['姓名', '病种', '等级', '阶段', '服务包', '风险', '下一动作', '距下一节点'].map(h => (
                <th key={h} className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left bg-gray-50">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map(w => {
              const pkg = getServicePackage(w.key);
              const todos = workerTodos[w.key] || { action: '--', date: '--' };

              // Count risks by level
              const riskCounts: Partial<Record<WcRiskLevel, number>> = {};
              w.risks.forEach(r => { riskCounts[r.level] = (riskCounts[r.level] || 0) + 1; });

              return (
                <tr
                  key={w.key}
                  onClick={() => onWorkerClick(w.key)}
                  className="hover:bg-gray-50 cursor-pointer"
                >
                  <td className="py-3 px-4 text-sm text-gray-900 font-bold">{w.name}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${WC_INJURY_COLORS[w.injuryType]}`}>
                      {WC_INJURY_LABELS[w.injuryType]}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${WC_SEVERITY_COLORS[w.severity]}`}>
                      {WC_SEVERITY_LABELS[w.severity]}{w.disabilityGrade !== '待鉴定' ? w.disabilityGrade : ''}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-sm text-gray-700">{w.stage}</td>
                  <td className="py-3 px-4">
                    {pkg ? (
                      <span className={`text-xs font-bold ${
                        pkg.status === '执行中' ? 'text-green-600' :
                        pkg.status === '待激活' ? 'text-amber-600' :
                        pkg.status === '已结案' ? 'text-gray-400' : 'text-blue-600'
                      }`}>
                        {pkg.packageName.length > 10 ? pkg.packageName.slice(0, 10) + '...' : pkg.packageName}
                        <span className="text-gray-400 ml-1">{pkg.status}</span>
                      </span>
                    ) : (
                      <span className="text-gray-300 text-xs">--</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {w.risks.length === 0 ? (
                      <span className="text-gray-300 text-xs">--</span>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        {(['red', 'yellow', 'green'] as WcRiskLevel[]).map(level => {
                          const count = riskCounts[level];
                          if (!count) return null;
                          return (
                            <span key={level} className="flex items-center gap-0.5">
                              <span className={`w-2.5 h-2.5 rounded-full ${RISK_DOT_COLORS[level]}`} />
                              <span className="text-xs text-gray-600 font-bold">{count}</span>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 text-xs text-gray-700 max-w-[140px] truncate">{todos.action}</td>
                  <td className="py-3 px-4 text-xs text-gray-500">{todos.date}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="text-center text-xs text-gray-400 py-2">
        共 {WC_WORKERS.length} 人，当前筛选 {filtered.length} 人
      </div>
    </div>
  );
};

export default WcMyWorkers;
