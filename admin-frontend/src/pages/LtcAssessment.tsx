import React, { useState } from 'react';
import { Stethoscope } from 'lucide-react';

type AssessStatus = 'PENDING' | 'IN_PROGRESS' | 'APPROVED' | 'REJECTED';

interface AssessmentRecord {
  id: string;
  applicantName: string;
  assessType: string;
  assessor: string;
  appointTime: string;
  status: AssessStatus;
  conclusion: string | null;
}

const MOCK_ASSESSMENTS: AssessmentRecord[] = [
  { id: 'AS2026001', applicantName: '李建国', assessType: '失能等级评定', assessor: '王评估师', appointTime: '2026-03-02 10:00', status: 'PENDING',     conclusion: null },
  { id: 'AS2026002', applicantName: '钱老太', assessType: '失能等级评定', assessor: '张评估师', appointTime: '2026-03-01 14:00', status: 'IN_PROGRESS', conclusion: null },
  { id: 'AS2026003', applicantName: '孙大爷', assessType: '复核评估',     assessor: '李评估师', appointTime: '2026-02-25 09:00', status: 'APPROVED',    conclusion: '重度失能' },
  { id: 'AS2026004', applicantName: '周阿姨', assessType: '失能等级评定', assessor: '陈评估师', appointTime: '2026-02-20 15:00', status: 'REJECTED',    conclusion: '未达失能标准' },
];

const STATUS_MAP: Record<AssessStatus, { label: string; color: string }> = {
  PENDING:     { label: '待评估', color: 'bg-amber-50 text-amber-700'     },
  IN_PROGRESS: { label: '评估中', color: 'bg-blue-50 text-blue-700'       },
  APPROVED:    { label: '已通过', color: 'bg-emerald-50 text-emerald-700' },
  REJECTED:    { label: '已驳回', color: 'bg-red-50 text-red-700'         },
};

type FilterTab = 'ALL' | AssessStatus;

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: 'ALL',         label: '全部'   },
  { key: 'PENDING',     label: '待评估' },
  { key: 'IN_PROGRESS', label: '评估中' },
  { key: 'APPROVED',    label: '已通过' },
  { key: 'REJECTED',    label: '已驳回' },
];

const LtcAssessment: React.FC = () => {
  const [tab, setTab] = useState<FilterTab>('ALL');

  const filtered = tab === 'ALL' ? MOCK_ASSESSMENTS : MOCK_ASSESSMENTS.filter(a => a.status === tab);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
            <Stethoscope className="w-5 h-5 text-blue-500" /> 评估管理
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">失能等级评定与复核评估任务管理</p>
        </div>
        <button className="text-xs font-bold px-3 py-1.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700">
          + 新建评估任务
        </button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: '全部任务', val: MOCK_ASSESSMENTS.length,                                                        color: 'text-gray-900'    },
          { label: '待评估',   val: MOCK_ASSESSMENTS.filter(a => a.status === 'PENDING').length,                    color: 'text-amber-600'   },
          { label: '评估中',   val: MOCK_ASSESSMENTS.filter(a => a.status === 'IN_PROGRESS').length,                color: 'text-blue-600'    },
          { label: '已完成',   val: MOCK_ASSESSMENTS.filter(a => a.status === 'APPROVED' || a.status === 'REJECTED').length, color: 'text-emerald-600' },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
            <p className={`text-2xl font-black ${s.color}`}>{s.val}</p>
            <p className="text-xs text-gray-400 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 flex-wrap">
        {FILTER_TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${
              tab === t.key ? 'bg-blue-600 text-white' : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50 text-left">
              {['任务ID', '申请人', '评估类型', '指派评估师', '预约时间', '状态', '评估结论', '操作'].map(h => (
                <th key={h} className="px-4 py-3 text-xs font-black text-gray-500">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-sm text-gray-300">
                  暂无符合条件的评估任务
                </td>
              </tr>
            )}
            {filtered.map((a, i) => (
              <tr key={a.id} className={`border-b border-gray-50 hover:bg-gray-50 ${i % 2 ? 'bg-gray-50/30' : ''}`}>
                <td className="px-4 py-3 font-mono text-xs text-gray-500">{a.id}</td>
                <td className="px-4 py-3 font-bold text-gray-900">{a.applicantName}</td>
                <td className="px-4 py-3 text-xs text-gray-600">{a.assessType}</td>
                <td className="px-4 py-3 text-xs text-gray-600">{a.assessor}</td>
                <td className="px-4 py-3 text-xs text-gray-500">{a.appointTime}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs font-bold px-2 py-1 rounded-lg ${STATUS_MAP[a.status].color}`}>
                    {STATUS_MAP[a.status].label}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-gray-600">
                  {a.conclusion ?? <span className="text-gray-300">待完成</span>}
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-1">
                    <button
                      disabled
                      title="功能开发中"
                      className="text-[11px] px-2 py-1 bg-blue-50 text-blue-600 rounded-lg font-bold opacity-50 cursor-not-allowed"
                    >
                      录入结论
                    </button>
                    <button
                      disabled
                      title="功能开发中"
                      className="text-[11px] px-2 py-1 bg-gray-50 text-gray-500 rounded-lg font-bold opacity-50 cursor-not-allowed"
                    >
                      详情
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default LtcAssessment;
