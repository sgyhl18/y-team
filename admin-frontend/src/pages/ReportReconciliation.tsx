import React, { useState } from 'react';
import { FileText, Download } from 'lucide-react';

type Period = '本月' | '上月' | '本季' | '上季';
type ReportStatus = 'READY' | 'GENERATING';

interface Report {
  reportId: string;
  title: string;
  period: string;
  generatedAt: string | null;
  status: ReportStatus;
}

const PERIODS: Period[] = ['本月', '上月', '本季', '上季'];

const REPORTS: Report[] = [
  { reportId: 'RC001', title: '医保对账报表', period: '2026年2月', generatedAt: '2026-02-28 10:00', status: 'READY' as const },
  { reportId: 'RC002', title: '长护基金对账报表', period: '2026年2月', generatedAt: '2026-02-28 10:00', status: 'READY' as const },
  { reportId: 'RC003', title: '差异分析报表', period: '2026年2月', generatedAt: '2026-02-28 10:00', status: 'READY' as const },
  { reportId: 'RC004', title: '季度综合对账', period: '2026年Q1', generatedAt: null, status: 'GENERATING' as const },
];

const KPI_CARDS = [
  { label: '对账总金额', value: '¥892万', color: 'text-blue-600', bg: 'bg-blue-50' },
  { label: '差异笔数', value: '3笔', color: 'text-red-600', bg: 'bg-red-50' },
  { label: '已核实', value: '1,453笔', color: 'text-emerald-600', bg: 'bg-emerald-50' },
  { label: '待核查', value: '3笔', color: 'text-amber-600', bg: 'bg-amber-50' },
];

const ReportReconciliation: React.FC = () => {
  const [selectedPeriod, setSelectedPeriod] = useState<Period>('本月');

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center">
          <FileText className="w-5 h-5 text-indigo-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900">对账报表</h1>
          <p className="text-sm text-gray-500">医保对账 · 保司对账 · 差异核查</p>
        </div>
      </div>

      {/* Period filter tabs */}
      <div className="flex gap-2">
        {PERIODS.map((period) => (
          <button
            key={period}
            onClick={() => setSelectedPeriod(period)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              selectedPeriod === period
                ? 'bg-slate-700 text-white'
                : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {period}
          </button>
        ))}
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-4 gap-4">
        {KPI_CARDS.map((card) => (
          <div
            key={card.label}
            className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5"
          >
            <p className="text-sm text-gray-500 mb-1">{card.label}</p>
            <p className={`text-2xl font-black ${card.color}`}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Reports list */}
      <div>
        <h2 className="text-base font-semibold text-gray-800 mb-3">可用报表</h2>
        <div className="grid grid-cols-2 gap-4">
          {REPORTS.map((report) => (
            <div
              key={report.reportId}
              className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-3"
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 bg-indigo-50 rounded-lg flex items-center justify-center flex-shrink-0">
                  <FileText className="w-4 h-4 text-indigo-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 leading-tight">{report.title}</p>
                  <p className="text-xs text-gray-400 mt-0.5">覆盖周期: {report.period}</p>
                  {report.generatedAt && (
                    <p className="text-xs text-gray-400">生成时间: {report.generatedAt}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                {report.status === 'READY' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                    <span>✓</span> 已就绪
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
                    生成中
                  </span>
                )}
                <button
                  disabled
                  title="功能开发中"
                  className="flex items-center gap-1 px-3 py-1 text-xs text-gray-400 bg-gray-100 rounded-lg cursor-not-allowed"
                >
                  <Download className="w-3 h-3" />
                  下载
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ReportReconciliation;
