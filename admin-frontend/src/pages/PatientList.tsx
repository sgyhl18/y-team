import React, { useEffect, useState } from 'react';
import { getPatientList, PatientSummary } from '../api';

const RISK_BADGE: Record<string, { label: string; cls: string; dot: string }> = {
  high:    { label: '高风险', cls: 'bg-red-50 text-red-600 border border-red-200',     dot: 'bg-red-500' },
  medium:  { label: '中风险', cls: 'bg-amber-50 text-amber-600 border border-amber-200', dot: 'bg-amber-400' },
  low:     { label: '低风险', cls: 'bg-green-50 text-green-600 border border-green-200', dot: 'bg-green-500' },
};

const scoreBar = (val: number, max = 100, color = 'bg-blue-500') => (
  <div className="flex items-center gap-2">
    <div className="w-16 bg-gray-100 rounded-full h-1.5">
      <div
        className={`h-1.5 rounded-full ${color}`}
        style={{ width: `${Math.min((val / max) * 100, 100)}%` }}
      />
    </div>
    <span className="text-xs font-bold text-gray-700 w-7 text-right">{val}</span>
  </div>
);

const PatientList: React.FC = () => {
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState('');

  useEffect(() => {
    getPatientList()
      .then(setPatients)
      .catch(() => setPatients([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = search
    ? patients.filter(p => p.name.includes(search) || p.personaKey.includes(search))
    : patients;

  return (
    <div className="space-y-4">
      {/* Header bar */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 px-5 py-3 flex items-center gap-4">
        <input
          type="text"
          placeholder="搜索患者姓名或 ID..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="flex-1 text-xs text-gray-700 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 outline-none focus:border-blue-400 transition-colors placeholder:text-gray-300"
        />
        <span className="text-xs text-gray-400 shrink-0">{filtered.length} 位患者</span>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-gray-100 text-gray-400">
              <th className="text-left px-5 py-3 font-semibold">姓名</th>
              <th className="text-center px-5 py-3 font-semibold">年龄</th>
              <th className="text-center px-5 py-3 font-semibold">性别</th>
              <th className="text-left px-5 py-3 font-semibold">险种</th>
              <th className="text-center px-5 py-3 font-semibold">慢病数</th>
              <th className="text-left px-5 py-3 font-semibold">HGI 总分</th>
              <th className="text-left px-5 py-3 font-semibold">H 健康分</th>
              <th className="text-left px-5 py-3 font-semibold">P 保障分</th>
              <th className="text-center px-5 py-3 font-semibold">本月服务</th>
              <th className="text-center px-5 py-3 font-semibold">长护险</th>
              <th className="text-center px-5 py-3 font-semibold">风险级别</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={11} className="text-center py-16 text-gray-300">加载中...</td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={11} className="text-center py-16 text-gray-300">暂无患者数据</td>
              </tr>
            ) : filtered.map((p, i) => {
              const risk = RISK_BADGE[p.riskLevel] ?? RISK_BADGE.low;
              return (
                <tr key={p.personaKey} className={`border-b border-gray-50 hover:bg-blue-50/30 transition-colors ${i % 2 === 0 ? '' : 'bg-gray-50/40'}`}>
                  <td className="px-5 py-3.5">
                    <p className="font-bold text-gray-900">{p.name}</p>
                    <p className="text-[10px] text-gray-400">{p.personaKey}</p>
                  </td>
                  <td className="px-5 py-3.5 text-center text-gray-700 font-medium">{p.age}</td>
                  <td className="px-5 py-3.5 text-center text-gray-600">{p.gender === 'male' ? '男' : '女'}</td>
                  <td className="px-5 py-3.5 text-gray-600">
                    <span className="px-2 py-0.5 bg-blue-50 text-blue-600 rounded-md font-medium text-[10px]">
                      {p.insuranceType}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    <span className={`inline-block w-6 h-6 rounded-full text-center leading-6 font-black text-[11px] ${
                      p.chronicCount >= 2 ? 'bg-red-100 text-red-600' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {p.chronicCount}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">{scoreBar(p.totalScore, 100, 'bg-indigo-500')}</td>
                  <td className="px-5 py-3.5">{scoreBar(p.hScore, 100, 'bg-green-500')}</td>
                  <td className="px-5 py-3.5">{scoreBar(p.pScore, 100, 'bg-blue-400')}</td>
                  <td className="px-5 py-3.5 text-center">
                    <span className="font-bold text-gray-700">{p.monthlyServices}</span>
                    <span className="text-gray-400 ml-0.5">次</span>
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    {p.isLtcEligible ? (
                      <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">符合</span>
                    ) : (
                      <span className="text-[10px] text-gray-300 font-medium">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${risk.cls}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${risk.dot}`} />
                      {risk.label}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default PatientList;
