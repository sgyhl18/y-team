import React, { useEffect, useState } from 'react';
import { User, Target, TrendingUp, AlertTriangle, ArrowRightLeft } from 'lucide-react';
import { getDoctorList, DoctorStat } from '../api';

const DoctorTeam: React.FC = () => {
  const [doctors, setDoctors] = useState<DoctorStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<DoctorStat | null>(null);

  useEffect(() => {
    getDoctorList()
      .then(list => {
        setDoctors(list);
        if (list.length > 0) setSelected(list[0]);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-sm text-gray-400">加载中...</div>
      </div>
    );
  }

  if (doctors.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-sm text-gray-400">暂无医生数据</div>
      </div>
    );
  }

  const d = selected ?? doctors[0];

  const rateBar = (val: number) => (
    <div className="flex items-center gap-2">
      <div className="flex-1 bg-gray-100 rounded-full h-1.5">
        <div
          className="h-1.5 rounded-full bg-blue-500"
          style={{ width: `${Math.min(val, 100)}%` }}
        />
      </div>
      <span className="text-xs font-bold text-gray-700 w-10 text-right">{val}%</span>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Doctor selector tabs (if multiple) */}
      {doctors.length > 1 && (
        <div className="flex gap-2">
          {doctors.map(doc => (
            <button
              key={doc.doctorKey}
              onClick={() => setSelected(doc)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                selected?.doctorKey === doc.doctorKey
                  ? 'bg-blue-600 text-white'
                  : 'bg-white border border-gray-200 text-gray-500 hover:bg-gray-50'
              }`}
            >
              {doc.name}
            </button>
          ))}
        </div>
      )}

      {/* Doctor profile card */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 bg-blue-100 rounded-2xl flex items-center justify-center shrink-0">
            <User className="w-7 h-7 text-blue-600" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-0.5">
              <h2 className="text-lg font-black text-gray-900">{d.name}</h2>
              <span className="text-xs text-gray-400 font-medium">{d.title} · {d.department}</span>
            </div>
            <p className="text-xs text-gray-400 mb-4">{d.doctorKey}</p>
            <div className="grid grid-cols-4 gap-4">
              <div className="text-center">
                <div className="flex items-center justify-center gap-1 text-blue-600 mb-1">
                  <Target className="w-4 h-4" />
                </div>
                <p className="text-xl font-black text-blue-600">{d.totalTasks}</p>
                <p className="text-[10px] text-gray-400">累计任务</p>
              </div>
              <div className="text-center">
                <div className="flex items-center justify-center gap-1 text-green-600 mb-1">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <p className="text-xl font-black text-green-600">{d.completionRate}%</p>
                <p className="text-[10px] text-gray-400">完成率</p>
              </div>
              <div className="text-center">
                <div className="flex items-center justify-center gap-1 text-red-500 mb-1">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <p className="text-xl font-black text-red-500">{d.overdue}</p>
                <p className="text-[10px] text-gray-400">逾期任务</p>
              </div>
              <div className="text-center">
                <div className="flex items-center justify-center gap-1 text-purple-600 mb-1">
                  <ArrowRightLeft className="w-4 h-4" />
                </div>
                <p className="text-xl font-black text-purple-600">{d.referrals}</p>
                <p className="text-[10px] text-gray-400">转诊次数</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Task breakdown table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h3 className="text-sm font-black text-gray-800">任务绩效明细</h3>
          <p className="text-[11px] text-gray-400 mt-0.5">按任务类型拆分 · 完成率与患者确认数</p>
        </div>
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-gray-100 text-gray-400">
              <th className="text-left px-6 py-3 font-semibold">任务类型</th>
              <th className="text-center px-6 py-3 font-semibold">总数</th>
              <th className="text-center px-6 py-3 font-semibold">已完成</th>
              <th className="text-left px-6 py-3 font-semibold w-48">完成率</th>
              <th className="text-center px-6 py-3 font-semibold">患者确认数</th>
            </tr>
          </thead>
          <tbody>
            {[
              { label: '红任务', color: 'bg-red-500',    dot: 'bg-red-100 text-red-700',    data: d.breakdown.red },
              { label: '黄任务', color: 'bg-amber-400',  dot: 'bg-amber-50 text-amber-700', data: d.breakdown.yellow },
              { label: '蓝任务', color: 'bg-blue-500',   dot: 'bg-blue-50 text-blue-700',   data: d.breakdown.blue },
            ].map(row => {
              const rate = row.data.total > 0
                ? Math.round(row.data.completed * 100 / row.data.total)
                : 0;
              return (
                <tr key={row.label} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-[11px] font-bold ${row.dot}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${row.color}`} />
                      {row.label}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center font-bold text-gray-800">{row.data.total}</td>
                  <td className="px-6 py-4 text-center font-bold text-gray-700">{row.data.completed}</td>
                  <td className="px-6 py-4">{rateBar(rate)}</td>
                  <td className="px-6 py-4 text-center text-gray-400">—</td>
                </tr>
              );
            })}
            {/* Referrals row */}
            <tr className="hover:bg-gray-50 transition-colors">
              <td className="px-6 py-4">
                <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                  转诊
                </span>
              </td>
              <td className="px-6 py-4 text-center font-bold text-gray-800">{d.referrals}</td>
              <td className="px-6 py-4 text-center text-gray-300">—</td>
              <td className="px-6 py-4 text-gray-300">—</td>
              <td className="px-6 py-4 text-center text-gray-400">{d.confirmedServices}</td>
            </tr>
            {/* Total row */}
            <tr className="bg-gray-50 font-bold">
              <td className="px-6 py-3.5 text-gray-700">合计</td>
              <td className="px-6 py-3.5 text-center text-gray-800">{d.totalTasks}</td>
              <td className="px-6 py-3.5 text-center text-gray-700">{d.completed}</td>
              <td className="px-6 py-3.5">{rateBar(d.completionRate)}</td>
              <td className="px-6 py-3.5 text-center text-gray-700">{d.confirmedServices}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default DoctorTeam;
